'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { AlarmClock, FilterX, Lock, ShieldCheck, UserCheck, Users } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton } from '@/components/shared/table-skeleton'
import { buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  AssignCaseDialog,
  type AssignCaseTarget,
} from '@/components/verification/assign-case-dialog'
import { VerificationSubnav } from '@/components/verification/verification-subnav'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { VERIFICATION_CASE_STATUS_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { VERIFICATION_CASE_STATUS_ORDER } from '@/lib/constants/verification'
import { campaignService, verificationService } from '@/lib/services'
import type {
  Campaign,
  PaginatedResult,
  User,
  VerificationCaseQuery,
  VerificationCaseRow,
  VerificationCaseStatus,
  VerificationDashboardData,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatNumber } from '@/lib/utils/format'

export function AssignmentManagementView() {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'verification.manage'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<VerificationCaseStatus | 'ALL'>('ALL')
  const [campaignId, setCampaignId] = useState('ALL')
  const [officerId, setOfficerId] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [assignTarget, setAssignTarget] = useState<AssignCaseTarget | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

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
      officerId,
      sortBy: 'status',
      sortDirection: 'asc',
    }),
    [page, pageSize, search, status, campaignId, officerId],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<VerificationCaseRow>>(
    canManage && actor ? ['verification-cases', actor.id, query] : null,
    () => verificationService.list(query, actor!),
  )
  const { data: officers = [] } = useServiceQuery<User[]>(
    canManage && actor ? ['verification-officers', actor.id] : null,
    () => verificationService.listFieldOfficers(actor!),
  )
  const { data: campaigns = [] } = useServiceQuery<Campaign[]>(
    canManage && actor ? ['campaigns-all', actor.id] : null,
    () => campaignService.listAll(actor!),
  )
  const { data: dashboard } = useServiceQuery<VerificationDashboardData>(
    canManage && actor ? ['verification-dashboard', actor.id] : null,
    () => verificationService.getDashboard(actor!),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 || status !== 'ALL' || campaignId !== 'ALL' || officerId !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setCampaignId('ALL')
    setOfficerId('ALL')
    setPage(1)
  }

  function openAssign(row: VerificationCaseRow) {
    setAssignTarget({
      id: row.caseId,
      code: row.code,
      assignedOfficerId: row.assignedOfficerId,
      assignedOfficerName: row.assignedOfficerName,
      deadline: row.deadline,
      status: row.status,
    })
    setDialogOpen(true)
  }

  if (!canManage) {
    return (
      <div className="space-y-6">
        <VerificationSubnav />
        <PageHeader
          icon={UserCheck}
          title="Verification assignments"
          description="Assign verification cases to field officers, reassign work and set visit deadlines."
        />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={Lock}
            title="Administrator access required"
            description="Only administrators can assign or reassign field verification work. Use the verification queue to see cases assigned to you."
            action={
              <Link href="/verification/queue" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
                Open verification queue
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const stats = dashboard?.stats

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <PageHeader
        icon={UserCheck}
        title="Verification assignments"
        description="Assign applications waiting for a field visit, reassign officers and set the deadline for each household verification."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} case{data.total === 1 ? '' : 's'} match the current view
            </span>
          ) : undefined
        }
        actions={
          <Link href="/verification/queue" className={cn(buttonVariants({ variant: 'outline' }))}>
            Open verification queue
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Unassigned"
          value={formatNumber(stats?.unassigned ?? 0)}
          icon={Users}
          tone={stats && stats.unassigned > 0 ? 'warning' : 'default'}
          hint="Waiting for a field officer"
        />
        <StatCard
          label="Open cases"
          value={formatNumber((stats?.pending ?? 0) + (stats?.inProgress ?? 0))}
          icon={UserCheck}
          hint={`${stats?.pending ?? 0} pending · ${stats?.inProgress ?? 0} in progress`}
        />
        <StatCard
          label="Overdue"
          value={formatNumber(stats?.overdue ?? 0)}
          icon={AlarmClock}
          tone={stats && stats.overdue > 0 ? 'danger' : 'default'}
          hint={`${stats?.dueSoon ?? 0} due within 2 days`}
        />
        <StatCard
          label="Reports to review"
          value={formatNumber(stats?.reportsAwaitingReview ?? 0)}
          icon={ShieldCheck}
          tone={stats && stats.reportsAwaitingReview > 0 ? 'info' : 'default'}
          hint="Submitted by field officers"
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Verification assignments">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search case, application, household, officer or village…"
            ariaLabel="Search verification cases"
            containerClassName="w-full lg:max-w-[360px]"
          />
          <FilterPopover
            title="Filter assignments"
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
              {
                key: 'officerId',
                label: 'Assigned officer',
                value: officerId,
                options: [
                  { value: 'ALL', label: 'All officers' },
                  { value: 'UNASSIGNED', label: 'Unassigned' },
                  ...officers.map((officer) => ({ value: officer.id, label: officer.name })),
                ],
                onChange: (value) => {
                  setOfficerId(value || 'ALL')
                  setPage(1)
                },
              },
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
            icon={UserCheck}
            title="No verification cases match these filters"
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see every verification case.'
                : 'Cases appear here when an application is sent for field verification from the applications queue.'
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
                    <TableHead className="min-w-[210px] pl-5">Case &amp; application</TableHead>
                    <TableHead className="min-w-[200px]">Household</TableHead>
                    <TableHead className="min-w-[190px]">Campaign</TableHead>
                    <TableHead className="min-w-[170px]">Assigned officer</TableHead>
                    <TableHead className="min-w-[130px]">Deadline</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-32 pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((row) => {
                    const meta = VERIFICATION_CASE_STATUS_META[row.status]
                    const assignable = row.status !== 'VERIFIED' && row.status !== 'REJECTED'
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
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.assignedAt
                              ? `Assigned ${formatDate(row.assignedAt)}`
                              : 'Awaiting assignment'}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <Link
                            href={`/beneficiaries/${row.beneficiaryId}`}
                            className="text-sm font-medium text-foreground hover:text-primary"
                          >
                            {row.beneficiaryName}
                          </Link>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.beneficiaryCode}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {row.village}, {row.union} · {row.upazila}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">{row.campaignTitle}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.campaignCode}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          {row.assignedOfficerName ? (
                            <p className="text-sm text-foreground">{row.assignedOfficerName}</p>
                          ) : (
                            <StatusBadge label="Unassigned" tone="warning" withDot={false} />
                          )}
                        </TableCell>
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
                        <TableCell className="align-top pr-5 text-right whitespace-nowrap">
                          {assignable ? (
                            <button
                              type="button"
                              onClick={() => openAssign(row)}
                              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                            >
                              <UserCheck aria-hidden="true" />
                              {row.assignedOfficerId ? 'Reassign' : 'Assign'}
                            </button>
                          ) : (
                            <Link
                              href={`/verification/${row.caseId}`}
                              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
                            >
                              View case
                            </Link>
                          )}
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

      <AssignCaseDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        verificationCase={assignTarget}
        officers={officers}
        onAssigned={async () => {
          await mutate()
        }}
      />
    </div>
  )
}
