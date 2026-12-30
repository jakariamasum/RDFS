import {
  INVENTORY_CATEGORIES,
  INVENTORY_ITEM_STATUSES,
  INVENTORY_UNITS,
} from '@/lib/types'
import type {
  InventoryCategory,
  InventoryCreateInput,
  InventoryDashboardData,
  InventoryItem,
  InventoryItemDetailData,
  InventoryItemRow,
  InventoryItemStatus,
  InventoryQuery,
  InventoryStockState,
  InventoryTransaction,
  InventoryTransactionListData,
  InventoryTransactionQuery,
  InventoryTransactionType,
  InventoryUnit,
  InventoryUpdateInput,
  PaginatedResult,
  StockAdjustmentInput,
  StockOperationResult,
  StockReceiveInput,
  StockReservationInput,
  StockTransferInput,
  StockTransferResult,
  UUID,
} from '@/lib/types'
import {
  INVENTORY_CATEGORY_PREFIX,
  INVENTORY_LOCATIONS,
  MAX_STOCK_QUANTITY,
  STOCK_REASON_MAX_LENGTH,
  STOCK_REFERENCE_PREFIX,
  locationCode,
} from '@/lib/constants/inventory'
import { repositories } from '@/lib/repositories'
import { generateId } from '@/lib/utils/id'
import { auditService, type Actor } from './audit.service'
import { fraudService } from './fraud.service'
import { dispatchNotificationToUsers } from './notification.service'
import { requirePermission } from './authorization'
import { ServiceError } from './errors'
import {
  buildInventoryItemRow,
  calculateAvailableQuantity,
  calculateUsableQuantity,
  isLowStock,
} from './stock-calculations'

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const DAY = 86_400_000

function nowIso(): string {
  return new Date().toISOString()
}

export async function notifyLowStockTransition(
  previousAvailable: number,
  availableAfter: number,
  item: InventoryItem,
  actor: Actor,
): Promise<void> {
  if (
    previousAvailable <= item.reorderLevel ||
    availableAfter > item.reorderLevel ||
    item.status !== 'ACTIVE'
  ) {
    return
  }

  const administrators = (await repositories.users.findAll())
    .filter((user) => user.isActive && user.role === 'ADMIN')
    .map((user) => user.id)

  if (administrators.length === 0) return

  await dispatchNotificationToUsers(administrators, {
    category: 'SYSTEM',
    title: `${item.name} reached its reorder level`,
    message: `${item.sku} now has ${availableAfter} ${item.unit} available (reorder level: ${item.reorderLevel}). The stock change was recorded by ${actor.name}.`,
    severity: 'WARNING',
    href: `/inventory/${item.id}`,
    related: { type: 'INVENTORY', id: item.id, label: item.name, href: `/inventory/${item.id}` },
    source: `inventory:low-stock:${item.id}:${item.updatedAt}`,
  })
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

function validateQuantity(value: number, label: string, options: { allowZero?: boolean } = {}): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    throw new ServiceError(`${label} must be a whole number.`)
  }
  if (options.allowZero ? value < 0 : value <= 0) {
    throw new ServiceError(
      options.allowZero ? `${label} cannot be negative.` : `${label} must be greater than zero.`,
    )
  }
  if (value > MAX_STOCK_QUANTITY) {
    throw new ServiceError(`${label} cannot exceed ${MAX_STOCK_QUANTITY.toLocaleString('en-IN')}.`)
  }
  return value
}

function validateReason(raw: string): string {
  const reason = raw.trim()
  if (reason.length < 3) {
    throw new ServiceError('Enter a reason of at least 3 characters for this stock movement.')
  }
  if (reason.length > STOCK_REASON_MAX_LENGTH) {
    throw new ServiceError(`Reason must be ${STOCK_REASON_MAX_LENGTH} characters or fewer.`)
  }
  return reason
}

function validateName(raw: string): string {
  const name = raw.trim()
  if (name.length < 2) throw new ServiceError('Enter an item name of at least 2 characters.')
  if (name.length > 80) throw new ServiceError('Item name must be 80 characters or fewer.')
  return name
}

function validateDescription(raw: string): string {
  const description = (raw ?? '').trim()
  if (description.length > 300) {
    throw new ServiceError('Description must be 300 characters or fewer.')
  }
  return description
}

function validateUnitCost(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new ServiceError('Unit cost must be greater than zero.')
  }
  if (value > 10_000_000) {
    throw new ServiceError('Unit cost must be Tk 1,00,00,000 or less.')
  }
  return Math.round(value * 100) / 100
}

function validateReorderLevel(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) {
    throw new ServiceError('Minimum stock must be a whole number of zero or more.')
  }
  if (value > MAX_STOCK_QUANTITY) {
    throw new ServiceError('Minimum stock level is too large.')
  }
  return value
}

