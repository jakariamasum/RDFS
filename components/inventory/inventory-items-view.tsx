'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Boxes,
  Eye,
  MoreHorizontal,
  PackagePlus,
  Pencil,
  Plus,
  SlidersHorizontal,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { InventoryItemFormDialog } from '@/components/inventory/inventory-item-form-dialog'
import {
  InventoryCategoryBadge,
  InventoryStockBadge,
} from '@/components/inventory/inventory-status'
import { InventorySubnav } from '@/components/inventory/inventory-subnav'
import { StockAdjustDialog } from '@/components/inventory/stock-adjust-dialog'
import { StockReceiveDialog } from '@/components/inventory/stock-receive-dialog'
import { StockTransferDialog } from '@/components/inventory/stock-transfer-dialog'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { INVENTORY_LOCATIONS } from '@/lib/constants/inventory'
import {
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_STOCK_STATE_META,
  INVENTORY_UNIT_LABELS,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { inventoryService } from '@/lib/services'
import {
  INVENTORY_CATEGORIES,
  INVENTORY_STOCK_STATES,
  type InventoryCategory,
  type InventoryItemRow,
  type InventoryQuery,
  type InventoryStockState,
  type PaginatedResult,
  type SortDirection,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'

type ExpiryFilter = 'ALL' | 'EXPIRED' | 'EXPIRING_SOON' | 'OK'
type SortKey = 'name' | 'availableQuantity' | 'stockValueBdt' | 'expiryDate'

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; row: InventoryItemRow }
  | { kind: 'receive'; row: InventoryItemRow }
  | { kind: 'adjust'; row: InventoryItemRow }
  | { kind: 'transfer'; row: InventoryItemRow }
  | null

const EXPIRY_OPTIONS: Array<{ value: ExpiryFilter; label: string }> = [
  { value: 'ALL', label: 'Any expiry' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'EXPIRING_SOON', label: 'Expiring soon' },
  { value: 'OK', label: 'No expiry risk' },
]

export function InventoryItemsView() {
  const router = useRouter()
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'inventory.manage'))
  const canAdjust = Boolean(user && hasPermission(user.role, 'inventory.adjust'))
  const canTransfer = Boolean(user && hasPermission(user.role, 'inventory.transfer'))
  const hasRowActions = canManage || canAdjust || canTransfer

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [category, setCategory] = useState<InventoryCategory | 'ALL'>('ALL')
  const [location, setLocation] = useState<string>('ALL')
  const [status, setStatus] = useState<InventoryStockState | 'ALL'>('ALL')
  const [expiry, setExpiry] = useState<ExpiryFilter>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'name',
    direction: 'asc',
  })
  const [dialog, setDialog] = useState<DialogState>(null)

  useEffect(() => {
    setPage(1)
  }, [search, category, location, status, expiry, sort.key, sort.direction])

  const query = useMemo<InventoryQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      category,
      location,
      status,
      expiry,
      sortBy: sort.key,
      sortDirection: sort.direction,
    }),
    [page, pageSize, search, category, location, status, expiry, sort],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<InventoryItemRow>>(
    actor ? ['inventory-items', actor.id, query] : null,
    () => inventoryService.listItems(actor!, query),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    category !== 'ALL' ||
    location !== 'ALL' ||
    status !== 'ALL' ||
    expiry !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setCategory('ALL')
    setLocation('ALL')
    setStatus('ALL')
    setExpiry('ALL')
  }

  function handleSort(sortKey: string) {
    const key = sortKey as SortKey
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )
  }

  const columns: DataTableColumn<InventoryItemRow>[] = [
    {
      id: 'item',
      header: 'Item',
      sortKey: 'name',
      cell: (row) => (
        <div className="min-w-[200px] space-y-1">
          <Link
            href={`/inventory/items/${row.item.id}`}
            className="text-sm font-medium text-foreground hover:text-primary hover:underline"
          >
            {row.item.name}
          </Link>
          <p className="font-mono text-[11px] text-muted-foreground">{row.item.sku}</p>
          {row.item.description && (
            <p className="line-clamp-2 max-w-[280px] text-xs leading-relaxed text-muted-foreground">
              {row.item.description}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      cell: (row) => <InventoryCategoryBadge category={row.item.category} />,
    },
    {
      id: 'location',
      header: 'Location',
      cell: (row) => (
        <p className="max-w-[170px] text-xs leading-relaxed whitespace-normal text-muted-foreground">
          {row.item.warehouse}
        </p>
      ),
    },
    {
      id: 'available',
      header: 'Available',
      sortKey: 'availableQuantity',
      align: 'right',
      cell: (row) => (
        <div className="min-w-[110px] whitespace-nowrap">
          <p
            className={cn(
              'text-sm font-semibold tabular-nums',
              row.stockState === 'OUT_OF_STOCK' ? 'text-destructive' : 'text-foreground',
            )}
          >
            {formatNumber(row.availableQuantity)}{' '}
            <span className="text-[11px] font-normal text-muted-foreground">
              {INVENTORY_UNIT_LABELS[row.item.unit]}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            min {formatNumber(row.item.reorderLevel)}
            {row.item.quantityReserved > 0
              ? ` · ${formatNumber(row.item.quantityReserved)} reserved`
              : ''}
          </p>
        </div>
      ),
    },
    {
      id: 'value',
      header: 'Stock value',
      sortKey: 'stockValueBdt',
      align: 'right',
      cell: (row) => (
        <div className="min-w-[110px] whitespace-nowrap">
          <p className="text-sm text-foreground tabular-nums">{formatBdt(row.stockValueBdt)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {formatBdt(row.item.unitCostBdt)} / {INVENTORY_UNIT_LABELS[row.item.unit]}
          </p>
        </div>
      ),
    },
    {
      id: 'expiry',
      header: 'Expiry',
      sortKey: 'expiryDate',
      cell: (row) => (
        <div className="min-w-[110px] whitespace-nowrap">
          <p className="text-xs text-foreground tabular-nums">
            {row.item.expiryDate ? formatDate(row.item.expiryDate) : '—'}
          </p>
          {row.item.expiryDate && (
            <p
              className={cn(
                'mt-0.5 text-[11px]',
                row.isExpired
                  ? 'font-medium text-destructive'
                  : row.isExpiringSoon
                    ? 'font-medium text-warning-foreground dark:text-warning'
                    : 'text-muted-foreground',
              )}
            >
              {row.isExpired
                ? `Expired ${Math.abs(row.expiryDays ?? 0)}d ago`
                : row.isExpiringSoon
                  ? `In ${row.expiryDays}d`
                  : `${row.expiryDays}d left`}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Item status',
      cell: (row) => <InventoryStockBadge state={row.stockState} />,
    },
  ]

  if (hasRowActions) {
    columns.push({
      id: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      headerClassName: 'pr-5',
      className: 'pr-3',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Actions for ${row.item.name}`}
            className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              onClick={() => router.push(`/inventory/items/${row.item.id}`)}
              className="gap-2 py-1.5"
            >
              <Eye aria-hidden="true" />
              View item
            </DropdownMenuItem>
            {canManage && (
              <DropdownMenuItem
                onClick={() => setDialog({ kind: 'edit', row })}
                className="gap-2 py-1.5"
              >
                <Pencil aria-hidden="true" />
                Edit item
              </DropdownMenuItem>
            )}
            {(canAdjust || canTransfer) && <DropdownMenuSeparator />}
            {canAdjust && (
              <DropdownMenuItem
                onClick={() => setDialog({ kind: 'receive', row })}
                className="gap-2 py-1.5"
              >
                <ArrowDownToLine aria-hidden="true" />
                Receive stock
              </DropdownMenuItem>
            )}
            {canAdjust && (
              <DropdownMenuItem
                onClick={() => setDialog({ kind: 'adjust', row })}
                className="gap-2 py-1.5"
              >
                <SlidersHorizontal aria-hidden="true" />
                Stock adjustment
              </DropdownMenuItem>
            )}
            {canTransfer && (
              <DropdownMenuItem
                onClick={() => setDialog({ kind: 'transfer', row })}
                className="gap-2 py-1.5"
              >
                <ArrowLeftRight aria-hidden="true" />
                Transfer stock
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    })
  }

  return (
    <div className="space-y-6">
      <InventorySubnav />

      <PageHeader
        icon={Boxes}
        title="Inventory items"
        description="Every relief item in stock, with available quantity, reserved stock, minimum level, storage location, unit cost, expiry and status."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} item{data.total === 1 ? '' : 's'} match the current view
            </span>
          ) : undefined
        }
        actions={
          <>
            <Link
              href="/inventory/transactions"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              <ArrowLeftRight aria-hidden="true" />
              Transactions
            </Link>
            {canManage && (
              <Button type="button" onClick={() => setDialog({ kind: 'create' })}>
                <Plus aria-hidden="true" />
                Add item
              </Button>
            )}
          </>
        }
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Inventory items">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search item name, code, description or warehouse…"
            ariaLabel="Search inventory items"
            containerClassName="w-full lg:max-w-[360px]"
          />
          <FilterPopover
            title="Filter inventory items"
            filters={[
              {
                key: 'category',
                label: 'Category',
                value: category,
                options: [
                  { value: 'ALL', label: 'All categories' },
                  ...INVENTORY_CATEGORIES.map((value) => ({
                    value,
                    label: INVENTORY_CATEGORY_LABELS[value],
                  })),
                ],
                onChange: (value) => setCategory(value as InventoryCategory | 'ALL'),
              },
              {
                key: 'location',
                label: 'Storage location',
                value: location,
                options: [
                  { value: 'ALL', label: 'All locations' },
                  ...INVENTORY_LOCATIONS.map((value) => ({ value, label: value })),
                ],
                onChange: setLocation,
              },
              {
                key: 'status',
                label: 'Item status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...INVENTORY_STOCK_STATES.map((value) => ({
                    value,
                    label: INVENTORY_STOCK_STATE_META[value].label,
                  })),
                ],
                onChange: (value) => setStatus(value as InventoryStockState | 'ALL'),
              },
              {
                key: 'expiry',
                label: 'Expiry',
                value: expiry,
                options: EXPIRY_OPTIONS,
                onChange: (value) => setExpiry(value as ExpiryFilter),
              },
            ]}
            onClear={clearFilters}
          />
          <div className="ml-auto flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          getRowId={(row) => row.item.id}
          caption="Inventory items"
          isLoading={isLoading}
          error={error}
          onRetry={() => mutate()}
          sort={sort}
          onSortChange={handleSort}
          empty={
            <EmptyState
              icon={PackagePlus}
              title={hasActiveFilters ? 'No inventory items match these filters' : 'No inventory items yet'}
              description={
                hasActiveFilters
                  ? 'Try a different search term or clear the filters to see all stock items.'
                  : canManage
                    ? 'Add your first relief item to start tracking stock, receipts and transfers.'
                    : 'Items will appear here once they are added to the inventory catalogue.'
              }
              action={
                hasActiveFilters ? (
                  <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : canManage ? (
                  <Button type="button" size="sm" onClick={() => setDialog({ kind: 'create' })}>
                    <Plus aria-hidden="true" />
                    Add item
                  </Button>
                ) : undefined
              }
            />
          }
          footer={
            data ? (
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next)
                  setPage(1)
                }}
                itemLabel="items"
              />
            ) : undefined
          }
        />
      </section>

      <InventoryItemFormDialog
        open={dialog?.kind === 'create' || dialog?.kind === 'edit'}
        onOpenChange={(open) => !open && setDialog(null)}
        row={dialog?.kind === 'edit' ? dialog.row : null}
      />
      <StockReceiveDialog
        open={dialog?.kind === 'receive'}
        onOpenChange={(open) => !open && setDialog(null)}
        item={dialog?.kind === 'receive' ? dialog.row : null}
      />
      <StockAdjustDialog
        open={dialog?.kind === 'adjust'}
        onOpenChange={(open) => !open && setDialog(null)}
        item={dialog?.kind === 'adjust' ? dialog.row : null}
      />
      <StockTransferDialog
        open={dialog?.kind === 'transfer'}
        onOpenChange={(open) => !open && setDialog(null)}
        item={dialog?.kind === 'transfer' ? dialog.row : null}
      />
    </div>
  )
}
