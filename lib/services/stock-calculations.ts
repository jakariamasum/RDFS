import { EXPIRY_CRITICAL_DAYS, EXPIRY_WARNING_DAYS } from '@/lib/constants/inventory'
import type {
  InventoryItem,
  InventoryItemRow,
  InventoryStockState,
  ISODate,
} from '@/lib/types'

const DAY = 86_400_000

/**
 * Centralized stock calculations shared by the inventory and relief package
 * services. Keeping these pure rules in one module guarantees that dashboards,
 * listings and availability checks always agree on the same numbers.
 */

/** Quantity a warehouse can still issue (on hand minus reserved), never negative. */
export function calculateAvailableQuantity(
  item: Pick<InventoryItem, 'quantityOnHand' | 'quantityReserved'>,
): number {
  return Math.max(0, item.quantityOnHand - item.quantityReserved)
}

export function calculateStockValue(
  item: Pick<InventoryItem, 'quantityOnHand' | 'unitCostBdt'>,
): number {
  return Math.max(0, item.quantityOnHand) * Math.max(0, item.unitCostBdt)
}

export function daysUntilExpiry(expiryDate: ISODate | null, now: Date = new Date()): number | null {
  if (!expiryDate) return null
  const expiry = new Date(expiryDate)
  if (Number.isNaN(expiry.getTime())) return null
  const endOfExpiryDay = new Date(expiry)
  endOfExpiryDay.setHours(23, 59, 59, 999)
  return Math.ceil((endOfExpiryDay.getTime() - now.getTime()) / DAY)
}

export function isItemExpired(item: Pick<InventoryItem, 'expiryDate'>, now: Date = new Date()): boolean {
  const days = daysUntilExpiry(item.expiryDate, now)
  return days !== null && days < 0
}

export function isItemExpiringSoon(
  item: Pick<InventoryItem, 'expiryDate'>,
  now: Date = new Date(),
): boolean {
  const days = daysUntilExpiry(item.expiryDate, now)
  return days !== null && days >= 0 && days <= EXPIRY_WARNING_DAYS
}

export function isItemExpiryCritical(
  item: Pick<InventoryItem, 'expiryDate'>,
  now: Date = new Date(),
): boolean {
  const days = daysUntilExpiry(item.expiryDate, now)
  return days !== null && days >= 0 && days <= EXPIRY_CRITICAL_DAYS
}

export function calculateStockState(
  item: Pick<InventoryItem, 'status' | 'quantityOnHand' | 'quantityReserved' | 'reorderLevel' | 'expiryDate'>,
  now: Date = new Date(),
): InventoryStockState {
  if (item.status === 'INACTIVE') return 'INACTIVE'
  if (isItemExpired(item, now)) return 'EXPIRED'
  const available = calculateAvailableQuantity(item)
  if (available <= 0) return 'OUT_OF_STOCK'
  if (available <= item.reorderLevel) return 'LOW_STOCK'
  return 'IN_STOCK'
}

/**
 * Quantity that can actually be issued for a relief package. Inactive and
 * expired stock is counted as zero so availability checks never promise
 * households stock that cannot be distributed.
 */
export function calculateUsableQuantity(
  item: Pick<InventoryItem, 'status' | 'quantityOnHand' | 'quantityReserved' | 'expiryDate'>,
  now: Date = new Date(),
): number {
  if (item.status === 'INACTIVE') return 0
  if (isItemExpired(item, now)) return 0
  return calculateAvailableQuantity(item)
}

export function buildInventoryItemRow(item: InventoryItem, now: Date = new Date()): InventoryItemRow {
  const expiryDays = daysUntilExpiry(item.expiryDate, now)
  return {
    item,
    availableQuantity: calculateAvailableQuantity(item),
    stockValueBdt: calculateStockValue(item),
    stockState: calculateStockState(item, now),
    expiryDays,
    isExpired: isItemExpired(item, now),
    isExpiringSoon: isItemExpiringSoon(item, now),
  }
}

export function isLowStock(item: InventoryItem, now: Date = new Date()): boolean {
  if (item.status === 'INACTIVE' || isItemExpired(item, now)) return false
  return calculateAvailableQuantity(item) <= item.reorderLevel
}

export function hasExpiryIssue(row: InventoryItemRow): boolean {
  return row.isExpired || row.isExpiringSoon
}

export { EXPIRY_WARNING_DAYS }
