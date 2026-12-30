'use client'

import { useEffect, useState } from 'react'

import { FormDialog } from '@/components/shared/form-dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  DISTRIBUTION_REASON_MAX_LENGTH,
  DISTRIBUTION_REASON_MIN_LENGTH,
} from '@/lib/constants/distributions'

interface DistributionReasonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  fieldLabel: string
  placeholder: string
  submitLabel: string
  submittingLabel?: string
  destructive?: boolean
  submitting?: boolean
  error?: string | null
  onSubmit: (reason: string) => void | Promise<void>
}

/** Shared reason dialog for cancellations, review flags and corrections. */
export function DistributionReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  fieldLabel,
  placeholder,
  submitLabel,
  submittingLabel = 'Saving…',
  destructive = false,
  submitting = false,
  error,
  onSubmit,
}: DistributionReasonDialogProps) {
  const [reason, setReason] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setReason('')
    setLocalError(null)
  }, [open])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = reason.trim()
    if (trimmed.length < DISTRIBUTION_REASON_MIN_LENGTH) {
      setLocalError(
        `Enter a reason of at least ${DISTRIBUTION_REASON_MIN_LENGTH} characters for this action.`,
      )
      return
    }
    if (trimmed.length > DISTRIBUTION_REASON_MAX_LENGTH) {
      setLocalError(`The reason must be ${DISTRIBUTION_REASON_MAX_LENGTH} characters or fewer.`)
      return
    }
    setLocalError(null)
    await onSubmit(trimmed)
  }

  const message = localError ?? error ?? null

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title={title}
      description={description}
      onSubmit={handleSubmit}
      submitLabel={submitLabel}
      submittingLabel={submittingLabel}
      submitting={submitting}
      size="md"
      submitDisabled={reason.trim().length < DISTRIBUTION_REASON_MIN_LENGTH}
      className={destructive ? '[&_button[type=submit]]:bg-destructive [&_button[type=submit]]:text-white' : undefined}
    >
      <div className="space-y-1.5">
        <Label htmlFor="distribution-reason">{fieldLabel}</Label>
        <Textarea
          id="distribution-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={placeholder}
          rows={4}
          maxLength={DISTRIBUTION_REASON_MAX_LENGTH}
          disabled={submitting}
          aria-invalid={Boolean(message) || undefined}
          aria-describedby="distribution-reason-hint"
        />
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span id="distribution-reason-hint">
            Minimum {DISTRIBUTION_REASON_MIN_LENGTH} characters. The reason is stored with the record and audit trail.
          </span>
          <span className="shrink-0 tabular-nums">
            {reason.length}/{DISTRIBUTION_REASON_MAX_LENGTH}
          </span>
        </div>
        {message && (
          <p role="alert" className="text-xs text-destructive">
            {message}
          </p>
        )}
      </div>
    </FormDialog>
  )
}
