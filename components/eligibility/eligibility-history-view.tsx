'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { FilterX, History, PenLine, Scale, TriangleAlert } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton } from '@/components/shared/table-skeleton'
import { VerificationSubnav } from '@/components/verification/verification-subnav'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { ELIGIBILITY_RESULT_META } from '@/lib/constants/labels'
import { eligibilityService } from '@/lib/services'
import {
  ELIGIBILITY_RESULTS,
  type EligibilityHistoryItem,
  type EligibilityResult,
} from '@/lib/types'
import { formatDateTime, formatNumber, formatRelativeTime } from '@/lib/utils/format'

type HistoryKind = EligibilityHistoryItem['kind']
type KindFilter = HistoryKind | 'ALL'
type ResultFilter = EligibilityResult | 'ALL'

const KIND_META: Record<HistoryKind, { label: string; icon: typeof Scale; tone: 'info' | 'navy' | 'warning' }> = {
  assessed: { label: 'Automatic assessment', icon: Scale, tone: 'info' },
  override: { label: 'Administrative override', icon: PenLine, tone: 'navy' },
  returned: { label: 'Result suspended', icon: TriangleAlert, tone: 'warning' },
}

export function EligibilityHistoryView() {
  const { actor } = useAuth()
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [kind, setKind] = useState<KindFilter>('ALL')
  const [resultFilter, setResultFilter] = useState<ResultFilter>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search])

  const { data, error, isLoading, mutate } = useServiceQuery<EligibilityHistoryItem[]>(
    actor ? ['eligibility-history', actor.id] : null,
    () => eligibilityService.listHistory(actor!),
  )

  const filtered = useMemo(() => {
    const rows = data ?? []
    const needle = search.toLowerCase()
    return rows.filter((item) => {
      if (kind !== 'ALL' && item.kind !== kind) return false
      if (resultFilter !== 'ALL' && item.result !== resultFilter) return false
      if (!needle) return true
      return [
        item.assessmentCode,
        item.applicationCode,
        item.beneficiaryName,
        item.campaignTitle,
        item.title,
        item.description ?? '',
        item.byName,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [data, search, kind, resultFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const hasActiveFilters = searchInput.trim().length > 0 || kind !== 'ALL' || resultFilter !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setKind('ALL')
    setResultFilter('ALL')
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <PageHeader
        icon={History}
        title="Assessment history"
        description="Chronological record of every eligibility assessment, administrative override and suspended result across all campaigns."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(filtered.length)} of {formatNumber(data.length)} assessment event
              {data.length === 1 ? '' : 's'}
            </span>
          ) : undefined
        }
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Eligibility assessment history">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search assessment, application, household, campaign or officer…"
            ariaLabel="Search assessment history"
            containerClassName="w-full lg:max-w-[360px]"
          />
          <FilterPopover
            title="Filter assessment history"
            filters={[
              {
                key: 'kind',
                label: 'Event type',
                value: kind,
                options: [
                  { value: 'ALL', label: 'All events' },
                  { value: 'assessed', label: 'Automatic assessments' },
                  { value: 'override', label: 'Administrative overrides' },
                  { value: 'returned', label: 'Suspended results' },
                ],
                onChange: (value) => {
                  setKind(value as KindFilter)
                  setPage(1)
                },
              },
              {
                key: 'result',
                label: 'Result recorded',
                value: resultFilter,
                options: [
                  { value: 'ALL', label: 'All results' },
                  ...ELIGIBILITY_RESULTS.map((value) => ({
                    value,
                    label: ELIGIBILITY_RESULT_META[value].label,
                  })),
                ],
                onChange: (value) => {
                  setResultFilter(value as ResultFilter)
                  setPage(1)
                },
              },
            ]}
            onClear={clearFilters}
          />
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={History}
            title="No assessment events match these filters"
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see the full assessment history.'
                : 'Automatic assessments, overrides and suspended results will be recorded here.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <FilterX aria-hidden="true" />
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
                    <TableHead className="min-w-[150px] pl-5">When</TableHead>
                    <TableHead className="min-w-[130px]">Assessment</TableHead>
                    <TableHead className="min-w-[190px]">Application &amp; household</TableHead>
                    <TableHead className="min-w-[170px]">Event</TableHead>
                    <TableHead className="min-w-[130px]">Result</TableHead>
                    <TableHead className="min-w-[150px] pr-5">Recorded by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageItems.map((item) => {
                    const kindMeta = KIND_META[item.kind]
                    const KindIcon = kindMeta.icon
                    const resultMeta = ELIGIBILITY_RESULT_META[item.result]
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="align-top text-xs whitespace-nowrap pl-5 text-muted-foreground">
                          <span className="block text-foreground tabular-nums">{formatDateTime(item.at)}</span>
                          <span className="block text-[11px]">{formatRelativeTime(item.at)}</span>
                        </TableCell>
                        <TableCell className="align-top whitespace-nowrap">
                          <Link
                            href={`/eligibility/${item.assessmentId}`}
                            className="font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {item.assessmentCode}
                          </Link>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <Link
                            href={`/applications/${item.applicationId}`}
                            className="font-mono text-xs text-primary hover:underline"
                          >
                            {item.applicationCode}
                          </Link>
                          <p className="mt-0.5 text-sm font-medium text-foreground">{item.beneficiaryName}</p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                            {item.campaignTitle}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                            <KindIcon
                              className={
                                item.kind === 'override'
                                  ? 'size-3.5 shrink-0 text-navy dark:text-foreground'
                                  : item.kind === 'returned'
                                    ? 'size-3.5 shrink-0 text-warning-foreground dark:text-warning'
                                    : 'size-3.5 shrink-0 text-info'
                              }
                              aria-hidden="true"
                            />
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                              {item.description}
                            </p>
                          )}
                          <p className="mt-1 text-[11px] text-muted-foreground">{kindMeta.label}</p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <StatusBadge label={resultMeta.label} tone={resultMeta.tone} withDot={false} />
                        </TableCell>
                        <TableCell className="align-top whitespace-normal pr-5">
                          <p className="text-sm text-foreground">{item.byName}</p>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            <Pagination
              page={safePage}
              pageSize={pageSize}
              total={filtered.length}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
              itemLabel="assessment events"
            />
          </>
        )}
      </section>
    </div>
  )
}
