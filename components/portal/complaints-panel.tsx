import { MessageSquareWarning } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { COMPLAINT_CATEGORY_LABELS, COMPLAINT_STATUS_META } from '@/lib/constants/labels'
import type { Complaint } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'

export function ComplaintsPanel({
  complaints,
  openComplaints,
}: {
  complaints: Complaint[]
  openComplaints: number
}) {
  return (
    <SectionPanel
      id="complaints"
      title="Complaint status"
      description={
        complaints.length === 0
          ? 'Grievances linked to your household and their current status.'
          : `${openComplaints} open · ${complaints.length} submitted in total.`
      }
      className="h-full"
    >
      {complaints.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <MessageSquareWarning className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No complaints filed</p>
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
            No grievances have been filed for your household. Contact your union digital centre if
            you need help with a delivery.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {complaints.map((complaint) => {
            const meta = COMPLAINT_STATUS_META[complaint.status]
            return (
              <li key={complaint.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm leading-snug font-medium text-foreground text-pretty">
                      {complaint.subject}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="font-mono text-[11px]">{complaint.ticketNo}</span> ·{' '}
                      {COMPLAINT_CATEGORY_LABELS[complaint.category]} · Submitted{' '}
                      {formatDate(complaint.submittedAt)}
                    </p>
                  </div>
                  <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" />
                </div>
                {complaint.resolution && (
                  <p className="mt-2 rounded-md bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {complaint.resolution}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </SectionPanel>
  )
}
