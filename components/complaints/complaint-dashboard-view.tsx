'use client'

import Link from 'next/link'
import {
  CheckCircle2,
  Clock,
  Inbox,
  Info,
  ListChecks,
  MessageSquareWarning,
  ShieldCheck,
  TriangleAlert,
  UserRound,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { buttonVariants } from '@/components/ui/button'
import { ComplaintCategoryBadge, ComplaintPriorityBadge, ComplaintStatusBadge } from '@/components/complaints/complaint-badges'
import { ComplaintsSubnav } from '@/components/complaints/complaints-subnav'
import { ComplaintTrendChart } from '@/components/complaints/complaint-trend-chart'
import { useServiceQuery } from '@/hooks/use-service-query'
import { COMPLAINT_CATEGORY_META, COMPLAINT_NOTICE } from '@/lib/constants/complaints'
import { COMPLAINT_STATUS_META } from '@/lib/constants/labels'
import { complaintService } from '@/lib/services'
import type { ComplaintCategory, ComplaintDashboardData } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatNumber, formatRelativeTime } from '@/lib/utils/format'

const CATEGORY_BAR_CLASSES: Record<ComplaintCategory, string> = {
  RELIEF_NOT_RECEIVED: 'bg-warning',
  INCORRECT_PACKAGE: 'bg-info',
  INCORRECT_QUANTITY: 'bg-warning/70',
  UNFAIR_DISTRIBUTION: 'bg-destructive/70',
  OFFICER_MISCONDUCT: 'bg-destructive',
  APPLICATION_REJECTION: 'bg-navy dark:bg-foreground/60',
  VERIFICATION_ISSUE: 'bg-info/70',
  OTHER: 'bg-muted-foreground/50',
}

function formatHours(hours: number | null): string {
  if (hours === null) return '—'
  if (hours < 24) return `${hours} h`
  const days = Math.floor(hours / 24)
  const remainder = hours % 24
  return remainder === 0 ? `${days} d` : `${days} d ${remainder} h`
}

