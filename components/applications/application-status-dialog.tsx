'use client'

import { ArrowRight, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { StatusBadge } from '@/components/shared/status-badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  applicationTransitionLabel,
  applicationTransitionRequiresNote,
} from '@/lib/constants/applications'
import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import { applicationService, getErrorMessage } from '@/lib/services'
import type { Application, ApplicationStatus } from '@/lib/types'

function transitionDescription(target: ApplicationStatus): string {
  switch (target) {
    case 'UNDER_REVIEW':
      return 'Start the formal review of this application. The household is notified through the portal.'
    case 'PENDING_VERIFICATION':
      return 'Refer the application for a field verification visit to confirm household details.'
    case 'VERIFIED':
      return 'Confirm that household details are verified. The beneficiary record is marked verified if it is still pending.'
    case 'ELIGIBLE':
      return 'Approve the application as eligible for relief. Distribution scheduling becomes available next.'
    case 'INELIGIBLE':
      return 'Record that the household does not meet the campaign eligibility criteria. A written reason is required and the applicant is notified.'
    case 'REJECTED':
      return 'Reject this application after review. A written reason is required; the submitted record stays in the audit trail.'
    default:
      return 'Record this workflow decision for the application.'
  }
}

interface ApplicationStatusDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  application: Application | null
  target: ApplicationStatus | null
  pendingDuplicateReviews?: number
  onUpdated: (application: Application) => Promise<void> | void
}

export function ApplicationStatusDialog({
  open,
  onOpenChange,
  application,
  target,
  pendingDuplicateReviews = 0,
  onUpdated,
}: ApplicationStatusDialogProps) {
  const { actor } = useAuth()
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setNote('')
      setError(null)
    }
  }, [open, target])

  if (!application || !target) return null

  const requiresNote = applicationTransitionRequiresNote(target)
  const fromMeta = APPLICATION_STATUS_META[application.status]
  const toMeta = APPLICATION_STATUS_META[target]

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !application || !target) return
    if (requiresNote && note.trim().length < 4) {
      setError('Add a short written reason for this decision.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const updated = await applicationService.changeStatus(
        application.id,
        target,
        note.trim() || undefined,
        actor,
      )
      toast.success(`Application moved to ${toMeta.label.toLowerCase()}`, {
        description: `${updated.code} · ${applicationTransitionLabel(application.status, target).toLowerCase()}.`,
      })
      await onUpdated(updated)
      onOpenChange(false)
    } catch (statusError) {
      const message = getErrorMessage(statusError)
      setError(message)
      toast.error('Could not update the application', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={applicationTransitionLabel(application.status, target)}
      description={transitionDescription(target)}
      onSubmit={handleSubmit}
      submitLabel={applicationTransitionLabel(application.status, target)}
      submittingLabel="Recording decision…"
      submitting={submitting}
      size="md"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-3">
          <span className="font-mono text-xs text-muted-foreground">{application.code}</span>
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          <StatusBadge label={fromMeta.label} tone={fromMeta.tone} />
          <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <StatusBadge label={toMeta.label} tone={toMeta.tone} />
        </div>

        {target === 'ELIGIBLE' && pendingDuplicateReviews > 0 && (
          <p className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/15 px-3.5 py-2.5 text-xs leading-relaxed text-warning-foreground dark:text-warning">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-semibold">
                {pendingDuplicateReviews} potential duplicate match
                {pendingDuplicateReviews === 1 ? ' is' : 'es are'} still awaiting manual review.
              </span>{' '}
              You can still record a manual decision — the system never rejects or blocks an
              applicant automatically. Consider reviewing the Duplicate check tab first.
            </span>
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="application-status-note">
            {requiresNote
              ? 'Decision reason'
              : target === 'ELIGIBLE' || target === 'VERIFIED'
                ? 'Decision note (optional)'
                : 'Review note (optional)'}
            {requiresNote && <span className="ml-0.5 text-destructive">*</span>}
          </Label>
          <Textarea
            id="application-status-note"
            rows={3}
            value={note}
            onChange={(event) => {
              setNote(event.target.value)
              if (error) setError(null)
            }}
            placeholder={
              requiresNote
                ? 'Explain why the household is ineligible or why the application is rejected.'
                : 'e.g. Household composition and income verified during the field visit.'
            }
            aria-invalid={Boolean(error) || undefined}
            disabled={submitting}
          />
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              The decision is written to the audit trail and application timeline.
            </p>
          )}
        </div>
      </div>
    </FormDialog>
  )
}
