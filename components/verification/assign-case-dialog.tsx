'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { getErrorMessage, verificationService } from '@/lib/services'
import type { User, VerificationCase } from '@/lib/types'
import { formatDate, toDateInputValue } from '@/lib/utils/format'

export type AssignCaseTarget = Pick<
  VerificationCase,
  'id' | 'code' | 'assignedOfficerId' | 'assignedOfficerName' | 'deadline' | 'status'
>

interface AssignCaseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  verificationCase: AssignCaseTarget | null
  officers: User[]
  onAssigned?: (updated: VerificationCase) => void | Promise<void>
}

function defaultDeadline(caseItem: AssignCaseTarget | null): string {
  if (caseItem?.deadline) return toDateInputValue(caseItem.deadline)
  const date = new Date()
  date.setDate(date.getDate() + 3)
  return toDateInputValue(date.toISOString())
}

function todayInput(): string {
  return toDateInputValue(new Date().toISOString())
}

export function AssignCaseDialog({
  open,
  onOpenChange,
  verificationCase,
  officers,
  onAssigned,
}: AssignCaseDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const [officerId, setOfficerId] = useState('')
  const [deadline, setDeadline] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open || !verificationCase) return
    setOfficerId(verificationCase.assignedOfficerId ?? '')
    setDeadline(defaultDeadline(verificationCase))
    setError(null)
    setSubmitting(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, verificationCase?.id])

  if (!verificationCase) return null

  const isReassign = Boolean(verificationCase.assignedOfficerId)
  const officerOptions = officers.map((officer) => ({
    value: officer.id,
    label: `${officer.name} · ${officer.designation}`,
  }))

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !verificationCase) return
    if (!officerId) {
      setError('Select the field officer who will visit this household.')
      return
    }
    if (!deadline) {
      setError('Set a verification deadline.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const updated = await verificationService.assign(
        verificationCase.id,
        { officerId, deadline },
        actor,
      )
      toast.success(isReassign ? 'Verification assignment updated' : 'Verification assigned', {
        description: `${updated.code} assigned to ${updated.assignedOfficerName ?? 'field officer'} · deadline ${formatDate(updated.deadline)}`,
      })
      await refreshIntake()
      await onAssigned?.(updated)
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error('Could not update the assignment', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title={isReassign ? 'Reassign verification case' : 'Assign verification case'}
      description={`${verificationCase.code} — choose the field officer responsible for the household visit and set a deadline.`}
      onSubmit={handleSubmit}
      submitLabel={isReassign ? 'Update assignment' : 'Assign officer'}
      submittingLabel="Saving…"
      submitting={submitting}
      size="md"
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="assign-officer">Field officer</Label>
          <FormSelect
            id="assign-officer"
            value={officerId}
            onValueChange={(value) => setOfficerId(value)}
            options={officerOptions}
            placeholder={officers.length === 0 ? 'No field officers available' : 'Select a field officer'}
            disabled={submitting || officers.length === 0}
            invalid={Boolean(error)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="assign-deadline">Verification deadline</Label>
          <Input
            id="assign-deadline"
            type="date"
            min={todayInput()}
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            The case is flagged as overdue once the end of this day passes without a submitted
            verification report.
          </p>
        </div>

        {isReassign && verificationCase.assignedOfficerName && (
          <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
            Currently assigned to <span className="font-medium text-foreground">{verificationCase.assignedOfficerName}</span>
            {verificationCase.deadline ? ` · deadline ${formatDate(verificationCase.deadline)}` : ''}. Saving a
            different officer records a reassignment in the case history.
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
