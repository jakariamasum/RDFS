'use client'

import {
  BadgeCheck,
  Boxes,
  ClipboardList,
  Clock,
  HeartHandshake,
  Lock,
  MessageSquareWarning,
  Package,
  ShieldAlert,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { StatCard, type StatCardTone } from '@/components/shared/stat-card'
import type { ReportMetricKey, ReportingMetric } from '@/lib/types'
import { formatReportValue } from '@/lib/utils/report-export'

const METRIC_META: Record<ReportMetricKey, { icon: LucideIcon; tone: StatCardTone }> = {
  totalBeneficiaries: { icon: Users, tone: 'info' },
  householdsAssisted: { icon: HeartHandshake, tone: 'success' },
  packagesDistributed: { icon: Package, tone: 'navy' },
  distributionValueBdt: { icon: Wallet, tone: 'success' },
  activeCampaigns: { icon: ClipboardList, tone: 'info' },
  pendingApplications: { icon: Clock, tone: 'warning' },
  verificationCompletionRate: { icon: BadgeCheck, tone: 'info' },
  inventoryUtilization: { icon: Boxes, tone: 'navy' },
  fraudAlertResolutionRate: { icon: ShieldAlert, tone: 'warning' },
  complaintResolutionRate: { icon: MessageSquareWarning, tone: 'warning' },
}

interface ReportMetricsProps {
  metrics: ReportingMetric[]
  periodLabel: string
  scopeLabel: string
}

export function ReportMetrics({ metrics, periodLabel, scopeLabel }: ReportMetricsProps) {
  return (
    <section aria-labelledby="reporting-metrics-heading" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="reporting-metrics-heading" className="text-sm font-semibold text-foreground">
            Key metrics
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Calculated from repository records in scope · {scopeLabel} · {periodLabel}
          </p>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Metrics marked restricted are hidden for your role.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {metrics.map((metric) => {
          const meta = METRIC_META[metric.key]
          const Icon = metric.restricted ? Lock : meta.icon
          return (
            <StatCard
              key={metric.key}
              label={metric.label}
              icon={Icon}
              tone={metric.restricted ? 'default' : meta.tone}
              value={
                metric.restricted ? (
                  <span className="inline-flex items-center gap-1.5 text-base font-medium text-muted-foreground">
                    Restricted
                  </span>
                ) : (
                  formatReportValue(metric.format, metric.value)
                )
              }
              hint={metric.restricted ? 'Not available for your role.' : metric.hint}
            />
          )
        })}
      </div>
    </section>
  )
}
