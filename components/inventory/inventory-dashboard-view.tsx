'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowLeftRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  CalendarX,
  Package,
  Plus,
  TriangleAlert,
  Wallet,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { buttonVariants } from '@/components/ui/button'
import { InventoryItemFormDialog } from '@/components/inventory/inventory-item-form-dialog'
import { InventoryStockBadge } from '@/components/inventory/inventory-status'
import { InventorySubnav } from '@/components/inventory/inventory-subnav'
import { InventoryTransactionTable } from '@/components/inventory/inventory-transaction-table'
import { useServiceQuery } from '@/hooks/use-service-query'
import { EXPIRY_WARNING_DAYS } from '@/lib/constants/inventory'
import { INVENTORY_CATEGORY_LABELS, INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { inventoryService } from '@/lib/services'
import type { InventoryDashboardData, InventoryItemRow } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatBdtCompact, formatDate, formatNumber } from '@/lib/utils/format'

function expiryLabel(row: InventoryItemRow): string {
  if (row.expiryDays === null) return 'No expiry date'
  if (row.expiryDays < 0) {
    const days = Math.abs(row.expiryDays)
    return `Expired ${days} day${days === 1 ? '' : 's'} ago`
  }
  if (row.expiryDays === 0) return 'Expires today'
  return `Expires in ${row.expiryDays} day${row.expiryDays === 1 ? '' : 's'}`
}

