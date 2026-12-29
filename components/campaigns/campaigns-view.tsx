'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Eye,
  FilterX,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { CampaignStatusDialog } from '@/components/campaigns/campaign-status-dialog'
import { CampaignsSubnav } from '@/components/campaigns/campaigns-subnav'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton } from '@/components/shared/table-skeleton'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  campaignTransitionLabel,
  getPermittedCampaignTransitions,
  isCampaignClosed,
} from '@/lib/constants/campaigns'
import {
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  DISASTER_TYPE_LABELS,
  PRIORITY_META,
} from '@/lib/constants/labels'
import { getDivisionNames } from '@/lib/constants/locations'
import { hasPermission } from '@/lib/constants/permissions'
import { campaignService } from '@/lib/services'
import {
  CAMPAIGN_CATEGORIES,
  CAMPAIGN_STATUSES,
  DISASTER_TYPES,
  PRIORITIES,
  type Campaign,
  type CampaignCategory,
  type CampaignQuery,
  type CampaignStatus,
  type DisasterType,
  type PaginatedResult,
  type Priority,
} from '@/lib/types'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

type CampaignSortKey = NonNullable<CampaignQuery['sortBy']>

const TRANSITION_ICONS: Record<CampaignStatus, typeof PlayCircle> = {
  DRAFT: Pencil,
  ACTIVE: PlayCircle,
  PAUSED: PauseCircle,
  COMPLETED: CheckCircle2,
  CANCELLED: XCircle,
}

interface SortHeaderProps {
  label: string
  column: CampaignSortKey
  sortBy: CampaignSortKey
  sortDirection: 'asc' | 'desc'
  onSort: (column: CampaignSortKey) => void
  className?: string
}

