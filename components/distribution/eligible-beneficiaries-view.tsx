'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, UserCheck, Users } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import { DistributionStatusBadge, EntitlementStatusBadge } from '@/components/distribution/distribution-status'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { DISTRIBUTION_STATUS_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { distributionService } from '@/lib/services'
import type {
  DistributionFormOptions,
  EligibleBeneficiaryListData,
  EligibleBeneficiaryQuery,
  EligibleBeneficiaryRow,
  EntitlementStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatNumber } from '@/lib/utils/format'

type ReadinessFilter = 'ALL' | 'READY' | 'BLOCKED'
type EntitlementFilter = EntitlementStatus | 'NOT_ISSUED' | 'ALL'

export function EligibleBeneficiariesView() {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'distribution.manage'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [campaignId, setCampaignId] = useState('ALL')
  const [entitlementStatus, setEntitlementStatus] = useState<EntitlementFilter>('ALL')
  const [readiness, setReadiness] = useState<ReadinessFilter>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search, campaignId, entitlementStatus, readiness])

  const query = useMemo<EligibleBeneficiaryQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      campaignId,
      entitlementStatus,
      readiness,
      sortBy: 'beneficiaryName',
      sortDirection: 'asc',
    }),
    [page, pageSize, search, campaignId, entitlementStatus, readiness],
  )

  const { data: options } = useServiceQuery<DistributionFormOptions>(
    actor ? ['distribution-options', actor.id] : null,
    () => distributionService.getFormOptions(actor!),
  )

  const { data, error, isLoading, mutate } = useServiceQuery<EligibleBeneficiaryListData>(
    actor ? ['eligible-beneficiaries', actor.id, query] : null,
    () => distributionService.listEligibleBeneficiaries(actor!, query),
  )

  const campaignOptions = options?.campaigns ?? []
  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    campaignId !== 'ALL' ||
    entitlementStatus !== 'ALL' ||
    readiness !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setCampaignId('ALL')
    setEntitlementStatus('ALL')
    setReadiness('ALL')
  }

  const rows: EligibleBeneficiaryRow[] = data?.rows ?? []

  return (
    <div className="space-y-6">
      <DistributionSubnav />

      <PageHeader
        icon={Users}
        title="Eligible households"
        description="Households whose eligibility assessment is ELIGIBLE for an active campaign. Each household holds one unique entitlement per campaign, keyed by campaign and beneficiary."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.stats.eligibleHouseholds)} eligible household
              {data.stats.eligibleHouseholds === 1 ? '' : 's'} ·{' '}
              {formatNumber(data.stats.awaitingDistribution)} ready to distribute
            </span>
          ) : undefined
        }
        actions={
          canManage ? (
            <Link href="/distribution/new" className={cn(buttonVariants({ variant: 'default' }))}>
              <UserCheck aria-hidden="true" />
              New distribution
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Eligible households"
          value={data?.stats.eligibleHouseholds ?? 0}
          icon={Users}
          hint="Assessed ELIGIBLE with a verified beneficiary record"
        />
        <StatCard
          label="Ready to distribute"
          value={data?.stats.awaitingDistribution ?? 0}
          icon={UserCheck}
          tone={data && data.stats.awaitingDistribution > 0 ? 'success' : 'default'}
          hint="Campaign active and entitlement available"
        />
        <StatCard
          label="Entitlements reserved"
          value={data?.stats.reserved ?? 0}
          icon={Users}
          tone={data && data.stats.reserved > 0 ? 'info' : 'default'}
          hint="Held by a pending, confirmed or flagged distribution"
        />
        <StatCard
          label="Entitlements consumed"
          value={data?.stats.consumed ?? 0}
          icon={Users}
          tone={data && data.stats.consumed > 0 ? 'navy' : 'default'}
          hint="Completed handovers — duplicate distribution blocked"
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Eligible households">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search household, code, phone, campaign or entitlement…"
            ariaLabel="Search eligible households"
            containerClassName="w-full lg:max-w-[380px]"
          />
          <FilterPopover
            title="Filter eligible households"
            filters={[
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
              {
                key: 'entitlementStatus',
                label: 'Entitlement',
                value: entitlementStatus,
                options: [
                  { value: 'ALL', label: 'All entitlements' },
                  { value: 'AVAILABLE', label: 'Available' },
                  { value: 'RESERVED', label: 'Reserved' },
                  { value: 'CONSUMED', label: 'Consumed' },
                  { value: 'NOT_ISSUED', label: 'Not issued' },
                ],
                onChange: (value) => setEntitlementStatus(value as EntitlementFilter),
              },
              {
                key: 'readiness',
                label: 'Readiness',
                value: readiness,
                options: [
                  { value: 'ALL', label: 'All households' },
                  { value: 'READY', label: 'Ready to distribute' },
                  { value: 'BLOCKED', label: 'Blocked' },
                ],
                onChange: (value) => setReadiness(value as ReadinessFilter),
              },
            ]}
            onClear={clearFilters}
          />
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="lg:ml-auto">
              Clear filters
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="p-4">
            <LoadingSkeleton variant="table" rows={6} />
          </div>
        ) : error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              hasActiveFilters
                ? 'No eligible households match these filters'
                : 'No eligible households yet'
            }
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see every eligible household.'
                : 'Households appear here once their application is verified and the eligibility assessment returns ELIGIBLE for a campaign.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[190px] pl-5">Household</TableHead>
                    <TableHead className="min-w-[200px]">Campaign</TableHead>
                    <TableHead className="min-w-[160px]">Entitlement</TableHead>
                    <TableHead className="min-w-[180px]">Previous distribution</TableHead>
                    <TableHead className="min-w-[120px]">Assessed</TableHead>
                    <TableHead className="min-w-[170px] pr-5 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.entitlementKey} className="align-top">
                      <TableCell className="whitespace-normal pl-5">
                        <p className="text-sm font-medium text-foreground">{row.beneficiaryName}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          {row.beneficiaryCode}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {row.householdSize} members · {row.locationLabel}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <p className="text-sm text-foreground">{row.campaignTitle}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          {row.campaignCode}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {row.entitlementCode ? (
                          <p className="font-mono text-[11px] text-muted-foreground">{row.entitlementCode}</p>
                        ) : (
                          <p className="text-xs text-muted-foreground">Not issued yet</p>
                        )}
                        <div className="mt-1">
                          <EntitlementStatusBadge status={row.entitlementStatus} />
                        </div>
                        <p className="mt-1 font-mono text-[10px] break-all text-muted-foreground">
                          {row.entitlementKey}
                        </p>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {row.previousDistributionCode && row.previousDistributionStatus ? (
                          <>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {row.previousDistributionCode}
                            </p>
                            <div className="mt-1">
                              <DistributionStatusBadge status={row.previousDistributionStatus} />
                            </div>
                          </>
                        ) : (
                          <p className="text-xs text-muted-foreground">None</p>
                        )}
                        {row.blockers.length > 0 && (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-destructive">
                            {row.blockers[0]}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatDate(row.assessedAt)}
                        <p className="mt-0.5 font-mono text-[10px]">{row.assessmentCode}</p>
                      </TableCell>
                      <TableCell className="pr-5 text-right whitespace-normal">
                        {canManage ? (
                          row.distributable ? (
                            <Link
                              href={`/distribution/new?campaignId=${row.campaignId}&beneficiaryId=${row.beneficiaryId}`}
                              className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
                            >
                              Distribute
                              <ArrowUpRight aria-hidden="true" />
                            </Link>
                          ) : (
                            <Link
                              href={`/distribution/new?campaignId=${row.campaignId}&beneficiaryId=${row.beneficiaryId}`}
                              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                            >
                              Review record
                            </Link>
                          )
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            {row.distributable
                              ? 'Ready for distribution'
                              : row.previousDistributionStatus
                                ? DISTRIBUTION_STATUS_META[row.previousDistributionStatus].label
                                : 'Blocked'}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {data && (
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
                itemLabel="eligible households"
              />
            )}
          </>
        )}
      </section>

      <SectionPanel
        title="How entitlement blocking works"
        description="A household can only receive one distribution per campaign."
        bodyClassName="grid gap-3 text-xs leading-relaxed text-muted-foreground sm:grid-cols-3"
      >
        <p>
          <span className="font-medium text-foreground">Available.</span> The household can be given its
          entitlement once the campaign is active.
        </p>
        <p>
          <span className="font-medium text-foreground">Reserved.</span> A pending, confirmed or flagged
          distribution holds the entitlement. New distributions for the same campaign are blocked.
        </p>
        <p>
          <span className="font-medium text-foreground">Consumed.</span> The package was handed over. The
          household cannot receive a second distribution in this campaign.
        </p>
      </SectionPanel>
    </div>
  )
}
