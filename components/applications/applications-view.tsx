'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  CircleCheck,
  Clock,
  Eye,
  FilePlus2,
  FileText,
  FilterX,
  MoreHorizontal,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { IntakeSubnav } from '@/components/shared/intake-subnav'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton } from '@/components/shared/table-skeleton'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  APPLICATION_STATUS_META,
  DISASTER_TYPE_LABELS,
  RISK_LEVEL_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { applicationService, campaignService, getErrorMessage } from '@/lib/services'
import {
  APPLICATION_STATUSES,
  DISASTER_TYPES,
  RISK_LEVELS,
  type ApplicationListRow,
  type ApplicationOverviewStats,
  type ApplicationQuery,
  type ApplicationStatus,
  type Campaign,
  type DisasterType,
  type PaginatedResult,
  type RiskLevel,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatNumber } from '@/lib/utils/format'

type DuplicateReviewFilter = NonNullable<ApplicationQuery['duplicateReview']>

function duplicateRiskTone(risk: ApplicationListRow['duplicateRisk']): 'danger' | 'warning' | 'info' | 'neutral' {
  if (risk === 'HIGH') return 'danger'
  if (risk === 'MEDIUM') return 'warning'
  if (risk === 'LOW') return 'info'
  return 'neutral'
}

function duplicateRiskLabel(risk: ApplicationListRow['duplicateRisk']): string {
  if (risk === 'HIGH') return 'High risk'
  if (risk === 'MEDIUM') return 'Medium risk'
  if (risk === 'LOW') return 'Low risk'
  return 'No matches'
}

