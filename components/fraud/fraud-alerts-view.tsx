'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUpDown, ShieldAlert } from 'lucide-react'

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
import { FraudAlertDrawer } from '@/components/fraud/fraud-alert-drawer'
import {
  FraudCategoryBadge,
  FraudStatusBadge,
  SeverityBadge,
} from '@/components/fraud/fraud-badges'
import { FraudSubnav } from '@/components/fraud/fraud-subnav'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import { FRAUD_CATEGORY_META, FRAUD_CATEGORY_ORDER } from '@/lib/constants/fraud'
import { FRAUD_STATUS_META, SEVERITY_META } from '@/lib/constants/labels'
import { fraudService } from '@/lib/services'
import {
  FRAUD_ALERT_STATUSES,
  SEVERITIES,
  type FraudAlertQuery,
  type FraudAlertRow,
  type FraudAlertStatus,
  type FraudCategory,
  type FraudRuleRow,
  type PaginatedResult,
  type Severity,
  type SortDirection,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatNumber, formatRelativeTime } from '@/lib/utils/format'

type SortValue =
  | 'detectedAt:desc'
  | 'detectedAt:asc'
  | 'severity:desc'
  | 'severity:asc'
  | 'status:asc'
  | 'updatedAt:desc'
  | 'code:asc'

const SORT_OPTIONS: Array<{ value: SortValue; label: string }> = [
  { value: 'detectedAt:desc', label: 'Newest detected first' },
  { value: 'detectedAt:asc', label: 'Oldest detected first' },
  { value: 'severity:desc', label: 'Severity: critical first' },
  { value: 'severity:asc', label: 'Severity: low first' },
  { value: 'status:asc', label: 'Status: open first' },
  { value: 'updatedAt:desc', label: 'Recently updated first' },
  { value: 'code:asc', label: 'Alert ID (A–Z)' },
]

function parseSort(value: SortValue): { sortBy: NonNullable<FraudAlertQuery['sortBy']>; sortDirection: SortDirection } {
  const [sortBy, sortDirection] = value.split(':')
  return {
    sortBy: sortBy as NonNullable<FraudAlertQuery['sortBy']>,
    sortDirection: sortDirection as SortDirection,
  }
}

