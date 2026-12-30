'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Activity,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Info,
  ShieldAlert,
  SlidersHorizontal,
  TriangleAlert,
  Truck,
  type LucideIcon,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { buttonVariants } from '@/components/ui/button'
import { FraudAlertDrawer } from '@/components/fraud/fraud-alert-drawer'
import { SeverityBadge, FraudStatusBadge } from '@/components/fraud/fraud-badges'
import { FraudSubnav } from '@/components/fraud/fraud-subnav'
import { FraudTrendChart } from '@/components/fraud/fraud-trend-chart'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { FRAUD_CATEGORY_META, FRAUD_INTERPRETATION_NOTICE } from '@/lib/constants/fraud'
import { hasPermission } from '@/lib/constants/permissions'
import { fraudService } from '@/lib/services'
import type { FraudCategory, FraudDashboardData, FraudHighRiskRecord } from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  formatDateTime,
  formatNumber,
  formatRelativeTime,
} from '@/lib/utils/format'

const CATEGORY_ICONS: Record<FraudCategory, LucideIcon> = {
  DUPLICATE_APPLICATION: FileText,
  DUPLICATE_DISTRIBUTION: Truck,
  UNUSUAL_DISTRIBUTION: Activity,
  INVENTORY_IRREGULARITY: Boxes,
  UNAUTHORIZED_ACTIVITY: ShieldAlert,
  INCONSISTENT_RECORDS: ClipboardList,
}

const CATEGORY_BAR_CLASSES: Record<FraudCategory, string> = {
  DUPLICATE_APPLICATION: 'bg-destructive/70',
  DUPLICATE_DISTRIBUTION: 'bg-warning',
  UNUSUAL_DISTRIBUTION: 'bg-warning/70',
  INVENTORY_IRREGULARITY: 'bg-info',
  UNAUTHORIZED_ACTIVITY: 'bg-navy dark:bg-foreground/60',
  INCONSISTENT_RECORDS: 'bg-muted-foreground/50',
}

const RECORD_KIND_LABELS: Record<FraudHighRiskRecord['kind'], string> = {
  BENEFICIARY: 'Household',
  OFFICER: 'Officer',
  CAMPAIGN: 'Campaign',
  DISTRIBUTION: 'Distribution',
  APPLICATION: 'Application',
}

function categoryIcon(category: FraudCategory) {
  const Icon = CATEGORY_ICONS[category]
  return <Icon className="size-3.5" aria-hidden="true" />
}

