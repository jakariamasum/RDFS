'use client'

import { useEffect, useId, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { ELIGIBILITY_RESULT_META } from '@/lib/constants/labels'
import { ELIGIBILITY_OVERRIDE_REASON_MIN } from '@/lib/constants/verification'
import { eligibilityService, getErrorMessage } from '@/lib/services'
import { ELIGIBILITY_RESULTS, type EligibilityAssessment, type EligibilityResult } from '@/lib/types'
import { cn } from '@/lib/utils'

const RESULT_HELP: Record<EligibilityResult, string> = {
  ELIGIBLE: 'Releases the application as approved so distribution scheduling can include the household.',
  INELIGIBLE: 'Closes the application as not eligible for this campaign.',
  REQUIRES_REVIEW: 'Keeps the decision open for a further administrative review; the application is not released.',
  PENDING: 'Suspends the decision until further verification or information is available.',
}

interface OverrideEligibilityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  assessment: EligibilityAssessment
  onOverridden?: (updated: EligibilityAssessment) => void | Promise<void>
}

export function OverrideEligibilityDialog({
  open,
  onOpenChange,
  assessment,
  onOverridden,
}: OverrideEligibilityDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const uid = useId()
  const [result, setResult] = useState<EligibilityResult | ''>('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setResult('')
    setReason('')
    setError(null)
    setSubmitting(false)
  }, [open, assessment.id, assessment.result])

  const options = ELIGIBILITY_RESULTS.filter((value) => value !== assessment.result)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return
    if (!result) {
      setError('Choose the outcome you are overriding to.')
      return
    }
    if (reason.trim().length < ELIGIBILITY_OVERRIDE_REASON_MIN) {
      setError(
        `A reason of at least ${ELIGIBILITY_OVERRIDE_REASON_MIN} characters is required for an administrative override.`,
      )
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const updated = await eligibilityService.override(
        assessment.id,
        { result, reason },
        actor,
      )
      toast.success('Eligibility overridden', {
        description: `${updated.code}: ${ELIGIBILITY_RESULT_META[assessment.result].label} → ${ELIGIBILITY_RESULT_META[result].label}. The reason was recorded in the override history.`,
      })
      await refreshIntake()
      await onOverridden?.(updated)
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error('Could not override the assessment', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title={`Override eligibility — ${assessment.code}`}
      description={`Current result: ${ELIGIBILITY_RESULT_META[assessment.result].label}. Overrides always require a written reason and are kept in the administrative override history.`}
      onSubmit={handleSubmit}
      submitLabel="Record override"
      submittingLabel="Recording override…"
      submitting={submitting}
      size="md"
    >
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">New result</legend>
          <div className="space-y-2">
            {options.map((value) => {
              const selected = result === value
              const meta = ELIGIBILITY_RESULT_META[value]
              const id = `${uid}-${value}`
              return (
                <label
                  key={value}
                  htmlFor={id}
                  className={cn(
                    'flex cursor-pointer items-start gap-2.5 rounded-lg border px-3.5 py-2.5 transition-colors',
                    selected
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/30 hover:bg-muted/40',
                  )}
                >
                  <input
                    id={id}
                    type="radio"
                    name="override-result"
                    value={value}
                    checked={selected}
                    onChange={() => setResult(value)}
                    disabled={submitting}
                    className="mt-1 size-4 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">
                      {meta.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {RESULT_HELP[value]}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor={`${uid}-reason`}>Reason for override (mandatory)</Label>
          <Textarea
            id={`${uid}-reason`}
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Explain what was checked and why the automatic outcome is being changed."
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={`${uid}-reason-hint`}
          />
          <p id={`${uid}-reason-hint`} className="text-xs text-muted-foreground">
            At least {ELIGIBILITY_OVERRIDE_REASON_MIN} characters. The reason, your name and the
            timestamp are shown in the assessment history and audit log.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  )
}
