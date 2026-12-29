import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { INVENTORY_CATEGORY_LABELS } from '@/lib/constants/labels'
import type { InventoryCategoryOverview } from '@/lib/types'
import { formatBdt, formatBdtCompact, formatNumber } from '@/lib/utils/format'

export function InventoryOverviewPanel({ items }: { items: InventoryCategoryOverview[] }) {
  const totalValue = items.reduce((total, item) => total + item.valueBdt, 0)
  const totalLowStock = items.reduce((total, item) => total + item.lowStockItems, 0)
  const maxValue = Math.max(1, ...items.map((item) => item.valueBdt))

  return (
    <SectionPanel
      title="Inventory overview"
      description="Stock value on hand by category, with reorder alerts."
      action={<SectionPanelLink href="/inventory">Inventory</SectionPanelLink>}
      className="h-full"
    >
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No inventory records are available.
        </p>
      ) : (
        <>
          <ul className="space-y-3.5">
            {items.map((item) => (
              <li key={item.category}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-foreground">
                    {INVENTORY_CATEGORY_LABELS[item.category]}
                  </span>
                  <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                    {formatBdtCompact(item.valueBdt)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-chart-2"
                    style={{
                      width: `${Math.max(6, Math.round((item.valueBdt / maxValue) * 100))}%`,
                    }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>
                    {item.itemCount} {item.itemCount === 1 ? 'item' : 'items'} ·{' '}
                    {formatNumber(item.quantityOnHand)} on hand
                  </span>
                  {item.lowStockItems > 0 && (
                    <span className="font-medium text-warning-foreground dark:text-warning">
                      {item.lowStockItems} low stock
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            <span className="text-muted-foreground">Total stock value</span>
            <span className="font-semibold text-foreground tabular-nums">
              {formatBdt(totalValue)}
            </span>
          </div>
          {totalLowStock > 0 && (
            <p className="mt-1 text-[11px] text-warning-foreground dark:text-warning">
              {totalLowStock} inventory {totalLowStock === 1 ? 'line is' : 'lines are'} at or below
              reorder level.
            </p>
          )}
        </>
      )}
    </SectionPanel>
  )
}
