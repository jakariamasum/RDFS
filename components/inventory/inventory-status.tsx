import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import {
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_STOCK_STATE_META,
  INVENTORY_TRANSACTION_TYPE_META,
} from '@/lib/constants/labels'
import type {
  InventoryCategory,
  InventoryStockState,
  InventoryTransactionType,
} from '@/lib/types'
import { cn } from '@/lib/utils'

export function InventoryStockBadge({
  state,
  className,
}: {
  state: InventoryStockState
  className?: string
}) {
  const meta = INVENTORY_STOCK_STATE_META[state]
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />
}

export function InventoryCategoryBadge({ category }: { category: InventoryCategory }) {
  return (
    <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
      {INVENTORY_CATEGORY_LABELS[category]}
    </span>
  )
}

export function TransactionTypeBadge({
  type,
  className,
}: {
  type: InventoryTransactionType
  className?: string
}) {
  const meta = INVENTORY_TRANSACTION_TYPE_META[type]
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />
}

export function StockDirection({
  direction,
  quantity,
  className,
}: {
  direction: 'IN' | 'OUT'
  quantity: number
  className?: string
}) {
  const Icon = direction === 'IN' ? ArrowDownLeft : ArrowUpRight
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-medium tabular-nums',
        direction === 'IN' ? 'text-success' : 'text-destructive',
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{direction === 'IN' ? 'Stock in' : 'Stock out'}: </span>
      {direction === 'IN' ? '+' : '−'}
      {quantity.toLocaleString('en-IN')}
    </span>
  )
}
