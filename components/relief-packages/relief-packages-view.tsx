'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  CircleX,
  Package,
  Plus,
  Power,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { Button, buttonVariants } from '@/components/ui/button'
import { InventorySubnav } from '@/components/inventory/inventory-subnav'
import {
  PackageAvailabilityBadge,
  PackageStatusBadge,
} from '@/components/relief-packages/relief-package-status'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  INVENTORY_UNIT_LABELS,
  PACKAGE_AVAILABILITY_META,
  RELIEF_PACKAGE_STATUS_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import {
  getErrorMessage,
  reliefPackageService,
} from '@/lib/services'
import {
  PACKAGE_AVAILABILITY_STATES,
  RELIEF_PACKAGE_STATUSES,
  type PackageAvailabilityState,
  type PaginatedResult,
  type ReliefPackageDashboardData,
  type ReliefPackageFormOptions,
  type ReliefPackageQuery,
  type ReliefPackageRow,
  type ReliefPackageStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatNumber } from '@/lib/utils/format'

export function ReliefPackagesView() {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'packages.manage'))
  const refreshIntake = useIntakeRefresh()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<ReliefPackageStatus | 'ALL'>('ALL')
  const [availability, setAvailability] = useState<PackageAvailabilityState | 'ALL'>('ALL')
  const [campaignId, setCampaignId] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search, status, availability, campaignId])

  const query = useMemo<ReliefPackageQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      status,
      availability,
      campaignId,
      sortBy: 'name',
      sortDirection: 'asc',
    }),
    [page, pageSize, search, status, availability, campaignId],
  )

  const {
    data: dashboard,
    error: dashboardError,
    isLoading: dashboardLoading,
    mutate: mutateDashboard,
  } = useServiceQuery<ReliefPackageDashboardData>(
    actor ? ['relief-package-dashboard', actor.id] : null,
    () => reliefPackageService.getDashboard(actor!),
  )

  const { data: options } = useServiceQuery<ReliefPackageFormOptions>(
    actor ? ['package-options', actor.id] : null,
    () => reliefPackageService.getFormOptions(actor!),
  )

  const {
    data: list,
    error: listError,
    isLoading: listLoading,
    mutate: mutateList,
  } = useServiceQuery<PaginatedResult<ReliefPackageRow>>(
    actor ? ['relief-packages', actor.id, query] : null,
    () => reliefPackageService.list(actor!, query),
  )

  const campaignOptions = options?.campaigns ?? []
  const stats = dashboard?.stats

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== 'ALL' ||
    availability !== 'ALL' ||
    campaignId !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setAvailability('ALL')
    setCampaignId('ALL')
  }

  async function toggleStatus(row: ReliefPackageRow) {
    if (!actor) return
    const next: ReliefPackageStatus = row.pkg.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setBusyId(row.pkg.id)
    try {
      const result = await reliefPackageService.setStatus(actor, row.pkg.id, next)
      toast.success(next === 'ACTIVE' ? 'Relief package enabled' : 'Relief package disabled', {
        description: `${result.pkg.code} — ${result.pkg.name}`,
      })
      await refreshIntake()
    } catch (toggleError) {
      toast.error('Could not update the package status', {
        description: getErrorMessage(toggleError),
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <InventorySubnav />

      <PageHeader
        icon={Package}
        title="Relief packages"
        description="Standard household kits built from inventory items. Configure quantities, link packages to campaigns and check whether current stock can build them."
        meta={
          dashboard ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(dashboard.stats.totalPackages)} package
              {dashboard.stats.totalPackages === 1 ? '' : 's'} ·{' '}
              {formatNumber(dashboard.stats.activePackages)} enabled
            </span>
          ) : undefined
        }
        actions={
          <>
            <Link href="/inventory" className={cn(buttonVariants({ variant: 'outline' }))}>
              Inventory overview
            </Link>
            {canManage && (
              <Link href="/relief-packages/new" className={cn(buttonVariants({ variant: 'default' }))}>
                <Plus aria-hidden="true" />
                New package
              </Link>
            )}
          </>
        }
      />

      {dashboardLoading ? (
        <LoadingSkeleton variant="page" />
      ) : dashboardError && !dashboard ? (
        <ErrorState error={dashboardError} onRetry={() => mutateDashboard()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Relief packages"
              value={stats?.totalPackages ?? 0}
              icon={Package}
              hint={`${stats?.activePackages ?? 0} enabled · ${stats?.inactivePackages ?? 0} disabled`}
            />
            <StatCard
              label="Estimated value"
              value={formatBdt(stats?.totalEstimatedValueBdt ?? 0)}
              icon={Wallet}
              hint="One of each package at current unit cost"
            />
            <StatCard
              label="Enough stock"
              value={stats?.availablePackages ?? 0}
              icon={CheckCircle2}
              tone={stats && stats.availablePackages > 0 ? 'success' : 'default'}
              hint="At least one package can be built"
            />
            <StatCard
              label="Partially available"
              value={stats?.partialPackages ?? 0}
              icon={TriangleAlert}
              tone={stats && stats.partialPackages > 0 ? 'warning' : 'default'}
              hint="Some items are short for one package"
            />
            <StatCard
              label="Insufficient stock"
              value={stats?.unavailablePackages ?? 0}
              icon={CircleX}
              tone={stats && stats.unavailablePackages > 0 ? 'danger' : 'default'}
              hint="No item line has enough usable stock"
            />
            <StatCard
              label="Linked campaigns"
              value={stats?.linkedCampaigns ?? 0}
              icon={Package}
              hint="Campaigns using at least one package"
            />
          </div>

          <section className="rounded-xl border border-border bg-card" aria-label="Relief packages">
            <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
              <SearchInput
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search package name, code, item or campaign…"
                ariaLabel="Search relief packages"
                containerClassName="w-full lg:max-w-[360px]"
              />
              <FilterPopover
                title="Filter relief packages"
                filters={[
                  {
                    key: 'status',
                    label: 'Package status',
                    value: status,
                    options: [
                      { value: 'ALL', label: 'All statuses' },
                      ...RELIEF_PACKAGE_STATUSES.map((value) => ({
                        value,
                        label: RELIEF_PACKAGE_STATUS_META[value].label,
                      })),
                    ],
                    onChange: (value) => setStatus(value as ReliefPackageStatus | 'ALL'),
                  },
                  {
                    key: 'availability',
                    label: 'Stock availability',
                    value: availability,
                    options: [
                      { value: 'ALL', label: 'All availability' },
                      ...PACKAGE_AVAILABILITY_STATES.map((value) => ({
                        value,
                        label: PACKAGE_AVAILABILITY_META[value].label,
                      })),
                    ],
                    onChange: (value) => setAvailability(value as PackageAvailabilityState | 'ALL'),
                  },
                  {
                    key: 'campaignId',
                    label: 'Campaign',
                    value: campaignId,
                    options: [
                      { value: 'ALL', label: 'All campaigns' },
                      ...campaignOptions.map((campaign) => ({
                        value: campaign.id,
                        label: `${campaign.code} · ${campaign.title}`,
                      })),
                    ],
                    onChange: setCampaignId,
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

            {listLoading ? (
              <div className="p-4">
                <LoadingSkeleton variant="cards" rows={6} />
              </div>
            ) : listError && !list ? (
              <div className="p-4">
                <ErrorState error={listError} onRetry={() => mutateList()} />
              </div>
            ) : list && list.items.length === 0 ? (
              <EmptyState
                icon={Package}
                title={
                  hasActiveFilters
                    ? 'No relief packages match these filters'
                    : 'No relief packages defined yet'
                }
                description={
                  hasActiveFilters
                    ? 'Try a different search term or clear the filters to see every package.'
                    : 'Create a standard package such as an Emergency Food Package and configure the items each household receives.'
                }
                action={
                  hasActiveFilters ? (
                    <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : canManage ? (
                    <Link
                      href="/relief-packages/new"
                      className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
                    >
                      <Plus aria-hidden="true" />
                      New package
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
                  {(list?.items ?? []).map((row) => {
                    const { pkg } = row
                    const previewLimit = 4
                    const preview = row.itemPreview.slice(0, previewLimit)
                    const remaining = row.itemPreview.length - preview.length
                    return (
                      <article
                        key={pkg.id}
                        className="flex flex-col rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-sm sm:p-5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] text-muted-foreground">{pkg.code}</p>
                            <Link
                              href={`/relief-packages/${pkg.id}`}
                              className="mt-1 block text-base font-semibold text-foreground hover:text-primary hover:underline"
                            >
                              {pkg.name}
                            </Link>
                            {pkg.description && (
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                {pkg.description}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <PackageStatusBadge status={pkg.status} />
                            <PackageAvailabilityBadge availability={row.availability} />
                          </div>
                        </div>

                        <div className="mt-4 flex-1">
                          <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                            Package contents
                          </p>
                          <ul className="mt-2 space-y-1.5">
                            {preview.map((item) => (
                              <li
                                key={item.inventoryItemId}
                                className="flex items-baseline justify-between gap-3 text-xs"
                              >
                                <span
                                  className={cn(
                                    'min-w-0 truncate',
                                    item.sufficient ? 'text-foreground' : 'text-destructive',
                                  )}
                                >
                                  {item.name}
                                </span>
                                <span className="shrink-0 text-muted-foreground tabular-nums">
                                  {formatNumber(item.quantity)}{' '}
                                  {item.unit ? INVENTORY_UNIT_LABELS[item.unit] : ''}
                                </span>
                              </li>
                            ))}
                            {remaining > 0 && (
                              <li className="text-[11px] text-muted-foreground">
                                +{remaining} more item{remaining === 1 ? '' : 's'}
                              </li>
                            )}
                            {preview.length === 0 && (
                              <li className="text-xs text-muted-foreground">No items configured.</li>
                            )}
                          </ul>
                          {row.shortageCount > 0 && (
                            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed font-medium text-destructive">
                              <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                              {row.shortageCount} item line{row.shortageCount === 1 ? '' : 's'} short
                              of usable stock for one package.
                            </p>
                          )}
                        </div>

                        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-3 text-xs">
                          <div>
                            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">
                              Estimated value
                            </dt>
                            <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                              {formatBdt(row.estimatedValueBdt)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">
                              Buildable now
                            </dt>
                            <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                              {formatNumber(row.buildablePackages)} package
                              {row.buildablePackages === 1 ? '' : 's'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">
                              Items
                            </dt>
                            <dd className="mt-0.5 text-foreground tabular-nums">
                              {row.itemCount} line{row.itemCount === 1 ? '' : 's'} ·{' '}
                              {formatNumber(row.totalUnits)} units
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">
                              Campaigns
                            </dt>
                            <dd className="mt-0.5 text-foreground tabular-nums">
                              {row.campaigns.length === 0
                                ? 'Not linked'
                                : `${row.campaigns.length} linked`}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-4 flex items-center gap-2">
                          <Link
                            href={`/relief-packages/${pkg.id}`}
                            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'flex-1')}
                          >
                            View details
                          </Link>
                          {canManage && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => toggleStatus(row)}
                              disabled={busyId === pkg.id}
                              aria-label={
                                pkg.status === 'ACTIVE'
                                  ? `Disable ${pkg.name}`
                                  : `Enable ${pkg.name}`
                              }
                            >
                              <Power aria-hidden="true" />
                              {busyId === pkg.id
                                ? 'Saving…'
                                : pkg.status === 'ACTIVE'
                                  ? 'Disable'
                                  : 'Enable'}
                            </Button>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
                {list && (
                  <Pagination
                    page={list.page}
                    pageSize={list.pageSize}
                    total={list.total}
                    totalPages={list.totalPages}
                    onPageChange={setPage}
                    onPageSizeChange={(next) => {
                      setPageSize(next)
                      setPage(1)
                    }}
                    itemLabel="packages"
                  />
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
