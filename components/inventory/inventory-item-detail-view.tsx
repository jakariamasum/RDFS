'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftRight,
  Boxes,
  CalendarClock,
  Layers,
  Lock,
  Package,
  Pencil,
  SlidersHorizontal,
  TriangleAlert,
  Unlock,
  Warehouse,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { InventoryItemFormDialog } from '@/components/inventory/inventory-item-form-dialog'
import { InventoryStockBadge } from '@/components/inventory/inventory-status'
import { InventorySubnav } from '@/components/inventory/inventory-subnav'
import { InventoryTransactionTable } from '@/components/inventory/inventory-transaction-table'
import { StockAdjustDialog } from '@/components/inventory/stock-adjust-dialog'
import { StockReceiveDialog } from '@/components/inventory/stock-receive-dialog'
import {
  StockReservationDialog,
  type ReservationMode,
} from '@/components/inventory/stock-reservation-dialog'
import { StockTransferDialog } from '@/components/inventory/stock-transfer-dialog'
import { useServiceQuery } from '@/hooks/use-service-query'
import { EXPIRY_WARNING_DAYS } from '@/lib/constants/inventory'
import {
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_ITEM_STATUS_META,
  INVENTORY_UNIT_LABELS,
  RELIEF_PACKAGE_STATUS_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { inventoryService } from '@/lib/services'
import type { InventoryItemDetailData } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'

type DialogState =
  | { kind: 'edit' }
  | { kind: 'receive' }
  | { kind: 'adjust' }
  | { kind: 'transfer' }
  | { kind: 'reserve' }
  | { kind: 'release' }
  | null

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="text-sm leading-relaxed text-foreground">{children}</dd>
    </div>
  )
}

