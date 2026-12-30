import {
  MAX_PACKAGE_LINES,
  MAX_PACKAGE_LINE_QUANTITY,
  PACKAGE_DESCRIPTION_MAX_LENGTH,
  PACKAGE_NAME_MAX_LENGTH,
} from '@/lib/constants/inventory'
import { repositories } from '@/lib/repositories'
import type {
  Campaign,
  CampaignStatus,
  InventoryItem,
  InventoryUnit,
  PackageAvailabilityState,
  PaginatedResult,
  ReliefPackage,
  ReliefPackageCampaignLink,
  ReliefPackageDashboardData,
  ReliefPackageDetailData,
  ReliefPackageFormOptions,
  ReliefPackageInput,
  ReliefPackageLine,
  ReliefPackageLineDetail,
  ReliefPackageOperationResult,
  ReliefPackageQuery,
  ReliefPackageRow,
  ReliefPackageStatus,
  UUID,
} from '@/lib/types'
import { RELIEF_PACKAGE_STATUSES } from '@/lib/types'
import { auditService, type Actor } from './audit.service'
import { requirePermission } from './authorization'
import { ServiceError } from './errors'
import { buildInventoryItemRow, calculateUsableQuantity } from './stock-calculations'

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const CAMPAIGN_STATUS_RANK: Record<CampaignStatus, number> = {
  ACTIVE: 0,
  PAUSED: 1,
  DRAFT: 2,
  COMPLETED: 3,
  CANCELLED: 4,
}

const AVAILABILITY_RANK: Record<PackageAvailabilityState, number> = {
  UNAVAILABLE: 0,
  PARTIAL: 1,
  AVAILABLE: 2,
}

function normalize(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().trim()
}

