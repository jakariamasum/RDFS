import { addMonths, format, startOfMonth } from 'date-fns'

import { DEMO_IP_ADDRESS, resolveAuditModule } from '@/lib/constants/audit'
import { campaignAcceptsDistributions, isOfficerAssignedToCampaign } from '@/lib/constants/campaigns'
import {
  CONFIRMATION_METHOD_META,
  CONFIRMATION_REFERENCE_PREFIX,
  DEFAULT_CONFIRMATION_METHOD,
  DISTRIBUTION_CODE_PREFIX,
  DISTRIBUTION_LOCATION_MAX_LENGTH,
  DISTRIBUTION_NOTES_MAX_LENGTH,
  DISTRIBUTION_REASON_MAX_LENGTH,
  DISTRIBUTION_REASON_MIN_LENGTH,
  DISTRIBUTION_RECEIPT_PREFIX,
  ENTITLEMENT_CODE_PREFIX,
  MAX_PACKAGE_COUNT,
  MAX_SCHEDULE_DAYS_AHEAD,
} from '@/lib/constants/distributions'
import {
  BENEFICIARY_STATUS_META,
  CAMPAIGN_STATUS_META,
  DISTRIBUTION_STATUS_META,
  INVENTORY_UNIT_LABELS,
} from '@/lib/constants/labels'
import { formatLocation, formatLocationShort } from '@/lib/constants/locations'
import { repositories } from '@/lib/repositories'
import {
  DISTRIBUTION_CONFIRMATION_METHODS,
  ENTITLEMENT_STATUSES,
  type Application,
  type AuditAction,
  type AuditLog,
  type Beneficiary,
  type Campaign,
  type Distribution,
  type DistributionActions,
  type DistributionCampaignBreakdown,
  type DistributionCandidateData,
  type DistributionCompleteInput,
  type DistributionCreateInput,
  type DistributionDashboardData,
  type DistributionDashboardStats,
  type DistributionDetailData,
  type DistributionEntitlement,
  type DistributionEvent,
  type DistributionEventKind,
  type DistributionFormOptions,
  type DistributionItemLine,
  type DistributionMonthlyReportRow,
  type DistributionOfficerReportRow,
  type DistributionPackageReportRow,
  type DistributionQuery,
  type DistributionReceipt,
  type DistributionReportData,
  type DistributionRow,
  type DistributionStatus,
  type DistributionStatusCount,
  type EligibleBeneficiaryListData,
  type EligibleBeneficiaryQuery,
  type EligibleBeneficiaryRow,
  type EligibilityAssessment,
  type EntitlementStatus,
  type InventoryItem,
  type InventoryTransaction,
  type InventoryTransactionType,
  type PaginatedResult,
  type ReliefPackage,
  type ReliefPackageRow,
  type UUID,
  type User,
} from '@/lib/types'
import { DISTRIBUTION_STATUSES } from '@/lib/types'
import { formatBdt, formatNumber } from '@/lib/utils/format'
import { generateId } from '@/lib/utils/id'
import type { Actor } from './audit.service'
import { fraudService } from './fraud.service'
import { dispatchNotification } from './notification.service'
import { requirePermission } from './authorization'
import { PermissionError, ServiceError } from './errors'
import { calculateAvailableQuantity, calculateUsableQuantity } from './stock-calculations'
import { notifyLowStockTransition } from './inventory.service'

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const STATUS_ORDER: Record<DistributionStatus, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  REQUIRES_REVIEW: 2,
  COMPLETED: 3,
  CANCELLED: 4,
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

function isTerminal(status: DistributionStatus): boolean {
  return status === 'COMPLETED' || status === 'CANCELLED'
}

function holdsReservation(distribution: Pick<Distribution, 'status' | 'previousStatus'>): boolean {
  return (
    distribution.status === 'CONFIRMED' ||
    (distribution.status === 'REQUIRES_REVIEW' && distribution.previousStatus === 'CONFIRMED')
  )
}