export function FraudAlertsView() {
  const { actor } = useAuth()
  const refreshAll = useIntakeRefresh()

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [status, setStatus] = useState<FraudAlertStatus | 'ALL'>('ALL')
  const [severity, setSeverity] = useState<Severity | 'ALL'>('ALL')
  const [category, setCategory] = useState<FraudCategory | 'ALL'>('ALL')
  const [ruleCode, setRuleCode] = useState<string>('ALL')
  const [sort, setSort] = useState<SortValue>('detectedAt:desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
  }, [search, status, severity, category, ruleCode, sort])

  const query = useMemo<FraudAlertQuery>(() => {
    const parsed = parseSort(sort)
    return {
      page,
      pageSize,
      search: search || undefined,
      status,
      severity,
      category,
      ruleCode,
      sortBy: parsed.sortBy,
      sortDirection: parsed.sortDirection,
    }
  }, [page, pageSize, search, status, severity, category, ruleCode, sort])

  const { data: ruleRows } = useServiceQuery<FraudRuleRow[]>(
    actor ? ['fraud-rules', actor.id] : null,
    () => fraudService.listRules(actor!),
  )

  const { data, error, isLoading, mutate } = useServiceQuery<PaginatedResult<FraudAlertRow>>(
    actor ? ['fraud-alerts', actor.id, query] : null,
    () => fraudService.listAlerts(actor!, query),
  )

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    status !== 'ALL' ||
    severity !== 'ALL' ||
    category !== 'ALL' ||
    ruleCode !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setStatus('ALL')
    setSeverity('ALL')
    setCategory('ALL')
    setRuleCode('ALL')
  }

  return (
    <div className="space-y-6">
      <FraudSubnav />

      <PageHeader
        icon={ShieldAlert}
        title="Fraud alert queue"
        description="Search, filter and investigate every risk indicator raised by the fraud rules. Open an alert to review its evidence, assign an investigator and record the outcome."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.total)} alert{data.total === 1 ? '' : 's'} in scope
            </span>
          ) : undefined
        }
        actions={
          <Link
            href="/fraud-monitoring/rules"
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            Rule engine
          </Link>
        }
      />

      <section className="rounded-xl border border-border bg-card" aria-label="Fraud alerts">
        <div className="flex flex-col gap-3 border-b border-border p-4 xl:flex-row xl:items-center">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search alert ID, rule, summary, household, campaign, officer or evidence…"
              ariaLabel="Search fraud alerts"
              containerClassName="w-full sm:max-w-[420px]"
            />
            <FilterPopover
              title="Filter fraud alerts"
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  value: status,
                  options: [
                    { value: 'ALL', label: 'All statuses' },
                    ...FRAUD_ALERT_STATUSES.map((value) => ({
                      value,
                      label: FRAUD_STATUS_META[value].label,
                    })),
                  ],
                  onChange: (value) => setStatus(value as FraudAlertStatus | 'ALL'),
                },
                {
                  key: 'severity',
                  label: 'Severity',
                  value: severity,
                  options: [
                    { value: 'ALL', label: 'All severities' },
                    ...SEVERITIES.map((value) => ({
                      value,
                      label: SEVERITY_META[value].label,
                    })),
                  ],
                  onChange: (value) => setSeverity(value as Severity | 'ALL'),
                },
                {
                  key: 'category',
                  label: 'Category',
                  value: category,
                  options: [
                    { value: 'ALL', label: 'All categories' },
                    ...FRAUD_CATEGORY_ORDER.map((value) => ({
                      value,
                      label: FRAUD_CATEGORY_META[value].shortLabel,
                    })),
                  ],
                  onChange: (value) => setCategory(value as FraudCategory | 'ALL'),
                },
                {
                  key: 'ruleCode',
                  label: 'Rule',
                  value: ruleCode,
                  options: [
                    { value: 'ALL', label: 'All rules' },
                    ...(ruleRows ?? []).map((row) => ({
                      value: row.rule.code,
                      label: `${row.rule.code} · ${row.rule.name}`,
                    })),
                  ],
                  onChange: setRuleCode,
                },
              ]}
              onClear={clearFilters}
            />
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="self-start sm:self-auto">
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
              className="w-[210px]"
              ariaLabel="Sort fraud alerts"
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
            icon={ShieldAlert}
            title={
              hasActiveFilters ? 'No alerts match these filters' : 'No fraud alerts recorded yet'
            }
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see every alert in the queue.'
                : 'Run the rule engine to evaluate current applications, distributions, inventory movements and administrative actions.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : (
                <Link
                  href="/fraud-monitoring/rules"
                  className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
                >
                  Open rule engine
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
                    <TableHead className="min-w-[250px] pl-5">Alert</TableHead>
                    <TableHead className="min-w-[130px]">Category</TableHead>
                    <TableHead className="min-w-[170px]">Linked record</TableHead>
                    <TableHead className="min-w-[95px]">Severity</TableHead>
                    <TableHead className="min-w-[150px]">Status</TableHead>
                    <TableHead className="min-w-[140px]">Investigator</TableHead>
                    <TableHead className="min-w-[120px]">Detected</TableHead>
                    <TableHead className="pr-5 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.items ?? []).map((row) => {
                    const { alert } = row
                    return (
                      <TableRow key={alert.id} className="align-top">
                        <TableCell className="pl-5 whitespace-normal">
                          <button
                            type="button"
                            onClick={() => setSelectedAlertId(alert.id)}
                            className="rounded-sm text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            <span className="font-mono text-xs text-foreground hover:text-primary hover:underline">
                              {alert.code}
                            </span>
                            <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                              {alert.ruleCode}
                            </span>
                          </button>
                          <p className="mt-1 line-clamp-2 max-w-[340px] text-xs leading-snug font-medium text-foreground">
                            {alert.summary}
                          </p>
                          <p className="mt-0.5 line-clamp-1 max-w-[340px] text-[11px] text-muted-foreground">
                            {row.ruleName}
                          </p>
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <FraudCategoryBadge category={alert.category} compact />
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {row.beneficiaryName ? (
                            <p className="text-xs font-medium text-foreground">{row.beneficiaryName}</p>
                          ) : row.campaignTitle ? (
                            <p className="text-xs font-medium text-foreground">{row.campaignTitle}</p>
                          ) : row.officerName ? (
                            <p className="text-xs font-medium text-foreground">{row.officerName}</p>
                          ) : (
                            <p className="text-xs text-muted-foreground">No record linked</p>
                          )}
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {[
                              row.beneficiaryCode,
                              row.campaignCode,
                              row.distributionCode,
                              row.officerName && row.beneficiaryName ? row.officerName : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </p>
                        </TableCell>
                        <TableCell>
                          <SeverityBadge severity={alert.severity} />
                        </TableCell>
                        <TableCell>
                          <FraudStatusBadge status={alert.status} />
                          {alert.resolution && (
                            <p className="mt-1 line-clamp-2 max-w-[200px] text-[11px] leading-snug text-muted-foreground">
                              {alert.resolution}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-xs whitespace-normal text-foreground">
                          {row.assignedToName ?? (
                            <span className="text-muted-foreground">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDate(alert.detectedAt)}
                          <span className="block text-[11px]">
                            {formatRelativeTime(alert.detectedAt)}
                          </span>
                        </TableCell>
                        <TableCell className="pr-5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedAlertId(alert.id)}
                          >
                            Review
                          </Button>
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
                itemLabel="fraud alerts"
              />
            )}
          </>
        )}
      </section>

      <FraudAlertDrawer
        alertId={selectedAlertId}
        open={selectedAlertId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedAlertId(null)
        }}
        onChanged={async () => {
          await mutate()
          await refreshAll()
        }}
        onSelectAlert={(id) => setSelectedAlertId(id)}
      />
    </div>
  )
}
