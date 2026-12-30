'use client'

import { useMemo, useState } from 'react'
import { ChartColumn, Printer, RefreshCw } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button } from '@/components/ui/button'
import { ReportCategoryTabs } from '@/components/reports/report-category-tabs'
import { ReportFilters, type ReportFilterState } from '@/components/reports/report-filters'
import { ReportMetrics } from '@/components/reports/report-metrics'
import { ReportTable } from '@/components/reports/report-table'
import { ActivityTrendChart } from '@/components/reports/charts/activity-trend-chart'
import { DistributionStatusPieChart } from '@/components/reports/charts/distribution-status-pie-chart'
import { DistributionValueChart } from '@/components/reports/charts/distribution-value-chart'
import { DivisionBarChart } from '@/components/reports/charts/division-bar-chart'
import { GeographicSummaryTable } from '@/components/reports/charts/geographic-summary-table'
import { EMPTY_DATE_RANGE } from '@/components/shared/date-range-picker'
import { useServiceQuery } from '@/hooks/use-service-query'
import { reportingService } from '@/lib/services'
import type {
  ReportCategoryId,
  ReportingActiveFilter,
  ReportingCenterData,
  ReportingQuery,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/lib/utils/format'

const EMPTY_FILTERS: ReportFilterState = {
  dateRange: EMPTY_DATE_RANGE,
  campaignId: 'ALL',
  division: 'ALL',
  district: 'ALL',
  upazila: 'ALL',
  union: 'ALL',
  officerId: 'ALL',
  status: 'ALL',
  category: 'ALL',
}

function toFilterValue(value: string): string | undefined {
  return value === 'ALL' ? undefined : value
}

export function ReportsView() {
  const { actor } = useAuth()
  const [reportId, setReportId] = useState<ReportCategoryId | null>(null)
  const [filterState, setFilterState] = useState<ReportFilterState>(EMPTY_FILTERS)

  const query = useMemo<ReportingQuery>(
    () => ({
      from: filterState.dateRange.from ?? undefined,
      to: filterState.dateRange.to ?? undefined,
      campaignId: toFilterValue(filterState.campaignId),
      division: toFilterValue(filterState.division),
      district: toFilterValue(filterState.district),
      upazila: toFilterValue(filterState.upazila),
      union: toFilterValue(filterState.union),
      officerId: toFilterValue(filterState.officerId),
      status: toFilterValue(filterState.status),
      category: toFilterValue(filterState.category),
      reportId: reportId ?? undefined,
    }),
    [filterState, reportId],
  )

  const { data, error, isLoading, isValidating, mutate } = useServiceQuery<ReportingCenterData>(
    actor ? ['reports-center', actor.id, JSON.stringify(query)] : null,
    () => reportingService.getCenter(actor!, query),
    { keepPreviousData: true },
  )

  function handleFilterChange(patch: Partial<ReportFilterState>) {
    setFilterState((current) => {
      const reportOnly = Object.keys(patch).every((key) => key === 'status' || key === 'category')
      return {
        ...current,
        ...patch,
        // Report-level filters belong to the active report; scope changes clear them.
        ...(reportOnly ? {} : { status: 'ALL', category: 'ALL' }),
      }
    })
  }

  function handleResetFilters() {
    setFilterState(EMPTY_FILTERS)
  }

  function handleSelectReport(id: ReportCategoryId) {
    setReportId(id)
    setFilterState((current) => ({ ...current, status: 'ALL', category: 'ALL' }))
  }

  function handleClearFilter(filter: ReportingActiveFilter) {
    // Scope changes can remove the options behind status/category, so clear them together.
    const clearReportFilters = { status: 'ALL', category: 'ALL' }
    switch (filter.key) {
      case 'period':
        setFilterState((current) => ({
          ...current,
          dateRange: EMPTY_DATE_RANGE,
          ...clearReportFilters,
        }))
        break
      case 'campaignId':
        setFilterState((current) => ({ ...current, campaignId: 'ALL', ...clearReportFilters }))
        break
      case 'division':
        setFilterState((current) => ({
          ...current,
          division: 'ALL',
          district: 'ALL',
          upazila: 'ALL',
          union: 'ALL',
          ...clearReportFilters,
        }))
        break
      case 'district':
        setFilterState((current) => ({
          ...current,
          district: 'ALL',
          upazila: 'ALL',
          union: 'ALL',
          ...clearReportFilters,
        }))
        break
      case 'upazila':
        setFilterState((current) => ({
          ...current,
          upazila: 'ALL',
          union: 'ALL',
          ...clearReportFilters,
        }))
        break
      case 'union':
        setFilterState((current) => ({ ...current, union: 'ALL', ...clearReportFilters }))
        break
      case 'officerId':
        setFilterState((current) => ({ ...current, officerId: 'ALL', ...clearReportFilters }))
        break
      case 'status':
        setFilterState((current) => ({ ...current, status: 'ALL' }))
        break
      case 'category':
        setFilterState((current) => ({ ...current, category: 'ALL' }))
        break
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6 print:hidden">
        <PageHeader
          icon={ChartColumn}
          title="Reports & analytics"
          description="Reporting centre for campaign performance, beneficiary registration, applications, verification, eligibility, distribution, inventory, field officers, fraud monitoring and complaints. Every figure is calculated live from repository records and respects your role's data visibility."
          meta={
            data ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <RefreshCw
                    className={cn('size-3', isValidating && 'animate-spin')}
                    aria-hidden="true"
                  />
                  Generated {formatDateTime(data.generatedAt)}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <span>
                  Scope: <span className="font-medium text-foreground">{data.scopeLabel}</span>
                </span>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <span>
                  Period: <span className="font-medium text-foreground">{data.periodLabel}</span>
                </span>
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">
                Aggregated from existing repository records — no hardcoded statistics.
              </span>
            )
          }
          actions={
            <>
              <Button variant="outline" onClick={() => mutate()} disabled={isValidating}>
                <RefreshCw className={cn(isValidating && 'animate-spin')} aria-hidden="true" />
                Refresh
              </Button>
              <Button onClick={() => window.print()} disabled={!data}>
                <Printer aria-hidden="true" />
                Print report
              </Button>
            </>
          }
        />

        {isLoading && !data ? <LoadingSkeleton variant="page" /> : null}

        {error && !data ? <ErrorState error={error} onRetry={() => mutate()} /> : null}

        {data ? (
          <>
            <ReportFilters
              data={data}
              values={filterState}
              onChange={handleFilterChange}
              onReset={handleResetFilters}
              onClearFilter={handleClearFilter}
              isUpdating={isValidating && !isLoading}
            />

            <ReportMetrics
              metrics={data.metrics}
              periodLabel={data.periodLabel}
              scopeLabel={data.scopeLabel}
            />

            <section aria-labelledby="reporting-charts-heading" className="space-y-3">
              <div>
                <h2
                  id="reporting-charts-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Analytics &amp; visualisations
                </h2>
                <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                  Trend, value, status mix and administrative location summaries for the current
                  scope. Monthly trend series cover up to twelve months within the selected period.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <SectionPanel
                  className="lg:col-span-2"
                  title="Activity trend"
                  description="Registrations, applications and completed distributions per month."
                >
                  <ActivityTrendChart data={data.chartData.trend} />
                </SectionPanel>
                <SectionPanel
                  title="Distribution status mix"
                  description="Distribution records in scope grouped by workflow status."
                >
                  <DistributionStatusPieChart data={data.chartData.distributionStatus} />
                </SectionPanel>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <SectionPanel
                  title="Distribution value trend"
                  description="Estimated value of completed handovers per month."
                >
                  <DistributionValueChart data={data.chartData.trend} />
                </SectionPanel>
                <SectionPanel
                  title="Geographic reach"
                  description="Households assisted by administrative division in the selected scope."
                >
                  <DivisionBarChart data={data.chartData.divisions} />
                </SectionPanel>
              </div>

              <SectionPanel
                title="Geographic summary"
                description="Administrative location breakdown by division and district."
              >
                <GeographicSummaryTable rows={data.chartData.geographic} />
              </SectionPanel>
            </section>

            <section aria-labelledby="report-categories-heading" className="space-y-3">
              <div>
                <h2
                  id="report-categories-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Report categories
                </h2>
                <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                  Select a category to inspect its summary and detailed rows. Search, sorting,
                  pagination, column visibility, row date filters, CSV, PDF and printable layouts
                  all follow the active report and its filters. Categories outside your role&apos;s
                  data visibility are not listed.
                </p>
              </div>
              <ReportCategoryTabs
                reports={data.reports}
                activeId={data.activeReport.id}
                onSelect={handleSelectReport}
              />
            </section>
          </>
        ) : null}
      </div>

      {data ? (
        <ReportTable
          key={data.activeReport.id}
          report={data.activeReport}
          periodLabel={data.periodLabel}
          scopeLabel={data.scopeLabel}
          generatedAt={data.generatedAt}
          activeFilters={data.activeFilters}
          isUpdating={isValidating && !isLoading}
        />
      ) : null}
    </div>
  )
}
