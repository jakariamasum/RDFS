import Link from 'next/link'

import { StatusBadge } from '@/components/shared/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CAMPAIGN_STATUS_META } from '@/lib/constants/labels'
import type { CampaignPerformanceRow } from '@/lib/types'
import { formatBdtCompact } from '@/lib/utils/format'

export function CampaignPerformanceTable({ rows }: { rows: CampaignPerformanceRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No campaigns match the selected filters.
      </p>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="min-w-[230px] text-xs font-medium text-muted-foreground">
            Campaign
          </TableHead>
          <TableHead className="text-xs font-medium text-muted-foreground">Status</TableHead>
          <TableHead className="min-w-[160px] text-xs font-medium text-muted-foreground">
            Approved / target
          </TableHead>
          <TableHead className="min-w-[135px] text-xs font-medium text-muted-foreground">
            Deliveries
          </TableHead>
          <TableHead className="min-w-[150px] text-xs font-medium text-muted-foreground">
            Budget used
          </TableHead>
          <TableHead className="text-xs font-medium text-muted-foreground">Alerts</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const statusMeta = CAMPAIGN_STATUS_META[row.status]
          return (
            <TableRow key={row.campaignId}>
              <TableCell className="py-3 whitespace-normal">
                <Link
                  href="/campaigns"
                  className="text-sm font-medium text-foreground transition-colors hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {row.title}
                </Link>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  <span className="font-mono">{row.code}</span> · {row.upazila}, {row.district} ·{' '}
                  {row.managerName}
                </p>
              </TableCell>
              <TableCell className="py-3">
                <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
              </TableCell>
              <TableCell className="py-3">
                <div className="flex items-center gap-2">
                  <span className="w-14 text-xs font-medium text-foreground tabular-nums">
                    {row.approved} / {row.target}
                  </span>
                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${row.progressPercent > 0 ? Math.max(row.progressPercent, 2) : 0}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {row.progressPercent}%
                  </span>
                </div>
              </TableCell>
              <TableCell className="py-3">
                <p className="text-sm text-foreground tabular-nums">
                  {row.packagesDelivered} {row.packagesDelivered === 1 ? 'package' : 'packages'}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {row.householdsDelivered}{' '}
                  {row.householdsDelivered === 1 ? 'household' : 'households'}
                </p>
              </TableCell>
              <TableCell className="py-3">
                <p className="text-sm text-foreground tabular-nums">
                  {formatBdtCompact(row.budgetUtilizedBdt)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {row.budgetUtilizationPercent}% of {formatBdtCompact(row.budgetBdt)}
                </p>
              </TableCell>
              <TableCell className="py-3">
                {row.openFraudAlerts > 0 ? (
                  <StatusBadge label={`${row.openFraudAlerts} open`} tone="danger" />
                ) : (
                  <span className="text-xs text-muted-foreground">None</span>
                )}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
