'use client'

import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  BadgeCheck,
  ClipboardList,
  Clock,
  LayoutDashboard,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react'
import Link from 'next/link'

import { useAuth } from '@/components/auth/auth-provider'
import { DashboardFilterBar } from '@/components/dashboard/dashboard-filter-bar'
import { AssignmentCard } from '@/components/dashboard/field-officer/assignment-card'
import { DistributionActivitiesPanel } from '@/components/dashboard/field-officer/distribution-activities-panel'
import { UpcomingActivitiesPanel } from '@/components/dashboard/field-officer/upcoming-activities-panel'
import { VerificationRecordsPanel } from '@/components/dashboard/field-officer/verification-records-panel'
import { EMPTY_DATE_RANGE, type DateRange } from '@/components/shared/date-range-picker'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { useServiceQuery } from '@/hooks/use-service-query'
import { dashboardService } from '@/lib/services'
import type { DashboardQuery, FieldOfficerDashboardData } from '@/lib/types'
import { formatBdtCompact, formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

export function FieldOfficerDashboardView() {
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

  const enabled = Boolean(actor && user?.role === 'FIELD_OFFICER')
  const { data, error, isLoading, isValidating, mutate } = useServiceQuery<FieldOfficerDashboardData>(
    enabled ? ['dashboard-officer', actor!.id, query] : null,
    () => dashboardService.getFieldOfficerDashboard(actor!, query),
    { keepPreviousData: true },
  )

  const periodLabel = data?.filter.periodLabel ?? 'All time'
  const hasDateFilter = Boolean(data?.filter.from || data?.filter.to)
  const periodSuffix = hasDateFilter ? ' in the selected period' : ' to date'
  const stats = data?.stats

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutDashboard}
        title="Field officer dashboard"
        description="Your assigned campaigns, household verification workload and scheduled relief deliveries."
        meta={
          <>
            <StatusBadge label="Field officer" tone="info" withDot={false} />
            {user && (
              <span className="text-xs text-muted-foreground">
                {user.name} · {user.designation}
              </span>
            )}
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
        allCampaignsLabel="All assigned campaigns"
        hint="The campaign filter narrows every widget to one assignment. The date range scopes completed verification records and distribution activity; current workload and upcoming visits stay visible."
      />

      {isLoading && !data && (
        <LoadingSkeleton variant="page" label="Loading field officer dashboard" />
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

      {data && stats && (
        <div className={cn('space-y-6 transition-opacity', isValidating && 'opacity-70')}>
          <section aria-label="Field workload indicators" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              label="Assigned campaigns"
              value={formatNumber(stats.assignedCampaigns)}
              hint={`${stats.activeCampaigns} active · ${Math.max(0, stats.assignedCampaigns - stats.activeCampaigns)} in other statuses`}
              icon={ClipboardList}
              href="/campaigns"
              linkLabel="Open assigned campaigns"
            />
            <StatCard
              label="Assigned beneficiaries"
              value={formatNumber(stats.assignedBeneficiaries)}
              hint={`${formatNumber(stats.eligibleBeneficiaries)} eligible ${stats.eligibleBeneficiaries === 1 ? 'household' : 'households'} identified`}
              icon={Users}
              href="/beneficiaries"
              linkLabel="Open assigned beneficiaries"
            />
            <StatCard
              label="Pending verification"
              value={formatNumber(stats.pendingVerification)}
              hint={`${formatNumber(stats.scheduledVerifications)} verification ${stats.scheduledVerifications === 1 ? 'visit' : 'visits'} scheduled or in progress`}
              icon={Clock}
              tone={stats.pendingVerification > 0 ? 'warning' : 'default'}
              href="/verification"
              linkLabel="Open pending verification"
            />
            <StatCard
              label="Completed verification"
              value={formatNumber(stats.completedVerifications)}
              hint={`Household visits completed${periodSuffix}`}
              icon={BadgeCheck}
              tone="success"
              href="/verification"
              linkLabel="Open completed verification"
            />
            <StatCard
              label="Eligible beneficiaries"
              value={formatNumber(stats.eligibleBeneficiaries)}
              hint="Verified households meeting income and application rules"
              icon={UserCheck}
              tone="navy"
              href="/eligibility"
              linkLabel="Open eligibility"
            />
            <StatCard
              label="Pending distributions"
              value={formatNumber(stats.pendingDistributions)}
              hint={`${formatNumber(stats.deliveredInPeriod)} ${stats.deliveredInPeriod === 1 ? 'delivery' : 'deliveries'} · ${formatBdtCompact(stats.aidValueInPeriodBdt)} in aid${hasDateFilter ? ' in period' : ' to date'}`}
              icon={Truck}
              tone={stats.pendingDistributions > 0 ? 'warning' : 'success'}
              href="/distribution"
              linkLabel="Open pending distributions"
            />
          </section>

          <section aria-labelledby="assignments-heading" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="assignments-heading" className="text-base font-semibold text-foreground">
                  My assignments
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Campaigns assigned to you with live verification, eligibility and delivery progress.
                </p>
              </div>
              <Link
                href="/campaigns"
                className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                All campaigns
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            {data.assignments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card">
                <EmptyState
                  icon={ClipboardList}
                  title="No campaigns assigned"
                  description="No relief campaigns are currently assigned to your field account. Contact the programme administrator for an assignment."
                  compact
                />
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.assignments.map((assignment) => (
                  <AssignmentCard key={assignment.campaignId} assignment={assignment} />
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-3">
            <UpcomingActivitiesPanel activities={data.upcomingActivities} />
            <div className="lg:col-span-2">
              <VerificationRecordsPanel records={data.verificationRecords} periodSuffix={periodSuffix} />
            </div>
          </div>

          <DistributionActivitiesPanel
            rows={data.distributionActivities}
            periodSuffix={periodSuffix}
          />
        </div>
      )}
    </div>
  )
}
