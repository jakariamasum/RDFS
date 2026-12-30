import { CircleCheck, CircleMinus, CircleX } from 'lucide-react'

import type { EligibilityCriterionResult } from '@/lib/types'
import { cn } from '@/lib/utils'

const SEVERITY_COPY: Record<EligibilityCriterionResult['severity'], string> = {
  HARD: 'Blocking criterion',
  REVIEW: 'Needs administrator review if failed',
}

export function EligibilityCriteriaList({
  criteria,
  className,
}: {
  criteria: EligibilityCriterionResult[]
  className?: string
}) {
  return (
    <ul className={cn('space-y-2.5', className)}>
      {criteria.map((criterion) => {
        const state = !criterion.required ? 'skipped' : criterion.passed ? 'passed' : 'failed'
        return (
          <li
            key={criterion.key}
            className={cn(
              'flex items-start gap-3 rounded-lg border px-3.5 py-3',
              state === 'passed' && 'border-success/25 bg-success/5',
              state === 'failed' && 'border-destructive/25 bg-destructive/5',
              state === 'skipped' && 'border-border bg-muted/30',
            )}
          >
            <span className="mt-0.5 shrink-0" aria-hidden="true">
              {state === 'passed' && <CircleCheck className="size-4 text-success" />}
              {state === 'failed' && <CircleX className="size-4 text-destructive" />}
              {state === 'skipped' && <CircleMinus className="size-4 text-muted-foreground" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-foreground">{criterion.label}</p>
                <span
                  className={cn(
                    'rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase',
                    state === 'passed' && 'border-success/25 bg-success/10 text-success',
                    state === 'failed' && 'border-destructive/25 bg-destructive/10 text-destructive',
                    state === 'skipped' && 'border-border bg-card text-muted-foreground',
                  )}
                >
                  {state === 'passed' ? 'Passed' : state === 'failed' ? 'Failed' : 'Not required'}
                </span>
                {state === 'failed' && (
                  <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                    {SEVERITY_COPY[criterion.severity]}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{criterion.detail}</p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
