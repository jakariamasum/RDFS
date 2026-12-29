'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  FilePlus2,
  FilterX,
  MoreHorizontal,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { BeneficiaryAvatar } from '@/components/beneficiaries/beneficiary-summary'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { IntakeSubnav } from '@/components/shared/intake-subnav'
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
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  BENEFICIARY_STATUS_META,
  DAMAGE_CATEGORY_META,
  DISASTER_TYPE_LABELS,
  RISK_LEVEL_META,
} from '@/lib/constants/labels'
import { getDivisionNames } from '@/lib/constants/locations'
import { hasPermission } from '@/lib/constants/permissions'
import { beneficiaryService, campaignService, getErrorMessage } from '@/lib/services'
import {
  BENEFICIARY_STATUSES,
  DISASTER_TYPES,
  RISK_LEVELS,
  type Beneficiary,
  type BeneficiaryQuery,
  type BeneficiaryStatus,
  type Campaign,
  type DisasterType,
  type PaginatedResult,
  type RiskLevel,
} from '@/lib/types'
import { formatBdt, formatDate, formatNumber, maskNid } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

type BeneficiarySortKey = NonNullable<BeneficiaryQuery['sortBy']>

interface SortHeaderProps {
  label: string
  column: BeneficiarySortKey
  sortBy: BeneficiarySortKey
  sortDirection: 'asc' | 'desc'
  onSort: (column: BeneficiarySortKey) => void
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

export function BeneficiariesView() {
  const { actor, user } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const refreshIntake = useIntakeRefresh()

  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<BeneficiaryStatus | 'ALL'>('ALL')
  const [riskLevel, setRiskLevel] = useState<RiskLevel | 'ALL'>('ALL')
  const [division, setDivision] = useState('ALL')
  const [campaignId, setCampaignId] = useState('ALL')
  const [disasterType, setDisasterType] = useState<DisasterType | 'ALL'>('ALL')
  const [sortBy, setSortBy] = useState<BeneficiarySortKey>('registeredAt')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [deleteTarget, setDeleteTarget] = useState<Beneficiary | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setPage(1)
  }, [search])

  const query = useMemo<BeneficiaryQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      status,
      riskLevel,
      division,
      campaignId,
      disasterType,
      sortBy,
      sortDirection,
    }),
    [
      page,
      pageSize,
      search,
      status,
      riskLevel,
      division,
      campaignId,
      disasterType,
      sortBy,
      sortDirection,
    ],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<Beneficiary>>(
    actor ? ['beneficiaries', actor.id, query] : null,
    () => beneficiaryService.list(query, actor!),
  )

  const { data: campaigns = [] } = useServiceQuery<Campaign[]>(
    actor ? ['campaigns-all', actor.id] : null,
    () => campaignService.listAll(actor!),
  )

  const canManage = Boolean(user && hasPermission(user.role, 'beneficiaries.manage'))
  const canCreateApplication = Boolean(user && hasPermission(user.role, 'applications.manage'))
  const canDelete = Boolean(user && hasPermission(user.role, 'beneficiaries.delete'))

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== 'ALL' ||
    riskLevel !== 'ALL' ||
    division !== 'ALL' ||
    campaignId !== 'ALL' ||
    disasterType !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setRiskLevel('ALL')
    setDivision('ALL')
    setCampaignId('ALL')
    setDisasterType('ALL')
    setPage(1)
  }

  function handleSort(column: BeneficiarySortKey) {
    if (sortBy === column) {
      setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(column)
      setSortDirection(column === 'fullName' ? 'asc' : 'desc')
    }
    setPage(1)
  }

  async function handleConfirmDelete() {
    if (!actor || !deleteTarget) return
    setDeleting(true)
    try {
      await beneficiaryService.remove(deleteTarget.id, actor)
      toast.success('Beneficiary record deleted', {
        description: `${deleteTarget.fullName} (${deleteTarget.code}) was removed from the registry.`,
      })
      const lastItemOnPage = data?.items.length === 1 && page > 1
      setDeleteTarget(null)
      await refreshIntake()
      if (lastItemOnPage) {
        setPage((current) => current - 1)
      } else {
        await mutate()
      }
    } catch (deleteError) {
      toast.error('Could not delete beneficiary', { description: getErrorMessage(deleteError) })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <IntakeSubnav />

      <PageHeader
        icon={Users}
        title="Beneficiary registry"
        description="Household profiles with personal, household, address and disaster details, verification status and risk level."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} household{data.total === 1 ? '' : 's'} match the current view
            </span>
          ) : undefined
        }
        actions={
          <>
            {canCreateApplication && (
              <Link
                href="/applications/new"
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                <FilePlus2 aria-hidden="true" />
                New application
              </Link>
            )}
            {canManage && (
              <Link href="/beneficiaries/new" className={cn(buttonVariants())}>
                <Plus aria-hidden="true" />
                Register beneficiary
              </Link>
            )}
          </>
        }
      />

      {user?.role === 'FIELD_OFFICER' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-accent/40 px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Showing households linked to your assigned campaigns or verified by you. Registry
            edits are limited to administrators; you can submit applications and attach documents
            for these households.
          </span>
        </p>
      )}

      <section className="rounded-xl border border-border bg-card" aria-label="Household registry">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search name, NID, birth registration, phone or location…"
            ariaLabel="Search beneficiaries"
            containerClassName="w-full lg:max-w-[360px]"
          />

          <FilterPopover
            title="Filter beneficiaries"
            filters={[
              {
                key: 'status',
                label: 'Verification status',
                value: status,
                options: [
                  { value: 'ALL', label: 'All statuses' },
                  ...BENEFICIARY_STATUSES.map((value) => ({
                    value,
                    label: BENEFICIARY_STATUS_META[value].label,
                  })),
                ],
                onChange: (value) => {
                  setStatus(value as BeneficiaryStatus | 'ALL')
                  setPage(1)
                },
              },
              {
                key: 'riskLevel',
                label: 'Risk level',
                value: riskLevel,
                options: [
                  { value: 'ALL', label: 'All risk levels' },
                  ...RISK_LEVELS.map((value) => ({ value, label: RISK_LEVEL_META[value].label })),
                ],
                onChange: (value) => {
                  setRiskLevel(value as RiskLevel | 'ALL')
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
            icon={Users}
            title="No households match these filters"
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to browse the full registry.'
                : 'Register the first beneficiary household to begin field verification.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  <FilterX aria-hidden="true" />
                  Clear filters
                </Button>
              ) : canManage ? (
                <Link
                  href="/beneficiaries/new"
                  className={cn(buttonVariants({ size: 'sm' }))}
                >
                  <Plus aria-hidden="true" />
                  Register beneficiary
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
                      label="Beneficiary"
                      column="fullName"
                      sortBy={sortBy}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className="min-w-[250px]"
                    />
                    <TableHead>Status</TableHead>
                    <TableHead>Risk</TableHead>
                    <SortHeader
                      label="Household"
                      column="householdSize"
                      sortBy={sortBy}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className="min-w-[150px]"
                    />
                    <TableHead className="min-w-[160px]">Location</TableHead>
                    <TableHead className="min-w-[150px]">Disaster</TableHead>
                    <SortHeader
                      label="Registered"
                      column="registeredAt"
                      sortBy={sortBy}
                      sortDirection={sortDirection}
                      onSort={handleSort}
                      className="min-w-[110px]"
                    />
                    <TableHead className="w-12 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((beneficiary) => {
                    const statusMeta = BENEFICIARY_STATUS_META[beneficiary.status]
                    const riskMeta = RISK_LEVEL_META[beneficiary.riskLevel]
                    const damageMeta = DAMAGE_CATEGORY_META[beneficiary.damageCategory]
                    return (
                      <TableRow key={beneficiary.id}>
                        <TableCell className="align-top whitespace-normal">
                          <div className="flex items-start gap-3">
                            <BeneficiaryAvatar
                              name={beneficiary.fullName}
                              photoUrl={beneficiary.photographUrl}
                              className="mt-0.5 size-9"
                              textClassName="text-xs"
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/beneficiaries/${beneficiary.id}`}
                                className="text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                              >
                                {beneficiary.fullName}
                              </Link>
                              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                <span className="font-mono text-[11px]">{beneficiary.code}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[11px]">
                                  NID {maskNid(beneficiary.nid)}
                                </span>
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="align-top">
                          <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                        </TableCell>
                        <TableCell className="align-top">
                          <StatusBadge label={riskMeta.label} tone={riskMeta.tone} />
                        </TableCell>
                        <TableCell className="align-top whitespace-nowrap">
                          <p className="text-sm text-foreground tabular-nums">
                            {beneficiary.householdSize} members
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                            {beneficiary.childrenCount} children · {formatBdt(beneficiary.monthlyIncomeBdt)}/mo
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">{beneficiary.location.upazila}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {beneficiary.location.district}, {beneficiary.location.division}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">
                            {DISASTER_TYPE_LABELS[beneficiary.disasterType]}
                          </p>
                          <div className="mt-1">
                            <StatusBadge
                              label={damageMeta.label}
                              tone={damageMeta.tone}
                              withDot={false}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="align-top text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDate(beneficiary.registeredAt)}
                        </TableCell>
                        <TableCell className="align-top text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              aria-label={`Actions for ${beneficiary.fullName}`}
                              className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                              <MoreHorizontal className="size-4" aria-hidden="true" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem
                                onClick={() => router.push(`/beneficiaries/${beneficiary.id}`)}
                                className="gap-2"
                              >
                                <Eye aria-hidden="true" />
                                View profile
                              </DropdownMenuItem>
                              {canManage && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    router.push(`/beneficiaries/${beneficiary.id}/edit`)
                                  }
                                  className="gap-2"
                                >
                                  <Pencil aria-hidden="true" />
                                  Edit beneficiary
                                </DropdownMenuItem>
                              )}
                              {canCreateApplication && (
                                <DropdownMenuItem
                                  onClick={() =>
                                    router.push(`/applications/new?beneficiary=${beneficiary.id}`)
                                  }
                                  className="gap-2"
                                >
                                  <FilePlus2 aria-hidden="true" />
                                  New application
                                </DropdownMenuItem>
                              )}
                              {canDelete && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => setDeleteTarget(beneficiary)}
                                    className="gap-2"
                                  >
                                    <Trash2 aria-hidden="true" />
                                    Delete record
                                  </DropdownMenuItem>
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
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
              itemLabel="households"
            />
          </>
        ) : null}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title="Delete beneficiary record?"
        description={
          deleteTarget
            ? `${deleteTarget.fullName} (${deleteTarget.code}) will be removed from the registry. Linked applications and documents remain in the audit trail. This demo action cannot be undone.`
            : ''
        }
        confirmLabel="Delete record"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