export function ComplaintDashboardView() {
  const { actor } = useAuth()
  const { data, error, isLoading, mutate } = useServiceQuery<ComplaintDashboardData>(
    actor ? ['complaint-dashboard', actor.id] : null,
    () => complaintService.getDashboard(actor!),
  )

  const stats = data?.stats
  const maxCategory = Math.max(1, ...(data?.categoryCounts ?? []).map((row) => row.total))

  return (
    <div className="space-y-6">
      <ComplaintsSubnav />

      <PageHeader
        icon={MessageSquareWarning}
        title="Complaint management"
        description="Track beneficiary grievances from submission through triage, assignment, investigation and resolution. Every update is recorded in the complaint history and audit trail."
        meta={
          data && stats ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(stats.total)} complaint{stats.total === 1 ? '' : 's'} ·{' '}
              {formatNumber(stats.open)} open · {formatNumber(stats.unassigned)} unassigned
            </span>
          ) : undefined
        }
        actions={
          <Link href="/complaints/list" className={cn(buttonVariants({ variant: 'default' }))}>
            <ListChecks aria-hidden="true" />
            All complaints
          </Link>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="page" />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : data && stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Total complaints"
              value={formatNumber(stats.total)}
              icon={MessageSquareWarning}
              hint={`${formatNumber(stats.newLast30Days)} submitted in the last 30 days`}
            />
            <StatCard
              label="Open cases"
              value={formatNumber(stats.open)}
              icon={Inbox}
              tone={stats.open > 0 ? 'warning' : 'success'}
              hint={`${stats.submitted} awaiting triage · ${stats.underReview} under review`}
              href="/complaints/list"
            />
            <StatCard
              label="Unassigned"
              value={formatNumber(stats.unassigned)}
              icon={UserRound}
              tone={stats.unassigned > 0 ? 'danger' : 'success'}
              hint="Open complaints without an investigator"
            />
            <StatCard
              label="High priority open"
              value={formatNumber(stats.highPriorityOpen)}
              icon={TriangleAlert}
              tone={stats.highPriorityOpen > 0 ? 'danger' : 'success'}
              hint="High or critical priority still in progress"
            />
            <StatCard
              label="Resolved"
              value={formatNumber(stats.resolved)}
              icon={CheckCircle2}
              tone={stats.resolved > 0 ? 'success' : 'default'}
              hint={`${stats.resolutionRate}% reached a resolved or closed outcome`}
            />
            <StatCard
              label="Avg. resolution"
              value={formatHours(stats.avgResolutionHours)}
              icon={Clock}
              tone="info"
              hint={`Mean time across ${stats.resolved + stats.rejected + stats.closed} decided complaint${stats.resolved + stats.rejected + stats.closed === 1 ? '' : 's'}`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Complaint trends"
              description="Complaints submitted and complaints decided by month over the last six months."
              action={<SectionPanelLink href="/complaints/list">All complaints</SectionPanelLink>}
            >
              <ComplaintTrendChart data={data.trend} />
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 sm:grid-cols-4 lg:grid-cols-7">
                {data.statusCounts.map((row) => (
                  <div key={row.status} className="rounded-lg bg-muted/40 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">
                      {COMPLAINT_STATUS_META[row.status].label}
                    </p>
                    <p className="mt-0.5 text-lg leading-none font-semibold text-foreground tabular-nums">
                      {row.count}
                    </p>
                  </div>
                ))}
              </div>
            </SectionPanel>

            <SectionPanel
              title="Complaints by category"
              description="Where grievances are being raised across the programme."
              bodyClassName="space-y-3.5"
            >
              {data.categoryCounts.every((row) => row.total === 0) ? (
                <EmptyState
                  icon={MessageSquareWarning}
                  title="No complaints recorded"
                  description="Beneficiary complaints submitted from the portal will appear here."
                  compact
                />
              ) : (
                data.categoryCounts.map((row) => {
                  const meta = COMPLAINT_CATEGORY_META[row.category]
                  return (
                    <div key={row.category} className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 text-xs font-medium text-foreground">{meta.label}</p>
                        <span className="shrink-0 text-xs font-semibold text-foreground tabular-nums">
                          {row.total}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <span
                          className={cn('block h-full rounded-full', CATEGORY_BAR_CLASSES[row.category])}
                          style={{ width: `${(row.total / maxCategory) * 100}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {row.open} open · {row.resolved} resolved or closed
                      </p>
                    </div>
                  )
                })
              )}
            </SectionPanel>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Recent complaints"
              description="The latest grievances submitted by beneficiaries."
              action={<SectionPanelLink href="/complaints/list">Complaint list</SectionPanelLink>}
              bodyClassName="px-0 pb-0 pt-0"
            >
              {data.recent.length === 0 ? (
                <EmptyState
                  icon={MessageSquareWarning}
                  title="No complaints yet"
                  description="When a beneficiary submits a complaint from the portal it will be listed here for triage."
                  compact
                />
              ) : (
                <ul className="divide-y divide-border">
                  {data.recent.map((row) => (
                    <li key={row.complaint.id} className="px-5 py-3">
                      <Link
                        href={`/complaints/${row.complaint.id}`}
                        className="block rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-foreground hover:text-primary hover:underline">
                            {row.complaint.code}
                          </span>
                          <ComplaintStatusBadge status={row.complaint.status} />
                          <ComplaintPriorityBadge priority={row.complaint.priority} />
                          <ComplaintCategoryBadge category={row.complaint.category} compact />
                        </div>
                        <p className="mt-1.5 text-sm leading-snug font-medium text-foreground text-pretty">
                          {row.complaint.subject}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {row.beneficiaryName} ({row.beneficiaryCode}) · {row.campaignTitle}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Submitted {formatDate(row.complaint.submittedAt)} ·{' '}
                          {formatRelativeTime(row.complaint.submittedAt)}
                          {row.assignedToName ? ` · ${row.assignedToName}` : ' · Unassigned'}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </SectionPanel>

            <div className="space-y-4">
              <SectionPanel
                title="Unassigned queue"
                description="Open complaints waiting for an investigator, highest priority first."
                action={<SectionPanelLink href="/complaints/list">View all</SectionPanelLink>}
                bodyClassName="space-y-2.5"
              >
                {data.unassignedQueue.length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    title="Nothing waiting"
                    description="Every open complaint has an assigned investigator."
                    compact
                  />
                ) : (
                  data.unassignedQueue.map((row) => (
                    <Link
                      key={row.complaint.id}
                      href={`/complaints/${row.complaint.id}`}
                      className="block rounded-lg border border-border bg-card px-3.5 py-3 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {row.complaint.code}
                        </span>
                        <ComplaintPriorityBadge priority={row.complaint.priority} />
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm leading-snug font-medium text-foreground">
                        {row.complaint.subject}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {row.beneficiaryName} · {formatRelativeTime(row.complaint.submittedAt)}
                      </p>
                    </Link>
                  ))
                )}
              </SectionPanel>

              <SectionPanel
                title="Investigator workload"
                description="Active complaints assigned to each administrator."
                bodyClassName="space-y-2"
              >
                {data.assignees.map((assignee) => (
                  <div
                    key={assignee.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-muted/40 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">{assignee.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{assignee.designation}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                      {assignee.activeComplaints}
                      <span className="ml-1 text-[11px] font-normal text-muted-foreground">active</span>
                    </span>
                  </div>
                ))}
              </SectionPanel>
            </div>
          </div>

          <aside className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Visibility and simulation</p>
              <p>
                Beneficiaries see their complaint progress, public updates and resolution in the portal.
                Internal notes and internal investigation events are visible to administrators only.
              </p>
              <p className="inline-flex items-start gap-1.5">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{COMPLAINT_NOTICE}</span>
              </p>
            </div>
          </aside>
        </>
      ) : null}
    </div>
  )
}
