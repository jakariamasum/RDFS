import { COLLECTIONS, buildSeedData, type CollectionName, type SeedData } from './seed'
import { mockStorage } from './storage'

type TableCache = Map<CollectionName, unknown[]>

const cache: TableCache = new Map()
let initialized = false

type ShapeCheck = (row: Record<string, unknown>) => boolean

/**
 * Minimum shape required for cached demo rows. If a browser stored data under
 * the current DATA_VERSION with an older seed shape (for example, an earlier
 * catalogue before inventory items gained a product key and status), the whole
 * version is discarded and re-seeded so cross-collection references stay valid.
 */
const SHAPE_CHECKS: Partial<Record<CollectionName, ShapeCheck>> = {
  inventory: (row) =>
    typeof row.productKey === 'string' &&
    typeof row.description === 'string' &&
    typeof row.status === 'string',
  inventoryTransactions: (row) =>
    typeof row.code === 'string' &&
    typeof row.newQuantity === 'number' &&
    typeof row.previousQuantity === 'number',
  reliefPackages: (row) => Array.isArray(row.items) && typeof row.status === 'string',
  distributions: (row) =>
    Array.isArray(row.items) &&
    typeof row.entitlementKey === 'string' &&
    typeof row.packageId === 'string' &&
    typeof row.receiptCode === 'string',
  distributionEntitlements: (row) =>
    typeof row.key === 'string' && typeof row.status === 'string' && typeof row.code === 'string',
  fraudAlerts: (row) =>
    typeof row.ruleCode === 'string' &&
    typeof row.category === 'string' &&
    Array.isArray(row.evidence) &&
    Array.isArray(row.history),
  fraudRules: (row) =>
    typeof row.code === 'string' &&
    typeof row.threshold === 'number' &&
    Array.isArray(row.conditions) &&
    typeof row.enabled === 'boolean',
  complaints: (row) =>
    typeof row.code === 'string' &&
    Array.isArray(row.attachments) &&
    Array.isArray(row.internalNotes) &&
    Array.isArray(row.history),
  notifications: (row) =>
    typeof row.category === 'string' &&
    typeof row.severity === 'string' &&
    Array.isArray(row.channels) &&
    typeof row.source === 'string',
  notificationPreferences: (row) =>
    typeof row.userId === 'string' &&
    typeof row.categories === 'object' &&
    row.categories !== null &&
    typeof row.channels === 'object' &&
    row.channels !== null,
  settings: (row) =>
    typeof row.general === 'object' &&
    row.general !== null &&
    typeof row.organization === 'object' &&
    row.organization !== null &&
    typeof row.regional === 'object' &&
    row.regional !== null &&
    typeof row.notifications === 'object' &&
    row.notifications !== null,
}

function storedDataMatchesCurrentShape(): boolean {
  for (const [name, check] of Object.entries(SHAPE_CHECKS) as Array<[CollectionName, ShapeCheck]>) {
    const stored = mockStorage.read<Record<string, unknown>>(name)
    if (stored === null) continue
    if (!stored.every(check)) return false
  }
  // A version cached mid-seed can hold entitlements without their distribution
  // records. Rebuild rather than show a half-seeded distribution module.
  const storedEntitlements = mockStorage.read<Record<string, unknown>>('distributionEntitlements')
  const storedDistributions = mockStorage.read<Record<string, unknown>>('distributions')
  if (
    storedEntitlements &&
    storedEntitlements.length > 0 &&
    storedDistributions !== null &&
    storedDistributions.length === 0
  ) {
    return false
  }
  return true
}

function ensureInitialized(): void {
  if (initialized) return
  if (!storedDataMatchesCurrentShape()) {
    for (const name of COLLECTIONS) mockStorage.remove(name)
  }
  const seedData: SeedData = buildSeedData()
  for (const name of COLLECTIONS) {
    const stored = mockStorage.read(name)
    if (stored) {
      cache.set(name, stored)
    } else {
      const rows = seedData[name]
      cache.set(name, rows)
      mockStorage.write(name, rows)
    }
  }
  initialized = true
}

/** Returns the full collection. Callers must treat rows as immutable. */
export function readTable<T>(name: CollectionName): T[] {
  ensureInitialized()
  return (cache.get(name) as T[] | undefined) ?? []
}

export function writeTable<T>(name: CollectionName, rows: T[]): void {
  ensureInitialized()
  cache.set(name, rows)
  mockStorage.write(name, rows)
}

/**
 * Drops every collection and rebuilds it from the deterministic demo seed.
 * Collections listed in `preserve` are carried across the reset — used by the
 * “restore seed data” demo action to keep workspace accounts and settings while
 * every operational table returns to its seeded state.
 */
export function resetMockDatabase(preserve: CollectionName[] = []): void {
  ensureInitialized()
  const carried = new Map<CollectionName, unknown[]>()
  for (const name of preserve) carried.set(name, [...readTable<unknown>(name)])
  mockStorage.clearAll()
  cache.clear()
  initialized = false
  ensureInitialized()
  for (const [name, rows] of carried) writeTable(name, rows)
}
