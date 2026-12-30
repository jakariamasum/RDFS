'use client'

import { useState } from 'react'
import { MessageSquareWarning, Plus } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { Button } from '@/components/ui/button'
import { ComplaintDetailDrawer } from '@/components/portal/complaint-detail-drawer'
import { SubmitComplaintDialog } from '@/components/portal/submit-complaint-dialog'
import {
  ComplaintCategoryBadge,
  ComplaintStatusBadge,
} from '@/components/complaints/complaint-badges'
import { COMPLAINT_OPEN_STATUSES } from '@/lib/constants/complaints'
import type { ComplaintBeneficiaryView, PortalCampaignOption } from '@/lib/types'
import { formatDate, formatRelativeTime } from '@/lib/utils/format'

interface ComplaintsPanelProps {
  complaints: ComplaintBeneficiaryView[]
  openComplaints: number
  campaigns: PortalCampaignOption[]
  onChanged: () => Promise<unknown>
}

export function ComplaintsPanel({
  complaints,
  openComplaints,
  campaigns,
  onChanged,
}: ComplaintsPanelProps) {
  const [submitOpen, setSubmitOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = complaints.find((entry) => entry.complaint.id === selectedId) ?? null

  return (
    <>
      <SectionPanel
        id="complaints"
        title="My complaints"
        description={
          complaints.length === 0
            ? 'Raise a grievance about relief distribution, verification or your application and follow its progress.'
            : `${openComplaints} open · ${complaints.length} submitted in total. Select a complaint to follow its progress.`
        }
        action={
          <Button size="sm" onClick={() => setSubmitOpen(true)}>
            <Plus aria-hidden="true" />
            Submit complaint
          </Button>
        }
        className="h-full"
        bodyClassName="space-y-4"
      >
        {complaints.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <MessageSquareWarning className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-foreground">No complaints filed</p>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground text-pretty">
              If relief was not received, an item quantity was wrong, or a field officer behaved
              improperly, submit a complaint and the grievance desk will investigate.
            </p>
            <Button size="sm" variant="outline" className="mt-1" onClick={() => setSubmitOpen(true)}>
              <Plus aria-hidden="true" />
              Submit complaint
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {complaints.map((entry) => {
              const { complaint } = entry
              const isOpen = COMPLAINT_OPEN_STATUSES.includes(complaint.status)
              return (
                <li key={complaint.id} className="py-3.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(complaint.id)}
                    className="group w-full rounded-lg text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm leading-snug font-medium text-foreground text-pretty group-hover:text-primary">
                          {complaint.subject}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-mono text-[11px]">{complaint.code}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(complaint.submittedAt)}</span>
                          <span aria-hidden="true">·</span>
                          <ComplaintCategoryBadge category={complaint.category} compact />
                        </p>
                      </div>
                      <ComplaintStatusBadge status={complaint.status} className="shrink-0" />
                    </div>
                    {complaint.resolution && (
                      <p className="mt-2 rounded-md bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground text-pretty">
                        <span className="font-medium text-foreground">
                          {complaint.status === 'REJECTED' ? 'Reason: ' : 'Resolution: '}
                        </span>
                        {complaint.resolution}
                      </p>
                    )}
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      {isOpen
                        ? `Updated ${formatRelativeTime(complaint.updatedAt)}${entry.investigatorName ? ` · ${entry.investigatorName}` : ''} · Select to follow progress`
                        : `${complaint.status === 'RESOLVED' ? 'Resolved' : complaint.status === 'REJECTED' ? 'Rejected' : 'Closed'} ${complaint.resolvedAt ? formatDate(complaint.resolvedAt) : ''} · Select to view details`}
                    </p>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </SectionPanel>

      <SubmitComplaintDialog
        open={submitOpen}
        onOpenChange={setSubmitOpen}
        campaigns={campaigns}
        onSubmitted={onChanged}
      />

      <ComplaintDetailDrawer
        complaint={selected}
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
      />
    </>
  )
}
