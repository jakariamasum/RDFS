'use client'

import { ActivityTimeline } from '@/components/shared/activity-timeline'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { activityTimelineItems } from '@/components/campaigns/campaign-activity'
import {
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  DISASTER_TYPE_LABELS,
  ELIGIBILITY_STATUS_META,
  PRIORITY_META,
} from '@/lib/constants/labels'
import type { CampaignDetailData } from '@/lib/types'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-sm text-foreground">{value}</dd>
    </div>
  )
}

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
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className={cn('h-full rounded-full', barClass)} style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}

export function CampaignOverviewTab({ data }: { data: CampaignDetailData }) {
  const { campaign, stats, budget, eligibilitySummary } = data
  const statusMeta = CAMPAIGN_STATUS_META[campaign.status]
  const priorityMeta = PRIORITY_META[campaign.priority]
  const closed = campaign.status === 'COMPLETED' || campaign.status === 'CANCELLED'

  const timelineLabel = closed
    ? 'Closed'
    : stats.daysRemaining > 0
      ? `${stats.daysRemaining} day${stats.daysRemaining === 1 ? '' : 's'} remaining`
      : stats.daysRemaining === 0
        ? 'Ends today'
        : `${Math.abs(stats.daysRemaining)} day${Math.abs(stats.daysRemaining) === 1 ? '' : 's'} past end date`

  const eligibilityRows = [
    { status: 'ELIGIBLE' as const, count: eligibilitySummary.eligible },
    { status: 'PENDING' as const, count: eligibilitySummary.pending },
    { status: 'NOT_ELIGIBLE' as const, count: eligibilitySummary.notEligible },
  ]

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <SectionPanel
          title="Campaign summary"
          description="Core planning information and current lifecycle position."
        >
          <p className="text-sm leading-relaxed text-foreground text-pretty">
            {campaign.description}
          </p>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
            <DetailItem
              label="Campaign ID"
              value={<span className="font-mono text-xs">{campaign.code}</span>}
            />
            <DetailItem
              label="Disaster type"
              value={DISASTER_TYPE_LABELS[campaign.disasterType]}
            />
            <DetailItem
              label="Relief category"
              value={CAMPAIGN_CATEGORY_LABELS[campaign.category]}
            />
            <DetailItem
              label="Status"
              value={<StatusBadge label={statusMeta.label} tone={statusMeta.tone} />}
            />
            <DetailItem
              label="Priority"
              value={<StatusBadge label={priorityMeta.label} tone={priorityMeta.tone} />}
            />
            <DetailItem
              label="Target households"
              value={<span className="tabular-nums">{formatNumber(campaign.targetBeneficiaries)}</span>}
            />
            <DetailItem label="Start date" value={formatDate(campaign.startDate)} />
            <DetailItem label="End date" value={formatDate(campaign.endDate)} />
            <DetailItem label="Duration" value={timelineLabel} />
            <DetailItem label="Campaign coordinator" value={data.coordinatorName} />
            <DetailItem
              label="Assigned field officers"
              value={
                <span className="tabular-nums">
                  {data.assignedOfficers.length === 0
                    ? 'None assigned'
                    : `${data.assignedOfficers.length} officer${data.assignedOfficers.length === 1 ? '' : 's'}`}
                </span>
              }
            />
            <DetailItem
              label="Affected areas"
              value={`${stats.affectedWards} ward${stats.affectedWards === 1 ? '' : 's'} · ${stats.affectedVillages} village${stats.affectedVillages === 1 ? '' : 's'}`}
            />
          </dl>
          {campaign.status === 'CANCELLED' && campaign.cancellationReason && (
            <p className="mt-4 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive">
              Cancelled {campaign.cancelledAt ? formatDate(campaign.cancelledAt) : ''} —{' '}
              {campaign.cancellationReason}
            </p>
          )}
        </SectionPanel>

        <SectionPanel
          title="Budget tracking"
          description="Allocated budget against delivered spend and committed distributions."
          action={
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {budget.utilizationPercent}% utilized
            </span>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/30 p-3.5">
              <p className="text-[11px] text-muted-foreground">Allocated budget</p>
              <p className="mt-1 text-xl font-semibold tracking-tight text-foreground tabular-nums">
                {formatBdt(budget.allocatedBdt)}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3.5">
              <p className="text-[11px] text-muted-foreground">Remaining balance</p>
              <p
                className={cn(
                  'mt-1 text-xl font-semibold tracking-tight tabular-nums',
                  budget.remainingBdt < 0 ? 'text-destructive' : 'text-foreground',
                )}
              >
                {formatBdt(budget.remainingBdt)}
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-3.5">
            <BudgetMeter
              label="Spent on delivered relief"
              value={budget.spentBdt}
              allocated={budget.allocatedBdt}
              tone="primary"
            />
            <BudgetMeter
              label="Committed to scheduled distributions"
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
            <p className="mt-4 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              Committed and delivered spend exceeds the allocated budget by{' '}
              {formatBdt(Math.abs(budget.remainingBdt))}.
            </p>
          )}
        </SectionPanel>
      </div>

      <div className="space-y-4">
        <SectionPanel
          title="Eligibility snapshot"
          description="Evaluation of households linked to this campaign using its configured rules."
        >
          <ul className="space-y-3">
            {eligibilityRows.map((row) => {
              const meta = ELIGIBILITY_STATUS_META[row.status]
              const percent =
                eligibilitySummary.total > 0
                  ? Math.round((row.count / eligibilitySummary.total) * 100)
                  : 0
              return (
                <li key={row.status} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge label={meta.label} tone={meta.tone} />
                    <span className="text-xs font-medium text-foreground tabular-nums">
                      {row.count}
                      <span className="ml-1 font-normal text-muted-foreground">({percent}%)</span>
                    </span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div
                      className={cn(
                        'h-full rounded-full',
                        row.status === 'ELIGIBLE'
                          ? 'bg-success'
                          : row.status === 'PENDING'
                            ? 'bg-warning'
                            : 'bg-destructive',
                      )}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Income ceiling</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {formatBdt(campaign.eligibilityRules.maxMonthlyIncomeBdt)} / month
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Household size</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {campaign.eligibilityRules.minHouseholdSize}–{campaign.eligibilityRules.maxHouseholdSize}{' '}
                members
              </dd>
            </div>
          </dl>
        </SectionPanel>

        <SectionPanel
          title="Recent activity"
          description="Latest updates, decisions and distribution milestones."
        >
          <ActivityTimeline
            items={activityTimelineItems(data.activity.slice(0, 6))}
            emptyLabel="No activity recorded for this campaign yet."
          />
        </SectionPanel>
      </div>
    </div>
  )
}
