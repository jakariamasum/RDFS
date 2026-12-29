'use client'

import Link from 'next/link'
import {
  ArrowRight,
  ClipboardList,
  Clock,
  Coins,
  HandCoins,
  PlayCircle,
  Plus,
  ShieldCheck,
  Target,
  Users,
  Wallet,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { activityTimelineItems } from '@/components/campaigns/campaign-activity'
import { CampaignsSubnav } from '@/components/campaigns/campaigns-subnav'
import { CampaignStatusChart } from '@/components/dashboard/charts/campaign-status-chart'
import { ActivityTimeline } from '@/components/shared/activity-timeline'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { buttonVariants } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DISASTER_TYPE_LABELS, CAMPAIGN_STATUS_META, PRIORITY_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { campaignService } from '@/lib/services'
import type { CampaignOverviewData, CampaignOverviewRow } from '@/lib/types'
import {
  formatBdtCompact,
  formatDate,
  formatNumber,
} from '@/lib/utils/format'
import { cn } from '@/lib/utils'

function BudgetMeter({
  label,
  value,
  total,
  tone,
}: {
  label: string
  value: number
  total: number
  tone: 'primary' | 'warning' | 'neutral'
}) {
  const percent = total > 0 ? Math.min(100, Math.max(0, Math.round((value / total) * 100))) : 0
  const barClass =
    tone === 'primary' ? 'bg-primary' : tone === 'warning' ? 'bg-warning' : 'bg-muted-foreground/50'
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {formatBdtCompact(value)}
          <span className="ml-1 text-[11px]">({percent}%)</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className={cn('h-full rounded-full', barClass)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

function FeaturedCampaignRow({ row }: { row: CampaignOverviewRow }) {
  const { campaign } = row
  const statusMeta = CAMPAIGN_STATUS_META[campaign.status]
  const priorityMeta = PRIORITY_META[campaign.priority]
  return (
    <li className="rounded-lg border border-border bg-card p-3.5 transition-colors hover:border-primary/30">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link
            href={`/campaigns/${campaign.id}`}
            className="text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {campaign.title}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono text-[11px]">{campaign.code}</span>
            <span aria-hidden="true">·</span>
            <span>{DISASTER_TYPE_LABELS[campaign.disasterType]}</span>
            <span aria-hidden="true">·</span>
            <span>
              {campaign.location.upazila}, {campaign.location.district}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
          <StatusBadge label={`${priorityMeta.label} priority`} tone={priorityMeta.tone} />
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div>
          <p className="text-[11px] text-muted-foreground">Approved vs target</p>
          <p className="text-sm font-medium text-foreground tabular-nums">
            {formatNumber(row.approvedApplications)} / {formatNumber(campaign.targetBeneficiaries)}{' '}
            households
          </p>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.min(100, row.progressPercent)}%` }}
            />
          </div>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Delivered</p>
          <p className="text-sm font-medium text-foreground tabular-nums">
            {formatNumber(row.deliveredHouseholds)} households
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {formatNumber(row.registeredHouseholds)} registered
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Budget spent</p>
          <p className="text-sm font-medium text-foreground tabular-nums">
            {formatBdtCompact(row.budgetSpentBdt)}
            <span className="ml-1 text-[11px] font-normal text-muted-foreground">
              ({row.budgetUtilizationPercent}%)
            </span>
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="size-3" aria-hidden="true" />
            Ends {formatDate(campaign.endDate)}
          </p>
        </div>
      </div>
    </li>
  )
}

export function CampaignsOverviewView() {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'campaigns.manage'))

  const { data, error, isLoading, mutate } = useServiceQuery<CampaignOverviewData>(
    actor ? ['campaigns-overview', actor.id] : null,
    () => campaignService.getOverview(actor!),
  )

  return (
    <div className="space-y-6">
      <CampaignsSubnav />

      <PageHeader
        icon={ClipboardList}
        title="Campaign management"
        description="Plan relief drives, track budgets and monitor field delivery from draft to completion."
        actions={
          <>
            <Link
              href="/campaigns/list"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              All campaigns
              <ArrowRight aria-hidden="true" />
            </Link>
            {canManage && (
              <Link href="/campaigns/new" className={cn(buttonVariants({ variant: 'default' }))}>
                <Plus aria-hidden="true" />
                New campaign
              </Link>
            )}
          </>
        }
      />

      {user?.role === 'FIELD_OFFICER' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-accent/40 px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Overview scoped to campaigns you coordinate or are assigned to. Other campaigns are
            excluded by the demo permission layer, not just hidden from navigation.
          </span>
        </p>
      )}

      {isLoading ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading campaign overview" />
        </div>
      ) : error && !data ? (
        <div className="rounded-xl border border-border bg-card p-4">
          <ErrorState error={error} onRetry={() => mutate()} />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label="Total campaigns"
              value={formatNumber(data.totalCampaigns)}
              icon={ClipboardList}
              hint={`${data.activeCampaigns} active · ${data.pausedCampaigns} paused · ${data.draftCampaigns} draft`}
            />
            <StatCard
              label="Active campaigns"
              value={formatNumber(data.activeCampaigns)}
              icon={PlayCircle}
              tone="success"
              hint={`${data.pausedCampaigns} paused · ${data.completedCampaigns} completed · ${data.cancelledCampaigns} cancelled`}
            />
            <StatCard
              label="Households reached"
              value={formatNumber(data.deliveredHouseholds)}
              icon={Users}
              tone="info"
              hint={`of ${formatNumber(data.targetHouseholds)} target households`}
            />
            <StatCard
              label="Registered households"
              value={formatNumber(data.registeredHouseholds)}
              icon={Target}
              hint={`${formatNumber(data.approvedApplications)} approved applications`}
            />
            <StatCard
              label="Total campaign budget"
              value={formatBdtCompact(data.totalBudgetBdt)}
              icon={Wallet}
              tone="navy"
              hint={`${data.budgetUtilizationPercent}% spent so far`}
            />
            <StatCard
              label="Budget committed"
              value={formatBdtCompact(data.spentBdt + data.committedBdt)}
              icon={Coins}
              tone="warning"
              hint={`${formatBdtCompact(data.spentBdt)} spent · ${formatBdtCompact(data.committedBdt)} committed`}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <SectionPanel
                title="Active campaigns"
                description="Campaigns currently operating or paused, ordered by nearest end date."
                action={<SectionPanelLink href="/campaigns/list">All campaigns</SectionPanelLink>}
                bodyClassName="px-5 pb-5 pt-4"
              >
                {data.featured.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                    No active or paused campaigns in your scope yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {data.featured.map((row, index) => (
                      <FeaturedCampaignRow key={`${row.campaign.id}-${index}`} row={row} />
                    ))}
                  </ul>
                )}
              </SectionPanel>

              <div className="grid gap-4 md:grid-cols-2">
                <SectionPanel
                  title="Campaign status"
                  description="Portfolio spread across the campaign lifecycle."
                >
                  <CampaignStatusChart data={data.statusSlices} />
                </SectionPanel>

                <SectionPanel
                  title="Disaster types"
                  description="Campaigns grouped by the emergency they respond to."
                >
                  {data.disasterBreakdown.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No campaigns in this scope.</p>
                  ) : (
                    <ul className="space-y-3">
                      {data.disasterBreakdown.map((row, index) => {
                        const max = Math.max(...data.disasterBreakdown.map((entry) => entry.campaigns), 1)
                        return (
                          <li key={`${row.disasterType}-${index}`} className="space-y-1.5">
                            <div className="flex items-baseline justify-between gap-3 text-xs">
                              <span className="font-medium text-foreground">
                                {DISASTER_TYPE_LABELS[row.disasterType]}
                              </span>
                              <span className="text-muted-foreground tabular-nums">
                                {row.campaigns} {row.campaigns === 1 ? 'campaign' : 'campaigns'}
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                              <div
                                className="h-full rounded-full bg-info"
                                style={{ width: `${Math.max(8, Math.round((row.campaigns / max) * 100))}%` }}
                              />
                            </div>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {formatBdtCompact(row.budgetBdt)} budget ·{' '}
                              {formatNumber(row.targetHouseholds)} target households
                            </p>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </SectionPanel>
              </div>
            </div>

            <div className="space-y-4">
              <SectionPanel
                title="Budget tracking"
                description="Allocated budget versus delivered spend and committed distributions."
                action={
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground tabular-nums">
                    <HandCoins className="size-3.5" aria-hidden="true" />
                    {data.budgetUtilizationPercent}% utilized
                  </span>
                }
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Allocated across campaigns</p>
                      <p className="text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                        {formatBdtCompact(data.totalBudgetBdt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-muted-foreground">Remaining</p>
                      <p
                        className={cn(
                          'text-sm font-semibold tabular-nums',
                          data.remainingBdt < 0 ? 'text-destructive' : 'text-foreground',
                        )}
                      >
                        {formatBdtCompact(data.remainingBdt)}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <BudgetMeter
                      label="Spent (delivered)"
                      value={data.spentBdt}
                      total={data.totalBudgetBdt}
                      tone="primary"
                    />
                    <BudgetMeter
                      label="Committed (scheduled)"
                      value={data.committedBdt}
                      total={data.totalBudgetBdt}
                      tone="warning"
                    />
                    <BudgetMeter
                      label="Unallocated balance"
                      value={Math.max(0, data.remainingBdt)}
                      total={data.totalBudgetBdt}
                      tone="neutral"
                    />
                  </div>
                  {data.remainingBdt < 0 && (
                    <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      Committed and delivered spend exceeds the allocated portfolio budget by{' '}
                      {formatBdtCompact(Math.abs(data.remainingBdt))}.
                    </p>
                  )}
                </div>
              </SectionPanel>

              <SectionPanel
                title="Recent campaign activity"
                description="Latest campaign status changes and record updates."
              >
                <ActivityTimeline
                  items={activityTimelineItems(data.recentActivity)}
                  emptyLabel="No campaign activity recorded yet."
                />
              </SectionPanel>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
