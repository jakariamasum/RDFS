import { CheckCircle2 } from 'lucide-react'

import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { FRAUD_STATUS_META, FRAUD_TYPE_LABELS } from '@/lib/constants/labels'
import type { CriticalAlertRow } from '@/lib/types'
import { formatRelativeTime } from '@/lib/utils/format'

export function CriticalAlertsPanel({ alerts }: { alerts: CriticalAlertRow[] }) {
  return (
    <SectionPanel
      title="Critical alerts"
      description="Highest-severity fraud cases that are still open or under investigation."
      action={<SectionPanelLink href="/fraud-monitoring">Fraud monitoring</SectionPanelLink>}
      className="h-full"
    >
      {alerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No critical alerts</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            There are no open critical fraud cases in this scope.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {alerts.map((alert) => {
            const meta = FRAUD_STATUS_META[alert.status]
            return (
              <li key={alert.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 text-sm leading-snug font-medium text-foreground text-pretty">
                    {alert.summary}
                  </p>
                  <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  <span className="font-mono text-[11px]">{alert.code}</span> ·{' '}
                  {FRAUD_TYPE_LABELS[alert.type]}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground text-pretty">
                  {alert.beneficiaryName ?? 'Unlinked household'}
                  {alert.campaignTitle ? ` · ${alert.campaignTitle}` : ''} · Detected{' '}
                  {formatRelativeTime(alert.detectedAt)}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </SectionPanel>
  )
}
