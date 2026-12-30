'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { REPORT_OUTCOME_LABELS } from '@/lib/constants/verification'
import { getErrorMessage, verificationService } from '@/lib/services'
import type { VerificationCase } from '@/lib/types'
import { cn } from '@/lib/utils'

type ReviewDecision = 'ACCEPTED' | 'RETURNED'

interface ReviewReportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  verificationCase: VerificationCase
  onReviewed?: (updated: VerificationCase) => void | Promise<void>
}

export function ReviewReportDialog({
  open,
  onOpenChange,
  verificationCase,
  onReviewed,
}: ReviewReportDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const [decision, setDecision] = useState<ReviewDecision>('ACCEPTED')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setDecision('ACCEPTED')
    setNote('')
    setError(null)
    setSubmitting(false)
  }, [open, verificationCase.id])

  const report = verificationCase.report
  const outcome = report?.outcome

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return
    if (decision === 'RETURNED' && note.trim().length < 10) {
      setError('Explain what needs to be re-verified (at least 10 characters).')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const updated = await verificationService.reviewReport(
        verificationCase.id,
        { decision, note },
        actor,
      )
      toast.success(decision === 'ACCEPTED' ? 'Report accepted' : 'Report returned for re-verification', {
        description:
          decision === 'ACCEPTED'
            ? `${updated.code} was marked as reviewed.`
            : `${updated.code} was reopened for the assigned officer.`,
      })
      await refreshIntake()
      await onReviewed?.(updated)
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error('Could not review the report', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title={`Review verification report — ${verificationCase.code}`}
      description={
        report
          ? `Outcome submitted by ${report.submittedByName}: ${outcome ? REPORT_OUTCOME_LABELS[outcome] : ''}. Accept the report, or return it so the officer re-verifies the household.`
          : 'No report has been submitted yet.'
      }
      onSubmit={handleSubmit}
      submitLabel={decision === 'ACCEPTED' ? 'Accept report' : 'Return for re-verification'}
      submittingLabel="Saving…"
      submitting={submitting}
      size="md"
    >
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">Decision</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                {
                  value: 'ACCEPTED' as const,
                  label: 'Accept report',
                  description: 'The field findings stand and are recorded as reviewed.',
                },
                {
                  value: 'RETURNED' as const,
                  label: 'Return for re-verification',
                  description:
                    'Reopens the case for the officer and puts the application back to pending verification.',
                },
              ]
            ).map((option) => {
              const selected = decision === option.value
              return (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-colors',
                    selected
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/30 hover:bg-muted/40',
                  )}
                >
                  <input
                    type="radio"
                    name="review-decision"
                    value={option.value}
                    checked={selected}
                    onChange={() => setDecision(option.value)}
                    disabled={submitting}
                    className="mt-0.5 size-4 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{option.label}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="review-note">
            Review note {decision === 'RETURNED' ? '(required)' : '(optional)'}
          </Label>
          <Textarea
            id="review-note"
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              decision === 'RETURNED'
                ? 'e.g. House damage photos are missing — please revisit and capture the front elevation.'
                : 'e.g. Evidence checked against the national ID copy on file.'
            }
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
          <p className="text-xs text-muted-foreground">
            The note is recorded in the case timeline and sent to the assigned field officer.
          </p>
        </div>

        {decision === 'RETURNED' && (
          <p className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-3 text-xs leading-relaxed text-foreground">
            Returning this report reopens the verification case. If the application was already
            verified or decided, it moves back to pending verification and any eligibility
            assessment is suspended until the report is resubmitted.
          </p>
        )}

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  )
}