function SortHeader({ label, column, sortBy, sortDirection, onSort, className }: SortHeaderProps) {
  const active = sortBy === column
  const Icon = !active ? ArrowUpDown : sortDirection === 'asc' ? ArrowUp : ArrowDown
  return (
    <TableHead
      className={className}
      aria-sort={active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {label}
        <Icon
          className={cn('size-3.5', active ? 'text-primary' : 'text-muted-foreground/50')}
          aria-hidden="true"
        />
      </button>
    </TableHead>
  )
}

export function CampaignsView() {
  const { actor, user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()

  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<CampaignStatus | 'ALL'>('ALL')
  const [disasterType, setDisasterType] = useState<DisasterType | 'ALL'>('ALL')
  const [category, setCategory] = useState<CampaignCategory | 'ALL'>('ALL')
  const [priority, setPriority] = useState<Priority | 'ALL'>('ALL')
  const [division, setDivision] = useState('ALL')
  const [sortBy, setSortBy] = useState<CampaignSortKey>('startDate')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [statusTarget, setStatusTarget] = useState<{
    campaign: Campaign
    nextStatus: CampaignStatus
  } | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search])

  const query = useMemo<CampaignQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      status,
      disasterType,
      category,
      priority,
      division,
      sortBy,
      sortDirection,
    }),
    [page, pageSize, search, status, disasterType, category, priority, division, sortBy, sortDirection],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<Campaign>>(
    actor ? ['campaigns-list', actor.id, query] : null,
    () => campaignService.list(query, actor!),
  )

  const canManage = Boolean(user && hasPermission(user.role, 'campaigns.manage'))

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== 'ALL' ||
    disasterType !== 'ALL' ||
    category !== 'ALL' ||
    priority !== 'ALL' ||
    division !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setDisasterType('ALL')
    setCategory('ALL')
    setPriority('ALL')
    setDivision('ALL')
    setPage(1)
  }

  function handleSort(column: CampaignSortKey) {
    if (sortBy === column) {
      setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(column)
      setSortDirection(column === 'title' ? 'asc' : 'desc')
    }
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <CampaignsSubnav />

      <PageHeader
        icon={ClipboardList}
        title="All campaigns"
        description="Search, filter and manage every relief drive across the campaign lifecycle."
        actions={
          canManage ? (
            <Link href="/campaigns/new" className={cn(buttonVariants({ variant: 'default' }))}>
              <Plus aria-hidden="true" />
              New campaign
            </Link>
          ) : undefined
        }
      />

      {user?.role === 'FIELD_OFFICER' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-accent/40 px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Showing only campaigns where you are coordinator or an assigned field officer. Other
            campaigns in the portfolio are excluded by the demo permission layer, not just hidden
            from navigation.
          </span>
        </p>
      )}

      <section className="rounded-xl border border-border bg-card" aria-label="Campaign register">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search name, code, ward or location…"
            ariaLabel="Search campaigns"
            containerClassName="w-full md:max-w-[280px]"
          />

          <FilterPopover
            title="Filter campaigns"
            filters={[
              {
                key: 'status',
                label: 'Status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...CAMPAIGN_STATUSES.map((value) => ({
                    value,
                    label: CAMPAIGN_STATUS_META[value].label,
                  })),
                ],
                onChange: (value) => {
                  setStatus(value as CampaignStatus | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'disasterType',
                label: 'Disaster type',
                value: disasterType,
                options: [
                  { value: 'ALL', label: 'All disaster types' },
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
                key: 'category',
                label: 'Relief category',
                value: category,
                options: [
                  { value: 'ALL', label: 'All categories' },
                  ...CAMPAIGN_CATEGORIES.map((value) => ({
                    value,
                    label: CAMPAIGN_CATEGORY_LABELS[value],
                  })),
                ],
                onChange: (value) => {
                  setCategory(value as CampaignCategory | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'priority',
                label: 'Priority',
                value: priority,
                options: [
                  { value: 'ALL', label: 'All priorities' },
                  ...PRIORITIES.map((value) => ({ value, label: PRIORITY_META[value].label })),
                ],
                onChange: (value) => {
                  setPriority(value as Priority | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'division',
                label: 'Division',
                value: division,
                options: [
                  { value: 'ALL', label: 'All divisions' },
                  ...getDivisionNames().map((name) => ({ value: name, label: name })),
                ],
                onChange: (value) => {
                  setDivision(value || 'ALL')
                  setPage(1)
                },
              },
            ]}
            onClear={clearFilters}
          />
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} columns={7} />
        ) : error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : data && data.items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No campaigns match these filters"
            description={
              hasActiveFilters
                ? 'Try a different search term, or clear the filters to see the full campaign portfolio.'
                : 'Create the first relief campaign to start registering households and planning distributions.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <FilterX aria-hidden="true" />
                  Clear filters
                </Button>
              ) : canManage ? (
                <Link
                  href="/campaigns/new"
                  className={cn(buttonVariants({ size: 'sm' }))}
                >
                  <Plus aria-hidden="true" />
                  New campaign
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
                    <SortHeader
                      label="Campaign"
                      column="title"
                      sortBy={sortBy}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className="min-w-[220px]"
                    />
                    <TableHead className="min-w-[130px]">Disaster &amp; priority</TableHead>
                    <TableHead className="min-w-[150px]">Location</TableHead>
                    <TableHead>Status</TableHead>
                    <SortHeader
                      label="Timeline"
                      column="startDate"
                      sortBy={sortBy}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className="min-w-[110px]"
                    />
                    <SortHeader
                      label="Target & budget"
                      column="targetBeneficiaries"
                      sortBy={sortBy}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className="min-w-[135px]"
                    />
                    <TableHead className="w-12 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((campaign) => {
                    const statusMeta = CAMPAIGN_STATUS_META[campaign.status]
                    const priorityMeta = PRIORITY_META[campaign.priority]
                    const closed = isCampaignClosed(campaign.status)
                    const transitions = getPermittedCampaignTransitions(user?.role, campaign.status)
                    return (
                      <TableRow key={campaign.id}>
                        <TableCell className="align-top whitespace-normal">
                          <Link
                            href={`/campaigns/${campaign.id}`}
                            className="text-left text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            {campaign.title}
                          </Link>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span className="font-mono text-[11px]">{campaign.code}</span>
                            <span aria-hidden="true">·</span>
                            <span>{CAMPAIGN_CATEGORY_LABELS[campaign.category]}</span>
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">
                            {DISASTER_TYPE_LABELS[campaign.disasterType]}
                          </p>
                          <div className="mt-1">
                            <StatusBadge label={priorityMeta.label} tone={priorityMeta.tone} />
                          </div>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">{campaign.location.upazila}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {campaign.location.district}, {campaign.location.division}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {campaign.affectedWards.length} ward
                            {campaign.affectedWards.length === 1 ? '' : 's'} ·{' '}
                            {campaign.affectedVillages.length} village
                            {campaign.affectedVillages.length === 1 ? '' : 's'}
                          </p>
                        </TableCell>
                        <TableCell className="align-top">
                          <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                        </TableCell>
                        <TableCell className="align-top text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          <p className="text-sm text-foreground">{formatDate(campaign.startDate)}</p>
                          <p className="mt-0.5">to {formatDate(campaign.endDate)}</p>
                        </TableCell>
                        <TableCell className="align-top whitespace-nowrap">
                          <p className="text-sm text-foreground tabular-nums">
                            {formatNumber(campaign.targetBeneficiaries)} households
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {formatBdt(campaign.budgetBdt)}
                          </p>
                        </TableCell>
                        <TableCell className="align-top text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              aria-label={`Actions for ${campaign.title}`}
                              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                              <MoreHorizontal className="size-4" aria-hidden="true" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem
                                onClick={() => router.push(`/campaigns/${campaign.id}`)}
                                className="gap-2"
                              >
                                <Eye aria-hidden="true" />
                                View details
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => router.push(`/campaigns/${campaign.id}/analytics`)}
                                className="gap-2"
                              >
                                <BarChart3 aria-hidden="true" />
                                Campaign analytics
                              </DropdownMenuItem>
                              {canManage && !closed && (
                                <DropdownMenuItem
                                  onClick={() => router.push(`/campaigns/${campaign.id}/edit`)}
                                  className="gap-2"
                                >
                                  <Pencil aria-hidden="true" />
                                  Edit campaign
                                </DropdownMenuItem>
                              )}
                              {transitions.length > 0 && (
                                <>
                                  <DropdownMenuSeparator />
                                  {transitions.map((target) => {
                                    const Icon = TRANSITION_ICONS[target]
                                    return (
                                      <DropdownMenuItem
                                        key={target}
                                        variant={target === 'CANCELLED' ? 'destructive' : undefined}
                                        onClick={() =>
                                          setStatusTarget({ campaign, nextStatus: target })
                                        }
                                        className="gap-2"
                                      >
                                        <Icon aria-hidden="true" />
                                        {campaignTransitionLabel(campaign.status, target)}
                                      </DropdownMenuItem>
                                    )
                                  })}
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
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
              itemLabel="campaigns"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
            />
          </>
        ) : null}
      </section>

      <CampaignStatusDialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null)
        }}
        campaign={statusTarget?.campaign ?? null}
        nextStatus={statusTarget?.nextStatus ?? null}
        onUpdated={() => {
          void mutate()
        }}
      />
    </div>
  )
}
