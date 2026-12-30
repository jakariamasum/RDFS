'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ClipboardPen, Eye, FilterX, ListChecks, UserCheck } from 'lucide-react'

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
import { buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { VERIFICATION_CASE_STATUS_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import {
  OPEN_VERIFICATION_STATUSES,
  REPORT_OUTCOME_LABELS,
  VERIFICATION_CASE_STATUS_ORDER,
} from '@/lib/constants/verification'
import { campaignService, verificationService } from '@/lib/services'
import type {
  Campaign,
  PaginatedResult,
  User,
  VerificationCaseQuery,
  VerificationCaseRow,
  VerificationCaseStatus,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatNumber } from '@/lib/utils/format'

export function VerificationQueueView() {
  const { actor, user } = useAuth()
  const isAdmin = Boolean(user && hasPermission(user.role, 'verification.manage'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<VerificationCaseStatus | 'ALL'>('ALL')
  const [campaignId, setCampaignId] = useState('ALL')
  const [officerId, setOfficerId] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  useEffect(() => {
    setPage(1)
  }, [search])

  const query = useMemo<VerificationCaseQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      status,
      campaignId,
      officerId: isAdmin ? officerId : 'ALL',
      sortBy: 'deadline',
      sortDirection: 'asc',
    }),
    [page, pageSize, search, status, campaignId, officerId, isAdmin],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<VerificationCaseRow>>(
    actor ? ['verification-cases', actor.id, query] : null,
    () => verificationService.list(query, actor!),
  )
  const { data: campaigns = [] } = useServiceQuery<Campaign[]>(
    actor ? ['campaigns-all', actor.id] : null,
    () => campaignService.listAll(actor!),
  )
  const { data: officers = [] } = useServiceQuery<User[]>(
    isAdmin && actor ? ['verification-officers', actor.id] : null,
    () => verificationService.listFieldOfficers(actor!),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== 'ALL' ||
    campaignId !== 'ALL' ||
    (isAdmin && officerId !== 'ALL')

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setCampaignId('ALL')
    setOfficerId('ALL')
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <PageHeader
        icon={ListChecks}
        title="Verification queue"
        description={
          isAdmin
            ? 'Every application in the field verification pipeline, ordered by deadline and overdue status.'
            : 'Households assigned to you for a field verification visit. Open a case to review the beneficiary file and submit your report.'
        }
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} case{data.total === 1 ? '' : 's'} match the current view
            </span>
          ) : undefined
        }
        actions={
          isAdmin ? (
            <Link
              href="/verification/assignments"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              <UserCheck aria-hidden="true" />
              Manage assignments
            </Link>
          ) : undefined
        }
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Verification queue">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search case, application, household, officer or village…"
            ariaLabel="Search verification queue"
            containerClassName="w-full lg:max-w-[360px]"
          />
          <FilterPopover
            title="Filter verification queue"
            filters={[
              {
                key: 'status',
                label: 'Verification status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...VERIFICATION_CASE_STATUS_ORDER.map((value) => ({
                    value,
                    label: VERIFICATION_CASE_STATUS_META[value].label,
                  })),
                ],
                onChange: (value) => {
                  setStatus(value as VerificationCaseStatus | 'ALL')
                  setPage(1)
                },
              },
              ...(isAdmin
                ? [
                    {
                      key: 'officerId',
                      label: 'Assigned officer',
                      value: officerId,
                      options: [
                        { value: 'ALL', label: 'All officers' },
                        { value: 'UNASSIGNED', label: 'Unassigned' },
                        ...officers.map((officer) => ({ value: officer.id, label: officer.name })),
                      ],
                      onChange: (value: string) => {
                        setOfficerId(value || 'ALL')
                        setPage(1)
                      },
                    },
                  ]
                : []),
              {
                key: 'campaignId',
                label: 'Campaign',
                value: campaignId,
                options: [
                  { value: 'ALL', label: 'All campaigns' },
                  ...campaigns.map((campaign) => ({
                    value: campaign.id,
                    label: `${campaign.code} · ${campaign.title}`,
                  })),
                ],
                onChange: (value) => {
                  setCampaignId(value || 'ALL')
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
        ) : data && data.items.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title="No verification cases match these filters"
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see the full verification queue.'
                : isAdmin
                  ? 'Send an application for field verification and its case will appear in this queue.'
                  : 'Cases assigned to you by an administrator will appear in this queue.'
            }
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                >
                  <FilterX aria-hidden="true" />
                  Clear filters
                </button>
              ) : undefined
            }
          />
        ) : data ? (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[200px] pl-5">Case &amp; application</TableHead>
                    <TableHead className="min-w-[200px]">Household &amp; location</TableHead>
                    <TableHead className="min-w-[180px]">Campaign</TableHead>
                    {isAdmin && <TableHead className="min-w-[150px]">Officer</TableHead>}
                    <TableHead className="min-w-[120px]">Deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="min-w-[120px]">Report</TableHead>
                    <TableHead className="w-36 pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((row) => {
                    const meta = VERIFICATION_CASE_STATUS_META[row.status]
                    const canWork =
                      Boolean(user) &&
                      row.assignedOfficerId === user!.id &&
                      OPEN_VERIFICATION_STATUSES.includes(row.status)
                    const reportTone =
                      row.reportOutcome === 'VERIFIED'
                        ? 'success'
                        : row.reportOutcome === 'REJECTED'
                          ? 'danger'
                          : row.reportOutcome === 'REQUIRES_INVESTIGATION'
                            ? 'warning'
                            : 'neutral'
                    return (
                      <TableRow key={row.caseId}>
                        <TableCell className="align-top whitespace-normal pl-5">
                          <Link
                            href={`/verification/${row.caseId}`}
                            className="font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {row.code}
                          </Link>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Application{' '}
                            <Link
                              href={`/applications/${row.applicationId}`}
                              className="font-mono text-primary hover:underline"
                            >
                              {row.applicationCode}
                            </Link>
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm font-medium text-foreground">{row.beneficiaryName}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.beneficiaryCode}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.village}, {row.union}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">{row.campaignTitle}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.campaignCode}
                          </p>
                        </TableCell>
                        {isAdmin && (
                          <TableCell className="align-top whitespace-normal">
                            {row.assignedOfficerName ? (
                              <p className="text-sm text-foreground">{row.assignedOfficerName}</p>
                            ) : (
                              <StatusBadge label="Unassigned" tone="warning" withDot={false} />
                            )}
                          </TableCell>
                        )}
                        <TableCell className="align-top text-xs whitespace-nowrap">
                          {row.deadline ? (
                            <span
                              className={cn(
                                'tabular-nums',
                                row.isOverdue
                                  ? 'font-medium text-destructive'
                                  : 'text-muted-foreground',
                              )}
                            >
                              {formatDate(row.deadline)}
                              {row.isOverdue && <span className="block text-[11px]">Overdue</span>}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Not set</span>
                          )}
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <StatusBadge label={meta.label} tone={meta.tone} />
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          {row.reportOutcome ? (
                            <StatusBadge
                              label={REPORT_OUTCOME_LABELS[row.reportOutcome]}
                              tone={reportTone}
                              withDot={false}
                            />
                          ) : (
                            <span className="text-xs text-muted-foreground">Not submitted</span>
                          )}
                        </TableCell>
                        <TableCell className="align-top pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Link
                              href={`/verification/${row.caseId}`}
                              aria-label={`Open verification case ${row.code}`}
                              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              <Eye className="size-4" aria-hidden="true" />
                            </Link>
                            {canWork && (
                              <Link
                                href={`/verification/${row.caseId}/form`}
                                className={cn(buttonVariants({ size: 'sm' }))}
                              >
                                <ClipboardPen aria-hidden="true" />
                                Field form
                              </Link>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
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
              itemLabel="verification cases"
            />
          </>
        ) : null}
      </section>
    </div>
  )
}