export function InventoryDashboardView() {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'inventory.manage'))
  const [createOpen, setCreateOpen] = useState(false)

  const { data, error, isLoading, mutate } = useServiceQuery<InventoryDashboardData>(
    actor ? ['inventory-dashboard', actor.id] : null,
    () => inventoryService.getDashboard(actor!),
  )

  const stats = data?.stats
  const attentionCount =
    (stats?.lowStockItems ?? 0) + (stats?.outOfStockItems ?? 0) + (stats?.expiredItems ?? 0)

  return (
    <div className="space-y-6">
      <InventorySubnav />

      <PageHeader
        icon={Boxes}
        title="Inventory overview"
        description="Stock on hand, reserved quantity, low-stock alerts, expiry monitoring and stock valuation across every warehouse and depot."
        meta={
          stats ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(stats.totalItems)} item{stats.totalItems === 1 ? '' : 's'} across{' '}
              {stats.locationCount} storage location{stats.locationCount === 1 ? '' : 's'}
            </span>
          ) : undefined
        }
        actions={
          <>
            <Link href="/inventory/items" className={cn(buttonVariants({ variant: 'outline' }))}>
              <Boxes aria-hidden="true" />
              Manage items
            </Link>
            {canManage && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className={cn(buttonVariants({ variant: 'default' }))}
              >
                <Plus aria-hidden="true" />
                Add item
              </button>
            )}
          </>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="page" />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Stock valuation"
              value={formatBdtCompact(stats?.totalValueBdt ?? 0)}
              icon={Wallet}
              hint={`${formatNumber(stats?.totalItems ?? 0)} items at unit cost`}
            />
            <StatCard
              label="Available stock"
              value={formatNumber(stats?.totalAvailable ?? 0)}
              icon={Boxes}
              hint={`${formatNumber(stats?.totalOnHand ?? 0)} on hand · ${formatNumber(stats?.totalReserved ?? 0)} reserved`}
            />
            <StatCard
              label="Low stock"
              value={stats?.lowStockItems ?? 0}
              icon={TriangleAlert}
              tone={stats && stats.lowStockItems > 0 ? 'warning' : 'default'}
              hint={`${stats?.outOfStockItems ?? 0} out of stock`}
              href="/inventory/items"
            />
            <StatCard
              label="Expiring soon"
              value={stats?.expiringSoonItems ?? 0}
              icon={CalendarClock}
              tone={stats && stats.expiringSoonItems > 0 ? 'info' : 'default'}
              hint={`Within the next ${EXPIRY_WARNING_DAYS} days`}
            />
            <StatCard
              label="Expired batches"
              value={stats?.expiredItems ?? 0}
              icon={CalendarX}
              tone={stats && stats.expiredItems > 0 ? 'danger' : 'default'}
              hint="Quarantined from usable stock"
            />
            <StatCard
              label="Movements (30 days)"
              value={stats?.transactionsLast30Days ?? 0}
              icon={ArrowLeftRight}
              hint="Receipts, adjustments, transfers and issues"
              href="/inventory/transactions"
            />
          </div>

          {attentionCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
              <p className="text-sm text-foreground">
                <span className="font-semibold tabular-nums">{attentionCount}</span> stock alert
                {attentionCount === 1 ? '' : 's'} need attention:{' '}
                {stats?.lowStockItems ?? 0} low stock, {stats?.outOfStockItems ?? 0} out of stock and{' '}
                {stats?.expiredItems ?? 0} expired batch{stats?.expiredItems === 1 ? '' : 'es'}.
              </p>
              <Link
                href="/inventory/items"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Review items
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <SectionPanel
                title="Low-stock alerts"
                description="Items whose available quantity has reached the minimum stock level."
                action={<SectionPanelLink href="/inventory/items">All items</SectionPanelLink>}
                bodyClassName="px-0 pb-0 pt-2"
              >
                {data && data.lowStock.length === 0 ? (
                  <EmptyState
                    icon={TriangleAlert}
                    title="All items are above their minimum stock"
                    description="When available stock reaches an item's minimum level, it appears here with a reorder prompt."
                    compact
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {(data?.lowStock ?? []).map((row) => (
                      <li
                        key={row.item.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/inventory/items/${row.item.id}`}
                            className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {row.item.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-mono">{row.item.sku}</span> · {row.item.warehouse}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <InventoryStockBadge state={row.stockState} />
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {formatNumber(row.availableQuantity)} avail · min{' '}
                            {formatNumber(row.item.reorderLevel)} {INVENTORY_UNIT_LABELS[row.item.unit]}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionPanel>

              <SectionPanel
                title="Expiry monitoring"
                description={`Expired batches and items expiring within ${EXPIRY_WARNING_DAYS} days. Expired stock is excluded from usable quantity.`}
                bodyClassName="px-0 pb-0 pt-2"
              >
                {data && data.expiring.length === 0 ? (
                  <EmptyState
                    icon={CalendarClock}
                    title="No batches expiring soon"
                    description={`Items with an expiry date within ${EXPIRY_WARNING_DAYS} days will appear here for disposal or priority distribution.`}
                    compact
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {(data?.expiring ?? []).map((row) => (
                      <li
                        key={row.item.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/inventory/items/${row.item.id}`}
                            className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {row.item.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-mono">{row.item.sku}</span> ·{' '}
                            {formatNumber(row.item.quantityOnHand)} {INVENTORY_UNIT_LABELS[row.item.unit]}{' '}
                            on hand · {row.item.warehouse}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span
                            className={cn(
                              'text-xs font-medium tabular-nums',
                              row.isExpired ? 'text-destructive' : 'text-warning-foreground dark:text-warning',
                            )}
                          >
                            {expiryLabel(row)}
                          </span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            Expiry {formatDate(row.item.expiryDate)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionPanel>

              <SectionPanel
                title="Recent stock movements"
                description="The latest entries in the stock ledger across every item and location."
                action={<SectionPanelLink href="/inventory/transactions">Full ledger</SectionPanelLink>}
                bodyClassName="px-0 pb-0"
              >
                {data && data.recentTransactions.length === 0 ? (
                  <EmptyState
                    icon={ArrowLeftRight}
                    title="No stock movements yet"
                    description="Receive stock or record an adjustment to create the first ledger entry."
                    compact
                  />
                ) : (
                  <InventoryTransactionTable
                    transactions={data?.recentTransactions ?? []}
                    showItem
                    caption="Recent inventory stock movements"
                  />
                )}
              </SectionPanel>
            </div>

            <div className="space-y-4">
              <SectionPanel
                title="Stock valuation by category"
                description="Value of stock on hand at current unit cost, grouped by inventory category."
                bodyClassName="space-y-3.5 pt-4"
              >
                {(data?.categories ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No inventory records are available.</p>
                ) : (
                  <>
                    <ul className="space-y-3.5">
                      {(data?.categories ?? []).map((entry) => {
                        const maxValue = Math.max(1, ...(data?.categories ?? []).map((c) => c.valueBdt))
                        return (
                          <li key={entry.category}>
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="truncate text-sm text-foreground">
                                {INVENTORY_CATEGORY_LABELS[entry.category]}
                              </span>
                              <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                                {formatBdtCompact(entry.valueBdt)}
                              </span>
                            </div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-chart-1"
                                style={{
                                  width: `${Math.max(6, Math.round((entry.valueBdt / maxValue) * 100))}%`,
                                }}
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                              <span className="tabular-nums">
                                {entry.itemCount} item{entry.itemCount === 1 ? '' : 's'} ·{' '}
                                {formatNumber(entry.availableQuantity)} available
                              </span>
                              {entry.lowStockCount > 0 && (
                                <span className="font-medium text-warning-foreground dark:text-warning">
                                  {entry.lowStockCount} low stock
                                </span>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                    <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs">
                      <span className="text-muted-foreground">Total stock value</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {formatBdt(stats?.totalValueBdt ?? 0)}
                      </span>
                    </div>
                  </>
                )}
              </SectionPanel>

              <SectionPanel
                title="Storage locations"
                description="Stock value and low-stock count by warehouse and depot."
                bodyClassName="px-0 pb-0 pt-2"
              >
                {(data?.locations ?? []).length === 0 ? (
                  <p className="px-5 pb-4 text-sm text-muted-foreground">No storage locations in use.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {(data?.locations ?? []).map((location) => (
                      <li key={location.location} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {location.location}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                            {location.itemCount} item{location.itemCount === 1 ? '' : 's'} ·{' '}
                            {formatNumber(location.availableQuantity)} available
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-semibold text-foreground tabular-nums">
                            {formatBdtCompact(location.valueBdt)}
                          </p>
                          {location.lowStockCount > 0 && (
                            <p className="mt-0.5 text-[11px] font-medium text-warning-foreground dark:text-warning">
                              {location.lowStockCount} low
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionPanel>

              <SectionPanel
                title="Relief packages"
                description="Standard kits built from inventory stock, with availability checks before distribution."
                action={<SectionPanelLink href="/relief-packages">Open packages</SectionPanelLink>}
                bodyClassName="pt-4"
              >
                <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Package className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground tabular-nums">
                      {stats?.packageCount ?? 0} relief package{stats?.packageCount === 1 ? '' : 's'}{' '}
                      defined
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Configure items and quantities, link packages to campaigns and check whether
                      current usable stock can build them.
                    </p>
                  </div>
                </div>
              </SectionPanel>
            </div>
          </div>
        </>
      )}

      <InventoryItemFormDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  )
}