export function FraudDashboardView() {
  const { actor, user } = useAuth()
  const refreshAll = useIntakeRefresh()
  const canManage = Boolean(user && hasPermission(user.role, 'fraud.manage'))
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null)

  const { data, error, isLoading, mutate } = useServiceQuery<FraudDashboardData>(
    actor ? ['fraud-dashboard', actor.id] : null,
    () => fraudService.getDashboard(actor!),
  )

  const stats = data?.stats
  const lastEvaluated = data?.rulePerformance
    .map((rule) => rule.lastExecutedAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)
  const maxCategory = Math.max(1, ...(data?.categoryCounts ?? []).map((row) => row.total))

  return (
    <div className="space-y-6">
      <FraudSubnav />

      <PageHeader
        icon={ShieldAlert}
        title="Fraud monitoring"
        description="Rule-based prevention and investigation across applications, entitlements, distributions, inventory and administrative activity. Every alert is explainable and links back to the records that raised it."
        meta={
          data ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(data.stats.totalAlerts)} alert{data.stats.totalAlerts === 1 ? '' : 's'} ·{' '}
              {formatNumber(data.stats.rulesEnabled)} of {data.stats.rulesTotal} rules enabled
              {lastEvaluated ? ` · last evaluation ${formatRelativeTime(lastEvaluated)}` : ''}
            </span>
          ) : undefined
        }
        actions={
          <>
            <Link
              href="/fraud-monitoring/alerts"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              <ShieldAlert aria-hidden="true" />
              All alerts
            </Link>
            <Link
              href="/fraud-monitoring/rules"
              className={cn(buttonVariants({ variant: 'default' }))}
            >
              <SlidersHorizontal aria-hidden="true" />
              Rule engine
            </Link>
          </>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="page" />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Total alerts"
              value={formatNumber(data.stats.totalAlerts)}
              icon={ShieldAlert}
              hint={`${formatNumber(data.stats.newAlerts30Days)} detected in the last 30 days`}
            />
            <StatCard
              label="Open alerts"
              value={formatNumber(data.stats.openAlerts)}
              icon={ClipboardList}
              tone={data.stats.openAlerts > 0 ? 'danger' : 'success'}
              hint={`${data.stats.underInvestigation} under investigation`}
              href="/fraud-monitoring/alerts"
            />
            <StatCard
              label="Critical alerts"
              value={formatNumber(data.stats.criticalAlerts)}
              icon={TriangleAlert}
              tone={data.stats.criticalAlerts > 0 ? 'danger' : 'success'}
              hint={`${formatNumber(data.stats.highAlerts)} high-severity alerts active`}
            />
            <StatCard
              label="Under investigation"
              value={formatNumber(data.stats.underInvestigation)}
              icon={Clock}
              tone={data.stats.underInvestigation > 0 ? 'warning' : 'default'}
              hint="Assigned and being reviewed by an investigator"
            />
            <StatCard
              label="Resolved alerts"
              value={formatNumber(data.stats.resolvedAlerts)}
              icon={CheckCircle2}
              tone={data.stats.resolvedAlerts > 0 ? 'success' : 'default'}
              hint={`${formatNumber(data.stats.dismissedAlerts)} dismissed as false positives`}
            />
            <StatCard
              label="Rules enabled"
              value={`${data.stats.rulesEnabled}/${data.stats.rulesTotal}`}
              icon={SlidersHorizontal}
              tone="info"
              hint="Thresholds and statuses are configurable"
              href="/fraud-monitoring/rules"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionPanel
              className="lg:col-span-2"
              title="Alert trends"
              description="Alerts detected, critical alerts and resolved alerts by month over the last six months."
              action={<SectionPanelLink href="/fraud-monitoring/alerts">All alerts</SectionPanelLink>}
            >
              <FraudTrendChart data={data.trend} />
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 sm:grid-cols-4">
                {data.statusCounts.map((row) => (
                  <div key={row.status} className="rounded-lg bg-muted/40 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">{row.status.replaceAll('_', ' ')}</p>
                    <p className="mt-0.5 text-lg leading-none font-semibold text-foreground tabular-nums">
                      {row.count}
                    </p>
                  </div>
                ))}
              </div>
            </SectionPanel>

            <SectionPanel
              title="Alerts by category"
              description="Every rule belongs to one detection category."
              bodyClassName="space-y-3.5"
            >
              {data.categoryCounts.every((row) => row.total === 0) ? (
                <EmptyState
                  icon={ShieldAlert}
                  title="No alerts recorded"
                  description="Run the rule engine to evaluate current applications, distributions and inventory events."
                  compact
                />
              ) : (
                data.categoryCounts.map((row) => {
                  const meta = FRAUD_CATEGORY_META[row.category]
                  return (
                    <div key={row.category} className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                            {categoryIcon(row.category)}
                          </span>
                          <p className="text-xs font-medium text-foreground">{meta.shortLabel}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
                          {row.critical > 0 && (
                            <span className="font-medium text-destructive">{row.critical} critical</span>
                          )}
                          <span className="font-semibold text-foreground">{row.total}</span>
                        </div>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <span
                          className={cn('block h-full rounded-full', CATEGORY_BAR_CLASSES[row.category])}
                          style={{ width: `${(row.total / maxCategory) * 100}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {row.active} active · {row.open} open · {row.resolved} resolved ·{' '}
                        {row.dismissed} dismissed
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
              title="Recent incidents"
              description="The latest alerts raised by a rule — open the drawer to review evidence and record an investigation."
              action={<SectionPanelLink href="/fraud-monitoring/alerts">Alert queue</SectionPanelLink>}
              bodyClassName="px-0 pb-0 pt-0"
            >
              {data.recentIncidents.length === 0 ? (
                <EmptyState
                  icon={ShieldAlert}
                  title="No incidents yet"
                  description="Alerts will appear here as soon as a rule detects a matching business event."
                  compact
                />
              ) : (
                <ul className="divide-y divide-border">
                  {data.recentIncidents.map((row) => {
                    const { alert } = row
                    return (
                      <li key={alert.id} className="px-5 py-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedAlertId(alert.id)}
                            className="min-w-0 flex-1 rounded-sm text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-foreground hover:text-primary hover:underline">
                                {alert.code}
                              </span>
                              <SeverityBadge severity={alert.severity} />
                              <FraudStatusBadge status={alert.status} />
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {alert.ruleCode}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm leading-snug font-medium text-foreground">
                              {alert.summary}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {row.beneficiaryName ?? 'No household linked'}
                              {row.campaignTitle ? ` · ${row.campaignTitle}` : ''}
                              {row.officerName ? ` · ${row.officerName}` : ''}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Detected {formatDateTime(alert.detectedAt)}
                              {row.assignedToName ? ` · Assigned to ${row.assignedToName}` : ' · Unassigned'}
                            </p>
                          </button>
                          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                            {formatRelativeTime(alert.detectedAt)}
                          </span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </SectionPanel>

            <SectionPanel
              title="High-signal records"
              description="Records linked to active alerts, ranked by signal score. These are indicators for review — not findings of fraud."
              bodyClassName="space-y-2.5"
            >
              {data.highRiskRecords.length === 0 ? (
                <EmptyState
                  icon={ShieldAlert}
                  title="No active records"
                  description="No open or under-investigation alerts are linked to a record right now."
                  compact
                />
              ) : (
                data.highRiskRecords.map((record) => (
                  <Link
                    key={record.key}
                    href={record.href}
                    className="block rounded-lg border border-border bg-card px-3.5 py-3 transition-colors hover:border-primary/30 hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                          {RECORD_KIND_LABELS[record.kind]}
                        </p>
                        <p className="mt-0.5 truncate text-sm font-medium text-foreground">
                          {record.label}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {record.sublabel}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-lg leading-none font-semibold text-foreground tabular-nums">
                          {record.score}
                        </p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">signal score</p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={record.highestSeverity} />
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {record.activeAlerts} active alert{record.activeAlerts === 1 ? '' : 's'}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {record.categories.length} categor{record.categories.length === 1 ? 'y' : 'ies'}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </SectionPanel>
          </div>

          <SectionPanel
            title="Rule performance"
            description="What each rule inspected, matched and raised. Dismissed rate helps tune thresholds over time."
            action={<SectionPanelLink href="/fraud-monitoring/rules">Configure rules</SectionPanelLink>}
            bodyClassName="px-0 pb-0 pt-0"
          >
            {data.rulePerformance.length === 0 ? (
              <EmptyState
                icon={SlidersHorizontal}
                title="No rules configured"
                description="The rule catalogue could not be loaded. Refresh to try again."
                compact
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th scope="col" className="min-w-[230px] px-5 py-2.5 font-medium">Rule</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Category</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">Evaluated</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">Matches</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">Alerts</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">Dismissed</th>
                      <th scope="col" className="px-5 py-2.5 text-right font-medium">Last run</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.rulePerformance.slice(0, 6).map((rule) => (
                      <tr key={rule.ruleId} className="align-top">
                        <td className="px-5 py-2.5">
                          <p className="text-xs font-medium text-foreground">
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {rule.code}
                            </span>{' '}
                            · {rule.name}
                          </p>
                          <div className="mt-1 flex items-center gap-2">
                            <SeverityBadge severity={rule.severity} />
                            {!rule.enabled && (
                              <span className="text-[11px] text-muted-foreground">Disabled</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs whitespace-nowrap text-muted-foreground">
                          {FRAUD_CATEGORY_META[rule.category].shortLabel}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-foreground tabular-nums">
                          {formatNumber(rule.lastRunEvaluated)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-foreground tabular-nums">
                          {formatNumber(rule.matches)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-foreground tabular-nums">
                          {formatNumber(rule.alertsRaised)}
                          {rule.openAlerts > 0 && (
                            <span className="block text-[11px] text-muted-foreground">
                              {rule.openAlerts} active
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-muted-foreground tabular-nums">
                          {rule.dismissedAlerts > 0
                            ? `${rule.dismissedAlerts} (${rule.dismissedRate}%)`
                            : '0'}
                        </td>
                        <td className="px-5 py-2.5 text-right text-[11px] whitespace-nowrap text-muted-foreground">
                          {rule.lastExecutedAt ? formatRelativeTime(rule.lastExecutedAt) : 'Never'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionPanel>

          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-3.5">
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {FRAUD_INTERPRETATION_NOTICE} Detection is deterministic and explainable: open any alert
              to see its triggered rule, linked records, supporting evidence and full investigation
              history.
            </p>
          </div>
        </>
      ) : null}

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
