'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  CircleCheck,
  CircleX,
  Clock,
  Eye,
  FilterX,
  History,
  ListChecks,
  Loader2,
  PenLine,
  Scale,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { TableSkeleton } from '@/components/shared/table-skeleton'
import { VerificationSubnav } from '@/components/verification/verification-subnav'
import { Button, buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  CAMPAIGN_STATUS_META,
  ELIGIBILITY_RESULT_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { campaignService, eligibilityService, getErrorMessage } from '@/lib/services'
import {
  ELIGIBILITY_RESULTS,
  type Campaign,
  type EligibilityAssessmentQuery,
  type EligibilityAssessmentRow,
  type EligibilityDashboardData,
  type EligibilityResult,
  type PaginatedResult,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatNumber, formatRelativeTime } from '@/lib/utils/format'

type ResultFilter = EligibilityResult | 'NOT_ASSESSED' | 'ALL'

function campaignRuleChips(rules: Campaign['eligibilityRules']): string[] {
  const chips: string[] = []
  if (rules.requireAffectedArea) chips.push('Affected-area residence')
  if (rules.requireVerifiedApplication) chips.push('Verified application')
  if (rules.requireVerifiedHousehold) chips.push('Household verified')
  if (rules.requireRequiredDocuments) chips.push('ID & photograph on file')
  if (rules.requireNoConfirmedDuplicate) chips.push('No confirmed duplicate')
  if (rules.requireApprovedApplication) chips.push('Approved application')
  if (rules.excludeOpenFraudAlerts) chips.push('Fraud alerts block')
  return chips
}

export function EligibilityDashboardView() {
  const { actor, user } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const canAssess = Boolean(user && hasPermission(user.role, 'eligibility.assess'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [resultFilter, setResultFilter] = useState<ResultFilter>('ALL')
  const [campaignId, setCampaignId] = useState('ALL')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [assessingId, setAssessingId] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search])

  const query = useMemo<EligibilityAssessmentQuery>(
    () => ({
      page,
      pageSize,
      search: search || undefined,
      result: resultFilter,
      campaignId,
      sortBy: 'assessedAt',
      sortDirection: 'desc',
    }),
    [page, pageSize, search, resultFilter, campaignId],
  )

  const { data, error, isLoading, mutate } = useServiceQuery<
    PaginatedResult<EligibilityAssessmentRow>
  >(
    actor ? ['eligibility-assessments', actor.id, query] : null,
    () => eligibilityService.list(query, actor!),
  )
  const { data: dashboard, mutate: mutateDashboard } = useServiceQuery<EligibilityDashboardData>(
    actor ? ['eligibility-dashboard', actor.id] : null,
    () => eligibilityService.getDashboard(actor!),
  )
  const { data: campaigns = [] } = useServiceQuery<Campaign[]>(
    actor ? ['campaigns-all', actor.id] : null,
    () => campaignService.listAll(actor!),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 || resultFilter !== 'ALL' || campaignId !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setResultFilter('ALL')
    setCampaignId('ALL')
    setPage(1)
  }

  async function handleAssess(row: EligibilityAssessmentRow) {
    if (!actor) return
    setAssessingId(row.applicationId)
    try {
      const assessment = await eligibilityService.assess(row.applicationId, actor)
      toast.success('Eligibility assessment completed', {
        description: `${assessment.code} · ${row.applicationCode}: ${ELIGIBILITY_RESULT_META[assessment.result].label}. Open the assessment to read the full explanation.`,
      })
      await refreshIntake()
      await Promise.all([mutate(), mutateDashboard()])
    } catch (assessError) {
      toast.error('Could not run the assessment', {
        description: getErrorMessage(assessError),
      })
    } finally {
      setAssessingId(null)
    }
  }

  const stats = dashboard?.stats

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <PageHeader
        icon={Scale}
        title="Eligibility assessments"
        description="Assess households against campaign-specific criteria, review the automatic outcomes and record administrative overrides with mandatory reasons."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} application{data.total === 1 ? '' : 's'} in this view
            </span>
          ) : undefined
        }
        actions={
          <Link
            href="/eligibility/history"
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            <History aria-hidden="true" />
            Assessment history
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Eligible"
          value={formatNumber(stats?.eligible ?? 0)}
          icon={CircleCheck}
          tone="success"
          hint="Released for distribution"
        />
        <StatCard
          label="Requires review"
          value={formatNumber(stats?.requiresReview ?? 0)}
          icon={Eye}
          tone={stats && stats.requiresReview > 0 ? 'info' : 'default'}
          hint="Needs an administrator decision"
        />
        <StatCard
          label="Ineligible"
          value={formatNumber(stats?.ineligible ?? 0)}
          icon={CircleX}
          tone={stats && stats.ineligible > 0 ? 'danger' : 'default'}
          hint={`${formatNumber(stats?.failedCriteriaTotal ?? 0)} criteria failed overall`}
        />
        <StatCard
          label="Pending"
          value={formatNumber(stats?.pending ?? 0)}
          icon={Clock}
          tone={stats && stats.pending > 0 ? 'warning' : 'default'}
          hint="Awaiting verification or data"
        />
        <StatCard
          label="Awaiting assessment"
          value={formatNumber(stats?.awaitingAssessment ?? 0)}
          icon={ListChecks}
          hint="Verified, not yet assessed"
        />
        <StatCard
          label="Overrides recorded"
          value={formatNumber(stats?.overridden ?? 0)}
          icon={PenLine}
          tone="navy"
          hint={`${formatNumber(stats?.passedCriteriaTotal ?? 0)} criteria passed in total`}
        />
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Eligibility assessment queue">
        <div className="flex flex-col items-start gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <SearchInput
            value={searchInput}
            onChange={(value) => {
              setSearchInput(value)
              setPage(1)
            }}
            placeholder="Search application, household or campaign…"
            ariaLabel="Search eligibility assessments"
            containerClassName="w-full lg:max-w-[360px]"
          />
          <FilterPopover
            title="Filter assessments"
            filters={[
              {
                key: 'result',
                label: 'Eligibility result',
                value: resultFilter,
                options: [
                  { value: 'ALL', label: 'All results' },
                  ...ELIGIBILITY_RESULTS.map((value) => ({
                    value,
                    label: ELIGIBILITY_RESULT_META[value].label,
                  })),
                  { value: 'NOT_ASSESSED', label: 'Not assessed' },
                ],
                onChange: (value) => {
                  setResultFilter(value as ResultFilter)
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
            icon={Scale}
            title="No applications match these filters"
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see the full eligibility queue.'
                : 'Verified applications appear here automatically once field verification is complete.'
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
        ) : data ? (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[210px] pl-5">Application &amp; household</TableHead>
                    <TableHead className="min-w-[190px]">Campaign</TableHead>
                    <TableHead className="min-w-[150px]">Result</TableHead>
                    <TableHead className="min-w-[130px]">Criteria</TableHead>
                    <TableHead className="min-w-[130px]">Assessed</TableHead>
                    <TableHead className="min-w-[150px]">Reviewing officer</TableHead>
                    <TableHead className="w-36 pr-5 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((row) => {
                    const meta = row.result ? ELIGIBILITY_RESULT_META[row.result] : null
                    const assessing = assessingId === row.applicationId
                    return (
                      <TableRow key={row.applicationId}>
                        <TableCell className="align-top whitespace-normal pl-5">
                          <Link
                            href={`/applications/${row.applicationId}`}
                            className="font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {row.applicationCode}
                          </Link>
                          <p className="mt-1 text-sm font-medium text-foreground">{row.beneficiaryName}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.beneficiaryCode}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          <p className="text-sm text-foreground">{row.campaignTitle}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {row.campaignCode}
                          </p>
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          {meta ? (
                            <>
                              <StatusBadge label={meta.label} tone={meta.tone} />
                              {row.isOverridden && (
                                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-navy dark:text-foreground">
                                  <PenLine className="size-3" aria-hidden="true" />
                                  Overridden · {row.overrideCount}
                                </p>
                              )}
                              {row.isOverridden && row.automaticResult && (
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  Automatic: {ELIGIBILITY_RESULT_META[row.automaticResult].label}
                                </p>
                              )}
                            </>
                          ) : (
                            <StatusBadge label="Not assessed" tone="neutral" withDot={false} />
                          )}
                        </TableCell>
                        <TableCell className="align-top text-xs whitespace-nowrap">
                          {row.result ? (
                            <>
                              <span className="font-medium text-foreground tabular-nums">
                                {row.passedCriteria}/{row.totalCriteria} passed
                              </span>
                              {row.failedCriteria > 0 && (
                                <span className="mt-0.5 block text-destructive tabular-nums">
                                  {row.failedCriteria} failed
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-xs whitespace-nowrap text-muted-foreground">
                          {row.assessedAt ? (
                            <>
                              <span className="block tabular-nums">{formatDate(row.assessedAt)}</span>
                              <span className="block text-[11px]">{formatRelativeTime(row.assessedAt)}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell className="align-top whitespace-normal">
                          {row.reviewingOfficerName ? (
                            <p className="text-sm text-foreground">{row.reviewingOfficerName}</p>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {row.result ? 'Awaiting administrative review' : '—'}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="align-top pr-5 text-right whitespace-nowrap">
                          {row.assessmentId ? (
                            <Link
                              href={`/eligibility/${row.assessmentId}`}
                              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                            >
                              Open
                              <ArrowUpRight aria-hidden="true" />
                            </Link>
                          ) : canAssess ? (
                            <Button size="sm" onClick={() => handleAssess(row)} disabled={assessing}>
                              {assessing && <Loader2 className="animate-spin" aria-hidden="true" />}
                              {assessing ? 'Assessing…' : 'Run assessment'}
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Not assessed</span>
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
              itemLabel="applications"
            />
          </>
        ) : null}
      </section>

      <SectionPanel
        title="Campaign eligibility criteria"
        description="Criteria are configured per campaign. Every assessment stores a snapshot of the rules it was evaluated against."
        bodyClassName="space-y-4 pt-4"
      >
        {(dashboard?.campaignCriteria ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No campaigns are available to configure.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {(dashboard?.campaignCriteria ?? []).map((row) => {
              const statusMeta = CAMPAIGN_STATUS_META[row.status]
              const chips = campaignRuleChips(row.rules)
              return (
                <div key={row.campaignId} className="rounded-xl border border-border bg-muted/20 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/campaigns/${row.campaignId}`}
                        className="line-clamp-2 text-sm font-medium text-foreground transition-colors hover:text-primary"
                      >
                        {row.title}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{row.code}</p>
                    </div>
                    <StatusBadge label={statusMeta.label} tone={statusMeta.tone} withDot={false} />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                    Income ceiling <span className="font-medium text-foreground tabular-nums">{formatBdt(row.rules.maxMonthlyIncomeBdt)}</span>{' '}
                    · Household size{' '}
                    <span className="font-medium text-foreground tabular-nums">
                      {row.rules.minHouseholdSize}–{row.rules.maxHouseholdSize}
                    </span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {chips.length === 0 ? (
                      <span className="text-[11px] text-muted-foreground">No optional criteria enabled.</span>
                    ) : (
                      chips.map((chip) => (
                        <span
                          key={chip}
                          className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                        >
                          {chip}
                        </span>
                      ))
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                    <span>
                      <span className="font-semibold text-success tabular-nums">{row.eligible}</span> eligible
                    </span>
                    <span>
                      <span className="font-semibold text-info tabular-nums">{row.requiresReview}</span> review
                    </span>
                    <span>
                      <span className="font-semibold text-destructive tabular-nums">{row.ineligible}</span> ineligible
                    </span>
                    <span>
                      <span className="font-semibold text-warning-foreground tabular-nums dark:text-warning">{row.pending}</span> pending
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </SectionPanel>

      <SectionPanel
        title="Recent assessment activity"
        description="Latest automatic assessments, overrides and suspended results."
        action={<SectionPanelLink href="/eligibility/history">Full history</SectionPanelLink>}
        bodyClassName="pt-4"
      >
        {(dashboard?.recentHistory ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No eligibility activity has been recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {(dashboard?.recentHistory ?? []).map((item) => {
              const meta = ELIGIBILITY_RESULT_META[item.result]
              return (
                <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link
                      href={`/eligibility/${item.assessmentId}`}
                      className="font-mono text-xs font-medium text-primary hover:underline"
                    >
                      {item.assessmentCode}
                    </Link>
                    <p className="mt-0.5 text-sm font-medium text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.beneficiaryName} · {item.campaignTitle} · {item.byName}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge label={meta.label} tone={meta.tone} withDot={false} />
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatRelativeTime(item.at)}
                    </span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </SectionPanel>
    </div>
  )
}
