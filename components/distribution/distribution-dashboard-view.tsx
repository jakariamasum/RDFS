'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  PackageCheck,
  Plus,
  ShieldAlert,
  TriangleAlert,
  Truck,
  Users,
  Wallet,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { buttonVariants } from '@/components/ui/button'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import { DistributionStatusBadge } from '@/components/distribution/distribution-status'
import { useServiceQuery } from '@/hooks/use-service-query'
import { CAMPAIGN_STATUS_META, DISTRIBUTION_STATUS_META, type Tone } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { distributionService } from '@/lib/services'
import type { DistributionDashboardData, DistributionStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatBdtCompact, formatDate, formatNumber } from '@/lib/utils/format'

const PIPELINE_STATUSES: DistributionStatus[] = ['PENDING', 'CONFIRMED', 'COMPLETED']
const EXCEPTION_STATUSES: DistributionStatus[] = ['REQUIRES_REVIEW', 'CANCELLED']

const STATUS_BAR_CLASSES: Record<DistributionStatus, string> = {
  PENDING: 'bg-muted-foreground/40',
  CONFIRMED: 'bg-info',
  COMPLETED: 'bg-success',
  REQUIRES_REVIEW: 'bg-warning',
  CANCELLED: 'bg-destructive/70',
}

const STATUS_TILE_TONE: Record<DistributionStatus, Tone> = {
  PENDING: 'neutral',
  CONFIRMED: 'info',
  COMPLETED: 'success',
  REQUIRES_REVIEW: 'warning',
  CANCELLED: 'danger',
}

