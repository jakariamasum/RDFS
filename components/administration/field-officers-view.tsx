'use client'

import {
  ArrowUpRight,
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarCheck,
  Eye,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  ShieldCheck,
  Truck,
  UserCog,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { AccountStatusBadge, RoleBadge, WorkStatusBadge } from '@/components/administration/admin-badges'
import { FieldOfficerAssignmentDialog } from '@/components/administration/field-officer-assignment-dialog'
import { useAuth } from '@/components/auth/auth-provider'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { EmptyState } from '@/components/shared/empty-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { CAMPAIGN_STATUS_META, WORK_STATUS_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { fieldOfficerService } from '@/lib/services'
import {
  WORK_STATUSES,
  type FieldOfficerCampaign,
  type FieldOfficerListResult,
  type FieldOfficerQuery,
  type FieldOfficerRow,
  type SortDirection,
  type WorkStatus,
} from '@/lib/types'
import { formatBdt, formatBdtCompact, formatNumber, initials } from '@/lib/utils/format'

type SortKey = NonNullable<FieldOfficerQuery['sortBy']>

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          {label}
        </dt>
        <dd className="mt-0.5 text-sm break-words text-foreground">{children}</dd>
      </div>
    </div>
  )
}

function StatTile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3.5 py-3">
      <p className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function CampaignList({ campaigns }: { campaigns: FieldOfficerCampaign[] }) {
  if (campaigns.length === 0) {
    return <p className="text-sm text-muted-foreground">No campaign assignments yet.</p>
  }
  return (
    <ul className="space-y-2">
      {campaigns.map((campaign) => (
        <li
          key={campaign.id}
          className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{campaign.title}</p>
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
              {campaign.code}
              {campaign.isCoordinator ? ' · Coordinator' : ' · Assigned officer'}
            </p>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">
            {CAMPAIGN_STATUS_META[campaign.status].label}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function FieldOfficersView() {
  const { actor } = useAuth()
  const refresh = useIntakeRefresh()
  const canView = Boolean(actor && hasPermission(actor.role, 'fieldOfficers.view'))
  const canManage = Boolean(actor && hasPermission(actor.role, 'fieldOfficers.manage'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [division, setDivision] = useState('ALL')
  const [district, setDistrict] = useState('ALL')
  const [workStatus, setWorkStatus] = useState<WorkStatus | 'ALL'>('ALL')
  const [campaignId, setCampaignId] = useState<string>('ALL')
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'name',
    direction: 'asc',
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [detailId, setDetailId] = useState<string | null>(null)
  const [assignmentOpen, setAssignmentOpen] = useState(false)
  const [assignmentOfficer, setAssignmentOfficer] = useState<FieldOfficerRow | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search, division, district, workStatus, campaignId, sort])

  const query = useMemo<FieldOfficerQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      division,
      district,
      workStatus,
      campaignId,
      sortBy: sort.key,
      sortDirection: sort.direction,
    }),
    [page, pageSize, search, division, district, workStatus, campaignId, sort],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<FieldOfficerListResult>(
    actor && canView ? ['field-officers', actor.id, query] : null,
    () => fieldOfficerService.listFieldOfficers(query, actor!),
  )

  const summary = data?.summary
  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    division !== 'ALL' ||
    district !== 'ALL' ||
    workStatus !== 'ALL' ||
    campaignId !== 'ALL'

  const selectedOfficer = useMemo(
    () => (detailId && data ? data.items.find((row) => row.id === detailId) ?? null : null),
    [detailId, data],
  )

  function clearFilters() {
    setSearchInput('')
    setDivision('ALL')
    setDistrict('ALL')
    setWorkStatus('ALL')
    setCampaignId('ALL')
    setPage(1)
  }

  function handleSort(sortKey: string) {
    const key = sortKey as SortKey
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )
  }

  function openAssignment(officer: FieldOfficerRow) {
    setAssignmentOfficer(officer)
    setAssignmentOpen(true)
    setDetailId(null)
  }

  const columns = useMemo<DataTableColumn<FieldOfficerRow>[]>(
    () => [
      {
        id: 'officer',
        header: 'Officer',
        sortKey: 'officerCode',
        className: 'min-w-[240px] whitespace-normal',
        cell: (row) => (
          <button
            type="button"
            onClick={() => setDetailId(row.id)}
            className="group flex items-start gap-2.5 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-navy/10 text-[11px] font-semibold text-navy dark:bg-foreground/10 dark:text-foreground">
              {initials(row.name)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-foreground group-hover:text-primary">
                {row.name}
              </span>
              <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                {row.officerCode} · {row.phone}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {row.designation}
              </span>
            </span>
          </button>
        ),
      },
      {
        id: 'coverage',
        header: 'Assigned area',
        className: 'min-w-[190px] whitespace-normal',
        cell: (row) => (
          <>
            <p className="text-sm text-foreground">
              {[row.division, row.district].filter(Boolean).join(' / ') || 'Not assigned'}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {row.upazila ? `${row.upazila} upazila` : 'No upazila'} · {row.organization}
            </p>
          </>
        ),
      },
      {
        id: 'status',
        header: 'Work status',
        className: 'whitespace-nowrap',
        cell: (row) => (
          <div className="space-y-1">
            <WorkStatusBadge status={row.workStatus} />
            {!row.isActive && (
              <p className="text-[11px] text-muted-foreground">Account deactivated</p>
            )}
          </div>
        ),
      },
      {
        id: 'campaigns',
        header: 'Campaigns',
        sortKey: 'campaigns',
        className: 'min-w-[200px] whitespace-normal',
        cell: (row) =>
          row.campaigns.length === 0 ? (
            <span className="text-sm text-muted-foreground">None</span>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground tabular-nums">
                {row.campaigns.length} assigned
              </p>
              {row.campaigns.slice(0, 2).map((campaign) => (
                <p key={campaign.id} className="truncate text-xs text-muted-foreground">
                  {campaign.code}
                  {campaign.isCoordinator ? ' · Coordinator' : ''}
                </p>
              ))}
              {row.campaigns.length > 2 && (
                <p className="text-[11px] text-muted-foreground">
                  +{row.campaigns.length - 2} more
                </p>
              )}
            </div>
          ),
      },
      {
        id: 'verification',
        header: 'Verification',
        sortKey: 'verifications',
        className: 'min-w-[130px] whitespace-nowrap text-xs text-muted-foreground',
        cell: (row) => (
          <>
            <p className="text-sm text-foreground">
              <span className="font-semibold tabular-nums">{row.verification.completed}</span> /{' '}
              {row.verification.assigned} completed
            </p>
            <p className="mt-0.5">
              {row.verification.approved} approved · {row.verification.rejected} rejected
            </p>
            <p className="mt-0.5">{row.verification.completionRate}% completion rate</p>
          </>
        ),
      },
      {
        id: 'distribution',
        header: 'Distribution',
        sortKey: 'distributions',
        className: 'min-w-[130px] whitespace-nowrap text-xs text-muted-foreground',
        cell: (row) => (
          <>
            <p className="text-sm text-foreground">
              <span className="font-semibold tabular-nums">{row.distribution.completed}</span> /{' '}
              {row.distribution.total} completed
            </p>
            <p className="mt-0.5">{row.distribution.households} households assisted</p>
            <p className="mt-0.5">{formatBdt(row.distribution.valueBdt)}</p>
          </>
        ),
      },
      {
        id: 'actions',
        header: <span className="sr-only">Actions</span>,
        align: 'right',
        className: 'w-12',
        cell: (row) => (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Actions for ${row.name}`}
              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => setDetailId(row.id)} className="gap-2">
                <Eye aria-hidden="true" />
                View details
              </DropdownMenuItem>
              {canManage && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => openAssignment(row)} className="gap-2">
                    <Pencil aria-hidden="true" />
                    Manage assignment
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [canManage],
  )

  if (!canView) return null

  return (
    <div className="space-y-6">
      <PageHeader
        icon={UserCog}
        title="Field officers"
        description="Officer identifiers, assigned coverage, campaign assignments, work status and live verification and distribution statistics."
        meta={
          <>
            <DemoModePill />
            {summary && (
              <span className="text-xs text-muted-foreground">
                {summary.total} officers · {summary.active} active · {summary.onLeave} on leave ·{' '}
                {summary.inactive} inactive
              </span>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Field officers"
          value={summary ? summary.total : '—'}
          hint={
            summary
              ? `${summary.active} active · ${summary.onLeave} on leave · ${summary.inactive} inactive`
              : undefined
          }
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Campaigns covered"
          value={summary ? summary.campaignsCovered : '—'}
          hint="Distinct campaigns with assigned officer coverage"
          icon={ShieldCheck}
          tone="default"
        />
        <StatCard
          label="Verifications completed"
          value={summary ? formatNumber(summary.verificationsCompleted) : '—'}
          hint="Approved or rejected field verification reports"
          icon={BadgeCheck}
          tone="info"
        />
        <StatCard
          label="Distribution value"
          value={summary ? formatBdtCompact(summary.distributionValueBdt) : '—'}
          hint={
            summary
              ? `${formatBdt(summary.distributionValueBdt)} across ${summary.distributionsCompleted} completed handovers`
              : undefined
          }
          icon={Truck}
          tone="success"
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Field officer directory">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={searchInput}
            onChange={(value) => setSearchInput(value)}
            placeholder="Search officer, code, phone or designation…"
            ariaLabel="Search field officers"
            containerClassName="w-full lg:max-w-sm"
          />
          <FilterPopover
            title="Filter field officers"
            filters={[
              {
                key: 'division',
                label: 'Division',
                value: division,
                options: [
                  { value: 'ALL', label: 'All divisions' },
                  ...(data?.divisions ?? []).map((value) => ({ value, label: value })),
                ],
                onChange: (value) => {
                  setDivision(value || 'ALL')
                  setDistrict('ALL')
                  setPage(1)
                },
              },
              {
                key: 'district',
                label: 'District',
                value: district,
                options: [
                  { value: 'ALL', label: 'All districts' },
                  ...(data?.districts ?? []).map((value) => ({ value, label: value })),
                ],
                onChange: (value) => {
                  setDistrict(value || 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'workStatus',
                label: 'Work status',
                value: workStatus,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...WORK_STATUSES.map((value) => ({
                    value,
                    label: WORK_STATUS_META[value].label,
                  })),
                ],
                onChange: (value) => {
                  setWorkStatus(value as WorkStatus | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'campaignId',
                label: 'Campaign',
                value: campaignId,
                options: [
                  { value: 'ALL', label: 'All campaigns' },
                  ...(data?.campaigns ?? []).map((campaign) => ({
                    value: campaign.id,
                    label: campaign.code,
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

        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          getRowId={(row) => row.id}
          caption="Field officer assignments and statistics"
          isLoading={isLoading}
          error={error}
          onRetry={() => mutate()}
          loadingRows={6}
          sort={{ key: sort.key, direction: sort.direction }}
          onSortChange={handleSort}
          empty={
            <EmptyState
              icon={UserCog}
              title="No field officers match these filters"
              description="Adjust the coverage, status or campaign filters, or clear them to view every officer."
              action={
                hasActiveFilters ? (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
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
                itemLabel="officers"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
              />
            ) : undefined
          }
        />
      </section>

      <DetailDrawer
        open={Boolean(selectedOfficer)}
        onOpenChange={(open) => {
          if (!open) setDetailId(null)
        }}
        width="xl"
        eyebrow={
          selectedOfficer
            ? `${selectedOfficer.officerCode} · ${WORK_STATUS_META[selectedOfficer.workStatus].label}`
            : 'Field officer'
        }
        title={selectedOfficer?.name ?? 'Field officer'}
        description={
          selectedOfficer
            ? `Coverage, campaign assignments and statistics for ${selectedOfficer.name}.`
            : 'Field officer details'
        }
        badges={
          selectedOfficer ? (
            <>
              <RoleBadge role="FIELD_OFFICER" />
              <WorkStatusBadge status={selectedOfficer.workStatus} />
              <AccountStatusBadge isActive={selectedOfficer.isActive} />
            </>
          ) : undefined
        }
        footer={
          selectedOfficer && canManage ? (
            <Button size="sm" onClick={() => openAssignment(selectedOfficer)}>
              <Pencil aria-hidden="true" />
              Manage assignment
            </Button>
          ) : undefined
        }
      >
        {selectedOfficer ? (
          <>
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-navy text-sm font-semibold text-navy-foreground">
                {initials(selectedOfficer.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {selectedOfficer.email}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedOfficer.designation} · {selectedOfficer.organization}
                </p>
              </div>
            </div>

            <section aria-label="Officer details">
              <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Officer details
              </h3>
              <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                <DetailRow icon={Mail} label="Email address">
                  <span className="font-mono text-[13px] break-all">{selectedOfficer.email}</span>
                </DetailRow>
                <DetailRow icon={Phone} label="Phone">
                  <span className="font-mono text-[13px]">{selectedOfficer.phone}</span>
                </DetailRow>
                <DetailRow icon={Briefcase} label="Designation">
                  {selectedOfficer.designation}
                </DetailRow>
                <DetailRow icon={Building2} label="Organisation">
                  {selectedOfficer.organization}
                </DetailRow>
                <DetailRow icon={MapPin} label="Assigned area">
                  {[selectedOfficer.division, selectedOfficer.district, selectedOfficer.upazila]
                    .filter(Boolean)
                    .join(' / ') || 'Not assigned'}
                </DetailRow>
                <DetailRow icon={UserCog} label="Work status">
                  {WORK_STATUS_META[selectedOfficer.workStatus].label}
                </DetailRow>
              </dl>
            </section>

            <section aria-label="Verification statistics">
              <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                <BadgeCheck className="size-3.5" aria-hidden="true" />
                Verification statistics
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <StatTile label="Assigned" value={selectedOfficer.verification.assigned} />
                <StatTile label="Completed" value={selectedOfficer.verification.completed} />
                <StatTile label="Approved" value={selectedOfficer.verification.approved} />
                <StatTile label="Rejected" value={selectedOfficer.verification.rejected} />
              </div>
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Completion rate</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {selectedOfficer.verification.completionRate}%
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label="Verification completion rate"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={selectedOfficer.verification.completionRate}
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${selectedOfficer.verification.completionRate}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {selectedOfficer.verification.pending} pending ·{' '}
                  {selectedOfficer.verification.investigation} under investigation
                </p>
              </div>
            </section>

            <section aria-label="Distribution statistics">
              <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                <Truck className="size-3.5" aria-hidden="true" />
                Distribution statistics
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <StatTile
                  label="Completed"
                  value={selectedOfficer.distribution.completed}
                  hint={`of ${selectedOfficer.distribution.total} distributions`}
                />
                <StatTile
                  label="Households assisted"
                  value={selectedOfficer.distribution.households}
                  hint={`${selectedOfficer.distribution.pending} pending · ${selectedOfficer.distribution.cancelled} cancelled`}
                />
                <StatTile
                  label="Value distributed"
                  value={formatBdt(selectedOfficer.distribution.valueBdt)}
                  hint="Completed handovers only"
                />
              </div>
            </section>

            <section aria-label="Campaign assignments">
              <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                <CalendarCheck className="size-3.5" aria-hidden="true" />
                Assigned campaigns · {selectedOfficer.campaigns.length}
              </h3>
              <div className="mt-3">
                <CampaignList campaigns={selectedOfficer.campaigns} />
              </div>
            </section>

            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <ArrowUpRight className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Verification and distribution figures are computed live from field verification cases
              and distribution records for this officer.
            </p>
          </>
        ) : null}
      </DetailDrawer>

      <FieldOfficerAssignmentDialog
        open={assignmentOpen}
        onOpenChange={(open) => {
          setAssignmentOpen(open)
          if (!open) setAssignmentOfficer(null)
        }}
        officer={assignmentOfficer}
        campaigns={data?.campaigns ?? []}
        onSaved={async () => {
          await refresh()
          await mutate()
        }}
      />
    </div>
  )
}
