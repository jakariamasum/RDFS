import { Check, X } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { ELIGIBILITY_STATUS_META } from '@/lib/constants/labels'
import type { EligibilityEvaluation } from '@/lib/types'
import { formatBdt } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

export function EligibilityPanel({ eligibility }: { eligibility: EligibilityEvaluation }) {
  const meta = ELIGIBILITY_STATUS_META[eligibility.status]

  return (
    <SectionPanel
      id="eligibility"
      title="Eligibility status"
      description="How your household measures against the current relief eligibility rules."
      action={<StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" />}
      className="h-full"
    >
      <p className="text-sm leading-relaxed text-foreground text-pretty">{eligibility.summary}</p>

      <ul className="mt-4 space-y-3">
        {eligibility.checks.map((check) => (
          <li key={check.key} className="flex items-start gap-2.5">
            <span
              className={cn(
                'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full',
                check.passed ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive',
              )}
              aria-hidden="true"
            >
              {check.passed ? <Check className="size-3.5" /> : <X className="size-3.5" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">
                {check.label}
                <span className="sr-only">{check.passed ? ' — met' : ' — not met'}</span>
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground text-pretty">
                {check.detail}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
        Programme income ceiling: {formatBdt(eligibility.incomeCeilingBdt)} per month.
      </p>
    </SectionPanel>
  )
}
