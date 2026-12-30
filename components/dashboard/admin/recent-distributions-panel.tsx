import { PackageCheck } from 'lucide-react'

import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { DISTRIBUTION_STATUS_META } from '@/lib/constants/labels'
import type { RecentDistributionRow } from '@/lib/types'
import { formatDate, formatNumber } from '@/lib/utils/format'

export function RecentDistributionsPanel({ rows }: { rows: RecentDistributionRow[] }) {
  return (
    <SectionPanel
      title="Recent distributions"
      description="Latest relief packages delivered or scheduled for households in this scope."
      action={<SectionPanelLink href="/distribution">Distribution</SectionPanelLink>}
    >
      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <PackageCheck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No distributions yet</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            No distribution records fall within the selected reporting period.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const meta = DISTRIBUTION_STATUS_META[row.status]
            const dateValue = row.deliveredAt ?? row.scheduledAt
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
                    <span className="font-mono text-[11px]">{row.code}</span> ·{' '}
                    {row.itemCount} item line{row.itemCount === 1 ? '' : 's'} ·{' '}
                    {formatNumber(row.totalQuantity)} units · {row.campaignTitle}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {row.deliveredAt ? 'Completed' : 'Scheduled'} {formatDate(dateValue)} ·{' '}
                    {row.officerName}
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
