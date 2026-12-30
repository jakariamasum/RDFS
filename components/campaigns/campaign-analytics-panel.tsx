'use client'

import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  HandCoins,
  Target,
  Users,
  Wallet,
} from 'lucide-react'

import {
  CampaignApplicationsChart,
  CampaignEligibilityChart,
} from '@/components/campaigns/campaign-analytics-charts'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import {
  APPLICATION_STATUS_META,
  DISTRIBUTION_STATUS_META,
  ELIGIBILITY_STATUS_META,
} from '@/lib/constants/labels'
import {
  APPLICATION_STATUSES,
  DISTRIBUTION_STATUSES,
  type CampaignDetailData,
  type DistributionStatus,
} from '@/lib/types'
import { formatBdt, formatBdtCompact, formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

function BudgetMeter({
  label,
  value,
  allocated,
  tone,
}: {
  label: string
  value: number
  allocated: number
  tone: 'primary' | 'warning' | 'neutral'
}) {
  const percent = allocated > 0 ? Math.round((value / allocated) * 100) : 0
  const width = Math.min(100, Math.max(0, percent))
  const barClass =
    tone === 'primary' ? 'bg-primary' : tone === 'warning' ? 'bg-warning' : 'bg-muted-foreground/50'
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {formatBdt(value)}
          <span className="ml-1.5 text-[11px]">{percent}%</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className={cn('h-full rounded-full', barClass)} style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

export function CampaignAnalyticsPanel({ data }: { data: CampaignDetailData }) {
  const { stats, budget, campaign } = data

  const applicationChartData = APPLICATION_STATUSES.map((status) => ({
    status,
    label: APPLICATION_STATUS_META[status].label,
    count: data.applications.filter((application) => application.status === status).length,
  }))

  const eligibilityChartData = [
    {
      key: 'eligible' as const,
      label: ELIGIBILITY_STATUS_META.ELIGIBLE.label,
      value: data.eligibilitySummary.eligible,
      color: 'var(--chart-1)',
    },
    {
      key: 'pending' as const,
      label: ELIGIBILITY_STATUS_META.PENDING.label,
      value: data.eligibilitySummary.pending,
      color: 'var(--chart-3)',
    },
    {
      key: 'notEligible' as const,
      label: ELIGIBILITY_STATUS_META.NOT_ELIGIBLE.label,
      value: data.eligibilitySummary.notEligible,
      color: 'var(--chart-4)',
    },
  ]

  const distributionCounts: Record<DistributionStatus, number> = {
    PENDING: data.distributions.filter((row) => row.status === 'PENDING').length,
    CONFIRMED: data.distributions.filter((row) => row.status === 'CONFIRMED').length,
    COMPLETED: data.distributions.filter((row) => row.status === 'COMPLETED').length,
    CANCELLED: data.distributions.filter((row) => row.status === 'CANCELLED').length,
    REQUIRES_REVIEW: data.distributions.filter((row) => row.status === 'REQUIRES_REVIEW').length,
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Approval progress"
          value={`${stats.progressPercent}%`}
          icon={ClipboardCheck}
          tone="info"
          hint={`${formatNumber(stats.approvedApplications)} approved of ${formatNumber(stats.targetHouseholds)} target households`}
        />
        <StatCard
          label="Delivery coverage"
          value={`${stats.coveragePercent}%`}
          icon={Target}
          tone="success"
          hint={`${formatNumber(stats.deliveredHouseholds)} households received relief`}
        />
        <StatCard
          label="Budget utilisation"
          value={`${budget.utilizationPercent}%`}
          icon={Wallet}
          tone="warning"
          hint={`${formatBdtCompact(budget.spentBdt)} spent of ${formatBdtCompact(budget.allocatedBdt)}`}
        />
        <StatCard
          label="Eligible households"
          value={formatNumber(stats.eligibleHouseholds)}
          icon={Users}
          tone="navy"
          hint={`${stats.pendingEligibility} pending · ${stats.registeredHouseholds} registered`}
        />
        <StatCard
          label="Delivered packages"
          value={formatNumber(stats.deliveredPackages)}
          icon={CheckCircle2}
          tone="success"
          hint={`${stats.pendingDistributions} pending distribution${stats.pendingDistributions === 1 ? '' : 's'}`}
        />
        <StatCard
          label="Committed spend"
          value={formatBdtCompact(budget.committedBdt)}
          icon={HandCoins}
          tone="danger"
          hint={`${formatBdtCompact(budget.remainingBdt)} remaining balance`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionPanel
          title="Applications by status"
          description={`${data.applications.length} application${data.applications.length === 1 ? '' : 's'} recorded for ${campaign.code}.`}
          action={<BarChart3 className="size-4 text-muted-foreground" aria-hidden="true" />}
        >
          <CampaignApplicationsChart data={applicationChartData} />
        </SectionPanel>

        <SectionPanel
          title="Eligibility distribution"
          description="Households evaluated against this campaign's configured eligibility rules."
        >
          <CampaignEligibilityChart data={eligibilityChartData} />
        </SectionPanel>

        <SectionPanel
          title="Budget tracking"
          description="Allocated budget against delivered spend and committed distributions."
          action={
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {budget.totalUtilizedPercent}% utilised or committed
            </span>
          }
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                <p className="text-[11px] text-muted-foreground">Allocated</p>
                <p className="mt-1 text-lg font-semibold tracking-tight text-foreground tabular-nums">
                  {formatBdt(budget.allocatedBdt)}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                <p className="text-[11px] text-muted-foreground">Remaining</p>
                <p
                  className={cn(
                    'mt-1 text-lg font-semibold tracking-tight tabular-nums',
                    budget.remainingBdt < 0 ? 'text-destructive' : 'text-foreground',
                  )}
                >
                  {formatBdt(budget.remainingBdt)}
                </p>
              </div>
            </div>
            <div className="space-y-3.5">
              <BudgetMeter
                label="Spent (delivered)"
                value={budget.spentBdt}
                allocated={budget.allocatedBdt}
                tone="primary"
              />
              <BudgetMeter
                label="Committed (scheduled)"
                value={budget.committedBdt}
                allocated={budget.allocatedBdt}
                tone="warning"
              />
              <BudgetMeter
                label="Uncommitted balance"
                value={Math.max(0, budget.remainingBdt)}
                allocated={budget.allocatedBdt}
                tone="neutral"
              />
            </div>
            {budget.remainingBdt < 0 && (
              <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                Committed and delivered spend exceeds the allocated budget by{' '}
                {formatBdt(Math.abs(budget.remainingBdt))}.
              </p>
            )}
          </div>
        </SectionPanel>

        <SectionPanel
          title="Distribution outcomes"
          description="Status of every relief package distribution recorded against this campaign."
        >
          <ul className="space-y-3">
            {DISTRIBUTION_STATUSES.map((status) => {
              const meta = DISTRIBUTION_STATUS_META[status]
              const count = distributionCounts[status]
              const total = data.distributions.length
              const percent = total > 0 ? Math.round((count / total) * 100) : 0
              return (
                <li
                  key={status}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5"
                >
                  <StatusBadge label={meta.label} tone={meta.tone} />
                  <span className="text-sm font-medium text-foreground tabular-nums">
                    {count}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      ({percent}%)
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Delivered households</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {formatNumber(stats.deliveredHouseholds)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Open fraud alerts</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {stats.openFraudAlerts}
              </dd>
            </div>
          </dl>
        </SectionPanel>
      </div>
    </div>
  )
}
