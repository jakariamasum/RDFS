import { FileText } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import type { BeneficiaryPortalData } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'

export function ApplicationsPanel({
  applications,
}: {
  applications: BeneficiaryPortalData['applications']
}) {
  return (
    <SectionPanel
      id="applications"
      title="My applications"
      description="Every relief application linked to your household."
      className="h-full"
    >
      {applications.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No applications submitted</p>
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
            No applications have been submitted for your household yet.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {applications.map(({ application, campaignTitle }) => {
            const meta = APPLICATION_STATUS_META[application.status]
            return (
              <li key={application.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm leading-snug font-medium text-foreground text-pretty">
                      {campaignTitle}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="font-mono text-[11px]">{application.code}</span> · Submitted{' '}
                      {formatDate(application.submittedAt)} · {application.householdSize} household
                      members
                    </p>
                  </div>
                  <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" />
                </div>
                {application.decisionNotes && (
                  <p className="mt-2 rounded-md bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {application.decisionNotes}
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
