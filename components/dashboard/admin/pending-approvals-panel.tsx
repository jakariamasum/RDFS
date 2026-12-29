import { CheckCircle2 } from 'lucide-react'

import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import type { PendingApprovalRow } from '@/lib/types'
import { formatDate, formatRelativeTime } from '@/lib/utils/format'

export function PendingApprovalsPanel({ approvals }: { approvals: PendingApprovalRow[] }) {
  return (
    <SectionPanel
      title="Pending approvals"
      description="Applications submitted or under review that need a decision."
      action={<SectionPanelLink href="/applications">Applications</SectionPanelLink>}
      className="h-full"
    >
      {approvals.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">Queue is clear</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            No applications are waiting for a decision in this scope.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {approvals.map((row) => {
            const meta = APPLICATION_STATUS_META[row.status]
            return (
              <li
                key={row.id}
                className="flex flex-wrap items-start justify-between gap-2 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{row.beneficiaryName}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {row.campaignTitle}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    <span className="font-mono">{row.code}</span> · {row.householdSize} members ·
                    Submitted {formatDate(row.submittedAt)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusBadge label={meta.label} tone={meta.tone} />
                  <span className="text-[11px] text-muted-foreground">
                    {formatRelativeTime(row.submittedAt)}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </SectionPanel>
  )
}