function nextSequenceCode(existingCodes: string[], prefix: string): string {
  const year = new Date().getFullYear()
  let max = 0
  for (const code of existingCodes) {
    const match = code.match(/(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `${prefix}-${year}-${String(max + 1).padStart(4, '0')}`
}

function nextTransactionCode(transactions: InventoryTransaction[]): string {
  const year = new Date().getFullYear()
  let max = 0
  for (const entry of transactions) {
    const match = entry.code.match(/(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `TXN-${year}-${String(max + 1).padStart(4, '0')}`
}

function receiptCodeFor(code: string): string {
  return code.replace(/^DST-/, `${DISTRIBUTION_RECEIPT_PREFIX}-`)
}

function validateReason(raw: string | null | undefined, label = 'Reason'): string {
  const reason = (raw ?? '').trim()
  if (reason.length < DISTRIBUTION_REASON_MIN_LENGTH) {
    throw new ServiceError(
      `Enter a ${label.toLowerCase()} of at least ${DISTRIBUTION_REASON_MIN_LENGTH} characters for this action.`,
    )
  }
  if (reason.length > DISTRIBUTION_REASON_MAX_LENGTH) {
    throw new ServiceError(`The ${label.toLowerCase()} must be ${DISTRIBUTION_REASON_MAX_LENGTH} characters or fewer.`)
  }
  return reason
}

function validateNotes(raw: string | null | undefined): string {
  const notes = (raw ?? '').trim()
  if (notes.length > DISTRIBUTION_NOTES_MAX_LENGTH) {
    throw new ServiceError(`Notes must be ${DISTRIBUTION_NOTES_MAX_LENGTH} characters or fewer.`)
  }
  return notes
}

function validateLocationLabel(raw: string): string {
  const label = (raw ?? '').trim()
  if (label.length < 3) throw new ServiceError('Enter the distribution location or distribution point (at least 3 characters).')
  if (label.length > DISTRIBUTION_LOCATION_MAX_LENGTH) {
    throw new ServiceError(`The distribution location must be ${DISTRIBUTION_LOCATION_MAX_LENGTH} characters or fewer.`)
  }
  return label
}

function validateConfirmationMethod(method: Distribution['confirmationMethod']): Distribution['confirmationMethod'] {
  if (!DISTRIBUTION_CONFIRMATION_METHODS.includes(method)) {
    throw new ServiceError('Choose a valid confirmation method.')
  }
  return method
}

function validatePackageCount(value: number | undefined): number {
  const count = value ?? 1
  if (!Number.isInteger(count) || count < 1) {
    throw new ServiceError('Number of packages must be a whole number of at least 1.')
  }
  if (count > MAX_PACKAGE_COUNT) {
    throw new ServiceError(`A single distribution can cover at most ${MAX_PACKAGE_COUNT} packages.`)
  }
  return count
}

function normalizeScheduleDate(value: string, label = 'distribution date'): string {
  const trimmed = (value ?? '').trim()
  if (!trimmed) throw new ServiceError(`Choose a ${label}.`)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T09:00:00`)
    : new Date(trimmed)
  if (Number.isNaN(date.getTime())) throw new ServiceError(`Enter a valid ${label}.`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (date.getTime() < today.getTime()) {
    throw new ServiceError(`The ${label} cannot be in the past.`)
  }
  const max = today.getTime() + MAX_SCHEDULE_DAYS_AHEAD * 86_400_000
  if (date.getTime() > max) {
    throw new ServiceError(`The ${label} cannot be more than ${MAX_SCHEDULE_DAYS_AHEAD} days ahead.`)
  }
  date.setHours(9, 0, 0, 0)
  return date.toISOString()
}

/* -------------------------------------------------------------------------- */
/*                           Reference data & scoping                         */
/* -------------------------------------------------------------------------- */

interface ReferenceData {
  campaigns: Campaign[]
  scopedCampaigns: Campaign[]
  scopeCampaignIds: Set<UUID>
  beneficiaries: Beneficiary[]
  applications: Application[]
  assessments: EligibilityAssessment[]
  packages: ReliefPackage[]
  inventory: InventoryItem[]
  users: User[]
  distributions: Distribution[]
  entitlements: DistributionEntitlement[]
  campaignById: Map<UUID, Campaign>
  beneficiaryById: Map<UUID, Beneficiary>
  packageById: Map<UUID, ReliefPackage>
  userById: Map<UUID, User>
  entitlementByKey: Map<string, DistributionEntitlement>
}

async function loadReference(actor: Actor): Promise<ReferenceData> {
  const [campaigns, beneficiaries, applications, assessments, packages, inventory, users, allDistributions, entitlements] =
    await Promise.all([
      repositories.campaigns.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.applications.findAll(),
      repositories.eligibilityAssessments.findAll(),
      repositories.reliefPackages.findAll(),
      repositories.inventory.findAll(),
      repositories.users.findAll(),
      repositories.distributions.findAll(),
      repositories.distributionEntitlements.findAll(),
    ])

  const scopedCampaigns =
    actor.role === 'FIELD_OFFICER'
      ? campaigns.filter((campaign) => isOfficerAssignedToCampaign(campaign, actor.id))
      : campaigns
  const scopeCampaignIds = new Set(scopedCampaigns.map((campaign) => campaign.id))
  const distributions =
    actor.role === 'FIELD_OFFICER'
      ? allDistributions.filter(
          (distribution) =>
            scopeCampaignIds.has(distribution.campaignId) || distribution.officerId === actor.id,
        )
      : allDistributions

  return {
    campaigns,
    scopedCampaigns,
    scopeCampaignIds,
    beneficiaries,
    applications,
    assessments,
    packages,
    inventory,
    users,
    distributions,
    entitlements,
    campaignById: new Map(campaigns.map((campaign) => [campaign.id, campaign])),
    beneficiaryById: new Map(beneficiaries.map((beneficiary) => [beneficiary.id, beneficiary])),
    packageById: new Map(packages.map((pkg) => [pkg.id, pkg])),
    userById: new Map(users.map((user) => [user.id, user])),
    entitlementByKey: new Map(entitlements.map((entitlement) => [entitlement.key, entitlement])),
  }
}

function entitlementKeyFor(campaignId: UUID, beneficiaryId: UUID): string {
  return `${campaignId}:${beneficiaryId}`
}

function beneficiaryBelongsToCampaign(
  applications: ReferenceData['applications'],
  campaignId: UUID,
  beneficiary: Beneficiary,
): boolean {
  if (beneficiary.campaignIds.includes(campaignId)) return true
  return applications.some(
    (application) => application.campaignId === campaignId && application.beneficiaryId === beneficiary.id,
  )
}

function eligibleAssessmentFor(
  assessments: EligibilityAssessment[],
  campaignId: UUID,
  beneficiaryId: UUID,
): EligibilityAssessment | null {
  return (
    assessments
      .filter(
        (assessment) =>
          assessment.campaignId === campaignId &&
          assessment.beneficiaryId === beneficiaryId &&
          assessment.result === 'ELIGIBLE',
      )
      .sort((a, b) => (a.assessedAt < b.assessedAt ? 1 : -1))[0] ?? null
  )
}

/** Checks performed before any household can receive a distribution. */
function distributionBlockers(input: {
  campaign: Campaign
  beneficiary: Beneficiary
  applications: ReferenceData['applications']
  assessment: EligibilityAssessment | null
  entitlement: DistributionEntitlement | null
  activeDistribution: Distribution | null
}): string[] {
  const { campaign, beneficiary, applications, assessment, entitlement, activeDistribution } = input
  const blockers: string[] = []

  if (campaign.status !== 'ACTIVE') {
    blockers.push(
      `Campaign is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()} — only active campaigns can distribute relief.`,
    )
  }
  if (!beneficiaryBelongsToCampaign(applications, campaign.id, beneficiary)) {
    blockers.push('Beneficiary is not enrolled in the selected campaign.')
  }
  if (beneficiary.status !== 'VERIFIED') {
    blockers.push(
      `Beneficiary is ${BENEFICIARY_STATUS_META[beneficiary.status].label.toLowerCase()} and must be verified before distribution.`,
    )
  }
  if (!assessment) {
    blockers.push('Eligibility assessment has not marked this household eligible for the campaign.')
  }
  if (activeDistribution) {
    blockers.push(
      `A previous distribution (${activeDistribution.code}, ${DISTRIBUTION_STATUS_META[activeDistribution.status].label.toLowerCase()}) already exists for this household in the campaign — duplicate distributions are prohibited.`,
    )
  } else if (entitlement && (entitlement.status === 'RESERVED' || entitlement.status === 'CONSUMED')) {
    blockers.push(
      `Entitlement ${entitlement.code} is already ${entitlement.status.toLowerCase()} for this campaign.`,
    )
  }
  return blockers
}

function activeDistributionFor(distributions: Distribution[], key: string): Distribution | null {
  return (
    distributions.find(
      (distribution) => distribution.entitlementKey === key && distribution.status !== 'CANCELLED',
    ) ?? null
  )
}

function latestDistributionFor(distributions: Distribution[], key: string): Distribution | null {
  return (
    distributions
      .filter((distribution) => distribution.entitlementKey === key)
      .sort((a, b) => (a.distributionDate < b.distributionDate ? 1 : -1))[0] ?? null
  )
}

/* -------------------------------------------------------------------------- */
/*                        Package availability projection                     */
/* -------------------------------------------------------------------------- */

function buildPackageRow(
  pkg: ReliefPackage,
  inventoryById: Map<UUID, InventoryItem>,
  campaignById: Map<UUID, Campaign>,
  now: Date,
): ReliefPackageRow {
  const lines = pkg.items.map((line) => {
    const item = inventoryById.get(line.inventoryItemId)
    const usable = item ? calculateUsableQuantity(item, now) : 0
    const sufficient = Boolean(item && item.status === 'ACTIVE' && usable >= line.quantity)
    const availableQuantity = item ? calculateAvailableQuantity(item) : 0
    return {
      inventoryItemId: line.inventoryItemId,
      sku: item?.sku ?? '—',
      name: item?.name ?? 'Removed inventory item',
      category: item?.category ?? null,
      unit: item?.unit ?? null,
      quantity: line.quantity,
      unitCostBdt: item?.unitCostBdt ?? 0,
      lineValueBdt: line.quantity * (item?.unitCostBdt ?? 0),
      onHand: item?.quantityOnHand ?? 0,
      reserved: item?.quantityReserved ?? 0,
      availableQuantity,
      usableQuantity: usable,
      maxBuildable: line.quantity > 0 ? Math.floor(usable / line.quantity) : 0,
      sufficient,
      shortfall: sufficient ? 0 : Math.max(0, line.quantity - usable),
      stockState: null,
      warehouse: item?.warehouse ?? null,
      expiryDate: item?.expiryDate ?? null,
      itemActive: item?.status === 'ACTIVE',
    }
  })
  const sufficientLines = lines.filter((line) => line.sufficient).length
  const availability: ReliefPackageRow['availability'] =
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
  const totalUnits = lines.reduce((total, line) => total + line.quantity, 0)
  const estimatedValueBdt = lines.reduce((total, line) => total + line.lineValueBdt, 0)
  const campaigns = pkg.campaignIds
    .map((campaignId) => campaignById.get(campaignId))
    .filter((campaign): campaign is Campaign => Boolean(campaign))
    .map((campaign) => ({
      id: campaign.id,
      code: campaign.code,
      title: campaign.title,
      status: campaign.status,
      startDate: campaign.startDate,
      endDate: campaign.endDate,
    }))

  return {
    pkg,
    itemCount: lines.length,
    totalUnits,
    estimatedValueBdt,
    availability,
    buildablePackages,
    shortageCount: lines.length - sufficientLines,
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
}

function resolvePackageLines(
  pkg: ReliefPackage,
  inventory: InventoryItem[],
  packageCount: number,
  now: Date,
): DistributionItemLine[] {
  if (pkg.status !== 'ACTIVE') {
    throw new ServiceError(
      `Relief package ${pkg.name} (${pkg.code}) is disabled. Enable the package before recording a distribution.`,
    )
  }
  if (!pkg.items || pkg.items.length === 0) {
    throw new ServiceError(`Relief package ${pkg.name} has no items configured.`)
  }
  const inventoryById = new Map(inventory.map((item) => [item.id, item]))
  const shortfalls: string[] = []
  const lines: DistributionItemLine[] = pkg.items.map((line) => {
    const item = inventoryById.get(line.inventoryItemId)
    if (!item) {
      throw new ServiceError(
        `An item in ${pkg.name} no longer exists in inventory. Update the relief package before distributing it.`,
      )
    }
    const required = line.quantity * packageCount
    const usable = calculateUsableQuantity(item, now)
    if (item.status !== 'ACTIVE') {
      shortfalls.push(`${item.name} is disabled`)
    } else if (usable < required) {
      shortfalls.push(
        `${item.name} needs ${formatNumber(required)} ${INVENTORY_UNIT_LABELS[item.unit]} but only ${formatNumber(usable)} usable`,
      )
    }
    return {
      inventoryItemId: item.id,
      sku: item.sku,
      name: item.name,
      category: item.category,
      unit: item.unit,
      quantityPerPackage: line.quantity,
      quantity: required,
      unitCostBdt: item.unitCostBdt,
      lineValueBdt: required * item.unitCostBdt,
      warehouse: item.warehouse,
    }
  })
  if (shortfalls.length > 0) {
    throw new ServiceError(
      `Insufficient usable inventory for ${pkg.name} × ${packageCount}: ${shortfalls.join('; ')}. Stock can never go negative — restock or choose another package.`,
    )
  }
  return lines
}

/* -------------------------------------------------------------------------- */
/*                          Transactional stock writes                        */
/* -------------------------------------------------------------------------- */

function appendStockTransaction(
  transactions: InventoryTransaction[],
  input: {
    item: InventoryItem
    type: InventoryTransactionType
    direction: 'IN' | 'OUT'
    quantity: number
    previousQuantity: number
    newQuantity: number
    reference: string
    actor: Actor
    reason: string
    createdAt: string
  },
): InventoryTransaction {
  const transaction: InventoryTransaction = {
    id: generateId(),
    code: nextTransactionCode(transactions),
    itemId: input.item.id,
    itemCode: input.item.sku,
    itemName: input.item.name,
    type: input.type,
    direction: input.direction,
    quantity: input.quantity,
    previousQuantity: input.previousQuantity,
    newQuantity: input.newQuantity,
    location: input.item.warehouse,
    destinationLocation: null,
    reference: input.reference,
    responsibleUserId: input.actor.id,
    responsibleUserName: input.actor.name,
    reason: input.reason,
    createdAt: input.createdAt,
  }
  transactions.unshift(transaction)
  return transaction
}

function reserveLinesInSnapshot(input: {
  lines: DistributionItemLine[]
  inventory: InventoryItem[]
  transactions: InventoryTransaction[]
  reference: string
  reason: string
  actor: Actor
  at: string
}): void {
  input.lines.forEach((line) => {
    const index = input.inventory.findIndex((item) => item.id === line.inventoryItemId)
    if (index < 0) {
      throw new ServiceError(`Inventory item ${line.name} (${line.sku}) could not be found.`)
    }
    const item = input.inventory[index]
    const usable = calculateUsableQuantity(item, new Date(input.at))
    if (line.quantity > usable) {
      throw new ServiceError(
        `Insufficient usable stock for ${line.name}: ${formatNumber(line.quantity)} ${INVENTORY_UNIT_LABELS[item.unit]} required but only ${formatNumber(usable)} usable. Inventory can never go negative.`,
      )
    }
    const previousAvailable = calculateAvailableQuantity(item)
    const updated: InventoryItem = {
      ...item,
      quantityReserved: item.quantityReserved + line.quantity,
      updatedAt: input.at,
    }
    input.inventory[index] = updated
    appendStockTransaction(input.transactions, {
      item: updated,
      type: 'STOCK_RESERVED',
      direction: 'OUT',
      quantity: line.quantity,
      previousQuantity: previousAvailable,
      newQuantity: previousAvailable - line.quantity,
      reference: input.reference,
      actor: input.actor,
      reason: input.reason,
      createdAt: input.at,
    })
  })
}

function releaseLinesInSnapshot(input: {
  lines: DistributionItemLine[]
  inventory: InventoryItem[]
  transactions: InventoryTransaction[]
  reference: string
  reason: string
  actor: Actor
  at: string
}): void {
  input.lines.forEach((line) => {
    const index = input.inventory.findIndex((item) => item.id === line.inventoryItemId)
    if (index < 0) {
      throw new ServiceError(`Inventory item ${line.name} (${line.sku}) could not be found.`)
    }
    const item = input.inventory[index]
    if (item.quantityReserved < line.quantity) {
      throw new ServiceError(
        `Reserved stock for ${line.name} is no longer sufficient (reserved ${formatNumber(item.quantityReserved)}, required ${formatNumber(line.quantity)}). Review the stock ledger before releasing this distribution.`,
      )
    }
    const previousAvailable = calculateAvailableQuantity(item)
    const updated: InventoryItem = {
      ...item,
      quantityReserved: item.quantityReserved - line.quantity,
      updatedAt: input.at,
    }
    input.inventory[index] = updated
    appendStockTransaction(input.transactions, {
      item: updated,
      type: 'STOCK_RELEASED',
      direction: 'IN',
      quantity: line.quantity,
      previousQuantity: previousAvailable,
      newQuantity: previousAvailable + line.quantity,
      reference: input.reference,
      actor: input.actor,
      reason: input.reason,
      createdAt: input.at,
    })
  })
}

function issueReservedLinesInSnapshot(input: {
  lines: DistributionItemLine[]
  inventory: InventoryItem[]
  transactions: InventoryTransaction[]
  reference: string
  reason: string
  actor: Actor
  at: string
}): void {
  input.lines.forEach((line) => {
    const index = input.inventory.findIndex((item) => item.id === line.inventoryItemId)
    if (index < 0) {
      throw new ServiceError(`Inventory item ${line.name} (${line.sku}) could not be found.`)
    }
    const item = input.inventory[index]
    if (item.status !== 'ACTIVE') {
      throw new ServiceError(
        `${item.name} is disabled. Reactivate the item or cancel this distribution before completing the handover.`,
      )
    }
    if (item.quantityReserved < line.quantity) {
      throw new ServiceError(
        `Reserved stock for ${line.name} is no longer sufficient (reserved ${formatNumber(item.quantityReserved)}, required ${formatNumber(line.quantity)}). Review the stock ledger before completing this distribution.`,
      )
    }
    if (item.quantityOnHand < line.quantity) {
      throw new ServiceError(
        `Stock on hand for ${line.name} is ${formatNumber(item.quantityOnHand)} but ${formatNumber(line.quantity)} must be issued. Inventory can never go negative.`,
      )
    }
    const previousAvailable = calculateAvailableQuantity(item)
    const newOnHand = item.quantityOnHand - line.quantity
    const newReserved = item.quantityReserved - line.quantity
    const updated: InventoryItem = {
      ...item,
      quantityOnHand: newOnHand,
      quantityReserved: newReserved,
      updatedAt: input.at,
    }
    input.inventory[index] = updated
    appendStockTransaction(input.transactions, {
      item: updated,
      type: 'STOCK_DISTRIBUTED',
      direction: 'OUT',
      quantity: line.quantity,
      previousQuantity: previousAvailable,
      newQuantity: Math.max(0, newOnHand - newReserved),
      reference: input.reference,
      actor: input.actor,
      reason: input.reason,
      createdAt: input.at,
    })
  })
}

function appendAuditEntry(
  logs: AuditLog[],
  actor: Actor,
  entry: { action: AuditAction; entityType: string; entityId: UUID | null; summary: string },
  at: string,
): AuditLog {
  const log: AuditLog = {
    id: generateId(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    summary: entry.summary,
    createdAt: at,
    module: resolveAuditModule(entry.entityType),
    ipAddress: DEMO_IP_ADDRESS,
    changes: [],
  }
  logs.unshift(log)
  return log
}

function buildEvent(
  kind: DistributionEventKind,
  title: string,
  description: string | null,
  actor: Actor,
  status: DistributionStatus,
  at: string,
): DistributionEvent {
  return {
    id: generateId(),
    kind,
    title,
    description,
    at,
    byId: actor.id,
    byName: actor.name,
    status,
  }
}

/* -------------------------------------------------------------------------- */
/*                             Projection helpers                             */
/* -------------------------------------------------------------------------- */

function toDistributionRow(distribution: Distribution, ref: Pick<ReferenceData, 'campaignById' | 'beneficiaryById' | 'entitlementByKey'>): DistributionRow {
  const campaign = ref.campaignById.get(distribution.campaignId) ?? null
  const beneficiary = ref.beneficiaryById.get(distribution.beneficiaryId) ?? null
  const entitlement = ref.entitlementByKey.get(distribution.entitlementKey) ?? null
  return {
    distribution,
    campaignCode: campaign?.code ?? '—',
    campaignTitle: campaign?.title ?? 'Unknown campaign',
    campaignStatus: campaign?.status ?? null,
    beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
    beneficiaryCode: beneficiary?.code ?? '—',
    beneficiaryPhone: beneficiary?.phone ?? '—',
    householdSize: beneficiary?.householdSize ?? 0,
    officerName: distribution.officerName,
    entitlementStatus: entitlement?.status ?? null,
    itemCount: distribution.items.length,
  }
}

function buildEligibleRows(ref: ReferenceData): EligibleBeneficiaryRow[] {
  const latestByKey = new Map<string, EligibilityAssessment>()
  ref.assessments.forEach((assessment) => {
    if (assessment.result !== 'ELIGIBLE') return
    if (!ref.scopeCampaignIds.has(assessment.campaignId)) return
    const beneficiary = ref.beneficiaryById.get(assessment.beneficiaryId)
    const campaign = ref.campaignById.get(assessment.campaignId)
    if (!beneficiary || !campaign) return
    if (beneficiary.status !== 'VERIFIED' || campaign.status === 'DRAFT') return
    const key = entitlementKeyFor(assessment.campaignId, assessment.beneficiaryId)
    const existing = latestByKey.get(key)
    if (!existing || existing.assessedAt < assessment.assessedAt) {
      latestByKey.set(key, assessment)
    }
  })

  const rows: EligibleBeneficiaryRow[] = []
  latestByKey.forEach((assessment, key) => {
    const campaign = ref.campaignById.get(assessment.campaignId)
    const beneficiary = ref.beneficiaryById.get(assessment.beneficiaryId)
    if (!campaign || !beneficiary) return
    const entitlement = ref.entitlementByKey.get(key) ?? null
    const related = ref.distributions.filter((distribution) => distribution.entitlementKey === key)
    const active = related.find((distribution) => distribution.status !== 'CANCELLED') ?? null
    const latest = [...related].sort((a, b) => (a.distributionDate < b.distributionDate ? 1 : -1))[0] ?? null
    const blockers: string[] = []
    if (campaign.status !== 'ACTIVE') {
      blockers.push(
        `Campaign is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()} — only active campaigns can distribute relief.`,
      )
    }
    if (active) {
      blockers.push(
        `Distribution ${active.code} (${DISTRIBUTION_STATUS_META[active.status].label.toLowerCase()}) already holds this household's entitlement.`,
      )
    } else if (entitlement && (entitlement.status === 'RESERVED' || entitlement.status === 'CONSUMED')) {
      blockers.push(`Entitlement ${entitlement.code} is already ${entitlement.status.toLowerCase()}.`)
    }
    rows.push({
      entitlementId: entitlement?.id ?? null,
      entitlementCode: entitlement?.code ?? null,
      entitlementKey: key,
      entitlementStatus: entitlement?.status ?? 'AVAILABLE',
      campaignId: campaign.id,
      campaignCode: campaign.code,
      campaignTitle: campaign.title,
      campaignStatus: campaign.status,
      beneficiaryId: beneficiary.id,
      beneficiaryCode: beneficiary.code,
      beneficiaryName: beneficiary.fullName,
      beneficiaryPhone: beneficiary.phone,
      householdSize: beneficiary.householdSize,
      locationLabel: formatLocationShort(beneficiary.location),
      assessmentId: assessment.id,
      assessmentCode: assessment.code,
      assessmentResult: assessment.result,
      assessedAt: assessment.assessedAt,
      previousDistributionId: latest?.id ?? null,
      previousDistributionCode: latest?.code ?? null,
      previousDistributionStatus: latest?.status ?? null,
      distributable: blockers.length === 0,
      blockers,
    })
  })
  return rows.sort((a, b) => a.beneficiaryName.localeCompare(b.beneficiaryName))
}

