import { BadgeCheck } from 'lucide-react'

import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import {
  VERIFICATION_METHOD_LABELS,
  VERIFICATION_STATUS_META,
} from '@/lib/constants/labels'
import type { OfficerVerificationRow } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'

interface VerificationRecordsPanelProps {
  records: OfficerVerificationRow[]
  periodSuffix: string
}

export function VerificationRecordsPanel({
  records,
  periodSuffix,
}: VerificationRecordsPanelProps) {
  return (
    <SectionPanel
      title="Recent verification records"
      description={`Household verification outcomes recorded for your assignment${periodSuffix}.`}
      action={<SectionPanelLink href="/verification">Verification</SectionPanelLink>}
      className="h-full"
    >
      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <BadgeCheck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No verification records</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            No verification visits were recorded for this scope and reporting period.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {records.map((record) => {
            const meta = VERIFICATION_STATUS_META[record.status]
            return (
              <li key={record.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {record.beneficiaryName}
                      <span className="font-normal text-muted-foreground">
                        {' '}
                        · {record.beneficiaryCode}
                      </span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                      {record.campaignTitle}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {record.score !== null && (
                      <span className="text-xs font-medium text-foreground tabular-nums">
                        {record.score}/100
                      </span>
                    )}
                    <StatusBadge label={meta.label} tone={meta.tone} />
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {VERIFICATION_METHOD_LABELS[record.method]} ·{' '}
                  {record.completedAt
                    ? `Completed ${formatDate(record.completedAt)}`
                    : `Scheduled ${formatDate(record.scheduledAt)}`}{' '}
                  · <span className="font-mono text-[11px]">{record.applicationCode}</span>
                </p>
                {record.findings && (
                  <p className="mt-2 rounded-md bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {record.findings}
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