export function DistributionDashboardView() {
  const { actor, user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'distribution.manage'))

  const { data, error, isLoading, mutate } = useServiceQuery<DistributionDashboardData>(
    actor ? ['distribution-dashboard', actor.id] : null,
    () => distributionService.getDashboard(actor!),
  )

  const stats = data?.stats
  const statusByKey = new Map((data?.statusBreakdown ?? []).map((row) => [row.status, row]))
  const totalForBar = (data?.statusBreakdown ?? []).reduce((total, row) => total + row.count, 0)

  return (
    <div className="space-y-6">
      <DistributionSubnav />

      <PageHeader
        icon={Truck}
        title="Distribution overview"
        description="Track every relief package from pending confirmation through stock reservation, handover and receipt issuance — one entitlement per household per campaign."
        meta={
          stats ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(stats.total)} distribution{stats.total === 1 ? '' : 's'} ·{' '}
              {formatNumber(stats.completedHouseholds)} household
              {stats.completedHouseholds === 1 ? '' : 's'} served
            </span>
          ) : undefined
        }
        actions={
          <>
            <Link
              href="/distribution/eligible"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              <Users aria-hidden="true" />
              Eligible households
            </Link>
            {canManage && (
              <Link href="/distribution/new" className={cn(buttonVariants({ variant: 'default' }))}>
                <Plus aria-hidden="true" />
                New distribution
              </Link>
            )}
          </>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="page" />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Ready to distribute"
              value={stats?.awaitingDistribution ?? 0}
              icon={Users}
              tone={stats && stats.awaitingDistribution > 0 ? 'success' : 'default'}
              hint={`${stats?.eligibleHouseholds ?? 0} eligible households in scope`}
              href="/distribution/eligible"
            />
            <StatCard
              label="Awaiting handover"
              value={(stats?.pending ?? 0) + (stats?.confirmed ?? 0)}
              icon={Clock}
              tone={stats && stats.pending + stats.confirmed > 0 ? 'info' : 'default'}
              hint={`${stats?.pending ?? 0} pending · ${stats?.confirmed ?? 0} confirmed`}
            />
            <StatCard
              label="Completed"
              value={stats?.completed ?? 0}
              icon={CheckCircle2}
              tone={stats && stats.completed > 0 ? 'success' : 'default'}
              hint={`${stats?.completedHouseholds ?? 0} households received relief`}
            />
            <StatCard
              label="Completed value"
              value={formatBdtCompact(stats?.completedValueBdt ?? 0)}
              icon={Wallet}
              hint={`${formatBdtCompact(stats?.committedValueBdt ?? 0)} committed to open distributions`}
            />
            <StatCard
              label="Reserved stock"
              value={formatNumber((stats?.confirmed ?? 0) + (stats?.requiresReview ?? 0))}
              icon={PackageCheck}
              hint={`${formatBdtCompact(stats?.reservedValueBdt ?? 0)} held against open handovers`}
            />
            <StatCard
              label="Requires review"
              value={stats?.requiresReview ?? 0}
              icon={ShieldAlert}
              tone={stats && stats.requiresReview > 0 ? 'warning' : 'default'}
              hint={`${stats?.cancelled ?? 0} cancelled with recorded reasons`}
              href="/distribution/reports"
            />
          </div>

          <SectionPanel
            title="Distribution workflow"
            description="Pending distributions hold no stock. Confirming reserves inventory and the household entitlement; completing the handover issues the stock and receipt."
            action={<SectionPanelLink href="/distribution/history">All records</SectionPanelLink>}
          >
            {totalForBar === 0 ? (
              <EmptyState
                icon={Truck}
                title="No distributions recorded yet"
                description="Distribute a relief package to an eligible household to start the workflow."
                compact
              />
            ) : (
              <div className="space-y-4">
                <div
                  className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                  role="img"
                  aria-label="Distribution status split"
                >
                  {(data?.statusBreakdown ?? [])
                    .filter((row) => row.count > 0)
                    .map((row) => (
                      <span
                        key={row.status}
                        className={STATUS_BAR_CLASSES[row.status]}
                        style={{ width: `${(row.count / totalForBar) * 100}%` }}
                      />
                    ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {[...PIPELINE_STATUSES, ...EXCEPTION_STATUSES].map((status) => {
                    const entry = statusByKey.get(status)
                    const meta = DISTRIBUTION_STATUS_META[status]
                    const tone = STATUS_TILE_TONE[status]
                    return (
                      <div
                        key={status}
                        className="rounded-lg border border-border bg-card px-3.5 py-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                            <span
                              className={cn('size-2 rounded-full', STATUS_BAR_CLASSES[status])}
                              aria-hidden="true"
                            />
                            {meta.label}
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-semibold tracking-wide uppercase',
                              tone === 'danger'
                                ? 'text-destructive'
                                : tone === 'warning'
                                  ? 'text-warning-foreground dark:text-warning'
                                  : 'text-muted-foreground',
                            )}
                          >
                            {status === 'PENDING'
                              ? 'Step 1'
                              : status === 'CONFIRMED'
                                ? 'Step 2'
                                : status === 'COMPLETED'
                                  ? 'Step 3'
                                  : 'Exception'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
                          {entry?.count ?? 0}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                          {formatBdt(entry?.valueBdt ?? 0)}
                        </p>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </SectionPanel>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Open distribution queue"
              description="Pending, confirmed and flagged distributions that still need action."
              action={<SectionPanelLink href="/distribution/history">History</SectionPanelLink>}
              bodyClassName="px-0 pb-0 pt-2"
            >
              {data && data.pendingQueue.length === 0 ? (
                <EmptyState
                  icon={ClipboardCheck}
                  title="Nothing waiting in the queue"
                  description="Every distribution in scope is either completed or cancelled. Start a new distribution from an eligible household."
                  compact
                />
              ) : (
                <ul className="divide-y divide-border">
                  {(data?.pendingQueue ?? []).map((row) => {
                    const { distribution } = row
                    const due = new Date(distribution.distributionDate).getTime() < Date.now()
                    return (
                      <li
                        key={distribution.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/distribution/${distribution.id}`}
                              className="font-mono text-xs text-foreground hover:text-primary hover:underline"
                            >
                              {distribution.code}
                            </Link>
                            <DistributionStatusBadge status={distribution.status} />
                          </div>
                          <p className="mt-1 text-sm text-foreground">
                            {row.beneficiaryName}
                            <span className="text-muted-foreground"> · {distribution.packageName}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {row.campaignTitle} · {distribution.locationLabel} ·{' '}
                            <span className={cn(due && distribution.status !== 'REQUIRES_REVIEW' && 'font-medium text-warning-foreground dark:text-warning')}>
                              {formatDate(distribution.distributionDate)}
                            </span>
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-medium text-foreground tabular-nums">
                            {formatBdt(distribution.estimatedValueBdt)}
                          </span>
                          {canManage && distribution.status !== 'REQUIRES_REVIEW' && (
                            <Link
                              href={`/distribution/${distribution.id}/confirm`}
                              className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                            >
                              {distribution.status === 'PENDING' ? 'Confirm' : 'Handover'}
                              <ArrowUpRight aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </SectionPanel>

            <SectionPanel
              title="Requires attention"
              description="Exceptions that need an administrator decision."
              bodyClassName="space-y-3"
            >
              <div className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-foreground dark:text-warning" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {stats?.requiresReview ?? 0} flagged for review
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Flagged records keep their stock reservation until an administrator returns them to the
                    workflow or cancels them with a reason.
                  </p>
                  <Link
                    href="/distribution/reports"
                    className="mt-2 inline-flex items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    Open review report
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                <PackageCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {formatNumber(stats?.eligibleHouseholds ?? 0)} households eligible
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {formatNumber(stats?.awaitingDistribution ?? 0)} can receive their campaign entitlement
                    now in {stats?.activeCampaigns ?? 0} active campaign
                    {stats?.activeCampaigns === 1 ? '' : 's'}.
                  </p>
                  <Link
                    href="/distribution/eligible"
                    className="mt-2 inline-flex items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    View eligible households
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </SectionPanel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionPanel
              title="By campaign"
              description="Completed handovers and open commitments for each campaign in scope."
              bodyClassName="px-0 pb-0 pt-2"
            >
              {data && data.campaignBreakdown.every((row) => row.completed + row.pending + row.requiresReview + row.cancelled === 0) ? (
                <EmptyState
                  icon={Truck}
                  title="No campaign distributions yet"
                  description="Distribution activity will appear here once a package is allocated to a household."
                  compact
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th scope="col" className="px-5 py-2 font-medium">Campaign</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Completed</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Open</th>
                        <th scope="col" className="px-5 py-2 text-right font-medium">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(data?.campaignBreakdown ?? [])
                        .filter((row) => row.completed + row.pending + row.requiresReview + row.cancelled > 0)
                        .slice(0, 7)
                        .map((row) => {
                          const meta = CAMPAIGN_STATUS_META[row.status]
                          return (
                            <tr key={row.campaignId} className="align-top">
                              <td className="px-5 py-2.5">
                                <Link
                                  href={`/campaigns/${row.campaignId}`}
                                  className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                                >
                                  {row.title}
                                </Link>
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {row.code} · {meta.label} · {row.households} household
                                  {row.households === 1 ? '' : 's'}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                                {formatNumber(row.completed)}
                              </td>
                              <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                                {formatNumber(row.pending + row.requiresReview)}
                                {row.requiresReview > 0 && (
                                  <span className="block text-[11px] text-warning-foreground dark:text-warning">
                                    {row.requiresReview} review
                                  </span>
                                )}
                              </td>
                              <td className="px-5 py-2.5 text-right text-sm text-foreground tabular-nums">
                                {formatBdtCompact(row.valueBdt)}
                              </td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionPanel>

            <SectionPanel
              title="Recently completed"
              description="Latest handovers with receipts issued."
              action={<SectionPanelLink href="/distribution/history">Distribution history</SectionPanelLink>}
              bodyClassName="px-0 pb-0 pt-2"
            >
              {data && data.recentCompleted.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No completed distributions yet"
                  description="Completed handovers will appear here with their receipt numbers."
                  compact
                />
              ) : (
                <ul className="divide-y divide-border">
                  {(data?.recentCompleted ?? []).map((row) => {
                    const { distribution } = row
                    return (
                      <li
                        key={distribution.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/distribution/${distribution.id}`}
                            className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {row.beneficiaryName}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            <span className="font-mono">{distribution.code}</span> ·{' '}
                            {distribution.packageName} · {formatDate(distribution.completedAt)}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Receipt <span className="font-mono">{distribution.receiptCode}</span> ·{' '}
                            {row.campaignTitle}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-medium text-foreground tabular-nums">
                            {formatBdt(distribution.estimatedValueBdt)}
                          </span>
                          <Link
                            href={`/distribution/${distribution.id}/receipt`}
                            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                          >
                            Receipt
                          </Link>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </SectionPanel>
          </div>
        </>
      )}
    </div>
  )
}
