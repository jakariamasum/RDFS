import { BadgeCheck } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { VERIFICATION_METHOD_LABELS, VERIFICATION_STATUS_META } from '@/lib/constants/labels'
import type { Verification } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'

interface VerificationPanelProps {
  verification: Verification | null
  history: Array<{ verification: Verification; campaignTitle: string }>
}

export function VerificationPanel({ verification, history }: VerificationPanelProps) {
  const meta = verification ? VERIFICATION_STATUS_META[verification.status] : null

  return (
    <SectionPanel
      id="verification"
      title="Verification status"
      description="Field verification outcome for your household."
      action={
        meta ? <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" /> : undefined
      }
      className="h-full"
    >
      {!verification ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <BadgeCheck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">Verification not scheduled</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            A field officer will schedule a visit to confirm your household details.
          </p>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-muted-foreground">Method</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {VERIFICATION_METHOD_LABELS[verification.method]}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Score</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {verification.score !== null ? `${verification.score} / 100` : 'Pending'}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Scheduled</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {formatDate(verification.scheduledAt)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Completed</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {verification.completedAt ? formatDate(verification.completedAt) : 'Not yet'}
              </dd>
            </div>
          </dl>

          {verification.findings && (
            <p className="mt-4 rounded-md bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground text-pretty">
              {verification.findings}
            </p>
          )}

          {history.length > 1 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Verification history
              </p>
              <ul className="mt-2 space-y-2">
                {history.map(({ verification: item, campaignTitle }) => {
                  const itemMeta = VERIFICATION_STATUS_META[item.status]
                  return (
                    <li key={item.id} className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate text-foreground">{campaignTitle}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {VERIFICATION_METHOD_LABELS[item.method]} ·{' '}
                          {formatDate(item.completedAt ?? item.scheduledAt)}
                        </p>
                      </div>
                      <StatusBadge
                        label={itemMeta.label}
                        tone={itemMeta.tone}
                        className="h-5 shrink-0 px-2 text-[10px]"
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </SectionPanel>
  )
}
