'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpDown, MessageSquareWarning, Paperclip, StickyNote } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { Button, buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  ComplaintCategoryBadge,
  ComplaintPriorityBadge,
  ComplaintStatusBadge,
} from '@/components/complaints/complaint-badges'
import { ComplaintsSubnav } from '@/components/complaints/complaints-subnav'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  COMPLAINT_CATEGORY_META,
  COMPLAINT_CATEGORY_ORDER,
  COMPLAINT_PRIORITY_ORDER,
  COMPLAINT_STATUS_ORDER,
} from '@/lib/constants/complaints'
import { COMPLAINT_STATUS_META, PRIORITY_META } from '@/lib/constants/labels'
import { complaintService } from '@/lib/services'
import type {
  ComplaintCategory,
  ComplaintDashboardData,
  ComplaintQuery,
  ComplaintRow,
  ComplaintStatus,
  PaginatedResult,
  Priority,
  SortDirection,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatNumber, formatRelativeTime } from '@/lib/utils/format'

type SortValue =
  | 'submittedAt:desc'
  | 'submittedAt:asc'
  | 'priority:asc'
  | 'priority:desc'
  | 'updatedAt:desc'
  | 'code:asc'

const SORT_OPTIONS: Array<{ value: SortValue; label: string }> = [
  { value: 'submittedAt:desc', label: 'Newest submitted first' },
  { value: 'submittedAt:asc', label: 'Oldest submitted first' },
  { value: 'priority:asc', label: 'Priority: critical first' },
  { value: 'priority:desc', label: 'Priority: low first' },
  { value: 'updatedAt:desc', label: 'Recently updated first' },
  { value: 'code:asc', label: 'Complaint ID (A–Z)' },
]

function parseSort(value: SortValue): {
  sortBy: NonNullable<ComplaintQuery['sortBy']>
  sortDirection: SortDirection
} {
  const [sortBy, sortDirection] = value.split(':')
  return {
    sortBy: sortBy as NonNullable<ComplaintQuery['sortBy']>,
    sortDirection: sortDirection as SortDirection,
  }
}