export function ApplicationsView() {
  const { actor, user } = useAuth()
  const router = useRouter()
  const refreshIntake = useIntakeRefresh()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<ApplicationStatus | 'ALL'>('ALL')
  const [campaignId, setCampaignId] = useState('ALL')
  const [disasterType, setDisasterType] = useState<DisasterType | 'ALL'>('ALL')
  const [duplicateRisk, setDuplicateRisk] = useState<RiskLevel | 'ALL'>('ALL')
  const [duplicateReview, setDuplicateReview] = useState<DuplicateReviewFilter>('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [deleteTarget, setDeleteTarget] = useState<ApplicationListRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setPage(1)
  }, [search])

  const query = useMemo<ApplicationQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      status,
      campaignId,
      disasterType,
      duplicateRisk,
      duplicateReview,
      sortBy: 'submittedAt',
      sortDirection: 'desc',
    }),
    [page, pageSize, search, status, campaignId, disasterType, duplicateRisk, duplicateReview],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<ApplicationListRow>>(
    actor ? ['applications', actor.id, query] : null,
    () => applicationService.list(query, actor!),
  )

  const {
    data: overview,
    mutate: mutateOverview,
  } = useServiceQuery<ApplicationOverviewStats>(
    actor ? ['applications-overview', actor.id] : null,
    () => applicationService.getOverview(actor!),
  )

  const { data: campaigns = [] } = useServiceQuery<Campaign[]>(
    actor ? ['campaigns-all', actor.id] : null,
    () => campaignService.listAll(actor!),
  )

  const canManage = Boolean(user && hasPermission(user.role, 'applications.manage'))

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== 'ALL' ||
    campaignId !== 'ALL' ||
    disasterType !== 'ALL' ||
    duplicateRisk !== 'ALL' ||
    duplicateReview !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setCampaignId('ALL')
    setDisasterType('ALL')
    setDuplicateRisk('ALL')
    setDuplicateReview('ALL')
    setPage(1)
  }

  async function refreshAll() {
    await refreshIntake()
    await Promise.all([mutate(), mutateOverview()])
  }

  async function handleConfirmDelete() {
    if (!actor || !deleteTarget) return
    setDeleting(true)
    try {
      await applicationService.deleteDraft(deleteTarget.application.id, actor)
      toast.success('Draft application deleted', {
        description: `${deleteTarget.application.code} for ${deleteTarget.beneficiaryName} was removed.`,
      })
      const lastItemOnPage = data?.items.length === 1 && page > 1
      setDeleteTarget(null)
      await refreshAll()
      if (lastItemOnPage) setPage((current) => current - 1)
    } catch (deleteError) {
      toast.error('Could not delete the draft', { description: getErrorMessage(deleteError) })
    } finally {
      setDeleting(false)
    }
  }

  const awaitingReview = (overview?.submitted ?? 0) + (overview?.pendingReview ?? 0)

  return (
    <div className="space-y-6">
      <IntakeSubnav />

      <PageHeader
        icon={FileText}
        title="Relief applications"
        description="Submit and review relief applications through verification and eligibility, with manual duplicate-check review at every step."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} application{data.total === 1 ? '' : 's'} match the current view
            </span>
          ) : undefined
        }
        actions={
          canManage ? (
            <Link href="/applications/new" className={cn(buttonVariants())}>
              <FilePlus2 aria-hidden="true" />
              New application
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total applications"
          value={formatNumber(overview?.total ?? 0)}
          icon={FileText}
          hint={`${formatNumber(overview?.drafts ?? 0)} saved as draft`}
        />
        <StatCard
          label="Awaiting review"
          value={formatNumber(awaitingReview)}
          icon={Clock}
          tone="warning"
          hint={`${overview?.pendingReview ?? 0} under review · ${overview?.submitted ?? 0} newly submitted`}
        />
        <StatCard
          label="Field verification"
          value={formatNumber(overview?.pendingVerification ?? 0)}
          icon={ShieldCheck}
          tone="info"
          hint={`${overview?.verified ?? 0} verified, awaiting decision`}
        />
        <StatCard
          label="Eligible"
          value={formatNumber(overview?.eligible ?? 0)}
          icon={CircleCheck}
          tone="success"
          hint={`${overview?.ineligibleOrRejected ?? 0} ineligible or rejected`}
        />
        <StatCard
          label="Duplicate flags"
          value={formatNumber(overview?.highRiskDuplicates ?? 0)}
          icon={ShieldAlert}
          tone={overview && overview.highRiskDuplicates > 0 ? 'danger' : 'default'}
          hint={`${overview?.pendingDuplicateReview ?? 0} awaiting manual duplicate review`}
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Application queue">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search applicant, NID, phone, application code or campaign…"
            ariaLabel="Search applications"
            containerClassName="w-full lg:max-w-[360px]"
          />

          <FilterPopover
            title="Filter applications"
            filters={[
              {
                key: 'status',
                label: 'Application status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...APPLICATION_STATUSES.map((value) => ({
                    value,
                    label: APPLICATION_STATUS_META[value].label,
                  })),
                ],
                onChange: (value) => {
                  setStatus(value as ApplicationStatus | 'ALL')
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
                    label: `${campaign.code.replace('RD-2026-', '#')} · ${campaign.title}`,
                  })),
                ],
                onChange: (value) => {
                  setCampaignId(value || 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'disasterType',
                label: 'Disaster type',
                value: disasterType,
                options: [
                  { value: 'ALL', label: 'All disasters' },
                  ...DISASTER_TYPES.map((value) => ({
                    value,
                    label: DISASTER_TYPE_LABELS[value],
                  })),
                ],
                onChange: (value) => {
                  setDisasterType(value as DisasterType | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'duplicateRisk',
                label: 'Duplicate risk',
                value: duplicateRisk,
                options: [
                  { value: 'ALL', label: 'All risk levels' },
                  ...RISK_LEVELS.map((value) => ({ value, label: RISK_LEVEL_META[value].label })),
                  { value: 'NONE', label: 'No matches' },
                ],
                onChange: (value) => {
                  setDuplicateRisk(value as RiskLevel | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'duplicateReview',
                label: 'Duplicate review',
                value: duplicateReview,
                options: [
                  { value: 'ALL', label: 'All review states' },
                  { value: 'PENDING_REVIEW', label: 'Pending review' },
                  { value: 'REVIEWED', label: 'Reviewed' },
                ],
                onChange: (value) => {
                  setDuplicateReview(value as DuplicateReviewFilter)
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
            icon={FileText}
            title="No applications match these filters"
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see the full application queue.'
                : 'Start the first relief application to begin review and verification.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <FilterX aria-hidden="true" />
                  Clear filters
                </Button>
              ) : canManage ? (
                <Link href="/applications/new" className={cn(buttonVariants({ size: 'sm' }))}>
                  <FilePlus2 aria-hidden="true" />
                  New application
                </Link>
              ) : undefined
            }
          />
        ) : data ? (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[230px] pl-5">Application</TableHead>
                    <TableHead className="min-w-[190px]">Campaign</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="min-w-[140px]">Household</TableHead>
                    <TableHead className="min-w-[170px]">Duplicate check</TableHead>
                    <TableHead className="min-w-[110px]">Updated</TableHead>
                    <TableHead className="w-24 pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((row) => {
                    const application = row.application
                    const statusMeta = APPLICATION_STATUS_META[application.status]
                    const mismatch = row.duplicateMatches > 0
                    return (
                      <TableRow key={application.id}>
                        <TableCell className="align-top whitespace-normal pl-5">
                          <Link
                            href={`/applications/${application.id}`}
                            className="font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {application.code}
                          </Link>
                          <p className="mt-1 text-sm font-medium text-foreground">
                            {row.beneficiaryName}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                            <span className="font-mono">{row.beneficiaryCode}</span>
                            {application.status === 'DRAFT' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Draft saved {formatDate(application.updatedAt)}</span>
                              </>
                            )}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">{row.campaignTitle}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.campaignCode}
                          </p>
                        </TableCell>
                        <TableCell className="align-top">
                          <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                          {application.status !== 'DRAFT' && (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              Submitted {formatDate(application.submittedAt)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="align-top whitespace-nowrap">
                          <p className="text-sm text-foreground tabular-nums">
                            {application.household.householdSize} members
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {DISASTER_TYPE_LABELS[application.disaster.disasterType]}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          {mismatch ? (
                            <div className="space-y-1">
                              <StatusBadge
                                label={`${duplicateRiskLabel(row.duplicateRisk)} · ${row.duplicateMatches}`}
                                tone={duplicateRiskTone(row.duplicateRisk)}
                              />
                              <p
                                className={cn(
                                  'text-[11px]',
                                  row.duplicatePending > 0
                                    ? 'text-warning-foreground dark:text-warning'
                                    : row.duplicateConfirmed > 0
                                      ? 'text-destructive'
                                      : 'text-muted-foreground',
                                )}
                              >
                                {row.duplicatePending > 0
                                  ? `${row.duplicatePending} pending manual review`
                                  : row.duplicateConfirmed > 0
                                    ? `${row.duplicateConfirmed} confirmed duplicate${row.duplicateConfirmed === 1 ? '' : 's'}`
                                    : 'All matches cleared'}
                              </p>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
                              No matches
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDate(application.updatedAt)}
                        </TableCell>
                        <TableCell className="align-top pr-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={`/applications/${application.id}`}
                              aria-label={`Open application ${application.code}`}
                              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              <Eye className="size-4" aria-hidden="true" />
                            </Link>
                            {canManage && application.status === 'DRAFT' && (
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  aria-label={`Actions for ${application.code}`}
                                  className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                                >
                                  <MoreHorizontal className="size-4" aria-hidden="true" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
                                  <DropdownMenuItem
                                    onClick={() =>
                                      router.push(`/applications/${application.id}/edit`)
                                    }
                                    className="gap-2"
                                  >
                                    <Pencil aria-hidden="true" />
                                    Edit draft
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => setDeleteTarget(row)}
                                    className="gap-2"
                                  >
                                    <Trash2 aria-hidden="true" />
                                    Delete draft
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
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
              itemLabel="applications"
            />
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete draft application?"
        description={
          deleteTarget
            ? `${deleteTarget.application.code} for ${deleteTarget.beneficiaryName} and its attached draft documents will be removed. Submitted applications can never be deleted.`
            : ''
        }
        confirmLabel="Delete draft"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
