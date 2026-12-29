import { Check, X } from 'lucide-react'

import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import type { Application, ApplicationStatus } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

interface StageDefinition {
  key: string
  label: string
  status: ApplicationStatus
}

const STAGES: StageDefinition[] = [
  { key: 'draft', label: 'Draft', status: 'DRAFT' },
  { key: 'submitted', label: 'Submitted', status: 'SUBMITTED' },
  { key: 'review', label: 'Under review', status: 'UNDER_REVIEW' },
  { key: 'verification', label: 'Field verification', status: 'PENDING_VERIFICATION' },
  { key: 'verified', label: 'Verified', status: 'VERIFIED' },
]

const STAGE_INDEX: Partial<Record<ApplicationStatus, number>> = {
  DRAFT: 0,
  SUBMITTED: 1,
  UNDER_REVIEW: 2,
  PENDING_VERIFICATION: 3,
  VERIFIED: 4,
}

function firstSeenAt(application: Pick<Application, 'history'>, status: ApplicationStatus): string | null {
  return application.history.find((event) => event.status === status)?.at ?? null
}

interface ResolvedStage {
  key: string
  label: string
  state: 'complete' | 'current' | 'upcoming'
  timestamp: string | null
  tone: 'default' | 'success' | 'danger'
}

/** Visual lifecycle tracker for one application, derived from its status history. */
export function ApplicationStatusTrack({
  application,
}: {
  application: Pick<Application, 'status' | 'history'>
}) {
  const currentIndex = STAGE_INDEX[application.status]
  const terminal = currentIndex === undefined
  const decided = application.status === 'ELIGIBLE'
  const rejected = application.status === 'INELIGIBLE' || application.status === 'REJECTED'

  const stages: ResolvedStage[] = STAGES.map((stage, index) => {
    const isBefore = !terminal && index < (currentIndex ?? 0)
    const isCurrent = !terminal && index === currentIndex
    return {
      key: stage.key,
      label: stage.label,
      state: isBefore ? 'complete' : isCurrent ? 'current' : 'upcoming',
      timestamp: firstSeenAt(application, stage.status),
      tone: 'default',
    }
  })

  stages.push({
    key: 'decision',
    label: terminal
      ? APPLICATION_STATUS_META[application.status].label
      : 'Eligibility decision',
    state: terminal ? 'current' : 'upcoming',
    timestamp:
      terminal
        ? (firstSeenAt(application, application.status) ?? application.history.at(-1)?.at ?? null)
        : null,
    tone: terminal ? (decided ? 'success' : rejected ? 'danger' : 'default') : 'default',
  })

  return (
    <ol className="flex min-w-[640px] items-start gap-0 sm:min-w-0" aria-label="Application lifecycle">
      {stages.map((stage, index) => {
        const isLast = index === stages.length - 1
        const complete = stage.state === 'complete'
        const current = stage.state === 'current'
        const tone = stage.tone
        return (
          <li
            key={stage.key}
            aria-current={current ? 'step' : undefined}
            className="relative flex min-w-0 flex-1 flex-col items-center text-center"
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-3.5 left-1/2 h-0.5 w-full',
                  complete || (current && index < stages.length - 1)
                    ? tone === 'danger'
                      ? 'bg-destructive/40'
                      : tone === 'success'
                        ? 'bg-success/60'
                        : 'bg-primary/50'
                    : 'bg-border',
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 flex size-7 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums',
                complete
                  ? tone === 'danger'
                    ? 'border-destructive/30 bg-destructive/10 text-destructive'
                    : 'border-primary bg-primary text-primary-foreground'
                  : current
                    ? tone === 'success'
                      ? 'border-success/40 bg-success/10 text-success ring-3 ring-success/15'
                      : tone === 'danger'
                        ? 'border-destructive/40 bg-destructive/10 text-destructive ring-3 ring-destructive/15'
                        : 'border-primary bg-card text-primary ring-3 ring-primary/15'
                    : 'border-border bg-card text-muted-foreground',
              )}
            >
              {complete ? (
                tone === 'danger' ? (
                  <X className="size-3.5" />
                ) : (
                  <Check className="size-3.5" />
                )
              ) : current && tone === 'danger' ? (
                <X className="size-3.5" />
              ) : (
                index + 1
              )}
            </span>
            <span
              className={cn(
                'mt-2 max-w-[110px] px-1 text-[11px] leading-snug font-medium',
                complete || current ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {stage.label}
            </span>
            {stage.timestamp && (complete || current) ? (
              <span className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                {formatDate(stage.timestamp)}
              </span>
            ) : (
              <span className="mt-0.5 text-[10px] text-muted-foreground/70">
                {stage.state === 'upcoming' ? 'Pending' : '—'}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