function paginateRows<T>(rows: T[], page: number, pageSize: number): PaginatedResult<T> {
  const safePageSize = Math.max(1, pageSize)
  const totalPages = Math.max(1, Math.ceil(rows.length / safePageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * safePageSize
  return {
    items: rows.slice(start, start + safePageSize),
    total: rows.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
  }
}

function toCampaignLink(campaign: Campaign): ReliefPackageCampaignLink {
  return {
    id: campaign.id,
    code: campaign.code,
    title: campaign.title,
    status: campaign.status,
    startDate: campaign.startDate,
    endDate: campaign.endDate,
  }
}

function sortCampaignLinks(campaigns: ReliefPackageCampaignLink[]): ReliefPackageCampaignLink[] {
  return [...campaigns].sort(
    (a, b) =>
      CAMPAIGN_STATUS_RANK[a.status] - CAMPAIGN_STATUS_RANK[b.status] ||
      a.title.localeCompare(b.title),
  )
}

function validatePackageInput(
  input: ReliefPackageInput,
  items: InventoryItem[],
  campaigns: Campaign[],
): {
  name: string
  description: string
  status: ReliefPackageStatus
  items: ReliefPackageLine[]
  campaignIds: UUID[]
  notes: string
} {
  const name = (input.name ?? '').trim()
  if (name.length < 3) throw new ServiceError('Enter a package name of at least 3 characters.')
  if (name.length > PACKAGE_NAME_MAX_LENGTH) {
    throw new ServiceError(`Package name must be ${PACKAGE_NAME_MAX_LENGTH} characters or fewer.`)
  }

  const description = (input.description ?? '').trim()
  if (description.length > PACKAGE_DESCRIPTION_MAX_LENGTH) {
    throw new ServiceError(
      `Description must be ${PACKAGE_DESCRIPTION_MAX_LENGTH} characters or fewer.`,
    )
  }

  if (!RELIEF_PACKAGE_STATUSES.includes(input.status)) {
    throw new ServiceError('Select a valid package status.')
  }

  const notes = (input.notes ?? '').trim()
  if (notes.length > 300) throw new ServiceError('Notes must be 300 characters or fewer.')

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new ServiceError('Add at least one inventory item to the package.')
  }
  if (input.items.length > MAX_PACKAGE_LINES) {
    throw new ServiceError(`A package can contain up to ${MAX_PACKAGE_LINES} inventory items.`)
  }

  const itemById = new Map(items.map((item) => [item.id, item]))
  const seen = new Set<UUID>()
  const lines: ReliefPackageLine[] = input.items.map((line) => {
    const item = itemById.get(line.inventoryItemId)
    if (!item) {
      throw new ServiceError('One of the selected inventory items no longer exists. Remove it and try again.')
    }
    if (seen.has(line.inventoryItemId)) {
      throw new ServiceError(`"${item.name}" appears more than once. Combine it into a single quantity.`)
    }
    seen.add(line.inventoryItemId)
    if (
      typeof line.quantity !== 'number' ||
      !Number.isFinite(line.quantity) ||
      !Number.isInteger(line.quantity) ||
      line.quantity <= 0
    ) {
      throw new ServiceError(`Enter a whole-number quantity greater than zero for "${item.name}".`)
    }
    if (line.quantity > MAX_PACKAGE_LINE_QUANTITY) {
      throw new ServiceError(
        `Quantity for "${item.name}" cannot exceed ${MAX_PACKAGE_LINE_QUANTITY.toLocaleString('en-IN')}.`,
      )
    }
    return { inventoryItemId: line.inventoryItemId, quantity: line.quantity }
  })

  const campaignById = new Map(campaigns.map((campaign) => [campaign.id, campaign]))
  const uniqueCampaignIds = Array.from(new Set(input.campaignIds ?? []))
  uniqueCampaignIds.forEach((campaignId) => {
    if (!campaignById.has(campaignId)) {
      throw new ServiceError('One of the selected campaigns no longer exists. Refresh and try again.')
    }
  })

  return { name, description, status: input.status, items: lines, campaignIds: uniqueCampaignIds, notes }
}

/* -------------------------------------------------------------------------- */
/*                          Derived package projections                       */
/* -------------------------------------------------------------------------- */

interface PackageProjection {
  row: ReliefPackageRow
  detail: ReliefPackageDetailData
}

function projectPackage(
  pkg: ReliefPackage,
  itemById: Map<UUID, InventoryItem>,
  campaignById: Map<UUID, Campaign>,
  now: Date,
): PackageProjection {
  const lines: ReliefPackageLineDetail[] = pkg.items.map((line) => {
    const item = itemById.get(line.inventoryItemId)
    if (!item) {
      return {
        inventoryItemId: line.inventoryItemId,
        sku: '—',
        name: 'Removed inventory item',
        category: null,
        unit: null,
        quantity: line.quantity,
        unitCostBdt: 0,
        lineValueBdt: 0,
        onHand: 0,
        reserved: 0,
        availableQuantity: 0,
        usableQuantity: 0,
        maxBuildable: 0,
        sufficient: false,
        shortfall: line.quantity,
        stockState: null,
        warehouse: null,
        expiryDate: null,
        itemActive: false,
      }
    }
    const row = buildInventoryItemRow(item, now)
    const usableQuantity = calculateUsableQuantity(item, now)
    const sufficient = usableQuantity >= line.quantity
    return {
      inventoryItemId: line.inventoryItemId,
      sku: item.sku,
      name: item.name,
      category: item.category,
      unit: item.unit,
      quantity: line.quantity,
      unitCostBdt: item.unitCostBdt,
      lineValueBdt: line.quantity * item.unitCostBdt,
      onHand: item.quantityOnHand,
      reserved: item.quantityReserved,
      availableQuantity: row.availableQuantity,
      usableQuantity,
      maxBuildable: line.quantity > 0 ? Math.floor(usableQuantity / line.quantity) : 0,
      sufficient,
      shortfall: sufficient ? 0 : line.quantity - usableQuantity,
      stockState: row.stockState,
      warehouse: item.warehouse,
      expiryDate: item.expiryDate,
      itemActive: item.status === 'ACTIVE',
    }
  })

  const sufficientLines = lines.filter((line) => line.sufficient).length
  const availability: PackageAvailabilityState =
    lines.length === 0
      ? 'UNAVAILABLE'
      : sufficientLines === lines.length
        ? 'AVAILABLE'
        : sufficientLines > 0
          ? 'PARTIAL'
          : 'UNAVAILABLE'
  const buildablePackages = lines.length
    ? Math.min(...lines.map((line) => line.maxBuildable))
    : 0
  const shortageCount = lines.length - sufficientLines
  const totalUnits = lines.reduce((total, line) => total + line.quantity, 0)
  const totalValueBdt = lines.reduce((total, line) => total + line.lineValueBdt, 0)

  const campaigns = sortCampaignLinks(
    pkg.campaignIds
      .map((campaignId) => campaignById.get(campaignId))
      .filter((campaign): campaign is Campaign => Boolean(campaign))
      .map(toCampaignLink),
  )

  const row: ReliefPackageRow = {
    pkg,
    itemCount: lines.length,
    totalUnits,
    estimatedValueBdt: totalValueBdt,
    availability,
    buildablePackages,
    shortageCount,
    itemPreview: lines.map((line) => ({
      inventoryItemId: line.inventoryItemId,
      name: line.name,
      unit: line.unit,
      quantity: line.quantity,
      sufficient: line.sufficient,
      usableQuantity: line.usableQuantity,
    })),
    campaigns,
  }

  const detail: ReliefPackageDetailData = {
    pkg,
    lines,
    itemCount: lines.length,
    totalUnits,
    totalValueBdt,
    availability,
    buildablePackages,
    shortageCount,
    campaigns,
  }

  return { row, detail }
}

function comparePackageRows(
  a: ReliefPackageRow,
  b: ReliefPackageRow,
  sortBy: NonNullable<ReliefPackageQuery['sortBy']>,
): number {
  switch (sortBy) {
    case 'estimatedValueBdt':
      return a.estimatedValueBdt - b.estimatedValueBdt
    case 'availability':
      return AVAILABILITY_RANK[a.availability] - AVAILABILITY_RANK[b.availability]
    case 'updatedAt':
      return a.pkg.updatedAt.localeCompare(b.pkg.updatedAt)
    case 'name':
    default:
      return a.pkg.name.localeCompare(b.pkg.name)
  }
}

async function loadContext() {
  const [packages, items, campaigns] = await Promise.all([
    repositories.reliefPackages.findAll(),
    repositories.inventory.findAll(),
    repositories.campaigns.findAll(),
  ])
  return {
    packages,
    items,
    campaigns,
    itemById: new Map(items.map((item) => [item.id, item])),
    campaignById: new Map(campaigns.map((campaign) => [campaign.id, campaign])),
  }
}

/* -------------------------------------------------------------------------- */
/*                              Availability check                            */
/* -------------------------------------------------------------------------- */

export interface PackageAvailabilityLine {
  inventoryItemId: UUID
  name: string
  sku: string
  unit: InventoryUnit | null
  requiredPerPackage: number
  requiredQuantity: number
  usableQuantity: number
  shortfall: number
  sufficient: boolean
  maxBuildable: number
}

export interface PackageAvailabilityCheck {
  pkgId: UUID
  packageCode: string
  packageName: string
  requestedPackages: number
  availability: PackageAvailabilityState
  buildablePackages: number
  shortageCount: number
  lines: PackageAvailabilityLine[]
}

/* -------------------------------------------------------------------------- */
/*                                  Service                                   */
/* -------------------------------------------------------------------------- */

export const reliefPackageService = {
  async getDashboard(actor: Actor): Promise<ReliefPackageDashboardData> {
    requirePermission(actor, 'packages.view', 'view relief packages')
    const { packages, itemById, campaignById } = await loadContext()
    const now = new Date()
    const rows = packages
      .map((pkg) => projectPackage(pkg, itemById, campaignById, now).row)
      .sort((a, b) => {
        const activeDelta =
          Number(b.pkg.status === 'ACTIVE') - Number(a.pkg.status === 'ACTIVE')
        return activeDelta || a.pkg.name.localeCompare(b.pkg.name)
      })

    const linkedCampaignIds = new Set<UUID>()
    packages.forEach((pkg) => pkg.campaignIds.forEach((id) => linkedCampaignIds.add(id)))

    const stats = {
      totalPackages: rows.length,
      activePackages: rows.filter((row) => row.pkg.status === 'ACTIVE').length,
      inactivePackages: rows.filter((row) => row.pkg.status === 'INACTIVE').length,
      totalEstimatedValueBdt: rows.reduce((total, row) => total + row.estimatedValueBdt, 0),
      availablePackages: rows.filter((row) => row.availability === 'AVAILABLE').length,
      partialPackages: rows.filter((row) => row.availability === 'PARTIAL').length,
      unavailablePackages: rows.filter((row) => row.availability === 'UNAVAILABLE').length,
      linkedCampaigns: linkedCampaignIds.size,
    }

    return { stats, packages: rows }
  },

  async list(
    actor: Actor,
    query: ReliefPackageQuery,
  ): Promise<PaginatedResult<ReliefPackageRow>> {
    requirePermission(actor, 'packages.view', 'view relief packages')
    const { packages, itemById, campaignById } = await loadContext()
    const now = new Date()
    const search = normalize(query.search)
    let rows = packages.map((pkg) => projectPackage(pkg, itemById, campaignById, now).row)

    if (search) {
      rows = rows.filter((row) =>
        [
          row.pkg.name,
          row.pkg.code,
          row.pkg.description,
          ...row.itemPreview.map((item) => item.name),
          ...row.campaigns.map((campaign) => campaign.title),
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((row) => row.pkg.status === query.status)
    }
    if (query.availability && query.availability !== 'ALL') {
      rows = rows.filter((row) => row.availability === query.availability)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      rows = rows.filter((row) => row.pkg.campaignIds.includes(query.campaignId as UUID))
    }

    const sortBy = query.sortBy ?? 'name'
    const direction = query.sortDirection === 'desc' ? -1 : 1
    rows.sort((a, b) => comparePackageRows(a, b, sortBy) * direction)

    return paginateRows(rows, query.page, query.pageSize)
  },

  async getDetail(actor: Actor, id: UUID): Promise<ReliefPackageDetailData> {
    requirePermission(actor, 'packages.view', 'view relief packages')
    const { packages, itemById, campaignById } = await loadContext()
    const pkg = packages.find((entry) => entry.id === id)
    if (!pkg) throw new ServiceError('This relief package could not be found.')
    return projectPackage(pkg, itemById, campaignById, new Date()).detail
  },

  async getFormOptions(actor: Actor): Promise<ReliefPackageFormOptions> {
    requirePermission(actor, 'packages.view', 'view relief packages')
    const [items, campaigns] = await Promise.all([
      repositories.inventory.findAll(),
      repositories.campaigns.findAll(),
    ])
    const now = new Date()
    return {
      inventoryItems: items
        .map((item) => buildInventoryItemRow(item, now))
        .sort((a, b) => a.item.name.localeCompare(b.item.name)),
      campaigns: sortCampaignLinks(campaigns.map(toCampaignLink)),
    }
  },

  async create(actor: Actor, input: ReliefPackageInput): Promise<ReliefPackageOperationResult> {
    requirePermission(actor, 'packages.manage', 'create relief packages')
    const { items, campaigns, itemById, campaignById } = await loadContext()
    const cleaned = validatePackageInput(input, items, campaigns)
    const pkg = await repositories.reliefPackages.create({
      ...cleaned,
      createdBy: actor.id,
      createdByName: actor.name,
      updatedBy: actor.id,
      updatedByName: actor.name,
    })
    const projection = projectPackage(pkg, itemById, campaignById, new Date())
    await auditService.record(actor, {
      action: 'CREATE',
      entityType: 'ReliefPackage',
      entityId: pkg.id,
      summary: `Created relief package ${pkg.code} — ${pkg.name} with ${pkg.items.length} item${pkg.items.length === 1 ? '' : 's'}`,
    })
    return { pkg, row: projection.row }
  },

  async update(
    actor: Actor,
    id: UUID,
    input: ReliefPackageInput,
  ): Promise<ReliefPackageOperationResult> {
    requirePermission(actor, 'packages.manage', 'edit relief packages')
    const { packages, items, campaigns, itemById, campaignById } = await loadContext()
    const existing = packages.find((entry) => entry.id === id)
    if (!existing) throw new ServiceError('This relief package could not be found.')
    const cleaned = validatePackageInput(input, items, campaigns)
    const pkg = await repositories.reliefPackages.update(id, {
      ...cleaned,
      updatedBy: actor.id,
      updatedByName: actor.name,
    })
    const projection = projectPackage(pkg, itemById, campaignById, new Date())
    await auditService.record(actor, {
      action: existing.status !== pkg.status ? 'STATUS_CHANGE' : 'UPDATE',
      entityType: 'ReliefPackage',
      entityId: pkg.id,
      summary:
        existing.status !== pkg.status
          ? `${pkg.status === 'ACTIVE' ? 'Enabled' : 'Disabled'} relief package ${pkg.code} — ${pkg.name}`
          : `Updated relief package ${pkg.code} — ${pkg.name} (${pkg.items.length} item${pkg.items.length === 1 ? '' : 's'}, estimated value updated)`,
    })
    return { pkg, row: projection.row }
  },

  async setStatus(
    actor: Actor,
    id: UUID,
    status: ReliefPackageStatus,
  ): Promise<ReliefPackageOperationResult> {
    requirePermission(actor, 'packages.manage', 'enable or disable relief packages')
    if (!RELIEF_PACKAGE_STATUSES.includes(status)) {
      throw new ServiceError('Select a valid package status.')
    }
    const { packages, itemById, campaignById } = await loadContext()
    const existing = packages.find((entry) => entry.id === id)
    if (!existing) throw new ServiceError('This relief package could not be found.')
    if (existing.status === status) {
      return { pkg: existing, row: projectPackage(existing, itemById, campaignById, new Date()).row }
    }
    if (status === 'ACTIVE') {
      const pkgId = existing.id
      const activeCampaignIds = existing.campaignIds.filter(
        (campaignId) => campaignById.get(campaignId)?.status === 'ACTIVE',
      )
      const pkg = await repositories.reliefPackages.update(pkgId, {
        status,
        updatedBy: actor.id,
        updatedByName: actor.name,
      })
      await auditService.record(actor, {
        action: 'STATUS_CHANGE',
        entityType: 'ReliefPackage',
        entityId: pkg.id,
        summary: `Enabled relief package ${pkg.code} — ${pkg.name}${activeCampaignIds.length > 0 ? ` (${activeCampaignIds.length} active campaign link${activeCampaignIds.length === 1 ? '' : 's'})` : ''}`,
      })
      return { pkg, row: projectPackage(pkg, itemById, campaignById, new Date()).row }
    }
    const pkg = await repositories.reliefPackages.update(id, {
      status,
      updatedBy: actor.id,
      updatedByName: actor.name,
    })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'ReliefPackage',
      entityId: pkg.id,
      summary: `Disabled relief package ${pkg.code} — ${pkg.name}`,
    })
    return { pkg, row: projectPackage(pkg, itemById, campaignById, new Date()).row }
  },

  /**
   * Checks whether the current usable stock can build a requested number of
   * packages. Expired, inactive and reserved quantity is never counted.
   */
  async checkAvailability(
    actor: Actor,
    id: UUID,
    requestedPackages = 1,
  ): Promise<PackageAvailabilityCheck> {
    requirePermission(actor, 'packages.view', 'check relief package availability')
    if (!Number.isInteger(requestedPackages) || requestedPackages < 1) {
      throw new ServiceError('Packages to build must be a whole number of at least 1.')
    }
    if (requestedPackages > 100_000) {
      throw new ServiceError('Packages to build cannot exceed 1,00,000.')
    }
    const detail = await reliefPackageService.getDetail(actor, id)
    const lines: PackageAvailabilityLine[] = detail.lines.map((line) => {
      const requiredQuantity = line.quantity * requestedPackages
      const sufficient = line.usableQuantity >= requiredQuantity
      return {
        inventoryItemId: line.inventoryItemId,
        name: line.name,
        sku: line.sku,
        unit: line.unit,
        requiredPerPackage: line.quantity,
        requiredQuantity,
        usableQuantity: line.usableQuantity,
        shortfall: sufficient ? 0 : requiredQuantity - line.usableQuantity,
        sufficient,
        maxBuildable: line.maxBuildable,
      }
    })
    const sufficientLines = lines.filter((line) => line.sufficient).length
    const availability: PackageAvailabilityState =
      lines.length === 0
        ? 'UNAVAILABLE'
        : sufficientLines === lines.length
          ? 'AVAILABLE'
          : sufficientLines > 0
            ? 'PARTIAL'
            : 'UNAVAILABLE'

    return {
      pkgId: detail.pkg.id,
      packageCode: detail.pkg.code,
      packageName: detail.pkg.name,
      requestedPackages,
      availability,
      buildablePackages: detail.buildablePackages,
      shortageCount: lines.length - sufficientLines,
      lines,
    }
  },

  /** Quick stock warning used before linking a package to a campaign. */
  async getCampaignLinkWarning(actor: Actor, id: UUID): Promise<string | null> {
    requirePermission(actor, 'packages.view', 'view relief packages')
    const detail = await reliefPackageService.getDetail(actor, id)
    if (detail.availability === 'AVAILABLE') return null
    const shortLines = detail.lines.filter((line) => !line.sufficient)
    if (shortLines.length === 0) return null
    const first = shortLines[0]
    return `${shortLines.length} item${shortLines.length === 1 ? '' : 's'} do not have enough usable stock for one package — ${first.name} is short by ${first.shortfall} ${first.unit ?? 'units'}.`
  },
}

export type { ReliefPackageDashboardData }