function computeDashboard(
  ref: ReferenceData,
  scopedDistributions: Distribution[],
): {
  stats: DistributionDashboardStats
  statusBreakdown: DistributionStatusCount[]
  campaignBreakdown: DistributionCampaignBreakdown[]
} {
  const eligibleRows = buildEligibleRows(ref)
  const completed = scopedDistributions.filter((distribution) => distribution.status === 'COMPLETED')
  const committed = scopedDistributions.filter(
    (distribution) =>
      distribution.status === 'PENDING' ||
      distribution.status === 'CONFIRMED' ||
      distribution.status === 'REQUIRES_REVIEW',
  )
  const reserved = scopedDistributions.filter((distribution) => holdsReservation(distribution))

  const stats: DistributionDashboardStats = {
    total: scopedDistributions.length,
    pending: scopedDistributions.filter((d) => d.status === 'PENDING').length,
    confirmed: scopedDistributions.filter((d) => d.status === 'CONFIRMED').length,
    completed: completed.length,
    cancelled: scopedDistributions.filter((d) => d.status === 'CANCELLED').length,
    requiresReview: scopedDistributions.filter((d) => d.status === 'REQUIRES_REVIEW').length,
    completedHouseholds: new Set(completed.map((d) => d.beneficiaryId)).size,
    completedValueBdt: completed.reduce((total, d) => total + d.estimatedValueBdt, 0),
    committedValueBdt: committed.reduce((total, d) => total + d.estimatedValueBdt, 0),
    reservedValueBdt: reserved.reduce((total, d) => total + d.estimatedValueBdt, 0),
    eligibleHouseholds: eligibleRows.length,
    awaitingDistribution: eligibleRows.filter((row) => row.distributable).length,
    activeCampaigns: ref.scopedCampaigns.filter((campaign) => campaign.status === 'ACTIVE').length,
  }

  const statusBreakdown: DistributionStatusCount[] = DISTRIBUTION_STATUSES.map((status) => {
    const rows = scopedDistributions.filter((distribution) => distribution.status === status)
    return {
      status,
      count: rows.length,
      valueBdt: rows.reduce((total, d) => total + d.estimatedValueBdt, 0),
    }
  })

  const campaignBreakdown: DistributionCampaignBreakdown[] = ref.scopedCampaigns
    .map((campaign) => {
      const rows = scopedDistributions.filter((distribution) => distribution.campaignId === campaign.id)
      const completedRows = rows.filter((distribution) => distribution.status === 'COMPLETED')
      return {
        campaignId: campaign.id,
        code: campaign.code,
        title: campaign.title,
        status: campaign.status,
        completed: completedRows.length,
        pending: rows.filter((d) => d.status === 'PENDING' || d.status === 'CONFIRMED').length,
        requiresReview: rows.filter((d) => d.status === 'REQUIRES_REVIEW').length,
        cancelled: rows.filter((d) => d.status === 'CANCELLED').length,
        households: new Set(completedRows.map((d) => d.beneficiaryId)).size,
        valueBdt: completedRows.reduce((total, d) => total + d.estimatedValueBdt, 0),
      }
    })
    .sort((a, b) => b.valueBdt - a.valueBdt || b.completed - a.completed || a.title.localeCompare(b.title))

  return { stats, statusBreakdown, campaignBreakdown }
}

