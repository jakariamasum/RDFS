'use client'

import { useMemo, useState } from 'react'
import { LayoutDashboard } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { AdminKpiGrid } from '@/components/dashboard/admin/admin-kpi-grid'
import { CampaignPerformanceTable } from '@/components/dashboard/admin/campaign-performance-table'
import { CriticalAlertsPanel } from '@/components/dashboard/admin/critical-alerts-panel'
import { InventoryOverviewPanel } from '@/components/dashboard/admin/inventory-overview-panel'
import { PendingApprovalsPanel } from '@/components/dashboard/admin/pending-approvals-panel'
import { AdminQuickActions } from '@/components/dashboard/admin/quick-actions'
import { RecentActivityPanel } from '@/components/dashboard/admin/recent-activity-panel'
import { RecentDistributionsPanel } from '@/components/dashboard/admin/recent-distributions-panel'
import { CampaignStatusChart } from '@/components/dashboard/charts/campaign-status-chart'
import { FraudTrendChart } from '@/components/dashboard/charts/fraud-trend-chart'
import { GeographicDistributionChart } from '@/components/dashboard/charts/geographic-distribution-chart'
import { InventoryConsumptionChart } from '@/components/dashboard/charts/inventory-consumption-chart'
import { MonthlyDistributionChart } from '@/components/dashboard/charts/monthly-distribution-chart'
import { RegistrationTrendChart } from '@/components/dashboard/charts/registration-trend-chart'
import { DashboardFilterBar } from '@/components/dashboard/dashboard-filter-bar'
import { EMPTY_DATE_RANGE, type DateRange } from '@/components/shared/date-range-picker'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { useServiceQuery } from '@/hooks/use-service-query'
import { dashboardService } from '@/lib/services'
import type { AdminDashboardData, DashboardQuery } from '@/lib/types'
import { cn } from '@/lib/utils'

export function AdminDashboardView() {
  const { actor, user } = useAuth()
  const [campaignId, setCampaignId] = useState('ALL')
  const [dateRange, setDateRange] = useState<DateRange>(EMPTY_DATE_RANGE)

  const query = useMemo<DashboardQuery>(
    () => ({
      campaignId: campaignId === 'ALL' ? 'ALL' : campaignId,
      from: dateRange.from ?? undefined,
      to: dateRange.to ?? undefined,
    }),
    [campaignId, dateRange],
  )

  const enabled = Boolean(actor && user?.role === 'ADMIN')
  const { data, error, isLoading, isValidating, mutate } = useServiceQuery<AdminDashboardData>(
    enabled ? ['dashboard-admin', actor!.id, query] : null,
    () => dashboardService.getAdminDashboard(actor!, query),
    { keepPreviousData: true },
  )

  const periodLabel = data?.filter.periodLabel ?? 'All time'
  const hasDateFilter = Boolean(data?.filter.from || data?.filter.to)
  const periodSuffix = hasDateFilter ? ' in the selected period' : ' over the last six months'

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutDashboard}
        title="Administrator dashboard"
        description="Programme-wide command view of campaigns, household eligibility, relief distribution, inventory and oversight."
        meta={
          <>
            <StatusBadge label="Administrator" tone="navy" withDot={false} />
            <span className="text-xs text-muted-foreground">
              Every indicator is computed from the workspace repositories.
            </span>
          </>
        }
      />

      <DashboardFilterBar
        campaignId={campaignId}
        campaignOptions={data?.campaignOptions ?? []}
        onCampaignChange={setCampaignId}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onClear={() => {
          setCampaignId('ALL')
          setDateRange(EMPTY_DATE_RANGE)
        }}
        periodLabel={periodLabel}
        isFiltered={Boolean(campaignId !== 'ALL' || dateRange.from || dateRange.to)}
        isValidating={isValidating}
        onRefresh={() => {
          void mutate()
        }}
        hint="The campaign filter narrows every widget. The date range scopes deliveries, registrations, alerts, activity and trend charts; snapshot totals stay current."
      />

      {isLoading && !data && (
        <LoadingSkeleton variant="page" label="Loading administrator dashboard" />
      )}
      {!isLoading && error && !data && (
        <ErrorState
          error={error}
          onRetry={() => {
            void mutate()
          }}
        />
      )}
      {error && data && (
        <ErrorState
          error={error}
          onRetry={() => {
            void mutate()
          }}
        />
      )}

      {data && (
        <div className={cn('space-y-6 transition-opacity', isValidating && 'opacity-70')}>
          <AdminKpiGrid stats={data.stats} filter={data.filter} />

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Monthly distribution trends"
              description={`Relief packages delivered and distributions scheduled per month${periodSuffix}.`}
              action={<SectionPanelLink href="/distribution">Distribution</SectionPanelLink>}
            >
              <MonthlyDistributionChart data={data.distributionTrend} />
            </SectionPanel>
            <SectionPanel
              title="Campaign status distribution"
              description="Campaigns in the selected scope by lifecycle status."
              action={<SectionPanelLink href="/campaigns">Campaigns</SectionPanelLink>}
            >
              <CampaignStatusChart data={data.campaignStatusDistribution} />
            </SectionPanel>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Beneficiary registration trends"
              description={`Households registered and verified per month${periodSuffix}.`}
              action={<SectionPanelLink href="/beneficiaries">Beneficiaries</SectionPanelLink>}
            >
              <RegistrationTrendChart data={data.registrationTrend} />
            </SectionPanel>
            <SectionPanel
              title="Geographical distribution"
              description="Registered households by division in the selected scope."
            >
              <GeographicDistributionChart data={data.geographicDistribution} />
            </SectionPanel>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Inventory consumption"
              description={`Value of relief items delivered by inventory category${periodSuffix}.`}
              action={<SectionPanelLink href="/inventory">Inventory</SectionPanelLink>}
            >
              <InventoryConsumptionChart data={data.inventoryConsumption} />
            </SectionPanel>
            <InventoryOverviewPanel items={data.inventoryOverview} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Fraud alert trends"
              description={`Alerts detected per month${periodSuffix}, with critical severity highlighted.`}
              action={<SectionPanelLink href="/fraud-monitoring">Fraud monitoring</SectionPanelLink>}
            >
              <FraudTrendChart data={data.fraudAlertTrend} />
            </SectionPanel>
            <CriticalAlertsPanel alerts={data.criticalAlerts} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RecentDistributionsPanel rows={data.recentDistributions} />
            </div>
            <PendingApprovalsPanel approvals={data.pendingApprovals} />
          </div>

          <SectionPanel
            title="Campaign performance"
            description="Approved households against target (cumulative) alongside deliveries and spend for the selected reporting period."
            action={<SectionPanelLink href="/campaigns">All campaigns</SectionPanelLink>}
            bodyClassName="px-3 py-3 sm:px-4"
          >
            <CampaignPerformanceTable rows={data.campaignPerformance} />
          </SectionPanel>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RecentActivityPanel entries={data.recentActivity} />
            </div>
            <AdminQuickActions
              pendingApplications={data.stats.pendingApplications}
              openFraudAlerts={data.stats.openFraudAlerts}
            />
          </div>
        </div>
      )}
    </div>
  )
}
