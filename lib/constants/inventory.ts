import type { InventoryCategory, InventoryTransactionType } from '@/lib/types'

/** Warehouses and depots where relief stock can be stored. */
export const INVENTORY_LOCATIONS = [
  'Central Warehouse — Savar',
  'Regional Depot — Chattogram',
  'Regional Depot — Khulna',
  'Regional Depot — Rangpur',
  'Regional Depot — Barishal',
  'Regional Depot — Sylhet',
  'Upazila Store — Ukhia',
  'Upazila Store — Teknaf',
] as const

/** Items expiring within this many days appear in expiry monitoring. */
export const EXPIRY_WARNING_DAYS = 60

/** Items expiring within this many days are treated as urgent. */
export const EXPIRY_CRITICAL_DAYS = 21

export const STOCK_REFERENCE_PREFIX: Record<InventoryTransactionType, string> = {
  STOCK_RECEIVED: 'GRN',
  STOCK_ADJUSTMENT: 'ADJ',
  STOCK_TRANSFER: 'TRF',
  STOCK_RESERVED: 'RSV',
  STOCK_RELEASED: 'RLS',
  STOCK_DISTRIBUTED: 'DST',
}

export const INVENTORY_CATEGORY_PREFIX: Record<InventoryCategory, string> = {
  FOOD: 'FD',
  WATER: 'WT',
  MEDICINE: 'MD',
  HYGIENE: 'HY',
  CLOTHING: 'CL',
  SHELTER: 'SH',
  OTHER: 'OT',
}

const LOCATION_CODES: Record<string, string> = {
  'Central Warehouse — Savar': 'CEN',
  'Regional Depot — Chattogram': 'CTG',
  'Regional Depot — Khulna': 'KHL',
  'Regional Depot — Rangpur': 'RNG',
  'Regional Depot — Barishal': 'BRS',
  'Regional Depot — Sylhet': 'SYL',
  'Upazila Store — Ukhia': 'UKH',
  'Upazila Store — Teknaf': 'TKF',
}

/** Short code used to keep per-location item codes unique (e.g. FD-RICE-50-KHL). */
export function locationCode(location: string): string {
  const known = LOCATION_CODES[location]
  if (known) return known
  const words = location
    .replace(/[^A-Za-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const lastWord = words[words.length - 1] ?? 'LOC'
  return lastWord.slice(0, 3).toUpperCase()
}

export interface ReliefPackageTemplate {
  name: string
  description: string
}

/** Starter templates offered when creating a relief package. */
export const RELIEF_PACKAGE_TEMPLATES: ReliefPackageTemplate[] = [
  {
    name: 'Emergency Food Package',
    description: 'Staple food ration for a household for two weeks after a disaster.',
  },
  {
    name: 'Flood Relief Package',
    description: 'Food, water treatment and shelter items for flood-affected families.',
  },
  {
    name: 'Family Hygiene Package',
    description: 'Hygiene and sanitation supplies for a household of five.',
  },
  {
    name: 'Medical Support Package',
    description: 'Essential medicines and first aid supplies for a household.',
  },
  {
    name: 'Winter Clothing Package',
    description: 'Warm clothing for children and elderly household members during a cold wave.',
  },
]

export const STOCK_REASON_MAX_LENGTH = 240
export const PACKAGE_NAME_MAX_LENGTH = 80
export const PACKAGE_DESCRIPTION_MAX_LENGTH = 400

/** Maximum quantity that can be added in one stock operation. */
export const MAX_STOCK_QUANTITY = 1_000_000

/** Maximum lines and per-line quantity allowed in a single relief package. */
export const MAX_PACKAGE_LINES = 30
export const MAX_PACKAGE_LINE_QUANTITY = 10_000