function buildReceipt(
  distribution: Distribution,
  context: { campaign: Campaign | null; beneficiary: Beneficiary | null },
): DistributionReceipt {
  const campaign = context.campaign
  const beneficiary = context.beneficiary
  return {
    receiptCode: distribution.receiptCode,
    distributionCode: distribution.code,
    issuedAt: distribution.confirmedAt ?? distribution.createdAt,
    status: distribution.status,
    campaignCode: campaign?.code ?? '—',
    campaignTitle: campaign?.title ?? 'Unknown campaign',
    beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
    beneficiaryCode: beneficiary?.code ?? '—',
    beneficiaryPhone: beneficiary?.phone ?? '—',
    householdSize: beneficiary?.householdSize ?? 0,
    packageCode: distribution.packageCode,
    packageName: distribution.packageName,
    packageCount: distribution.packageCount,
    officerName: distribution.officerName,
    locationLabel: distribution.locationLabel,
    addressLabel: beneficiary
      ? `${formatLocation(beneficiary.location)}${beneficiary.detailedAddress ? ` · ${beneficiary.detailedAddress}` : ''}`
      : formatLocation(distribution.location),
    distributionDate: distribution.distributionDate,
    completedAt: distribution.completedAt,
    items: distribution.items.map((line) => ({
      sku: line.sku,
      name: line.name,
      unit: line.unit,
      quantityPerPackage: line.quantityPerPackage,
      quantity: line.quantity,
      unitCostBdt: line.unitCostBdt,
      lineValueBdt: line.lineValueBdt,
    })),
    totalQuantity: distribution.totalQuantity,
    estimatedValueBdt: distribution.estimatedValueBdt,
    confirmationMethod: distribution.confirmationMethod,
    confirmationReference: distribution.confirmationReference,
    entitlementKey: distribution.entitlementKey,
    notes: distribution.notes,
  }
}

function computeActions(actor: Actor, distribution: Distribution, campaign: Campaign | null): DistributionActions {
  const canManage = actor.role === 'ADMIN' || actor.role === 'FIELD_OFFICER'
  const isAssignedOfficer =
    actor.role === 'FIELD_OFFICER' &&
    (distribution.officerId === actor.id ||
      Boolean(campaign && isOfficerAssignedToCampaign(campaign, actor.id)))
  const canOperate = actor.role === 'ADMIN' || isAssignedOfficer
  return {
    canConfirm: canManage && canOperate && distribution.status === 'PENDING',
    canComplete: canManage && canOperate && distribution.status === 'CONFIRMED',
    canCancel: canManage && canOperate && !isTerminal(distribution.status),
    canFlag:
      actor.role === 'ADMIN' &&
      (distribution.status === 'PENDING' || distribution.status === 'CONFIRMED'),
    canResume: actor.role === 'ADMIN' && distribution.status === 'REQUIRES_REVIEW',
  }
}

function assertActorScope(actor: Actor, campaign: Campaign | null, action: string): void {
  if (actor.role !== 'FIELD_OFFICER') return
  if (!campaign || !isOfficerAssignedToCampaign(campaign, actor.id)) {
    throw new PermissionError(action)
  }
}

function assertOfficerAuthorized(actor: Actor, campaign: Campaign, officer: User | null): User {
  if (!officer || officer.role !== 'FIELD_OFFICER' || !officer.isActive) {
    throw new ServiceError('Select an active field officer to carry out the distribution.')
  }
  if (!campaign.assignedOfficerIds.includes(officer.id) && campaign.coordinatorId !== officer.id) {
    throw new ServiceError(
      `${officer.name} is not assigned to this campaign and is not authorised to distribute its relief.`,
    )
  }
  if (actor.role === 'FIELD_OFFICER' && actor.id !== officer.id) {
    throw new PermissionError('record a distribution for another officer')
  }
  return officer
}

async function notifyDistributionBeneficiary(
  distribution: Distribution,
  beneficiary: Beneficiary | null | undefined,
  input: { title: string; message: string; severity: 'INFO' | 'SUCCESS' | 'WARNING'; source: string },
): Promise<void> {
  if (!beneficiary?.userId) return
  await dispatchNotification({
    userId: beneficiary.userId,
    category: 'DISTRIBUTION_UPDATE',
    title: input.title,
    message: input.message,
    severity: input.severity,
    href: '/portal',
    related: {
      type: 'DISTRIBUTION',
      id: distribution.id,
      label: distribution.code,
      href: '/portal',
    },
    source: input.source,
  })
}

/* -------------------------------------------------------------------------- */
/*                                  Service                                   */
/* -------------------------------------------------------------------------- */

