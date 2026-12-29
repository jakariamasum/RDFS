import { COLLECTIONS, buildSeedData, type CollectionName, type SeedData } from './seed'
import { mockStorage } from './storage'

type TableCache = Map<CollectionName, unknown[]>

const cache: TableCache = new Map()
let initialized = false

function ensureInitialized(): void {
  if (initialized) return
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

/** Drops every collection and rebuilds it from the deterministic demo seed. */
export function resetMockDatabase(): void {
  mockStorage.clearAll()
  cache.clear()
  initialized = false
  ensureInitialized()
}