function normalizeExpiryDate(value: string | null | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  const candidate = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00.000Z` : trimmed
  const parsed = new Date(candidate)
  if (Number.isNaN(parsed.getTime())) {
    throw new ServiceError('Enter a valid expiry date.')
  }
  return parsed.toISOString()
}

function validateLocation(location: string, label = 'Storage location'): string {
  const value = location.trim()
  if (!value) throw new ServiceError(`Select a ${label.toLowerCase()}.`)
  if (!INVENTORY_LOCATIONS.includes(value as (typeof INVENTORY_LOCATIONS)[number])) {
    throw new ServiceError(`Choose a valid ${label.toLowerCase()}.`)
  }
  return value
}

function validateSku(raw: string): string {
  const sku = raw.trim().toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(sku)) {
    throw new ServiceError(
      'Item code must be 2–24 characters using letters, numbers and hyphens (for example FD-RICE-50).',
    )
  }
  return sku
}

function buildAutoSku(category: InventoryCategory, name: string, items: InventoryItem[]): string {
  const prefix = INVENTORY_CATEGORY_PREFIX[category]
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase())
    .filter(Boolean)
    .join('-')
  const root = initials ? `${prefix}-${initials}` : `${prefix}-ITEM`
  const taken = new Set(items.map((item) => item.sku.toUpperCase()))
  let candidate = root
  let counter = 1
  while (taken.has(candidate)) {
    counter += 1
    candidate = `${root}-${counter}`
  }
  return candidate
}

function buildLocationSku(
  source: InventoryItem,
  destinationLocation: string,
  items: InventoryItem[],
): string {
  const root = `${source.productKey}-${locationCode(destinationLocation)}`.toUpperCase()
  const taken = new Set(items.map((item) => item.sku.toUpperCase()))
  let candidate = root
  let counter = 1
  while (taken.has(candidate)) {
    counter += 1
    candidate = `${root}-${counter}`
  }
  return candidate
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

function resolveReference(
  raw: string | null | undefined,
  prefix: string,
  transactions: InventoryTransaction[],
): string {
  const trimmed = (raw ?? '').trim()
  if (trimmed) {
    if (trimmed.length > 60) throw new ServiceError('Reference must be 60 characters or fewer.')
    return trimmed
  }
  const sequence = nextTransactionCode(transactions).split('-').pop() ?? '0001'
  return `${prefix}-${new Date().getFullYear()}-${sequence}`
}

function createTransaction(
  transactions: InventoryTransaction[],
  input: {
    item: InventoryItem
    type: InventoryTransactionType
    direction: 'IN' | 'OUT'
    quantity: number
    previousQuantity: number
    newQuantity: number
    location: string
    destinationLocation?: string | null
    reference: string
    actor: Actor
    reason: string
    createdAt?: string
  },
): InventoryTransaction {
  const code = nextTransactionCode(transactions)
  const transaction: InventoryTransaction = {
    id: generateId(),
    code,
    itemId: input.item.id,
    itemCode: input.item.sku,
    itemName: input.item.name,
    type: input.type,
    direction: input.direction,
    quantity: input.quantity,
    previousQuantity: input.previousQuantity,
    newQuantity: input.newQuantity,
    location: input.location,
    destinationLocation: input.destinationLocation ?? null,
    reference: input.reference,
    responsibleUserId: input.actor.id,
    responsibleUserName: input.actor.name,
    reason: input.reason,
    createdAt: input.createdAt ?? nowIso(),
  }
  transactions.unshift(transaction)
  return transaction
}

function updateItemInList(items: InventoryItem[], updated: InventoryItem): InventoryItem[] {
  return items.map((item) => (item.id === updated.id ? updated : item))
}

function compareRows(
  a: InventoryItemRow,
  b: InventoryItemRow,
  sortBy: NonNullable<InventoryQuery['sortBy']>,
): number {
  switch (sortBy) {
    case 'category':
      return a.item.category.localeCompare(b.item.category) || a.item.name.localeCompare(b.item.name)
    case 'availableQuantity':
      return a.availableQuantity - b.availableQuantity
    case 'stockValueBdt':
      return a.stockValueBdt - b.stockValueBdt
    case 'expiryDate': {
      if (!a.item.expiryDate && !b.item.expiryDate) return a.item.name.localeCompare(b.item.name)
      if (!a.item.expiryDate) return 1
      if (!b.item.expiryDate) return -1
      return a.item.expiryDate.localeCompare(b.item.expiryDate)
    }
    case 'updatedAt':
      return a.item.updatedAt.localeCompare(b.item.updatedAt)
    case 'name':
    default:
      return a.item.name.localeCompare(b.item.name)
  }
}

function validateCategory(value: InventoryCategory): InventoryCategory {
  if (!INVENTORY_CATEGORIES.includes(value)) throw new ServiceError('Select a valid category.')
  return value
}

function validateUnit(value: InventoryUnit): InventoryUnit {
  if (!INVENTORY_UNITS.includes(value)) throw new ServiceError('Select a valid unit of measure.')
  return value
}

function validateStatus(value: InventoryItemStatus): InventoryItemStatus {
  if (!INVENTORY_ITEM_STATUSES.includes(value)) throw new ServiceError('Select a valid item status.')
  return value
}

/* -------------------------------------------------------------------------- */
/*                                  Service                                   */
/* -------------------------------------------------------------------------- */

export interface CreateItemResult {
  item: InventoryItem
  transaction: InventoryTransaction | null
}

export const inventoryService = {
  /* --------------------------------- Reads -------------------------------- */

  async getDashboard(actor: Actor): Promise<InventoryDashboardData> {
    requirePermission(actor, 'inventory.view', 'view inventory')
    const [items, transactions, packages] = await Promise.all([
      repositories.inventory.findAll(),
      repositories.inventoryTransactions.findAll(),
      repositories.reliefPackages.findAll(),
    ])

    const now = new Date()
    const rows = items.map((item) => buildInventoryItemRow(item, now))
    const activeRows = rows.filter((row) => row.item.status === 'ACTIVE')

    const stats = {
      totalItems: items.length,
      activeItems: activeRows.length,
      totalOnHand: items.reduce((total, item) => total + item.quantityOnHand, 0),
      totalReserved: items.reduce((total, item) => total + item.quantityReserved, 0),
      totalAvailable: rows.reduce((total, row) => total + row.availableQuantity, 0),
      totalValueBdt: rows.reduce((total, row) => total + row.stockValueBdt, 0),
      lowStockItems: rows.filter((row) => row.stockState === 'LOW_STOCK').length,
      outOfStockItems: rows.filter((row) => row.stockState === 'OUT_OF_STOCK').length,
      expiringSoonItems: rows.filter(
        (row) => row.isExpiringSoon && !row.isExpired && row.item.quantityOnHand > 0,
      ).length,
      expiredItems: rows.filter((row) => row.isExpired && row.item.quantityOnHand > 0).length,
      locationCount: new Set(activeRows.map((row) => row.item.warehouse)).size,
      transactionsLast30Days: transactions.filter((entry) => {
        const delta = now.getTime() - new Date(entry.createdAt).getTime()
        return delta >= 0 && delta <= 30 * DAY
      }).length,
      packageCount: packages.length,
    }

    const categories = INVENTORY_CATEGORIES.map((category) => {
      const categoryItems = items.filter((item) => item.category === category)
      const categoryRows = rows.filter((row) => row.item.category === category)
      return {
        category,
        itemCount: categoryItems.length,
        quantityOnHand: categoryItems.reduce((total, item) => total + item.quantityOnHand, 0),
        availableQuantity: categoryRows.reduce((total, row) => total + row.availableQuantity, 0),
        reservedQuantity: categoryItems.reduce((total, item) => total + item.quantityReserved, 0),
        valueBdt: categoryRows.reduce((total, row) => total + row.stockValueBdt, 0),
        lowStockCount: categoryRows.filter(
          (row) => row.stockState === 'LOW_STOCK' || row.stockState === 'OUT_OF_STOCK',
        ).length,
      }
    })
      .filter((entry) => entry.itemCount > 0)
      .sort((a, b) => b.valueBdt - a.valueBdt)

    const locationMap = new Map<
      string,
      { location: string; itemCount: number; availableQuantity: number; valueBdt: number; lowStockCount: number }
    >()
    rows.forEach((row) => {
      const entry = locationMap.get(row.item.warehouse) ?? {
        location: row.item.warehouse,
        itemCount: 0,
        availableQuantity: 0,
        valueBdt: 0,
        lowStockCount: 0,
      }
      entry.itemCount += 1
      entry.availableQuantity += row.availableQuantity
      entry.valueBdt += row.stockValueBdt
      if (row.stockState === 'LOW_STOCK' || row.stockState === 'OUT_OF_STOCK') entry.lowStockCount += 1
      locationMap.set(row.item.warehouse, entry)
    })
    const locations = Array.from(locationMap.values()).sort((a, b) => b.valueBdt - a.valueBdt)

    const lowStock = rows
      .filter((row) => row.stockState === 'LOW_STOCK' || row.stockState === 'OUT_OF_STOCK')
      .sort((a, b) => {
        const ratioA = a.availableQuantity / Math.max(1, a.item.reorderLevel)
        const ratioB = b.availableQuantity / Math.max(1, b.item.reorderLevel)
        return ratioA - ratioB
      })
      .slice(0, 8)

    const expiring = rows
      .filter((row) => (row.isExpired || row.isExpiringSoon) && row.item.quantityOnHand > 0)
      .sort((a, b) => (a.expiryDays ?? Number.MAX_SAFE_INTEGER) - (b.expiryDays ?? Number.MAX_SAFE_INTEGER))
      .slice(0, 8)

    const recentTransactions = [...transactions]
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 8)

    return {
      stats,
      categories,
      locations,
      lowStock,
      expiring,
      recentTransactions,
    }
  },

  async listItems(actor: Actor, query: InventoryQuery): Promise<PaginatedResult<InventoryItemRow>> {
    requirePermission(actor, 'inventory.view', 'view inventory')
    const items = await repositories.inventory.findAll()
    const search = normalize(query.search)
    const now = new Date()

    let rows = items.map((item) => buildInventoryItemRow(item, now))

    if (search) {
      rows = rows.filter((row) =>
        [row.item.name, row.item.sku, row.item.productKey, row.item.description, row.item.warehouse]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.category && query.category !== 'ALL') {
      rows = rows.filter((row) => row.item.category === query.category)
    }
    if (query.location && query.location !== 'ALL') {
      rows = rows.filter((row) => row.item.warehouse === query.location)
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((row) => row.stockState === (query.status as InventoryStockState))
    }
    if (query.expiry && query.expiry !== 'ALL') {
      rows = rows.filter((row) => {
        if (query.expiry === 'EXPIRED') return row.isExpired
        if (query.expiry === 'EXPIRING_SOON') return row.isExpiringSoon && !row.isExpired
        return !row.isExpired && !row.isExpiringSoon
      })
    }
    if (query.lowStockOnly) {
      rows = rows.filter((row) => row.stockState === 'LOW_STOCK' || row.stockState === 'OUT_OF_STOCK')
    }

    const sortBy = query.sortBy ?? 'name'
    const direction = query.sortDirection === 'desc' ? -1 : 1
    rows.sort((a, b) => compareRows(a, b, sortBy) * direction)

    return paginateRows(rows, query.page, query.pageSize)
  },

  async getItem(actor: Actor, id: UUID): Promise<InventoryItemDetailData> {
    requirePermission(actor, 'inventory.view', 'view inventory')
    const [items, transactions, packages] = await Promise.all([
      repositories.inventory.findAll(),
      repositories.inventoryTransactions.findByItemId(id),
      repositories.reliefPackages.findAll(),
    ])
    const item = items.find((entry) => entry.id === id)
    if (!item) throw new ServiceError('This inventory item could not be found.')

    const now = new Date()
    const usedInPackages = packages
      .filter((pkg) => pkg.items.some((line) => line.inventoryItemId === id))
      .map((pkg) => {
        const line = pkg.items.find((entry) => entry.inventoryItemId === id)
        return {
          packageId: pkg.id,
          packageCode: pkg.code,
          packageName: pkg.name,
          quantity: line?.quantity ?? 0,
          packageStatus: pkg.status,
          requiredForOne: line?.quantity ?? 0,
        }
      })
      .sort((a, b) => a.packageName.localeCompare(b.packageName))

    const otherLocations = items
      .filter((entry) => entry.productKey === item.productKey && entry.id !== item.id)
      .map((entry) => {
        const row = buildInventoryItemRow(entry, now)
        return {
          itemId: entry.id,
          sku: entry.sku,
          warehouse: entry.warehouse,
          availableQuantity: row.availableQuantity,
          quantityOnHand: entry.quantityOnHand,
        }
      })

    return {
      row: buildInventoryItemRow(item, now),
      transactions: [...transactions].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
      usedInPackages,
      otherLocations,
    }
  },

  async listTransactions(
    actor: Actor,
    query: InventoryTransactionQuery,
  ): Promise<InventoryTransactionListData> {
    requirePermission(actor, 'inventory.view', 'view inventory')
    const [transactions, items] = await Promise.all([
      repositories.inventoryTransactions.findAll(),
      repositories.inventory.findAll(),
    ])
    const search = normalize(query.search)

    let rows = [...transactions]
    if (search) {
      rows = rows.filter((entry) =>
        [
          entry.code,
          entry.reference,
          entry.itemCode,
          entry.itemName,
          entry.reason,
          entry.responsibleUserName,
          entry.location,
          entry.destinationLocation,
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.type && query.type !== 'ALL') {
      rows = rows.filter((entry) => entry.type === query.type)
    }
    if (query.itemId) {
      rows = rows.filter((entry) => entry.itemId === query.itemId)
    }
    if (query.location && query.location !== 'ALL') {
      rows = rows.filter(
        (entry) => entry.location === query.location || entry.destinationLocation === query.location,
      )
    }
    if (query.direction && query.direction !== 'ALL') {
      rows = rows.filter((entry) => entry.direction === query.direction)
    }

    const itemCost = new Map(items.map((item) => [item.id, item.unitCostBdt]))
    const stats = {
      total: rows.length,
      received: rows.filter((entry) => entry.type === 'STOCK_RECEIVED').length,
      adjusted: rows.filter((entry) => entry.type === 'STOCK_ADJUSTMENT').length,
      transferred: rows.filter((entry) => entry.type === 'STOCK_TRANSFER').length,
      reserved: rows.filter((entry) => entry.type === 'STOCK_RESERVED').length,
      released: rows.filter((entry) => entry.type === 'STOCK_RELEASED').length,
      distributed: rows.filter((entry) => entry.type === 'STOCK_DISTRIBUTED').length,
      receivedValueBdt: rows
        .filter((entry) => entry.type === 'STOCK_RECEIVED')
        .reduce((total, entry) => total + entry.quantity * (itemCost.get(entry.itemId) ?? 0), 0),
      distributedValueBdt: rows
        .filter((entry) => entry.type === 'STOCK_DISTRIBUTED')
        .reduce((total, entry) => total + entry.quantity * (itemCost.get(entry.itemId) ?? 0), 0),
    }

    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0) * direction)

    const page = paginateRows(rows, query.page, query.pageSize)
    return { ...page, stats }
  },

  /* ------------------------------- Item master ----------------------------- */

  async createItem(actor: Actor, input: InventoryCreateInput): Promise<CreateItemResult> {
    requirePermission(actor, 'inventory.manage', 'add inventory items')

    const name = validateName(input.name)
    const category = validateCategory(input.category)
    const unit = validateUnit(input.unit)
    const description = validateDescription(input.description)
    const initialQuantity = validateQuantity(input.initialQuantity, 'Opening quantity', {
      allowZero: true,
    })
    const reorderLevel = validateReorderLevel(input.reorderLevel)
    const warehouse = validateLocation(input.warehouse)
    const unitCostBdt = validateUnitCost(input.unitCostBdt)
    const expiryDate = normalizeExpiryDate(input.expiryDate)
    const status = validateStatus(input.status)
    const reason = 'Opening stock recorded when the item was created'

    return repositories.inventory.runStockOperation<CreateItemResult>((snapshot) => {
      const { items, transactions } = snapshot
      const requestedSku = input.sku?.trim() ? validateSku(input.sku) : null
      if (
        requestedSku &&
        items.some((item) => item.sku.toUpperCase() === requestedSku.toUpperCase())
      ) {
        throw new ServiceError(`Item code ${requestedSku} is already used by another item.`)
      }
      const sku = requestedSku ?? buildAutoSku(category, name, items)
      const now = nowIso()
      const newItem: InventoryItem = {
        id: generateId(),
        sku,
        productKey: sku,
        name,
        category,
        description,
        unit,
        quantityOnHand: initialQuantity,
        quantityReserved: 0,
        reorderLevel,
        warehouse,
        unitCostBdt,
        expiryDate,
        status,
        updatedAt: now,
      }
      const nextItems = [newItem, ...items]

      if (initialQuantity === 0) {
        return {
          items: nextItems,
          transactions,
          result: { item: newItem, transaction: null },
        }
      }

      const reference = resolveReference(input.reference, STOCK_REFERENCE_PREFIX.STOCK_RECEIVED, transactions)
      const transaction = createTransaction(transactions, {
        item: newItem,
        type: 'STOCK_RECEIVED',
        direction: 'IN',
        quantity: initialQuantity,
        previousQuantity: 0,
        newQuantity: initialQuantity,
        location: warehouse,
        reference,
        actor,
        reason,
        createdAt: now,
      })
      return {
        items: nextItems,
        transactions,
        result: { item: newItem, transaction },
      }
    }).then(async (result) => {
      await auditService.record(actor, {
        action: 'CREATE',
        entityType: 'InventoryItem',
        entityId: result.item.id,
        summary:
          result.transaction === null
            ? `Created inventory item ${result.item.name} (${result.item.sku}) at ${result.item.warehouse} with no opening stock`
            : `Created inventory item ${result.item.name} (${result.item.sku}) and received ${result.item.quantityOnHand} ${result.item.unit} into ${result.item.warehouse}`,
      })
      return result
    })
  },

  async updateItem(actor: Actor, id: UUID, input: InventoryUpdateInput): Promise<InventoryItem> {
    requirePermission(actor, 'inventory.manage', 'edit inventory items')
    const existing = await repositories.inventory.findById(id)
    if (!existing) throw new ServiceError('This inventory item could not be found.')

    const name = validateName(input.name)
    const category = validateCategory(input.category)
    const unit = validateUnit(input.unit)
    const description = validateDescription(input.description)
    const reorderLevel = validateReorderLevel(input.reorderLevel)
    const warehouse = validateLocation(input.warehouse)
    const unitCostBdt = validateUnitCost(input.unitCostBdt)
    const expiryDate = normalizeExpiryDate(input.expiryDate)
    const status = validateStatus(input.status)

    if (warehouse !== existing.warehouse && existing.quantityOnHand > 0) {
      throw new ServiceError(
        'This item still has stock on hand. Use "Transfer stock" to move quantity to another storage location.',
      )
    }
    if (status === 'INACTIVE' && existing.quantityReserved > 0) {
      throw new ServiceError(
        'Release the reserved quantity before disabling this item so scheduled distributions are not left without stock.',
      )
    }
    if (unit !== existing.unit) {
      const used = await repositories.reliefPackages.findAll()
      if (used.some((pkg) => pkg.items.some((line) => line.inventoryItemId === id))) {
        throw new ServiceError(
          'The unit of measure cannot change while this item is used in relief packages. Remove it from those packages first.',
        )
      }
    }

    const updated = await repositories.inventory.update(id, {
      name,
      category,
      description,
      unit,
      reorderLevel,
      warehouse,
      unitCostBdt,
      expiryDate,
      status,
    })

    await auditService.record(actor, {
      action: status !== existing.status ? 'STATUS_CHANGE' : 'UPDATE',
      entityType: 'InventoryItem',
      entityId: updated.id,
      summary:
        status !== existing.status
          ? `${status === 'INACTIVE' ? 'Disabled' : 'Reactivated'} inventory item ${updated.name} (${updated.sku})`
          : `Updated inventory item ${updated.name} (${updated.sku})`,
    })

    return updated
  },

  /* ---------------------------- Stock movements ---------------------------- */

  async receiveStock(actor: Actor, itemId: UUID, input: StockReceiveInput): Promise<StockOperationResult> {
    requirePermission(actor, 'inventory.adjust', 'receive stock')
    const quantity = validateQuantity(input.quantity, 'Received quantity')
    const reason = validateReason(input.reason)
    const expiryDate =
      input.expiryDate !== undefined ? normalizeExpiryDate(input.expiryDate) : undefined
    const unitCostBdt =
      input.unitCostBdt !== undefined && input.unitCostBdt !== null
        ? validateUnitCost(input.unitCostBdt)
        : undefined

    return repositories.inventory
      .runStockOperation((snapshot) => {
        const { items, transactions } = snapshot
        const existing = items.find((item) => item.id === itemId)
        if (!existing) throw new ServiceError('This inventory item could not be found.')
        if (existing.status !== 'ACTIVE') {
          throw new ServiceError('Reactivate this item before receiving stock into it.')
        }
        const previousAvailable = calculateAvailableQuantity(existing)
        const newOnHand = existing.quantityOnHand + quantity
        const newAvailable = newOnHand - existing.quantityReserved
        const updated: InventoryItem = {
          ...existing,
          quantityOnHand: newOnHand,
          expiryDate: expiryDate === undefined ? existing.expiryDate : expiryDate,
          unitCostBdt: unitCostBdt === undefined ? existing.unitCostBdt : unitCostBdt,
          updatedAt: nowIso(),
        }
        const reference = resolveReference(input.reference, STOCK_REFERENCE_PREFIX.STOCK_RECEIVED, transactions)
        const transaction = createTransaction(transactions, {
          item: updated,
          type: 'STOCK_RECEIVED',
          direction: 'IN',
          quantity,
          previousQuantity: previousAvailable,
          newQuantity: newAvailable,
          location: updated.warehouse,
          reference,
          actor,
          reason,
          createdAt: updated.updatedAt,
        })
        return {
          items: updateItemInList(items, updated),
          transactions,
          result: { item: updated, transaction },
        }
      })
      .then(async (result) => {
        await auditService.record(actor, {
          action: 'UPDATE',
          entityType: 'InventoryItem',
          entityId: result.item.id,
          summary: `Received ${result.transaction.quantity} ${result.item.unit} of ${result.item.name} (${result.item.sku}) into ${result.item.warehouse} — ${result.transaction.reason}`,
        })
        await fraudService.evaluateBusinessEvent()
        return result
      })
  },

  async adjustStock(actor: Actor, itemId: UUID, input: StockAdjustmentInput): Promise<StockOperationResult> {
    requirePermission(actor, 'inventory.adjust', 'record stock adjustments')
    if (!['INCREASE', 'DECREASE', 'SET'].includes(input.mode)) {
      throw new ServiceError('Select a valid adjustment type.')
    }
    const quantity = validateQuantity(
      input.quantity,
      input.mode === 'SET' ? 'New stock on hand' : 'Adjustment quantity',
      { allowZero: input.mode === 'SET' },
    )
    const reason = validateReason(input.reason)

    return repositories.inventory
      .runStockOperation((snapshot) => {
        const { items, transactions } = snapshot
        const existing = items.find((item) => item.id === itemId)
        if (!existing) throw new ServiceError('This inventory item could not be found.')

        const previousAvailable = calculateAvailableQuantity(existing)
        let newOnHand: number
        let delta: number

        if (input.mode === 'INCREASE') {
          delta = quantity
          newOnHand = existing.quantityOnHand + quantity
        } else if (input.mode === 'DECREASE') {
          if (quantity > previousAvailable) {
            throw new ServiceError(
              `Insufficient available stock. Only ${previousAvailable} ${existing.unit} of ${existing.name} is available — reserved stock cannot be reduced.`,
            )
          }
          delta = -quantity
          newOnHand = existing.quantityOnHand - quantity
        } else {
          if (quantity < existing.quantityReserved) {
            throw new ServiceError(
              `Stock on hand cannot be set below the reserved quantity (${existing.quantityReserved} ${existing.unit}). Release the reservation first.`,
            )
          }
          delta = quantity - existing.quantityOnHand
          newOnHand = quantity
        }

        if (delta === 0) {
          throw new ServiceError('The new quantity matches the current stock on hand — no adjustment is needed.')
        }

        const newAvailable = newOnHand - existing.quantityReserved
        const updated: InventoryItem = {
          ...existing,
          quantityOnHand: newOnHand,
          updatedAt: nowIso(),
        }
        const reference = resolveReference(input.reference, STOCK_REFERENCE_PREFIX.STOCK_ADJUSTMENT, transactions)
        const transaction = createTransaction(transactions, {
          item: updated,
          type: 'STOCK_ADJUSTMENT',
          direction: delta > 0 ? 'IN' : 'OUT',
          quantity: Math.abs(delta),
          previousQuantity: previousAvailable,
          newQuantity: newAvailable,
          location: updated.warehouse,
          reference,
          actor,
          reason,
          createdAt: updated.updatedAt,
        })
        return {
          items: updateItemInList(items, updated),
          transactions,
          result: { item: updated, transaction },
        }
      })
      .then(async (result) => {
        await auditService.record(actor, {
          action: 'UPDATE',
          entityType: 'InventoryItem',
          entityId: result.item.id,
          summary: `Adjusted stock for ${result.item.name} (${result.item.sku}) from ${result.transaction.previousQuantity} to ${result.transaction.newQuantity} ${result.item.unit} — ${result.transaction.reason}`,
        })
        await notifyLowStockTransition(
          result.transaction.previousQuantity,
          result.transaction.newQuantity,
          result.item,
          actor,
        )
        await fraudService.evaluateBusinessEvent()
        return result
      })
  },

  async transferStock(actor: Actor, itemId: UUID, input: StockTransferInput): Promise<StockTransferResult> {
    requirePermission(actor, 'inventory.transfer', 'transfer stock between locations')
    const destinationLocation = validateLocation(input.destinationLocation, 'Destination location')
    const quantity = validateQuantity(input.quantity, 'Transfer quantity')
    const reason = validateReason(input.reason)

    return repositories.inventory
      .runStockOperation((snapshot) => {
        const { items, transactions } = snapshot
        const source = items.find((item) => item.id === itemId)
        if (!source) throw new ServiceError('This inventory item could not be found.')
        if (source.warehouse === destinationLocation) {
          throw new ServiceError('Choose a destination different from the current storage location.')
        }
        const sourceAvailable = calculateAvailableQuantity(source)
        if (quantity > sourceAvailable) {
          throw new ServiceError(
            `Insufficient available stock. Only ${sourceAvailable} ${source.unit} of ${source.name} can be transferred from ${source.warehouse}.`,
          )
        }

        const now = nowIso()
        const reference = resolveReference(input.reference, STOCK_REFERENCE_PREFIX.STOCK_TRANSFER, transactions)
        const updatedSource: InventoryItem = {
          ...source,
          quantityOnHand: source.quantityOnHand - quantity,
          updatedAt: now,
        }

        const existingDestination = items.find(
          (item) =>
            item.productKey === source.productKey &&
            item.warehouse === destinationLocation &&
            item.id !== source.id,
        )
        let updatedDestination: InventoryItem
        let destinationPreviousAvailable: number
        let nextItems: InventoryItem[]

        if (existingDestination) {
          destinationPreviousAvailable = calculateAvailableQuantity(existingDestination)
          updatedDestination = {
            ...existingDestination,
            quantityOnHand: existingDestination.quantityOnHand + quantity,
            updatedAt: now,
          }
          nextItems = updateItemInList(items, updatedSource).map((item) =>
            item.id === updatedDestination.id ? updatedDestination : item,
          )
        } else {
          destinationPreviousAvailable = 0
          const destinationId = generateId()
          updatedDestination = {
            ...source,
            id: destinationId,
            sku: buildLocationSku(source, destinationLocation, items),
            warehouse: destinationLocation,
            quantityOnHand: quantity,
            quantityReserved: 0,
            updatedAt: now,
          }
          nextItems = [updatedDestination, ...updateItemInList(items, updatedSource)]
        }

        const outTransaction = createTransaction(transactions, {
          item: updatedSource,
          type: 'STOCK_TRANSFER',
          direction: 'OUT',
          quantity,
          previousQuantity: sourceAvailable,
          newQuantity: sourceAvailable - quantity,
          location: source.warehouse,
          destinationLocation,
          reference,
          actor,
          reason,
          createdAt: now,
        })
        const inTransaction = createTransaction(transactions, {
          item: updatedDestination,
          type: 'STOCK_TRANSFER',
          direction: 'IN',
          quantity,
          previousQuantity: destinationPreviousAvailable,
          newQuantity: destinationPreviousAvailable + quantity,
          location: destinationLocation,
          reference,
          actor,
          reason,
          createdAt: now,
        })

        return {
          items: nextItems,
          transactions,
          result: {
            source: updatedSource,
            destination: updatedDestination,
            transactions: [outTransaction, inTransaction],
          },
        }
      })
      .then(async (result) => {
        await auditService.record(actor, {
          action: 'UPDATE',
          entityType: 'InventoryItem',
          entityId: result.source.id,
          summary: `Transferred ${quantity} ${result.source.unit} of ${result.source.name} from ${result.source.warehouse} to ${result.destination.warehouse} (${result.transactions[0].reference})`,
        })
        await notifyLowStockTransition(
          result.transactions[0].previousQuantity,
          result.transactions[0].newQuantity,
          result.source,
          actor,
        )
        await fraudService.evaluateBusinessEvent()
        return result
      })
  },

  async reserveStock(actor: Actor, itemId: UUID, input: StockReservationInput): Promise<StockOperationResult> {
    requirePermission(actor, 'inventory.adjust', 'reserve stock')
    const quantity = validateQuantity(input.quantity, 'Reserved quantity')
    const reason = validateReason(input.reason)

    return repositories.inventory
      .runStockOperation((snapshot) => {
        const { items, transactions } = snapshot
        const existing = items.find((item) => item.id === itemId)
        if (!existing) throw new ServiceError('This inventory item could not be found.')
        if (existing.status !== 'ACTIVE') {
          throw new ServiceError('Only active items can be reserved.')
        }
        const usable = calculateUsableQuantity(existing)
        if (quantity > usable) {
          throw new ServiceError(
            `Insufficient usable stock. Only ${usable} ${existing.unit} of ${existing.name} can be reserved.`,
          )
        }
        const previousAvailable = calculateAvailableQuantity(existing)
        const updated: InventoryItem = {
          ...existing,
          quantityReserved: existing.quantityReserved + quantity,
          updatedAt: nowIso(),
        }
        const reference = resolveReference(input.reference, STOCK_REFERENCE_PREFIX.STOCK_RESERVED, transactions)
        const transaction = createTransaction(transactions, {
          item: updated,
          type: 'STOCK_RESERVED',
          direction: 'OUT',
          quantity,
          previousQuantity: previousAvailable,
          newQuantity: previousAvailable - quantity,
          location: updated.warehouse,
          reference,
          actor,
          reason,
          createdAt: updated.updatedAt,
        })
        return {
          items: updateItemInList(items, updated),
          transactions,
          result: { item: updated, transaction },
        }
      })
      .then(async (result) => {
        await auditService.record(actor, {
          action: 'UPDATE',
          entityType: 'InventoryItem',
          entityId: result.item.id,
          summary: `Reserved ${result.transaction.quantity} ${result.item.unit} of ${result.item.name} (${result.item.sku}) — ${result.transaction.reason}`,
        })
        await notifyLowStockTransition(
          result.transaction.previousQuantity,
          result.transaction.newQuantity,
          result.item,
          actor,
        )
        await fraudService.evaluateBusinessEvent()
        return result

      })
  },

  async releaseStock(actor: Actor, itemId: UUID, input: StockReservationInput): Promise<StockOperationResult> {
    requirePermission(actor, 'inventory.adjust', 'release reserved stock')
    const quantity = validateQuantity(input.quantity, 'Released quantity')
    const reason = validateReason(input.reason)

    return repositories.inventory
      .runStockOperation((snapshot) => {
        const { items, transactions } = snapshot
        const existing = items.find((item) => item.id === itemId)
        if (!existing) throw new ServiceError('This inventory item could not be found.')
        if (quantity > existing.quantityReserved) {
          throw new ServiceError(
            `Only ${existing.quantityReserved} ${existing.unit} of ${existing.name} is currently reserved.`,
          )
        }
        const previousAvailable = calculateAvailableQuantity(existing)
        const updated: InventoryItem = {
          ...existing,
          quantityReserved: existing.quantityReserved - quantity,
          updatedAt: nowIso(),
        }
        const reference = resolveReference(input.reference, STOCK_REFERENCE_PREFIX.STOCK_RELEASED, transactions)
        const transaction = createTransaction(transactions, {
          item: updated,
          type: 'STOCK_RELEASED',
          direction: 'IN',
          quantity,
          previousQuantity: previousAvailable,
          newQuantity: previousAvailable + quantity,
          location: updated.warehouse,
          reference,
          actor,
          reason,
          createdAt: updated.updatedAt,
        })
        return {
          items: updateItemInList(items, updated),
          transactions,
          result: { item: updated, transaction },
        }
      })
      .then(async (result) => {
        await auditService.record(actor, {
          action: 'UPDATE',
          entityType: 'InventoryItem',
          entityId: result.item.id,
          summary: `Released ${quantity} ${result.item.unit} of reserved stock for ${result.item.name} (${result.item.sku}) — ${result.transaction.reason}`,
        })
        await fraudService.evaluateBusinessEvent()
        return result
      })
  },

  async distributeStock(actor: Actor, itemId: UUID, input: StockReservationInput): Promise<StockOperationResult> {
    requirePermission(actor, 'inventory.adjust', 'record stock distribution')
    const quantity = validateQuantity(input.quantity, 'Distributed quantity')
    const reason = validateReason(input.reason)

    return repositories.inventory
      .runStockOperation((snapshot) => {
        const { items, transactions } = snapshot
        const existing = items.find((item) => item.id === itemId)
        if (!existing) throw new ServiceError('This inventory item could not be found.')
        const usable = calculateUsableQuantity(existing)
        if (quantity > usable) {
          throw new ServiceError(
            `Insufficient usable stock. Only ${usable} ${existing.unit} of ${existing.name} can be distributed.`,
          )
        }
        const previousAvailable = calculateAvailableQuantity(existing)
        const updated: InventoryItem = {
          ...existing,
          quantityOnHand: existing.quantityOnHand - quantity,
          updatedAt: nowIso(),
        }
        const reference = resolveReference(input.reference, STOCK_REFERENCE_PREFIX.STOCK_DISTRIBUTED, transactions)
        const transaction = createTransaction(transactions, {
          item: updated,
          type: 'STOCK_DISTRIBUTED',
          direction: 'OUT',
          quantity,
          previousQuantity: previousAvailable,
          newQuantity: previousAvailable - quantity,
          location: updated.warehouse,
          reference,
          actor,
          reason,
          createdAt: updated.updatedAt,
        })
        return {
          items: updateItemInList(items, updated),
          transactions,
          result: { item: updated, transaction },
        }
      })
      .then(async (result) => {
        await auditService.record(actor, {
          action: 'UPDATE',
          entityType: 'InventoryItem',
          entityId: result.item.id,
          summary: `Distributed ${quantity} ${result.item.unit} of ${result.item.name} (${result.item.sku}) — ${result.transaction.reason}`,
        })
        await notifyLowStockTransition(
          result.transaction.previousQuantity,
          result.transaction.newQuantity,
          result.item,
          actor,
        )
        await fraudService.evaluateBusinessEvent()
        return result
      })
  },

  /** Warns when an operation would leave an item below its reorder level. */
  async getLowStockWarnings(actor: Actor): Promise<InventoryItemRow[]> {
    requirePermission(actor, 'inventory.view', 'view inventory')
    const items = await repositories.inventory.findAll()
    return items
      .filter((item) => isLowStock(item))
      .map((item) => buildInventoryItemRow(item))
  },
}
