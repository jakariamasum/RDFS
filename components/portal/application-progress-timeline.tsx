'use client'

import { useState } from 'react'
import { CheckCircle2, Circle, CircleDot, FileText, XCircle, type LucideIcon } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import type { ApplicationTimeline, ProgressStepState } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

const STEP_STYLES: Record<
  ProgressStepState,
  { icon: LucideIcon; wrapper: string; title: string; connector: string }
> = {
  complete: {
    icon: CheckCircle2,
    wrapper: 'border-success/25 bg-success/10 text-success',
    title: 'text-foreground',
    connector: 'bg-success/30',
  },
  current: {
    icon: CircleDot,
    wrapper: 'border-primary/40 bg-primary/10 text-primary ring-4 ring-primary/10',
    title: 'text-foreground',
    connector: 'bg-border',
  },
  upcoming: {
    icon: Circle,
    wrapper: 'border-border bg-muted text-muted-foreground',
    title: 'text-muted-foreground',
    connector: 'bg-border',
  },
  blocked: {
    icon: XCircle,
    wrapper: 'border-destructive/25 bg-destructive/10 text-destructive',
    title: 'text-foreground',
    connector: 'bg-border',
  },
}

export function ApplicationProgressTimeline({ timelines }: { timelines: ApplicationTimeline[] }) {
  const [selectedId, setSelectedId] = useState(timelines[0]?.applicationId ?? '')
  const active = timelines.find((timeline) => timeline.applicationId === selectedId) ?? timelines[0]

  return (
    <SectionPanel
      id="application-progress"
      title="Application progress"
      description="Follow each application from submission through verification, approval and delivery."
      action={
        active ? (
          <StatusBadge
            label={APPLICATION_STATUS_META[active.status].label}
            tone={APPLICATION_STATUS_META[active.status].tone}
            className="shrink-0"
          />
        ) : undefined
      }
      className="h-full"
    >
      {timelines.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <FileText className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No applications yet</p>
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
            Your household has not submitted a relief application. Visit your union digital centre
            for assistance.
          </p>
        </div>
      ) : (
        <>
          {timelines.length > 1 && (
            <div
              role="tablist"
              aria-label="Choose an application"
              className="mb-4 flex flex-wrap gap-1.5"
            >
              {timelines.map((timeline) => {
                const selected = active?.applicationId === timeline.applicationId
                return (
                  <button
                    key={timeline.applicationId}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setSelectedId(timeline.applicationId)}
                    className={cn(
                      'max-w-full rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                      selected
                        ? 'border-primary bg-primary/5 text-foreground'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <span className="block max-w-[15rem] truncate font-medium">
                      {timeline.campaignTitle}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                      {timeline.applicationCode}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {active && (
            <>
              <div className="mb-4 rounded-lg bg-muted/50 px-3.5 py-2.5">
                <p className="text-sm font-medium text-foreground text-pretty">
                  {active.campaignTitle}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  <span className="font-mono">{active.applicationCode}</span> ·{' '}
                  {active.steps.filter((step) => step.state === 'complete').length} of{' '}
                  {active.steps.length} steps complete
                </p>
              </div>

              <ol>
                {active.steps.map((step, index) => {
                  const style = STEP_STYLES[step.state]
                  const Icon = style.icon
                  const isLast = index === active.steps.length - 1
                  return (
                    <li key={step.key} className="relative flex gap-3.5 pb-5 last:pb-0">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute top-8 -bottom-1 left-4 w-px',
                            style.connector,
                          )}
                        />
                      )}
                      <span
                        aria-hidden="true"
                        className={cn(
                          'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border',
                          style.wrapper,
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                          <p className={cn('text-sm font-medium', style.title)}>{step.title}</p>
                          {step.timestamp ? (
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              {formatDate(step.timestamp)}
                            </span>
                          ) : step.state === 'current' ? (
                            <span className="text-[11px] font-medium text-primary">In progress</span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </>
          )}
        </>
      )}
    </SectionPanel>
  )
}
