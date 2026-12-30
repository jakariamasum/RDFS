'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  FilterX,
  ScrollText,
  Shuffle,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { TableSkeleton } from '@/components/shared/table-skeleton'
import { Button, buttonVariants } from '@/components/ui/button'
import { InventorySubnav } from '@/components/inventory/inventory-subnav'
import { InventoryTransactionTable } from '@/components/inventory/inventory-transaction-table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { INVENTORY_LOCATIONS } from '@/lib/constants/inventory'
import { INVENTORY_TRANSACTION_TYPE_META } from '@/lib/constants/labels'
import { inventoryService } from '@/lib/services'
import {
  INVENTORY_TRANSACTION_TYPES,
  type InventoryItemDetailData,
  type InventoryTransactionListData,
  type InventoryTransactionQuery,
  type InventoryTransactionType,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdtCompact, formatNumber } from '@/lib/utils/format'

type DirectionFilter = 'ALL' | 'IN' | 'OUT'

const DIRECTION_OPTIONS: Array<{ value: DirectionFilter; label: string }> = [
  { value: 'ALL', label: 'All directions' },
  { value: 'IN', label: 'Stock in' },
  { value: 'OUT', label: 'Stock out' },
]

export function InventoryTransactionsView({ initialItemId }: { initialItemId?: string }) {
  const { actor } = useAuth()
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [type, setType] = useState<InventoryTransactionType | 'ALL'>('ALL')
  const [location, setLocation] = useState('ALL')
  const [direction, setDirection] = useState<DirectionFilter>('ALL')
  const [itemId, setItemId] = useState<string | null>(initialItemId ?? null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search, type, location, direction, itemId])

  const query = useMemo<InventoryTransactionQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      type,
      location,
      direction,
      itemId: itemId ?? undefined,
      sortDirection: 'desc',
    }),
    [page, pageSize, search, type, location, direction, itemId],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<InventoryTransactionListData>(
    actor ? ['inventory-transactions', actor.id, query] : null,
    () => inventoryService.listTransactions(actor!, query),
  )

  const { data: itemData } = useServiceQuery<InventoryItemDetailData>(
    actor && itemId ? ['inventory-item', actor.id, itemId] : null,
    () => inventoryService.getItem(actor!, itemId!),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 || type !== 'ALL' || location !== 'ALL' || direction !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setType('ALL')
    setLocation('ALL')
    setDirection('ALL')
  }

  const stats = data?.stats
  const movementCount = (stats?.adjusted ?? 0) + (stats?.transferred ?? 0)

  return (
    <div className="space-y-6">
      <InventorySubnav />

      <PageHeader
        icon={ArrowLeftRight}
        title="Stock transactions"
        description="The complete stock ledger — every receipt, adjustment, transfer, reservation, release and distribution with the quantity before and after."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} ledger entr{data.total === 1 ? 'y' : 'ies'} match the current view
            </span>
          ) : undefined
        }
        actions={
          <Link href="/inventory/items" className={cn(buttonVariants({ variant: 'outline' }))}>
            <ScrollText aria-hidden="true" />
            Inventory items
          </Link>
        }
      />

      {itemId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
          <p className="text-sm text-foreground">
            Showing the ledger for{' '}
            <span className="font-medium">
              {itemData ? itemData.row.item.name : 'one inventory item'}
            </span>
            {itemData && (
              <span className="font-mono text-xs text-muted-foreground"> ({itemData.row.item.sku})</span>
            )}
            .
          </p>
          <div className="flex items-center gap-2">
            {itemId && (
              <Link
                href={`/inventory/items/${itemId}`}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Open item
              </Link>
            )}
            <Button variant="ghost" size="sm" onClick={() => setItemId(null)}>
              <FilterX aria-hidden="true" />
              Clear item filter
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ledger entries"
          value={stats?.total ?? 0}
          icon={ArrowLeftRight}
          hint="Matching the current filters"
        />
        <StatCard
          label="Stock received"
          value={stats?.received ?? 0}
          icon={ArrowDownToLine}
          tone="success"
          hint={`${formatBdtCompact(stats?.receivedValueBdt ?? 0)} at current unit cost`}
        />
        <StatCard
          label="Stock distributed"
          value={stats?.distributed ?? 0}
          icon={ArrowUpFromLine}
          tone={stats && stats.distributed > 0 ? 'navy' : 'default'}
          hint={`${formatBdtCompact(stats?.distributedValueBdt ?? 0)} at current unit cost`}
        />
        <StatCard
          label="Adjustments & transfers"
          value={movementCount}
          icon={Shuffle}
          tone={stats && stats.transferred > 0 ? 'info' : 'default'}
          hint={`${stats?.reserved ?? 0} reserved · ${stats?.released ?? 0} released`}
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Stock ledger">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search transaction, item, reference, user or reason…"
            ariaLabel="Search stock transactions"
            containerClassName="w-full lg:max-w-[360px]"
          />
          <FilterPopover
            title="Filter stock transactions"
            filters={[
              {
                key: 'type',
                label: 'Transaction type',
                value: type,
                options: [
                  { value: 'ALL', label: 'All types' },
                  ...INVENTORY_TRANSACTION_TYPES.map((value) => ({
                    value,
                    label: INVENTORY_TRANSACTION_TYPE_META[value].label,
                  })),
                ],
                onChange: (value) => setType(value as InventoryTransactionType | 'ALL'),
              },
              {
                key: 'location',
                label: 'Location',
                value: location,
                options: [
                  { value: 'ALL', label: 'All locations' },
                  ...INVENTORY_LOCATIONS.map((value) => ({ value, label: value })),
                ],
                onChange: setLocation,
              },
              {
                key: 'direction',
                label: 'Direction',
                value: direction,
                options: DIRECTION_OPTIONS,
                onChange: (value) => setDirection(value as DirectionFilter),
              },
            ]}
            onClear={clearFilters}
          />
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none lg:ml-auto"
            >
              Clear filters
            </button>
          )}
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} columns={7} />
        ) : error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : data && data.items.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="No stock transactions match these filters"
            description={
              hasActiveFilters || itemId
                ? 'Try a different search term or clear the filters to see the full stock ledger.'
                : 'Receive stock or record a stock adjustment and the movement will appear in this ledger.'
            }
            action={
              hasActiveFilters ? (
                <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <InventoryTransactionTable
              transactions={data?.items ?? []}
              showItem
              linkItems={!itemId}
              caption="Stock transactions"
            />
            {data && (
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
                itemLabel="transactions"
              />
            )}
          </>
        )}
      </section>
    </div>
  )
}