export const distributionService = {
  /* --------------------------------- Reads -------------------------------- */

  async getDashboard(actor: Actor): Promise<DistributionDashboardData> {
    requirePermission(actor, 'distribution.view', 'view distributions')
    const ref = await loadReference(actor)
    const scoped = ref.distributions
    const { stats, statusBreakdown, campaignBreakdown } = computeDashboard(ref, scoped)

    const pendingQueue = scoped
      .filter(
        (distribution) =>
          distribution.status === 'PENDING' ||
          distribution.status === 'CONFIRMED' ||
          distribution.status === 'REQUIRES_REVIEW',
      )
      .sort((a, b) => {
        const rank = STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
        return rank || (a.distributionDate < b.distributionDate ? -1 : a.distributionDate > b.distributionDate ? 1 : 0)
      })
      .slice(0, 8)
      .map((distribution) => toDistributionRow(distribution, ref))

    const recentCompleted = scoped
      .filter((distribution) => distribution.status === 'COMPLETED')
      .sort((a, b) => ((a.completedAt ?? '') < (b.completedAt ?? '') ? 1 : -1))
      .slice(0, 6)
      .map((distribution) => toDistributionRow(distribution, ref))

    return { stats, statusBreakdown, campaignBreakdown, pendingQueue, recentCompleted }
  },

  async getFormOptions(actor: Actor): Promise<DistributionFormOptions> {
    requirePermission(actor, 'distribution.view', 'view distributions')
    const ref = await loadReference(actor)
    const eligibleRows = buildEligibleRows(ref)
    const now = new Date()

    const campaigns = ref.scopedCampaigns
      .filter((campaign) => campaign.status !== 'CANCELLED')
      .map((campaign) => {
        const rows = eligibleRows.filter((row) => row.campaignId === campaign.id)
        return {
          id: campaign.id,
          code: campaign.code,
          title: campaign.title,
          status: campaign.status,
          eligibleCount: rows.length,
          distributableCount: rows.filter((row) => row.distributable).length,
        }
      })
      .sort((a, b) => {
        const rank = (status: Campaign['status']) =>
          status === 'ACTIVE' ? 0 : status === 'PAUSED' ? 1 : status === 'DRAFT' ? 2 : status === 'COMPLETED' ? 3 : 4
        return rank(a.status) - rank(b.status) || a.title.localeCompare(b.title)
      })

    const officers =
      actor.role === 'FIELD_OFFICER'
        ? ref.users
            .filter((user) => user.id === actor.id && user.role === 'FIELD_OFFICER' && user.isActive)
            .map((user) => ({
              id: user.id,
              name: user.name,
              email: user.email,
              designation: user.designation,
              campaignIds: ref.campaigns
                .filter((campaign) => campaign.assignedOfficerIds.includes(user.id))
                .map((campaign) => campaign.id),
            }))
        : ref.users
            .filter((user) => user.role === 'FIELD_OFFICER' && user.isActive)
            .map((user) => ({
              id: user.id,
              name: user.name,
              email: user.email,
              designation: user.designation,
              campaignIds: ref.campaigns
                .filter((campaign) => campaign.assignedOfficerIds.includes(user.id))
                .map((campaign) => campaign.id),
            }))
            .sort((a, b) => a.name.localeCompare(b.name))

    const packages = ref.packages
      .map((pkg) =>
        buildPackageRow(pkg, new Map(ref.inventory.map((item) => [item.id, item])), ref.campaignById, now),
      )
      .sort((a, b) => {
        const statusDelta = Number(b.pkg.status === 'ACTIVE') - Number(a.pkg.status === 'ACTIVE')
        return statusDelta || a.pkg.name.localeCompare(b.pkg.name)
      })

    return { campaigns, officers, packages }
  },

  async listEligibleBeneficiaries(
    actor: Actor,
    query: EligibleBeneficiaryQuery,
  ): Promise<EligibleBeneficiaryListData> {
    requirePermission(actor, 'distribution.view', 'view eligible beneficiaries')
    const ref = await loadReference(actor)
    const allRows = buildEligibleRows(ref)
    const stats = {
      eligibleHouseholds: allRows.length,
      awaitingDistribution: allRows.filter((row) => row.distributable).length,
      reserved: allRows.filter((row) => row.entitlementStatus === 'RESERVED').length,
      consumed: allRows.filter((row) => row.entitlementStatus === 'CONSUMED').length,
    }

    const search = normalize(query.search)
    let rows = [...allRows]
    if (search) {
      rows = rows.filter((row) =>
        [
          row.beneficiaryName,
          row.beneficiaryCode,
          row.beneficiaryPhone,
          row.campaignTitle,
          row.campaignCode,
          row.entitlementCode,
          row.entitlementKey,
          row.locationLabel,
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      rows = rows.filter((row) => row.campaignId === query.campaignId)
    }
    if (query.entitlementStatus && query.entitlementStatus !== 'ALL') {
      if (query.entitlementStatus === 'NOT_ISSUED') {
        rows = rows.filter((row) => row.entitlementId === null)
      } else if (ENTITLEMENT_STATUSES.includes(query.entitlementStatus)) {
        rows = rows.filter((row) => row.entitlementStatus === query.entitlementStatus)
      }
    }
    if (query.readiness === 'READY' || (query.onlyDistributable && !query.readiness)) {
      rows = rows.filter((row) => row.distributable)
    } else if (query.readiness === 'BLOCKED') {
      rows = rows.filter((row) => !row.distributable)
    }

    const sortBy = query.sortBy ?? 'beneficiaryName'
    const direction = query.sortDirection === 'desc' ? -1 : 1
    rows.sort((a, b) => {
      let delta = 0
      switch (sortBy) {
        case 'campaignTitle':
          delta =
            a.campaignTitle.localeCompare(b.campaignTitle) ||
            a.beneficiaryName.localeCompare(b.beneficiaryName)
          break
        case 'assessedAt':
          delta = a.assessedAt.localeCompare(b.assessedAt) || a.beneficiaryName.localeCompare(b.beneficiaryName)
          break
        case 'beneficiaryName':
        default:
          delta = a.beneficiaryName.localeCompare(b.beneficiaryName)
          break
      }
      return delta * direction
    })

    const paged = paginateRows(rows, query.page, query.pageSize)
    return {
      rows: paged.items,
      total: paged.total,
      page: paged.page,
      pageSize: paged.pageSize,
      totalPages: paged.totalPages,
      stats,
    }
  },

  async getCandidate(actor: Actor, campaignId: UUID, beneficiaryId: UUID): Promise<DistributionCandidateData> {
    requirePermission(actor, 'distribution.view', 'view eligible beneficiaries')
    const ref = await loadReference(actor)
    const campaign = ref.campaignById.get(campaignId)
    if (!campaign) throw new ServiceError('This campaign could not be found.')
    assertActorScope(actor, campaign, 'view this campaign')
    const beneficiary = ref.beneficiaryById.get(beneficiaryId)
    if (!beneficiary) throw new ServiceError('This beneficiary could not be found.')

    const key = entitlementKeyFor(campaignId, beneficiaryId)
    const assessment = eligibleAssessmentFor(ref.assessments, campaignId, beneficiaryId)
    const entitlement = ref.entitlementByKey.get(key) ?? null
    const active = activeDistributionFor(ref.distributions, key)
    const blockers = distributionBlockers({
      campaign,
      beneficiary,
      applications: ref.applications,
      assessment,
      entitlement,
      activeDistribution: active,
    })

    const now = new Date()
    const inventoryById = new Map(ref.inventory.map((item) => [item.id, item]))
    const packages = ref.packages
      .filter((pkg) => pkg.status === 'ACTIVE' || pkg.campaignIds.includes(campaignId))
      .map((pkg) => buildPackageRow(pkg, inventoryById, ref.campaignById, now))
      .sort((a, b) => {
        const linkedDelta =
          Number(b.pkg.campaignIds.includes(campaignId)) - Number(a.pkg.campaignIds.includes(campaignId))
        const availableDelta =
          Number(b.availability === 'AVAILABLE') - Number(a.availability === 'AVAILABLE')
        return linkedDelta || availableDelta || a.pkg.name.localeCompare(b.pkg.name)
      })

    const officers = ref.users
      .filter(
        (user) =>
          user.role === 'FIELD_OFFICER' &&
          user.isActive &&
          (user.id === campaign.coordinatorId || campaign.assignedOfficerIds.includes(user.id)) &&
          (actor.role !== 'FIELD_OFFICER' || user.id === actor.id),
      )
      .sort((a, b) => a.name.localeCompare(b.name))

    return {
      campaign,
      beneficiary,
      assessment,
      entitlement,
      previousDistributions: ref.distributions
        .filter((distribution) => distribution.entitlementKey === key)
        .sort((a, b) => (a.distributionDate < b.distributionDate ? 1 : -1)),
      packages,
      officers,
      blockers,
    }
  },

  async list(actor: Actor, query: DistributionQuery): Promise<PaginatedResult<DistributionRow>> {
    requirePermission(actor, 'distribution.view', 'view distributions')
    const ref = await loadReference(actor)
    const search = normalize(query.search)
    let rows = ref.distributions.map((distribution) => toDistributionRow(distribution, ref))

    if (search) {
      rows = rows.filter((row) =>
        [
          row.distribution.code,
          row.distribution.receiptCode,
          row.distribution.packageName,
          row.distribution.packageCode,
          row.distribution.officerName,
          row.distribution.locationLabel,
          row.campaignCode,
          row.campaignTitle,
          row.beneficiaryName,
          row.beneficiaryCode,
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((row) => row.distribution.status === query.status)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      rows = rows.filter((row) => row.distribution.campaignId === query.campaignId)
    }
    if (query.packageId && query.packageId !== 'ALL') {
      rows = rows.filter((row) => row.distribution.packageId === query.packageId)
    }
    if (query.officerId && query.officerId !== 'ALL') {
      rows = rows.filter((row) => row.distribution.officerId === query.officerId)
    }
    if (query.from) {
      const fromMs = new Date(query.from).getTime()
      if (!Number.isNaN(fromMs)) rows = rows.filter((row) => new Date(row.distribution.distributionDate).getTime() >= fromMs)
    }
    if (query.to) {
      const toMs = new Date(query.to).getTime()
      if (!Number.isNaN(toMs)) rows = rows.filter((row) => new Date(row.distribution.distributionDate).getTime() <= toMs + 86_399_999)
    }

    const sortBy = query.sortBy ?? 'distributionDate'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows.sort((a, b) => {
      switch (sortBy) {
        case 'code':
          return a.distribution.code.localeCompare(b.distribution.code) * direction
        case 'estimatedValueBdt':
          return (a.distribution.estimatedValueBdt - b.distribution.estimatedValueBdt) * direction
        case 'createdAt':
          return a.distribution.createdAt.localeCompare(b.distribution.createdAt) * direction
        case 'status':
          return (STATUS_ORDER[a.distribution.status] - STATUS_ORDER[b.distribution.status]) * direction
        case 'distributionDate':
        default:
          return a.distribution.distributionDate.localeCompare(b.distribution.distributionDate) * direction
      }
    })

    return paginateRows(rows, query.page, query.pageSize)
  },

  async getDetail(actor: Actor, id: UUID): Promise<DistributionDetailData> {
    requirePermission(actor, 'distribution.view', 'view distributions')
    const [distribution, campaigns, allBeneficiaries, packages, users, entitlements, transactions] =
      await Promise.all([
        repositories.distributions.findById(id),
        repositories.campaigns.findAll(),
        repositories.beneficiaries.findAll(),
        repositories.reliefPackages.findAll(),
        repositories.users.findAll(),
        repositories.distributionEntitlements.findAll(),
        repositories.inventoryTransactions.findAll(),
      ])
    if (!distribution) throw new ServiceError('This distribution record could not be found.')
    const campaign = campaigns.find((item) => item.id === distribution.campaignId) ?? null
    assertActorScope(actor, campaign, 'view this distribution')
    const beneficiary = allBeneficiaries.find((item) => item.id === distribution.beneficiaryId) ?? null
    const pkg = packages.find((item) => item.id === distribution.packageId) ?? null
    const officer = users.find((item) => item.id === distribution.officerId) ?? null
    const entitlement = entitlements.find((item) => item.key === distribution.entitlementKey) ?? null
    const stockTransactions = transactions
      .filter((entry) => entry.reference === distribution.code)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

    return {
      distribution,
      campaign,
      beneficiary,
      package: pkg,
      officer,
      entitlement,
      stockTransactions,
      receipt: buildReceipt(distribution, { campaign, beneficiary }),
      actions: computeActions(actor, distribution, campaign),
    }
  },

  async getReceipt(actor: Actor, id: UUID): Promise<DistributionReceipt> {
    const detail = await distributionService.getDetail(actor, id)
    return detail.receipt
  },

  async getReports(actor: Actor): Promise<DistributionReportData> {
    requirePermission(actor, 'distribution.view', 'view distribution reports')
    const ref = await loadReference(actor)
    const scoped = ref.distributions
    const { stats, statusBreakdown, campaignBreakdown } = computeDashboard(ref, scoped)

    const packageMap = new Map<UUID, DistributionPackageReportRow>()
    scoped.forEach((distribution) => {
      const current = packageMap.get(distribution.packageId) ?? {
        packageId: distribution.packageId,
        code: distribution.packageCode,
        name: distribution.packageName,
        completed: 0,
        pending: 0,
        cancelled: 0,
        quantity: 0,
        valueBdt: 0,
      }
      if (distribution.status === 'COMPLETED') {
        current.completed += 1
        current.quantity += distribution.totalQuantity
        current.valueBdt += distribution.estimatedValueBdt
      } else if (
        distribution.status === 'PENDING' ||
        distribution.status === 'CONFIRMED' ||
        distribution.status === 'REQUIRES_REVIEW'
      ) {
        current.pending += 1
      } else if (distribution.status === 'CANCELLED') {
        current.cancelled += 1
      }
      packageMap.set(distribution.packageId, current)
    })
    const packageRows = Array.from(packageMap.values()).sort(
      (a, b) => b.valueBdt - a.valueBdt || b.completed - a.completed || a.name.localeCompare(b.name),
    )

    const officerMap = new Map<UUID, { row: DistributionOfficerReportRow; households: Set<UUID> }>()
    scoped.forEach((distribution) => {
      const existing = officerMap.get(distribution.officerId) ?? {
        row: {
          officerId: distribution.officerId,
          name: distribution.officerName,
          completed: 0,
          pending: 0,
          households: 0,
          valueBdt: 0,
        },
        households: new Set<UUID>(),
      }
      if (distribution.status === 'COMPLETED') {
        existing.row.completed += 1
        existing.row.valueBdt += distribution.estimatedValueBdt
        existing.households.add(distribution.beneficiaryId)
      } else if (
        distribution.status === 'PENDING' ||
        distribution.status === 'CONFIRMED' ||
        distribution.status === 'REQUIRES_REVIEW'
      ) {
        existing.row.pending += 1
      }
      officerMap.set(distribution.officerId, existing)
    })
    const officerRows = Array.from(officerMap.values())
      .map(({ row, households }) => ({ ...row, households: households.size }))
      .sort((a, b) => b.completed - a.completed || b.valueBdt - a.valueBdt || a.name.localeCompare(b.name))

    const completed = scoped.filter((distribution) => distribution.status === 'COMPLETED' && distribution.completedAt)
    const currentMonth = startOfMonth(new Date())
    const months = Array.from({ length: 6 }, (_, index) => addMonths(currentMonth, index - 5))
    const monthlyRows: DistributionMonthlyReportRow[] = months.map((month) => {
      const startMs = startOfMonth(month).getTime()
      const endMs = startOfMonth(addMonths(month, 1)).getTime()
      const rows = completed.filter((distribution) => {
        const time = new Date(distribution.completedAt as string).getTime()
        return time >= startMs && time < endMs
      })
      return {
        month: format(month, 'yyyy-MM'),
        label: format(month, 'MMM yy'),
        completed: rows.length,
        valueBdt: rows.reduce((total, distribution) => total + distribution.estimatedValueBdt, 0),
      }
    })

    const cancellations = scoped
      .filter((distribution) => distribution.status === 'CANCELLED')
      .sort((a, b) => ((a.cancelledAt ?? a.updatedAt) < (b.cancelledAt ?? b.updatedAt) ? 1 : -1))
      .slice(0, 20)
    const reviewQueue = scoped
      .filter((distribution) => distribution.status === 'REQUIRES_REVIEW')
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))

    return {
      generatedAt: new Date().toISOString(),
      totals: stats,
      statusRows: statusBreakdown,
      campaignRows: campaignBreakdown,
      packageRows,
      officerRows,
      monthlyRows,
      cancellations,
      reviewQueue,
    }
  },

  /* -------------------------------- Mutations ------------------------------ */

  /**
   * Records a distribution. Confirmed distributions reserve stock, hold the
   * household entitlement, generate a receipt and write audit records in one
   * simulated all-or-nothing transaction. `saveAsPending` stores a draft that
   * reserves nothing until it is confirmed.
   */
  async createDistribution(actor: Actor, input: DistributionCreateInput): Promise<Distribution> {
    requirePermission(actor, 'distribution.manage', 'record distributions')
    const packageCount = validatePackageCount(input.packageCount)
    const notes = validateNotes(input.notes)
    const confirmationMethod = validateConfirmationMethod(input.confirmationMethod ?? DEFAULT_CONFIRMATION_METHOD)
    const locationLabel = validateLocationLabel(input.locationLabel)
    const distributionDate = normalizeScheduleDate(input.distributionDate)
    const saveAsPending = Boolean(input.saveAsPending)

    const ref = await loadReference(actor)
    const campaign = ref.campaignById.get(input.campaignId)
    if (!campaign) throw new ServiceError('The selected campaign could not be found.')
    assertActorScope(actor, campaign, 'record a distribution for this campaign')
    if (!campaignAcceptsDistributions(campaign.status)) {
      throw new ServiceError(
        `"${campaign.title}" is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()}. Completed and cancelled campaigns cannot receive new distributions.`,
      )
    }
    const beneficiary = ref.beneficiaryById.get(input.beneficiaryId)
    if (!beneficiary) throw new ServiceError('The selected beneficiary could not be found.')
    const officer = assertOfficerAuthorized(actor, campaign, ref.userById.get(input.officerId) ?? null)
    const pkg = ref.packageById.get(input.packageId)
    if (!pkg) throw new ServiceError('The selected relief package could not be found.')

    const key = entitlementKeyFor(campaign.id, beneficiary.id)
    const assessment = eligibleAssessmentFor(ref.assessments, campaign.id, beneficiary.id)
    const entitlementBefore = ref.entitlementByKey.get(key) ?? null
    const activeBefore = activeDistributionFor(ref.distributions, key)
    const blockers = distributionBlockers({
      campaign,
      beneficiary,
      applications: ref.applications,
      assessment,
      entitlement: entitlementBefore,
      activeDistribution: activeBefore,
    })
    if (blockers.length > 0) throw new ServiceError(blockers[0])

    return repositories.distributions.runTransaction<Distribution>((snapshot) => {
      const { distributions, entitlements, inventory, inventoryTransactions, auditLogs } = snapshot
      const at = new Date().toISOString()

      // Re-verify the duplicate guard and active campaign inside the transaction.
      if (campaign.status !== 'ACTIVE') {
        throw new ServiceError(
          `Campaign is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()} — only active campaigns can distribute relief.`,
        )
      }
      const prohibited = distributions.find(
        (distribution) => distribution.entitlementKey === key && distribution.status !== 'CANCELLED',
      )
      if (prohibited) {
        throw new ServiceError(
          `Distribution ${prohibited.code} (${DISTRIBUTION_STATUS_META[prohibited.status].label.toLowerCase()}) already exists for this household in the campaign. Duplicate distributions are prohibited — cancel or resolve the open record first.`,
        )
      }
      if (beneficiary.status !== 'VERIFIED') {
        throw new ServiceError('Beneficiary must be verified before a distribution can be recorded.')
      }
      if (!assessment) {
        throw new ServiceError('This household is not eligible for the campaign. Run the eligibility assessment first.')
      }

      const code = nextSequenceCode(
        distributions.map((distribution) => distribution.code),
        DISTRIBUTION_CODE_PREFIX,
      )
      const lines = resolvePackageLines(pkg, inventory, packageCount, new Date(at))
      const totalQuantity = lines.reduce((total, line) => total + line.quantity, 0)
      const estimatedValueBdt = lines.reduce((total, line) => total + line.lineValueBdt, 0)

      let entitlement = entitlements.find((entry) => entry.key === key)
      if (!entitlement) {
        entitlement = {
          id: generateId(),
          code: nextSequenceCode(
            entitlements.map((entry) => entry.code),
            ENTITLEMENT_CODE_PREFIX,
          ),
          key,
          campaignId: campaign.id,
          beneficiaryId: beneficiary.id,
          status: 'AVAILABLE',
          distributionId: null,
          distributionCode: null,
          packageId: null,
          issuedAt: at,
          updatedAt: at,
          reservedAt: null,
          consumedAt: null,
          releasedAt: null,
          releaseReason: null,
        }
        entitlements.push(entitlement)
      } else if (entitlement.status === 'RESERVED' || entitlement.status === 'CONSUMED') {
        throw new ServiceError(
          `Entitlement ${entitlement.code} is already ${entitlement.status.toLowerCase()} for this campaign.`,
        )
      }

      const history: DistributionEvent[] = [
        buildEvent(
          'CREATED',
          saveAsPending ? 'Distribution saved as pending' : 'Distribution prepared',
          `${pkg.name} × ${packageCount} prepared for ${beneficiary.fullName}.`,
          actor,
          'PENDING',
          at,
        ),
      ]

      if (saveAsPending) {
        entitlement.status = 'RESERVED'
        entitlement.distributionId = null
        entitlement.distributionCode = null
        entitlement.packageId = pkg.id
        entitlement.reservedAt = at
        entitlement.releasedAt = null
        entitlement.releaseReason = null
        entitlement.updatedAt = at
      } else {
        reserveLinesInSnapshot({
          lines,
          inventory,
          transactions: inventoryTransactions,
          reference: code,
          reason: `Reserved for distribution ${code} — ${pkg.name} for ${beneficiary.fullName}`,
          actor,
          at,
        })
        entitlement.status = 'RESERVED'
        entitlement.packageId = pkg.id
        entitlement.reservedAt = at
        entitlement.releasedAt = null
        entitlement.releaseReason = null
        entitlement.updatedAt = at
        history.push(
          buildEvent(
            'CONFIRMED',
            'Distribution confirmed and stock reserved',
            `${lines.length} item line${lines.length === 1 ? '' : 's'} worth ${formatBdt(estimatedValueBdt)} reserved. ${CONFIRMATION_METHOD_META[confirmationMethod].label}${CONFIRMATION_METHOD_META[confirmationMethod].simulated ? ' (simulated)' : ''} selected for handover confirmation.`,
            actor,
            'CONFIRMED',
            at,
          ),
        )
      }

      const record: Distribution = {
        id: generateId(),
        code,
        entitlementKey: key,
        campaignId: campaign.id,
        beneficiaryId: beneficiary.id,
        packageId: pkg.id,
        packageCode: pkg.code,
        packageName: pkg.name,
        packageCount,
        officerId: officer.id,
        officerName: officer.name,
        distributionDate,
        location: { ...beneficiary.location },
        locationLabel,
        items: lines,
        totalQuantity,
        estimatedValueBdt,
        confirmationMethod,
        confirmationReference: null,
        status: saveAsPending ? 'PENDING' : 'CONFIRMED',
        notes,
        receiptCode: receiptCodeFor(code),
        reason: null,
        previousStatus: null,
        createdAt: at,
        createdById: actor.id,
        createdByName: actor.name,
        confirmedAt: saveAsPending ? null : at,
        completedAt: null,
        cancelledAt: null,
        updatedAt: at,
        history,
      }

      if (!saveAsPending) {
        entitlement.distributionId = record.id
        entitlement.distributionCode = record.code
      }

      distributions.unshift(record)
      appendAuditEntry(
        auditLogs,
        actor,
        {
          action: 'CREATE',
          entityType: 'Distribution',
          entityId: record.id,
          summary: saveAsPending
            ? `Saved distribution ${code} as pending — ${pkg.name} × ${packageCount} for ${beneficiary.fullName} (${campaign.title})`
            : `Confirmed distribution ${code} — ${pkg.name} × ${packageCount} for ${beneficiary.fullName} (${campaign.title}); reserved ${lines.length} item line${lines.length === 1 ? '' : 's'} worth ${formatBdt(estimatedValueBdt)}`,
        },
        at,
      )

      return {
        distributions,
        entitlements,
        inventory,
        inventoryTransactions,
        auditLogs,
        result: record,
      }
    })
  },

  /** Confirms a pending distribution: reserves stock, holds entitlement and issues the receipt. */
  async confirmDistribution(actor: Actor, id: UUID): Promise<Distribution> {
    requirePermission(actor, 'distribution.manage', 'confirm distributions')
    const ref = await loadReference(actor)
    const existing = ref.distributions.find((distribution) => distribution.id === id)
    if (!existing) throw new ServiceError('This distribution record could not be found.')
    const campaign = ref.campaignById.get(existing.campaignId) ?? null
    assertActorScope(actor, campaign, 'confirm this distribution')
    if (existing.status !== 'PENDING') {
      throw new ServiceError(
        `Only pending distributions can be confirmed — this record is ${DISTRIBUTION_STATUS_META[existing.status].label.toLowerCase()}.`,
      )
    }
    if (!campaign || campaign.status !== 'ACTIVE') {
      throw new ServiceError('The campaign is not active. Only active campaigns can confirm distributions.')
    }
    const pkg = ref.packageById.get(existing.packageId)
    if (!pkg) throw new ServiceError('The relief package on this distribution no longer exists.')

    const confirmed = await repositories.distributions.runTransaction<Distribution>((snapshot) => {
      const { distributions, entitlements, inventory, inventoryTransactions, auditLogs } = snapshot
      const at = new Date().toISOString()
      const index = distributions.findIndex((distribution) => distribution.id === id)
      if (index < 0) throw new ServiceError('This distribution record could not be found.')
      const current = distributions[index]
      if (current.status !== 'PENDING') {
        throw new ServiceError('This distribution is no longer pending and cannot be confirmed.')
      }
      if (!campaignAcceptsDistributions(campaign.status) || campaign.status !== 'ACTIVE') {
        throw new ServiceError('The campaign is no longer active; this distribution cannot be confirmed.')
      }
      const entitlement = entitlements.find((entry) => entry.key === current.entitlementKey)
      if (entitlement && entitlement.status !== 'RESERVED' && entitlement.status !== 'AVAILABLE') {
        throw new ServiceError(`Entitlement ${entitlement.code} is ${entitlement.status.toLowerCase()} and cannot be reserved again.`)
      }
      const lines = resolvePackageLines(pkg, inventory, current.packageCount, new Date(at))
      const totalQuantity = lines.reduce((total, line) => total + line.quantity, 0)
      const estimatedValueBdt = lines.reduce((total, line) => total + line.lineValueBdt, 0)

      reserveLinesInSnapshot({
        lines,
        inventory,
        transactions: inventoryTransactions,
        reference: current.code,
        reason: `Reserved for distribution ${current.code} — ${pkg.name} for ${ref.beneficiaryById.get(current.beneficiaryId)?.fullName ?? 'household'}`,
        actor,
        at,
      })

      const history: DistributionEvent[] = [
        ...current.history,
        buildEvent(
          'CONFIRMED',
          'Distribution confirmed and stock reserved',
          `${lines.length} item line${lines.length === 1 ? '' : 's'} worth ${formatBdt(estimatedValueBdt)} reserved. Handover scheduled for ${current.distributionDate.slice(0, 10)}.`,
          actor,
          'CONFIRMED',
          at,
        ),
      ]

      const updated: Distribution = {
        ...current,
        items: lines,
        totalQuantity,
        estimatedValueBdt,
        status: 'CONFIRMED',
        confirmedAt: at,
        updatedAt: at,
        history,
      }
      distributions[index] = updated

      if (entitlement) {
        entitlement.status = 'RESERVED'
        entitlement.distributionId = updated.id
        entitlement.distributionCode = updated.code
        entitlement.packageId = updated.packageId
        entitlement.reservedAt = at
        entitlement.releasedAt = null
        entitlement.releaseReason = null
        entitlement.updatedAt = at
      }

      appendAuditEntry(
        auditLogs,
        actor,
        {
          action: 'STATUS_CHANGE',
          entityType: 'Distribution',
          entityId: updated.id,
          summary: `Confirmed distribution ${updated.code} and reserved ${lines.length} item line${lines.length === 1 ? '' : 's'} for ${updated.packageName} (${formatBdt(estimatedValueBdt)})`,
        },
        at,
      )

      return {
        distributions,
        entitlements,
        inventory,
        inventoryTransactions,
        auditLogs,
        result: updated,
      }
    })

    await notifyDistributionBeneficiary(confirmed, ref.beneficiaryById.get(confirmed.beneficiaryId), {
      title: `Distribution ${confirmed.code} confirmed`,
      message: `${confirmed.packageName} is confirmed for handover at ${confirmed.locationLabel} on ${confirmed.distributionDate.slice(0, 10)}. Bring your national ID card.`,
      severity: 'INFO',
      source: 'distribution:confirmed',
    })

    return confirmed
  },

  /** Completes the handover: deducts reserved stock, consumes the entitlement and finalises the receipt. */
  async completeDistribution(
    actor: Actor,
    id: UUID,
    input: DistributionCompleteInput = {},
  ): Promise<Distribution> {
    requirePermission(actor, 'distribution.manage', 'complete distributions')
    const ref = await loadReference(actor)
    const existing = ref.distributions.find((distribution) => distribution.id === id)
    if (!existing) throw new ServiceError('This distribution record could not be found.')
    const campaign = ref.campaignById.get(existing.campaignId) ?? null
    assertActorScope(actor, campaign, 'complete this distribution')
    if (existing.status !== 'CONFIRMED') {
      throw new ServiceError(
        `Only confirmed distributions can be completed — this record is ${DISTRIBUTION_STATUS_META[existing.status].label.toLowerCase()}.`,
      )
    }
    const method = validateConfirmationMethod(input.confirmationMethod ?? existing.confirmationMethod)
    const notes = input.notes === undefined ? existing.notes : validateNotes(input.notes)
    const receivedByName = (input.receivedByName ?? '').trim()
    if (receivedByName.length > 80) throw new ServiceError('Recipient name must be 80 characters or fewer.')
    const reference = (input.confirmationReference ?? '').trim()
    if (reference.length > 60) throw new ServiceError('Confirmation reference must be 60 characters or fewer.')

    const beneficiary = ref.beneficiaryById.get(existing.beneficiaryId) ?? null

    const completed = await repositories.distributions.runTransaction<Distribution>((snapshot) => {
      const { distributions, entitlements, inventory, inventoryTransactions, auditLogs } = snapshot
      const at = new Date().toISOString()
      const index = distributions.findIndex((distribution) => distribution.id === id)
      if (index < 0) throw new ServiceError('This distribution record could not be found.')
      const current = distributions[index]
      if (current.status !== 'CONFIRMED') {
        throw new ServiceError('This distribution is no longer confirmed and cannot be completed.')
      }

      issueReservedLinesInSnapshot({
        lines: current.items,
        inventory,
        transactions: inventoryTransactions,
        reference: current.code,
        reason: `Issued to ${beneficiary?.fullName ?? 'household'} for distribution ${current.code} (${current.packageName})`,
        actor,
        at,
      })

      const methodMeta = CONFIRMATION_METHOD_META[method]
      const confirmationReference =
        reference ||
        `${CONFIRMATION_REFERENCE_PREFIX[method]}-${new Date().getFullYear()}-${current.code.split('-').pop() ?? '0001'}`

      const history: DistributionEvent[] = [
        ...current.history,
        buildEvent(
          'COMPLETED',
          'Relief package handed over',
          `Receipt ${current.receiptCode} issued${receivedByName ? ` to ${receivedByName}` : ''} using ${methodMeta.label.toLowerCase()}${methodMeta.simulated ? ' (simulated)' : ''}.`,
          actor,
          'COMPLETED',
          at,
        ),
      ]

      const updated: Distribution = {
        ...current,
        status: 'COMPLETED',
        completedAt: at,
        confirmationMethod: method,
        confirmationReference,
        notes,
        updatedAt: at,
        history,
      }
      distributions[index] = updated

      const entitlement = entitlements.find((entry) => entry.key === current.entitlementKey)
      if (entitlement) {
        entitlement.status = 'CONSUMED'
        entitlement.consumedAt = at
        entitlement.distributionId = updated.id
        entitlement.distributionCode = updated.code
        entitlement.updatedAt = at
      }

      appendAuditEntry(
        auditLogs,
        actor,
        {
          action: 'STATUS_CHANGE',
          entityType: 'Distribution',
          entityId: updated.id,
          summary: `Completed distribution ${updated.code} — ${updated.packageName} handed over to ${beneficiary?.fullName ?? 'household'}; ${updated.items.length} item line${updated.items.length === 1 ? '' : 's'} issued from reserved stock (${formatBdt(updated.estimatedValueBdt)})`,
        },
        at,
      )

      return {
        distributions,
        entitlements,
        inventory,
        inventoryTransactions,
        auditLogs,
        result: updated,
      }
    })

    await notifyDistributionBeneficiary(completed, beneficiary, {
      title: `Relief package ${completed.code} delivered`,
      message: `${completed.packageName} was handed over to your household. Receipt ${completed.receiptCode} is available in your portal.`,
      severity: 'SUCCESS',
      source: 'distribution:completed',
    })

    const affectedItemIds = [...new Set(completed.items.map((line) => line.inventoryItemId))]
    await Promise.all(affectedItemIds.map(async (itemId) => {
      const previousItem = ref.inventory.find((item) => item.id === itemId)
      const updatedItem = await repositories.inventory.findById(itemId)
      if (previousItem && updatedItem) {
        await notifyLowStockTransition(
          calculateAvailableQuantity(previousItem),
          calculateAvailableQuantity(updatedItem),
          updatedItem,
          actor,
        )
      }
    }))
    await fraudService.evaluateBusinessEvent()

    return completed
  },

  /** Cancels an open distribution. Reserved stock is released and a reason is mandatory. */
  async cancelDistribution(actor: Actor, id: UUID, rawReason: string): Promise<Distribution> {
    requirePermission(actor, 'distribution.manage', 'cancel distributions')
    const reason = validateReason(rawReason, 'cancellation reason')
    const ref = await loadReference(actor)
    const existing = ref.distributions.find((distribution) => distribution.id === id)
    if (!existing) throw new ServiceError('This distribution record could not be found.')
    const campaign = ref.campaignById.get(existing.campaignId) ?? null
    assertActorScope(actor, campaign, 'cancel this distribution')
    if (isTerminal(existing.status)) {
      throw new ServiceError(
        `This distribution is already ${DISTRIBUTION_STATUS_META[existing.status].label.toLowerCase()} and is kept as a historical record.`,
      )
    }

    const cancelled = await repositories.distributions.runTransaction<Distribution>((snapshot) => {
      const { distributions, entitlements, inventory, inventoryTransactions, auditLogs } = snapshot
      const at = new Date().toISOString()
      const index = distributions.findIndex((distribution) => distribution.id === id)
      if (index < 0) throw new ServiceError('This distribution record could not be found.')
      const current = distributions[index]
      if (isTerminal(current.status)) {
        throw new ServiceError('This distribution is already closed and cannot be cancelled.')
      }
      const wasReserved = holdsReservation(current)
      if (wasReserved) {
        releaseLinesInSnapshot({
          lines: current.items,
          inventory,
          transactions: inventoryTransactions,
          reference: current.code,
          reason: `Reservation released — distribution ${current.code} cancelled: ${reason}`,
          actor,
          at,
        })
      }

      const history: DistributionEvent[] = [
        ...current.history,
        buildEvent(
          'CANCELLED',
          'Distribution cancelled',
          reason,
          actor,
          'CANCELLED',
          at,
        ),
      ]

      const updated: Distribution = {
        ...current,
        status: 'CANCELLED',
        cancelledAt: at,
        reason,
        previousStatus: current.status,
        updatedAt: at,
        history,
      }
      distributions[index] = updated

      const entitlement = entitlements.find((entry) => entry.key === current.entitlementKey)
      if (entitlement) {
        entitlement.status = 'AVAILABLE'
        entitlement.distributionId = null
        entitlement.distributionCode = null
        entitlement.packageId = null
        entitlement.releasedAt = at
        entitlement.releaseReason = reason
        entitlement.updatedAt = at
      }

      appendAuditEntry(
        auditLogs,
        actor,
        {
          action: 'STATUS_CHANGE',
          entityType: 'Distribution',
          entityId: updated.id,
          summary: `Cancelled distribution ${updated.code} — ${reason}${wasReserved ? '; reserved stock released back to available' : ''}`,
        },
        at,
      )

      return {
        distributions,
        entitlements,
        inventory,
        inventoryTransactions,
        auditLogs,
        result: updated,
      }
    })

    await notifyDistributionBeneficiary(cancelled, ref.beneficiaryById.get(cancelled.beneficiaryId), {
      title: `Distribution ${cancelled.code} cancelled`,
      message: `Your scheduled distribution was cancelled. Reason: ${cancelled.reason ?? 'not recorded'}. The relief desk will share a new schedule if the package is re-issued.`,
      severity: 'WARNING',
      source: 'distribution:cancelled',
    })

    return cancelled
  },

  /** Flags an open distribution for administrator review. Stock stays reserved until resolved. */
  async flagForReview(actor: Actor, id: UUID, rawReason: string): Promise<Distribution> {
    requirePermission(actor, 'distribution.review', 'flag distributions for review')
    const reason = validateReason(rawReason, 'review reason')
    const existing = await repositories.distributions.findById(id)
    if (!existing) throw new ServiceError('This distribution record could not be found.')
    if (existing.status !== 'PENDING' && existing.status !== 'CONFIRMED') {
      throw new ServiceError(
        'Only pending or confirmed distributions can be flagged for review.',
      )
    }

    return repositories.distributions.runTransaction<Distribution>((snapshot) => {
      const { distributions, entitlements, inventory, inventoryTransactions, auditLogs } = snapshot
      const at = new Date().toISOString()
      const index = distributions.findIndex((distribution) => distribution.id === id)
      if (index < 0) throw new ServiceError('This distribution record could not be found.')
      const current = distributions[index]
      if (current.status !== 'PENDING' && current.status !== 'CONFIRMED') {
        throw new ServiceError('This distribution can no longer be flagged for review.')
      }

      const history: DistributionEvent[] = [
        ...current.history,
        buildEvent('FLAGGED', 'Flagged for review', reason, actor, 'REQUIRES_REVIEW', at),
      ]
      const updated: Distribution = {
        ...current,
        status: 'REQUIRES_REVIEW',
        previousStatus: current.status,
        reason,
        updatedAt: at,
        history,
      }
      distributions[index] = updated

      appendAuditEntry(
        auditLogs,
        actor,
        {
          action: 'STATUS_CHANGE',
          entityType: 'Distribution',
          entityId: updated.id,
          summary: `Flagged distribution ${updated.code} for review — ${reason}`,
        },
        at,
      )

      return {
        distributions,
        entitlements,
        inventory,
        inventoryTransactions,
        auditLogs,
        result: updated,
      }
    })
  },

  /** Returns a distribution flagged for review to its previous status with a recorded reason. */
  async resumeFromReview(actor: Actor, id: UUID, rawReason: string): Promise<Distribution> {
    requirePermission(actor, 'distribution.review', 'return distributions to the workflow')
    const reason = validateReason(rawReason, 'correction reason')
    const existing = await repositories.distributions.findById(id)
    if (!existing) throw new ServiceError('This distribution record could not be found.')
    if (existing.status !== 'REQUIRES_REVIEW') {
      throw new ServiceError('Only distributions awaiting review can be returned to the workflow.')
    }

    return repositories.distributions.runTransaction<Distribution>((snapshot) => {
      const { distributions, entitlements, inventory, inventoryTransactions, auditLogs } = snapshot
      const at = new Date().toISOString()
      const index = distributions.findIndex((distribution) => distribution.id === id)
      if (index < 0) throw new ServiceError('This distribution record could not be found.')
      const current = distributions[index]
      if (current.status !== 'REQUIRES_REVIEW') {
        throw new ServiceError('This distribution is no longer awaiting review.')
      }
      const target: DistributionStatus = current.previousStatus === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING'
      const history: DistributionEvent[] = [
        ...current.history,
        buildEvent(
          'RETURNED',
          target === 'CONFIRMED' ? 'Returned to confirmed' : 'Returned to pending',
          reason,
          actor,
          target,
          at,
        ),
      ]
      const updated: Distribution = {
        ...current,
        status: target,
        previousStatus: null,
        reason: null,
        updatedAt: at,
        history,
      }
      distributions[index] = updated

      appendAuditEntry(
        auditLogs,
        actor,
        {
          action: 'STATUS_CHANGE',
          entityType: 'Distribution',
          entityId: updated.id,
          summary: `Returned distribution ${updated.code} to ${DISTRIBUTION_STATUS_META[target].label.toLowerCase()} — ${reason}`,
        },
        at,
      )

      return {
        distributions,
        entitlements,
        inventory,
        inventoryTransactions,
        auditLogs,
        result: updated,
      }
    })
  },

  /**
   * Cancels every open distribution for a campaign (used when the campaign is
   * cancelled), releasing reserved stock and entitlements in one transaction.
   */
  async cancelOpenForCampaign(campaignId: UUID, actor: Actor, rawReason: string): Promise<Distribution[]> {
    requirePermission(actor, 'distribution.manage', 'cancel distributions for a campaign')
    const reason = validateReason(rawReason, 'cancellation reason')
    return repositories.distributions.runTransaction<Distribution[]>((snapshot) => {
      const { distributions, entitlements, inventory, inventoryTransactions, auditLogs } = snapshot
      const at = new Date().toISOString()
      const cancelled: Distribution[] = []

      distributions.forEach((current, index) => {
        if (current.campaignId !== campaignId || isTerminal(current.status)) return
        const wasReserved = holdsReservation(current)
        if (wasReserved) {
          releaseLinesInSnapshot({
            lines: current.items,
            inventory,
            transactions: inventoryTransactions,
            reference: current.code,
            reason: `Reservation released — campaign cancelled: ${reason}`,
            actor,
            at,
          })
        }
        const history: DistributionEvent[] = [
          ...current.history,
          buildEvent('CANCELLED', 'Distribution cancelled', `Campaign cancelled — ${reason}`, actor, 'CANCELLED', at),
        ]
        const updated: Distribution = {
          ...current,
          status: 'CANCELLED',
          cancelledAt: at,
          reason: `Campaign cancelled — ${reason}`,
          previousStatus: current.status,
          updatedAt: at,
          history,
        }
        distributions[index] = updated
        const entitlement = entitlements.find((entry) => entry.key === current.entitlementKey)
        if (entitlement) {
          entitlement.status = 'AVAILABLE'
          entitlement.distributionId = null
          entitlement.distributionCode = null
          entitlement.packageId = null
          entitlement.releasedAt = at
          entitlement.releaseReason = `Campaign cancelled — ${reason}`
          entitlement.updatedAt = at
        }
        cancelled.push(updated)
        appendAuditEntry(
          auditLogs,
          actor,
          {
            action: 'STATUS_CHANGE',
            entityType: 'Distribution',
            entityId: updated.id,
            summary: `Cancelled distribution ${updated.code} because the campaign was cancelled — ${reason}${wasReserved ? '; reserved stock released' : ''}`,
          },
          at,
        )
      })

      return {
        distributions,
        entitlements,
        inventory,
        inventoryTransactions,
        auditLogs,
        result: cancelled,
      }
    })
  },
}