export function ComplaintListView() {
  const { actor } = useAuth()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<ComplaintStatus | 'ALL'>('ALL')
  const [category, setCategory] = useState<ComplaintCategory | 'ALL'>('ALL')
  const [priority, setPriority] = useState<Priority | 'ALL'>('ALL')
  const [assignee, setAssignee] = useState<string>('ALL')
  const [sort, setSort] = useState<SortValue>('submittedAt:desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search, status, category, priority, assignee, sort])

  const query = useMemo<ComplaintQuery>(() => {
    const parsed = parseSort(sort)
    return {
      page,
      pageSize,
      search: search || undefined,
      status,
      category,
      priority,
      assignee: assignee as ComplaintQuery['assignee'],
      sortBy: parsed.sortBy,
      sortDirection: parsed.sortDirection,
    }
  }, [page, pageSize, search, status, category, priority, assignee, sort])

  const { data: dashboard } = useServiceQuery<ComplaintDashboardData>(
    actor ? ['complaint-dashboard', actor.id] : null,
    () => complaintService.getDashboard(actor!),
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<ComplaintRow>>(
    actor ? ['complaints', actor.id, query] : null,
    () => complaintService.list(actor!, query),
  )

  const assignees = dashboard?.assignees ?? []

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== 'ALL' ||
    category !== 'ALL' ||
    priority !== 'ALL' ||
    assignee !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setCategory('ALL')
    setPriority('ALL')
    setAssignee('ALL')
  }

  return (
    <div className="space-y-6">
      <ComplaintsSubnav />

      <PageHeader
        icon={MessageSquareWarning}
        title="Complaint list"
        description="Search, filter and triage every beneficiary grievance. Open a complaint to assign an investigator, review evidence, record internal notes and resolve the case."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} complaint{data.total === 1 ? '' : 's'} in scope
            </span>
          ) : undefined
        }
        actions={
          <Link href="/complaints" className={cn(buttonVariants({ variant: 'outline' }))}>
            Back to overview
          </Link>
        }
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Complaints">
        <div className="flex flex-col gap-3 border-b border-border p-4 xl:flex-row xl:items-center">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search complaint ID, subject, household, campaign, investigator or category…"
              ariaLabel="Search complaints"
              containerClassName="w-full sm:max-w-[440px]"
            />
            <FilterPopover
              title="Filter complaints"
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  value: status,
                  options: [
                    { value: 'ALL', label: 'All statuses' },
                    ...COMPLAINT_STATUS_ORDER.map((value) => ({
                      value,
                      label: COMPLAINT_STATUS_META[value].label,
                    })),
                  ],
                  onChange: (value) => setStatus(value as ComplaintStatus | 'ALL'),
                },
                {
                  key: 'priority',
                  label: 'Priority',
                  value: priority,
                  options: [
                    { value: 'ALL', label: 'All priorities' },
                    ...COMPLAINT_PRIORITY_ORDER.map((value) => ({
                      value,
                      label: PRIORITY_META[value].label,
                    })),
                  ],
                  onChange: (value) => setPriority(value as Priority | 'ALL'),
                },
                {
                  key: 'category',
                  label: 'Category',
                  value: category,
                  options: [
                    { value: 'ALL', label: 'All categories' },
                    ...COMPLAINT_CATEGORY_ORDER.map((value) => ({
                      value,
                      label: COMPLAINT_CATEGORY_META[value].shortLabel,
                    })),
                  ],
                  onChange: (value) => setCategory(value as ComplaintCategory | 'ALL'),
                },
                {
                  key: 'assignee',
                  label: 'Investigator',
                  value: assignee,
                  options: [
                    { value: 'ALL', label: 'Anyone' },
                    { value: 'UNASSIGNED', label: 'Unassigned' },
                    ...assignees.map((entry) => ({ value: entry.id, label: entry.name })),
                  ],
                  onChange: setAssignee,
                },
              ]}
              onClear={clearFilters}
            />
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="self-start sm:self-auto"
              >
                Clear filters
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <FormSelect
              value={sort}
              onValueChange={(value) => setSort(value as SortValue)}
              options={SORT_OPTIONS}
              size="sm"
              className="w-[215px]"
              ariaLabel="Sort complaints"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-4">
            <LoadingSkeleton variant="table" rows={7} columns={6} />
          </div>
        ) : error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon={MessageSquareWarning}
            title={
              hasActiveFilters ? 'No complaints match these filters' : 'No complaints recorded yet'
            }
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see every complaint.'
                : 'Beneficiary complaints submitted from the portal will appear here for triage.'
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
                    <TableHead className="min-w-[270px] pl-5">Complaint</TableHead>
                    <TableHead className="min-w-[180px]">Household &amp; campaign</TableHead>
                    <TableHead className="min-w-[95px]">Priority</TableHead>
                    <TableHead className="min-w-[190px]">Status</TableHead>
                    <TableHead className="min-w-[140px]">Investigator</TableHead>
                    <TableHead className="min-w-[120px]">Submitted</TableHead>
                    <TableHead className="pr-5 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.items ?? []).map((row) => {
                    const { complaint } = row
                    return (
                      <TableRow key={complaint.id} className="align-top">
                        <TableCell className="pl-5 whitespace-normal">
                          <Link
                            href={`/complaints/${complaint.id}`}
                            className="rounded-sm font-mono text-xs text-foreground hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            {complaint.code}
                          </Link>
                          <p className="mt-1 line-clamp-2 max-w-[340px] text-xs leading-snug font-medium text-foreground">
                            {complaint.subject}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <ComplaintCategoryBadge category={complaint.category} compact />
                            {row.attachmentCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Paperclip className="size-3" aria-hidden="true" />
                                {row.attachmentCount}
                              </span>
                            )}
                            {row.noteCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                <StickyNote className="size-3" aria-hidden="true" />
                                {row.noteCount} internal
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <p className="text-xs font-medium text-foreground">{row.beneficiaryName}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.beneficiaryCode} · {row.campaignTitle}
                          </p>
                        </TableCell>
                        <TableCell>
                          <ComplaintPriorityBadge priority={complaint.priority} />
                        </TableCell>
                        <TableCell>
                          <ComplaintStatusBadge status={complaint.status} />
                          {complaint.resolution && (
                            <p className="mt-1 line-clamp-2 max-w-[210px] text-[11px] leading-snug text-muted-foreground">
                              {complaint.resolution}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs whitespace-normal text-foreground">
                          {row.assignedToName ?? (
                            <span className="text-muted-foreground">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDate(complaint.submittedAt)}
                          <span className="block text-[11px]">
                            {formatRelativeTime(complaint.submittedAt)}
                          </span>
                        </TableCell>
                        <TableCell className="pr-5 text-right">
                          <Link
                            href={`/complaints/${complaint.id}`}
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
                itemLabel="complaints"
              />
            )}
          </>
        )}
      </section>
    </div>
  )
}
