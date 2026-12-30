import { Truck } from 'lucide-react'

import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { DISTRIBUTION_STATUS_META } from '@/lib/constants/labels'
import type { OfficerDistributionRow } from '@/lib/types'
import { formatNumber, formatRelativeTime } from '@/lib/utils/format'

interface DistributionActivitiesPanelProps {
  rows: OfficerDistributionRow[]
  periodSuffix: string
}

export function DistributionActivitiesPanel({
  rows,
  periodSuffix,
}: DistributionActivitiesPanelProps) {
  return (
    <SectionPanel
      title="Recent distribution activities"
      description={`Relief packages delivered or scheduled for households in your assignment${periodSuffix}.`}
      action={<SectionPanelLink href="/distribution">Distribution</SectionPanelLink>}
    >
      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Truck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No distribution activity</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            No relief packages were delivered or scheduled for this scope and reporting period.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const meta = DISTRIBUTION_STATUS_META[row.status]
            return (
              <li
                key={row.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {row.beneficiaryName}
                    <span className="font-normal text-muted-foreground"> · {row.packageName}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.itemCount} item line{row.itemCount === 1 ? '' : 's'} ·{' '}
                    {formatNumber(row.totalQuantity)} units ·{' '}
                    <span className="font-mono text-[11px]">{row.code}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground text-pretty">
                    {row.campaignTitle} ·{' '}
                    {row.deliveredAt
                      ? `Completed ${formatRelativeTime(row.deliveredAt)}`
                      : `Scheduled ${formatRelativeTime(row.scheduledAt)}`}
                  </p>
                </div>
                <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" />
              </li>
            )
          })}
        </ul>
      )}
    </SectionPanel>
  )
}
