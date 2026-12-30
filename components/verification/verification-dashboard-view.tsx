'use client'

import Link from 'next/link'
import {
  AlarmClock,
  ArrowUpRight,
  BadgeCheck,
  ClipboardCheck,
  ClipboardList,
  ListChecks,
  ShieldAlert,
  UserX,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { ActivityTimeline, type ActivityTimelineItem } from '@/components/shared/activity-timeline'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { VerificationSubnav } from '@/components/verification/verification-subnav'
import { buttonVariants } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { VERIFICATION_CASE_STATUS_META, VERIFICATION_REVIEW_DECISION_META } from '@/lib/constants/labels'
import { REPORT_OUTCOME_LABELS } from '@/lib/constants/verification'
import { hasPermission } from '@/lib/constants/permissions'
import { verificationService } from '@/lib/services'
import type { VerificationDashboardData, VerificationEventRow } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/utils/format'

function eventIcon(kind: VerificationEventRow['kind']) {
  if (kind === 'report') return ClipboardCheck
  if (kind === 'review') return BadgeCheck
  if (kind === 'assigned' || kind === 'reassigned') return UserX
  if (kind === 'started') return ClipboardList
  return undefined
}

function eventTone(kind: VerificationEventRow['kind']): ActivityTimelineItem['tone'] {
  if (kind === 'review') return 'success'
  if (kind === 'report') return 'info'
  if (kind === 'started') return 'warning'
  if (kind === 'reassigned') return 'navy'
  return 'neutral'
}

export function VerificationDashboardView() {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'verification.manage'))

  const { data, error, isLoading, mutate } = useServiceQuery<VerificationDashboardData>(
    actor ? ['verification-dashboard', actor.id] : null,
    () => verificationService.getDashboard(actor!),
  )

  const stats = data?.stats
  const timelineItems: ActivityTimelineItem[] = (data?.recentActivity ?? []).map((event) => ({
    id: event.id,
    title: `${event.caseCode} · ${event.title}`,
    description: event.beneficiaryName ? `${event.beneficiaryName} · ${event.description ?? event.campaignTitle}` : event.description ?? undefined,
    timestamp: event.at,
    actor: event.byName,
    icon: eventIcon(event.kind),
    tone: eventTone(event.kind),
  }))

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <PageHeader
        icon={BadgeCheck}
        title="Field verification"
        description="Assign verification cases to field officers, monitor deadlines and review the reports submitted from household visits."
        meta={
          stats ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {stats.total} case{stats.total === 1 ? '' : 's'} in the current scope
            </span>
          ) : undefined
        }
        actions={
          <Link href="/verification/queue" className={cn(buttonVariants({ variant: 'outline' }))}>
            <ListChecks aria-hidden="true" />
            Verification queue
          </Link>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="cards" rows={8} />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Open cases"
              value={stats?.pending ?? 0}
              icon={ClipboardList}
              hint={`${stats?.inProgress ?? 0} in progress`}
            />
            <StatCard
              label="Unassigned"
              value={stats?.unassigned ?? 0}
              icon={UserX}
              tone={stats && stats.unassigned > 0 ? 'warning' : 'default'}
              hint="Awaiting a field officer"
            />
            <StatCard
              label="Overdue"
              value={stats?.overdue ?? 0}
              icon={AlarmClock}
              tone={stats && stats.overdue > 0 ? 'danger' : 'default'}
              hint={`${stats?.dueSoon ?? 0} due within 2 days`}
            />
            <StatCard
              label="Reports to review"
              value={stats?.reportsAwaitingReview ?? 0}
              icon={ClipboardCheck}
              tone={stats && stats.reportsAwaitingReview > 0 ? 'info' : 'default'}
              hint={`${stats?.awaitingEligibility ?? 0} verified, awaiting eligibility`}
            />
            <StatCard
              label="Verified"
              value={stats?.verified ?? 0}
              icon={BadgeCheck}
              tone="success"
              hint={`${stats?.completionRate ?? 0}% completion rate`}
            />
            <StatCard
              label="Requires investigation"
              value={stats?.requiresInvestigation ?? 0}
              icon={ShieldAlert}
              tone={stats && stats.requiresInvestigation > 0 ? 'warning' : 'default'}
              hint={`${stats?.rejected ?? 0} rejected on visit`}
            />
          </div>

          {canManage && (stats?.unassigned ?? 0) > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
              <p className="text-sm text-foreground">
                <span className="font-semibold tabular-nums">{stats?.unassigned}</span> verification case
                {stats?.unassigned === 1 ? '' : 's'} still need a field officer assigned.
              </p>
              <Link
                href="/verification/assignments"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Manage assignments
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <SectionPanel
                title="Upcoming deadlines"
                description="Open verification visits ordered by their deadline."
                action={<SectionPanelLink href="/verification/queue">Full queue</SectionPanelLink>}
                bodyClassName="px-0 pb-0 pt-2"
              >
                {data && data.upcomingDeadlines.length === 0 ? (
                  <EmptyState
                    icon={AlarmClock}
                    title="No open visits with a deadline"
                    description={
                      canManage
                        ? 'Assign a field officer and set a deadline for cases waiting in the verification queue.'
                        : 'Cases assigned to you will appear here once a deadline is set.'
                    }
                    compact
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {(data?.upcomingDeadlines ?? []).map((row) => {
                      const meta = VERIFICATION_CASE_STATUS_META[row.status]
                      return (
                        <li key={row.caseId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                          <div className="min-w-0">
                            <Link
                              href={`/verification/${row.caseId}`}
                              className="font-mono text-xs font-medium text-primary hover:underline"
                            >
                              {row.code}
                            </Link>
                            <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                              {row.beneficiaryName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {row.campaignTitle}
                              {row.assignedOfficerName ? ` · ${row.assignedOfficerName}` : ' · Unassigned'}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <StatusBadge label={meta.label} tone={meta.tone} />
                            <span
                              className={cn(
                                'text-[11px] tabular-nums',
                                row.isOverdue
                                  ? 'font-medium text-destructive'
                                  : 'text-muted-foreground',
                              )}
                            >
                              {row.isOverdue ? 'Overdue — ' : 'Due '}
                              {formatDate(row.deadline)}
                            </span>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </SectionPanel>

              <SectionPanel
                title={canManage ? 'Reports awaiting review' : 'Reports with the review desk'}
                description={
                  canManage
                    ? 'Field reports submitted by officers that need an administrator decision.'
                    : 'Your submitted reports waiting for an administrator to review them.'
                }
                bodyClassName="px-0 pb-0 pt-2"
              >
                {data && data.reviewQueue.length === 0 ? (
                  <EmptyState
                    icon={ClipboardCheck}
                    title="No reports awaiting review"
                    description="Submitted field verification reports will appear here until an administrator accepts or returns them."
                    compact
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {(data?.reviewQueue ?? []).map((row) => (
                      <li key={row.caseId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <Link
                            href={`/verification/${row.caseId}`}
                            className="font-mono text-xs font-medium text-primary hover:underline"
                          >
                            {row.code}
                          </Link>
                          <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                            {row.beneficiaryName}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {row.campaignTitle}
                            {row.assignedOfficerName ? ` · ${row.assignedOfficerName}` : ''}
                            {row.completedAt ? ` · submitted ${formatDate(row.completedAt)}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {row.reportOutcome && (
                            <StatusBadge
                              label={REPORT_OUTCOME_LABELS[row.reportOutcome]}
                              tone={
                                row.reportOutcome === 'VERIFIED'
                                  ? 'success'
                                  : row.reportOutcome === 'REJECTED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            />
                          )}
                          {row.reviewDecision && (
                            <StatusBadge
                              label={VERIFICATION_REVIEW_DECISION_META[row.reviewDecision].label}
                              tone={VERIFICATION_REVIEW_DECISION_META[row.reviewDecision].tone}
                              withDot={false}
                            />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionPanel>
            </div>

            <div className="space-y-4">
              <SectionPanel
                title={canManage ? 'Officer workload' : 'My verification load'}
                description={
                  canManage
                    ? 'Assigned cases, progress and overdue visits by field officer.'
                    : 'Your current caseload across assigned campaigns.'
                }
                bodyClassName="space-y-3 pt-4"
              >
                {(data?.officerLoads ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No active field officers found.</p>
                ) : (
                  (data?.officerLoads ?? []).map((load) => (
                    <div
                      key={load.officerId}
                      className="rounded-lg border border-border bg-muted/30 px-3.5 py-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {load.officerName}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {load.designation} · {load.organization}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-foreground tabular-nums">
                          {load.assigned} assigned
                        </span>
                      </div>
                      <dl className="mt-2.5 grid grid-cols-5 gap-1 text-center">
                        {[
                          { label: 'Pending', value: load.pending },
                          { label: 'Active', value: load.inProgress },
                          { label: 'Done', value: load.completed },
                          { label: 'Overdue', value: load.overdue, alert: load.overdue > 0 },
                          { label: 'Review', value: load.awaitingReview },
                        ].map((cell) => (
                          <div key={cell.label}>
                            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">
                              {cell.label}
                            </dt>
                            <dd
                              className={cn(
                                'text-sm font-semibold tabular-nums',
                                cell.alert ? 'text-destructive' : 'text-foreground',
                              )}
                            >
                              {cell.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))
                )}
              </SectionPanel>

              <SectionPanel
                title="Recent activity"
                description="Latest verification assignments, visits and reviews."
                bodyClassName="pt-4"
              >
                <ActivityTimeline
                  items={timelineItems}
                  emptyLabel="No verification activity has been recorded yet."
                />
              </SectionPanel>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