export function InventoryItemDetailView({ itemId }: { itemId: string }) {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'inventory.manage'))
  const canAdjust = Boolean(user && hasPermission(user.role, 'inventory.adjust'))
  const canTransfer = Boolean(user && hasPermission(user.role, 'inventory.transfer'))
  const [dialog, setDialog] = useState<DialogState>(null)

  const { data, error, isLoading, mutate } = useServiceQuery<InventoryItemDetailData>(
    actor ? ['inventory-item', actor.id, itemId] : null,
    () => inventoryService.getItem(actor!, itemId),
  )

  const row = data?.row
  const item = row?.item
  const usableQuantity =
    row === undefined
      ? 0
      : row.stockState === 'EXPIRED' || row.stockState === 'INACTIVE'
        ? 0
        : row.availableQuantity

  return (
    <div className="space-y-6">
      <InventorySubnav />

      {isLoading ? (
        <LoadingSkeleton variant="page" />
      ) : error && !data ? (
        <div className="space-y-4">
          <ErrorState error={error} onRetry={() => mutate()} />
          <Link
            href="/inventory/items"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <ArrowLeft aria-hidden="true" />
            Back to inventory items
          </Link>
        </div>
      ) : data && row && item ? (
        <>
          <PageHeader
            icon={Boxes}
            title={item.name}
            description={
              item.description ||
              'No description has been recorded for this inventory item yet.'
            }
            meta={
              <>
                <span className="font-mono text-[11px] text-muted-foreground">{item.sku}</span>
                <InventoryStockBadge state={row.stockState} />
                <StatusBadge
                  label={INVENTORY_ITEM_STATUS_META[item.status].label}
                  tone={INVENTORY_ITEM_STATUS_META[item.status].tone}
                  withDot={false}
                />
                <span className="text-xs text-muted-foreground">
                  {INVENTORY_CATEGORY_LABELS[item.category]} · {item.warehouse}
                </span>
              </>
            }
            actions={
              <>
                <Link
                  href="/inventory/items"
                  className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
                >
                  <ArrowLeft aria-hidden="true" />
                  All items
                </Link>
                {canManage && (
                  <Button variant="outline" onClick={() => setDialog({ kind: 'edit' })}>
                    <Pencil aria-hidden="true" />
                    Edit item
                  </Button>
                )}
                {canAdjust && (
                  <Button onClick={() => setDialog({ kind: 'receive' })}>
                    <ArrowDownToLine aria-hidden="true" />
                    Receive stock
                  </Button>
                )}
              </>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Available quantity"
              value={`${formatNumber(row.availableQuantity)} ${INVENTORY_UNIT_LABELS[item.unit]}`}
              icon={Boxes}
              tone={row.stockState === 'OUT_OF_STOCK' ? 'danger' : 'default'}
              hint={`${formatNumber(item.quantityOnHand)} on hand · ${formatNumber(item.quantityReserved)} reserved`}
            />
            <StatCard
              label="Stock value"
              value={formatBdt(row.stockValueBdt)}
              icon={Layers}
              hint={`${formatBdt(item.unitCostBdt)} per ${INVENTORY_UNIT_LABELS[item.unit]}`}
            />
            <StatCard
              label="Minimum stock"
              value={formatNumber(item.reorderLevel)}
              icon={TriangleAlert}
              tone={row.stockState === 'LOW_STOCK' || row.stockState === 'OUT_OF_STOCK' ? 'warning' : 'default'}
              hint="Low-stock alert triggers at this level"
            />
            <StatCard
              label="Expiry date"
              value={item.expiryDate ? formatDate(item.expiryDate) : 'No expiry'}
              icon={CalendarClock}
              tone={row.isExpired ? 'danger' : row.isExpiringSoon ? 'warning' : 'default'}
              hint={
                item.expiryDate === null
                  ? 'Non-perishable item'
                  : row.isExpired
                    ? `Expired ${Math.abs(row.expiryDays ?? 0)} day${Math.abs(row.expiryDays ?? 0) === 1 ? '' : 's'} ago`
                    : row.expiryDays === 0
                      ? 'Expires today'
                      : `${row.expiryDays} day${row.expiryDays === 1 ? '' : 's'} remaining`
              }
            />
          </div>

          {row.isExpired && item.quantityOnHand > 0 && (
            <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
              <p className="text-sm leading-relaxed text-destructive">
                This batch expired on {formatDate(item.expiryDate)}. Expired quantity is excluded
                from usable stock and from relief package availability checks. Record a stock
                adjustment to write the batch off, or receive a fresh consignment with a new expiry
                date.
              </p>
            </div>
          )}

          {row.stockState === 'LOW_STOCK' && (
            <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-foreground dark:text-warning" aria-hidden="true" />
              <p className="text-sm leading-relaxed text-foreground">
                Available stock ({formatNumber(row.availableQuantity)}{' '}
                {INVENTORY_UNIT_LABELS[item.unit]}) is at or below the minimum level of{' '}
                {formatNumber(item.reorderLevel)} {INVENTORY_UNIT_LABELS[item.unit]}. Plan a
                replenishment or transfer from another location.
              </p>
            </div>
          )}

          {row.stockState === 'INACTIVE' && (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3">
              <SlidersHorizontal className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm leading-relaxed text-foreground">
                This item is disabled. Disabled items cannot be received, reserved or counted as
                usable stock for relief packages. Edit the item and set its status to Active to
                bring it back into service.
              </p>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <SectionPanel
                title="Item information"
                description="Catalogue fields recorded for this stock item."
                bodyClassName="pt-4"
              >
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                  <DetailRow label="Item ID">
                    <span className="font-mono text-[13px]">{item.sku}</span>
                  </DetailRow>
                  <DetailRow label="Category">{INVENTORY_CATEGORY_LABELS[item.category]}</DetailRow>
                  <DetailRow label="Unit of measure">
                    {INVENTORY_UNIT_LABELS[item.unit]}
                  </DetailRow>
                  <DetailRow label="Storage location">
                    <span className="inline-flex items-start gap-1.5">
                      <Warehouse className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {item.warehouse}
                    </span>
                  </DetailRow>
                  <DetailRow label="Unit cost">
                    {formatBdt(item.unitCostBdt)} / {INVENTORY_UNIT_LABELS[item.unit]}
                  </DetailRow>
                  <DetailRow label="Minimum stock">
                    {formatNumber(item.reorderLevel)} {INVENTORY_UNIT_LABELS[item.unit]}
                  </DetailRow>
                  <DetailRow label="Expiry date">
                    {item.expiryDate ? formatDate(item.expiryDate) : 'No expiry date'}
                  </DetailRow>
                  <DetailRow label="Item status">
                    {INVENTORY_ITEM_STATUS_META[item.status].label}
                  </DetailRow>
                  <DetailRow label="Last updated">{formatDateTime(item.updatedAt)}</DetailRow>
                  <DetailRow label="Description">
                    <span className="text-muted-foreground">
                      {item.description || 'No description recorded.'}
                    </span>
                  </DetailRow>
                  {item.productKey !== item.sku && (
                    <DetailRow label="Product key">
                      <span className="font-mono text-[13px]">{item.productKey}</span>
                    </DetailRow>
                  )}
                </dl>
              </SectionPanel>

              <SectionPanel
                title="Stock ledger for this item"
                description="Every receipt, adjustment, transfer, reservation and issue recorded for this item."
                action={
                  <SectionPanelLink href={`/inventory/transactions?itemId=${item.id}`}>
                    Full ledger
                  </SectionPanelLink>
                }
                bodyClassName="px-0 pb-0"
              >
                {data.transactions.length === 0 ? (
                  <EmptyState
                    icon={ArrowLeftRight}
                    title="No transactions recorded yet"
                    description="Receive stock or record an adjustment to create the first ledger entry for this item."
                    compact
                  />
                ) : (
                  <InventoryTransactionTable
                    transactions={data.transactions}
                    caption={`Stock ledger for ${item.name}`}
                  />
                )}
              </SectionPanel>
            </div>

            <div className="space-y-4">
              <SectionPanel
                title="Stock position"
                description="Quantity breakdown and the actions that change it."
                bodyClassName="space-y-4 pt-4"
              >
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'On hand', value: item.quantityOnHand },
                    { label: 'Reserved', value: item.quantityReserved },
                    { label: 'Available', value: row.availableQuantity },
                    { label: 'Usable', value: usableQuantity, emphasize: true },
                  ].map((cell) => (
                    <div
                      key={cell.label}
                      className="rounded-lg border border-border bg-muted/30 px-3.5 py-3"
                    >
                      <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">
                        {cell.label}
                      </dt>
                      <dd
                        className={cn(
                          'mt-0.5 text-lg font-semibold tabular-nums',
                          cell.emphasize ? 'text-primary' : 'text-foreground',
                        )}
                      >
                        {formatNumber(cell.value)}{' '}
                        <span className="text-[11px] font-normal text-muted-foreground">
                          {INVENTORY_UNIT_LABELS[item.unit]}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  Available = on hand − reserved. Usable stock excludes expired and disabled
                  batches and is the quantity relief packages can count on.
                </p>

                <div className="flex flex-wrap gap-2">
                  {canAdjust && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ kind: 'adjust' })}
                    >
                      <SlidersHorizontal aria-hidden="true" />
                      Stock adjustment
                    </Button>
                  )}
                  {canTransfer && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ kind: 'transfer' })}
                      disabled={row.availableQuantity <= 0}
                    >
                      <ArrowLeftRight aria-hidden="true" />
                      Transfer stock
                    </Button>
                  )}
                  {canAdjust && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ kind: 'reserve' })}
                      disabled={usableQuantity <= 0}
                    >
                      <Lock aria-hidden="true" />
                      Reserve
                    </Button>
                  )}
                  {canAdjust && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialog({ kind: 'release' })}
                      disabled={item.quantityReserved <= 0}
                    >
                      <Unlock aria-hidden="true" />
                      Release reservation
                    </Button>
                  )}
                </div>

                {row.isExpiringSoon && !row.isExpired && (
                  <p
                    className={cn(
                      'rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed',
                      row.expiryDays !== null && row.expiryDays <= 21
                        ? 'border-destructive/30 bg-destructive/10 text-destructive'
                        : 'border-warning/40 bg-warning/10 text-foreground',
                    )}
                  >
                    This batch expires on {formatDate(item.expiryDate)} (
                    {row.expiryDays === 0 ? 'today' : `in ${row.expiryDays} day${row.expiryDays === 1 ? '' : 's'}`}
                    ). Prioritise distribution or plan disposal within {EXPIRY_WARNING_DAYS} days of
                    expiry.
                  </p>
                )}
              </SectionPanel>

              <SectionPanel
                title="Used in relief packages"
                description="Packages that include this inventory item."
                bodyClassName="px-0 pb-0 pt-2"
              >
                {data.usedInPackages.length === 0 ? (
                  <EmptyState
                    icon={Package}
                    title="Not used in any package yet"
                    description="Add this item to a relief package to include it in standard household kits."
                    compact
                    action={
                      <Link
                        href="/relief-packages"
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                      >
                        Relief packages
                      </Link>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {data.usedInPackages.map((usage) => (
                      <li
                        key={usage.packageId}
                        className="flex items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/relief-packages/${usage.packageId}`}
                            className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {usage.packageName}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                            <span className="font-mono">{usage.packageCode}</span> ·{' '}
                            {formatNumber(usage.quantity)} {INVENTORY_UNIT_LABELS[item.unit]} per
                            package
                          </p>
                        </div>
                        <StatusBadge
                          label={RELIEF_PACKAGE_STATUS_META[usage.packageStatus].label}
                          tone={RELIEF_PACKAGE_STATUS_META[usage.packageStatus].tone}
                          withDot={false}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </SectionPanel>

              {data.otherLocations.length > 0 && (
                <SectionPanel
                  title="Other lots of this product"
                  description="Stock of the same product held at other storage locations."
                  bodyClassName="px-0 pb-0 pt-2"
                >
                  <ul className="divide-y divide-border">
                    {data.otherLocations.map((lot) => (
                      <li key={lot.itemId} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <Link
                            href={`/inventory/items/${lot.itemId}`}
                            className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {lot.warehouse}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {lot.sku}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-medium text-foreground tabular-nums">
                            {formatNumber(lot.quantityOnHand)}{' '}
                            <span className="text-[11px] font-normal text-muted-foreground">
                              {INVENTORY_UNIT_LABELS[item.unit]}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                            {formatNumber(lot.availableQuantity)} available
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </SectionPanel>
              )}
            </div>
          </div>

          <InventoryItemFormDialog
            open={dialog?.kind === 'edit'}
            onOpenChange={(open) => !open && setDialog(null)}
            row={row}
          />
          <StockReceiveDialog
            open={dialog?.kind === 'receive'}
            onOpenChange={(open) => !open && setDialog(null)}
            item={row}
          />
          <StockAdjustDialog
            open={dialog?.kind === 'adjust'}
            onOpenChange={(open) => !open && setDialog(null)}
            item={row}
          />
          <StockTransferDialog
            open={dialog?.kind === 'transfer'}
            onOpenChange={(open) => !open && setDialog(null)}
            item={row}
          />
          <StockReservationDialog
            open={dialog?.kind === 'reserve' || dialog?.kind === 'release'}
            onOpenChange={(open) => !open && setDialog(null)}
            item={row}
            mode={(dialog?.kind === 'release' ? 'RELEASE' : 'RESERVE') as ReservationMode}
          />
        </>
      ) : null}
    </div>
  )
}
