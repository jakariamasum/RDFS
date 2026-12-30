'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, History, Truck } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { Button, buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import { DistributionStatusBadge } from '@/components/distribution/distribution-status'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { DISTRIBUTION_STATUS_META } from '@/lib/constants/labels'
import { distributionService } from '@/lib/services'
import {
  DISTRIBUTION_STATUSES,
  type DistributionFormOptions,
  type DistributionQuery,
  type DistributionRow,
  type DistributionStatus,
  type PaginatedResult,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'

export function DistributionHistoryView() {
  const { actor } = useAuth()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<DistributionStatus | 'ALL'>('ALL')
  const [campaignId, setCampaignId] = useState('ALL')
  const [officerId, setOfficerId] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search, status, campaignId, officerId])

  const query = useMemo<DistributionQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      status,
      campaignId,
      officerId,
      sortBy: 'distributionDate',
      sortDirection: 'desc',
    }),
    [page, pageSize, search, status, campaignId, officerId],
  )

  const { data: options } = useServiceQuery<DistributionFormOptions>(
    actor ? ['distribution-options', actor.id] : null,
    () => distributionService.getFormOptions(actor!),
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<DistributionRow>>(
    actor ? ['distributions', actor.id, query] : null,
    () => distributionService.list(actor!, query),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 || status !== 'ALL' || campaignId !== 'ALL' || officerId !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setCampaignId('ALL')
    setOfficerId('ALL')
  }

  return (
    <div className="space-y-6">
      <DistributionSubnav />

      <PageHeader
        icon={History}
        title="Distribution history"
        description="Every distribution record in scope — completed handovers, open reservations, flagged records and cancellations with their recorded reasons."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} record{data.total === 1 ? '' : 's'}
            </span>
          ) : undefined
        }
        actions={
          <Link href="/distribution/new" className={cn(buttonVariants({ variant: 'default' }))}>
            New distribution
            <ArrowUpRight aria-hidden="true" />
          </Link>
        }
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Distribution records">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search code, receipt, household, campaign, package or officer…"
            ariaLabel="Search distribution records"
            containerClassName="w-full lg:max-w-[400px]"
          />
          <FilterPopover
            title="Filter distribution records"
            filters={[
              {
                key: 'status',
                label: 'Status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...DISTRIBUTION_STATUSES.map((value) => ({
                    value,
                    label: DISTRIBUTION_STATUS_META[value].label,
                  })),
                ],
                onChange: (value) => setStatus(value as DistributionStatus | 'ALL'),
              },
              {
                key: 'campaignId',
                label: 'Campaign',
                value: campaignId,
                options: [
                  { value: 'ALL', label: 'All campaigns' },
                  ...(options?.campaigns ?? []).map((campaign) => ({
                    value: campaign.id,
                    label: `${campaign.code} · ${campaign.title}`,
                  })),
                ],
                onChange: setCampaignId,
              },
              {
                key: 'officerId',
                label: 'Field officer',
                value: officerId,
                options: [
                  { value: 'ALL', label: 'All officers' },
                  ...(options?.officers ?? []).map((officer) => ({
                    value: officer.id,
                    label: officer.name,
                  })),
                ],
                onChange: setOfficerId,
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
            <LoadingSkeleton variant="table" rows={7} />
          </div>
        ) : error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={Truck}
            title={hasActiveFilters ? 'No distributions match these filters' : 'No distributions recorded yet'}
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see every distribution record.'
                : 'Confirmed and completed distributions will appear here with their package, officer and receipt.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Link
                  href="/distribution/new"
                  className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
                >
                  New distribution
                </Link>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[190px] pl-5">Distribution</TableHead>
                    <TableHead className="min-w-[160px]">Household</TableHead>
                    <TableHead className="min-w-[170px]">Campaign</TableHead>
                    <TableHead className="min-w-[130px]">Field officer</TableHead>
                    <TableHead className="min-w-[120px]">Handover date</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-5 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.items ?? []).map((row) => {
                    const { distribution } = row
                    return (
                      <TableRow key={distribution.id} className="align-top">
                        <TableCell className="pl-5 whitespace-normal">
                          <Link
                            href={`/distribution/${distribution.id}`}
                            className="font-mono text-xs text-foreground hover:text-primary hover:underline"
                          >
                            {distribution.code}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {distribution.packageName} × {distribution.packageCount}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.itemCount} item line{row.itemCount === 1 ? '' : 's'} ·{' '}
                            {formatNumber(distribution.totalQuantity)} units
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <p className="text-sm text-foreground">{row.beneficiaryName}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.beneficiaryCode}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <p className="text-xs text-foreground">{row.campaignTitle}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.campaignCode}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs whitespace-normal text-foreground">
                          {distribution.officerName}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDate(distribution.distributionDate)}
                          {distribution.completedAt && (
                            <span className="block text-[11px] text-success">
                              Done {formatDate(distribution.completedAt)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-sm whitespace-nowrap text-foreground tabular-nums">
                          {formatBdt(distribution.estimatedValueBdt)}
                        </TableCell>
                        <TableCell>
                          <DistributionStatusBadge status={distribution.status} />
                        </TableCell>
                        <TableCell className="pr-5 text-right">
                          <Link
                            href={`/distribution/${distribution.id}`}
                            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                          >
                            View
                          </Link>
                        </TableCell>
                      </TableRow>
                    )
                  })}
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
                itemLabel="distribution records"
              />
            )}
          </>
        )}
      </section>
    </div>
  )
}
