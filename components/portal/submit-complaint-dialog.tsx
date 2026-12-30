'use client'

import { useState } from 'react'
import { Paperclip, Plus, X } from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  COMPLAINT_ATTACHMENT_MAX_KB,
  COMPLAINT_CATEGORY_META,
  COMPLAINT_CATEGORY_ORDER,
  COMPLAINT_DESCRIPTION_MAX,
  COMPLAINT_DESCRIPTION_MIN,
  COMPLAINT_EVIDENCE_SUGGESTIONS,
  COMPLAINT_MAX_ATTACHMENTS,
  COMPLAINT_NOTICE,
  COMPLAINT_SUBJECT_MAX,
  COMPLAINT_SUBJECT_MIN,
} from '@/lib/constants/complaints'
import { PRIORITY_META } from '@/lib/constants/labels'
import { COMPLAINT_CATEGORIES, PRIORITIES } from '@/lib/types'
import type {
  ComplaintAttachmentInput,
  ComplaintCategory,
  PortalCampaignOption,
  Priority,
} from '@/lib/types'
import { complaintService, getErrorMessage } from '@/lib/services'

const ATTACHMENT_TYPES = [
  { value: 'image/jpeg', label: 'Photo (JPEG)' },
  { value: 'image/png', label: 'Photo (PNG)' },
  { value: 'application/pdf', label: 'Document (PDF)' },
  { value: 'text/plain', label: 'Text file' },
]

interface SubmitComplaintDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  campaigns: PortalCampaignOption[]
  onSubmitted: () => Promise<unknown>
}

export function SubmitComplaintDialog({
  open,
  onOpenChange,
  campaigns,
  onSubmitted,
}: SubmitComplaintDialogProps) {
  const { actor } = useAuth()
  const [category, setCategory] = useState('')
  const [campaignId, setCampaignId] = useState('NONE')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('AUTO')
  const [attachments, setAttachments] = useState<ComplaintAttachmentInput[]>([])
  const [attachmentLabel, setAttachmentLabel] = useState('')
  const [attachmentFileName, setAttachmentFileName] = useState('')
  const [attachmentType, setAttachmentType] = useState('image/jpeg')
  const [attachmentSize, setAttachmentSize] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function reset() {
    setCategory('')
    setCampaignId('NONE')
    setSubject('')
    setDescription('')
    setPriority('AUTO')
    setAttachments([])
    setAttachmentLabel('')
    setAttachmentFileName('')
    setAttachmentType('image/jpeg')
    setAttachmentSize('')
  }

  function handleClose(nextOpen: boolean) {
    if (submitting) return
    onOpenChange(nextOpen)
    if (!nextOpen) reset()
  }

  function handleAddAttachment() {
    const label = attachmentLabel.trim()
    const fileName = attachmentFileName.trim()
    const sizeKb = Math.round(Number(attachmentSize))
    if (label.length < 2) {
      toast.error('Give the attachment a short label.')
      return
    }
    if (fileName.length === 0) {
      toast.error('Add the file name for the attachment.')
      return
    }
    if (!Number.isFinite(sizeKb) || sizeKb <= 0) {
      toast.error('Enter the file size in KB.')
      return
    }
    if (sizeKb > COMPLAINT_ATTACHMENT_MAX_KB) {
      toast.error('Evidence metadata is limited to 10 MB per file.')
      return
    }
    setAttachments((current) => [...current, { label, fileName, fileType: attachmentType, sizeKb }])
    setAttachmentLabel('')
    setAttachmentFileName('')
    setAttachmentSize('')
  }

  function handleRemoveAttachment(index: number) {
    setAttachments((current) => current.filter((_, position) => position !== index))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return
    if (!COMPLAINT_CATEGORIES.includes(category as ComplaintCategory)) {
      toast.error('Choose the category that best describes the concern.')
      return
    }
    if (subject.trim().length < COMPLAINT_SUBJECT_MIN) {
      toast.error(`Add a subject of at least ${COMPLAINT_SUBJECT_MIN} characters.`)
      return
    }
    if (description.trim().length < COMPLAINT_DESCRIPTION_MIN) {
      toast.error(`Describe the concern in at least ${COMPLAINT_DESCRIPTION_MIN} characters.`)
      return
    }
    setSubmitting(true)
    try {
      const created = await complaintService.submitComplaint(actor, {
        category: category as ComplaintCategory,
        subject,
        description,
        campaignId: campaignId === 'NONE' ? null : campaignId,
        priority: priority === 'AUTO' ? undefined : (priority as Priority),
        attachments,
      })
      toast.success(`Complaint ${created.code} submitted`, {
        description: 'The grievance desk will review it. Follow progress in your complaints list.',
      })
      reset()
      onOpenChange(false)
      await onSubmitted()
    } catch (submitError) {
      toast.error('Could not submit the complaint', {
        description: getErrorMessage(submitError),
      })
    } finally {
      setSubmitting(false)
    }
  }

  const categoryMeta =
    category && COMPLAINT_CATEGORIES.includes(category as ComplaintCategory)
      ? COMPLAINT_CATEGORY_META[category as ComplaintCategory]
      : null

  return (
    <FormDialog
      open={open}
      onOpenChange={handleClose}
      title="Submit a complaint"
      description="Tell us what went wrong with the relief you received or applied for. The grievance desk reviews every complaint and shares progress here."
      onSubmit={handleSubmit}
      submitLabel="Submit complaint"
      submittingLabel="Submitting…"
      submitting={submitting}
      size="lg"
    >
      <div className="space-y-2">
        <Label htmlFor="complaint-category" className="text-xs">
          Complaint category
        </Label>
        <FormSelect
          id="complaint-category"
          value={category}
          onValueChange={setCategory}
          options={COMPLAINT_CATEGORY_ORDER.map((value) => ({
            value,
            label: COMPLAINT_CATEGORY_META[value].label,
          }))}
          placeholder="What is the complaint about?"
          disabled={submitting}
          ariaLabel="Complaint category"
        />
        {categoryMeta && (
          <div className="rounded-lg bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            <p>{categoryMeta.description}</p>
            <p className="mt-1 text-foreground/80">{categoryMeta.guidance}</p>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="complaint-campaign" className="text-xs">
            Linked campaign (optional)
          </Label>
          <FormSelect
            id="complaint-campaign"
            value={campaignId}
            onValueChange={setCampaignId}
            options={[
              { value: 'NONE', label: 'Not linked to a campaign' },
              ...campaigns.map((campaign) => ({ value: campaign.id, label: campaign.title })),
            ]}
            disabled={submitting}
            ariaLabel="Linked campaign"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="complaint-priority" className="text-xs">
            Urgency
          </Label>
          <FormSelect
            id="complaint-priority"
            value={priority}
            onValueChange={setPriority}
            options={[
              { value: 'AUTO', label: 'Recommended for this category' },
              ...PRIORITIES.map((value) => ({ value, label: PRIORITY_META[value].label })),
            ]}
            disabled={submitting}
            ariaLabel="Complaint urgency"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="complaint-subject" className="text-xs">
          Subject
        </Label>
        <Input
          id="complaint-subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          maxLength={COMPLAINT_SUBJECT_MAX}
          placeholder="Summarise the concern in one sentence"
          disabled={submitting}
        />
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {subject.trim().length}/{COMPLAINT_SUBJECT_MAX} · minimum {COMPLAINT_SUBJECT_MIN} characters
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="complaint-description" className="text-xs">
          Description
        </Label>
        <Textarea
          id="complaint-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={COMPLAINT_DESCRIPTION_MAX}
          rows={5}
          placeholder="What happened, when and where? Include dates, quantities, distribution point or any officer involved."
          disabled={submitting}
        />
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {description.trim().length}/{COMPLAINT_DESCRIPTION_MAX} · minimum {COMPLAINT_DESCRIPTION_MIN}{' '}
          characters
        </p>
      </div>

      <div className="space-y-3 rounded-lg border border-dashed border-border p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-foreground">Evidence attachments</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
              Up to {COMPLAINT_MAX_ATTACHMENTS} files. {COMPLAINT_NOTICE}
            </p>
          </div>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            {attachments.length}/{COMPLAINT_MAX_ATTACHMENTS}
          </span>
        </div>

        {attachments.length > 0 && (
          <ul className="space-y-1.5">
            {attachments.map((attachment, index) => (
              <li
                key={`${attachment.fileName}-${index}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium text-foreground">
                      {attachment.label}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {attachment.fileName} · {attachment.sizeKb} KB
                    </span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(index)}
                  aria-label={`Remove attachment ${attachment.label}`}
                  className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {attachments.length < COMPLAINT_MAX_ATTACHMENTS && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="attachment-label" className="text-xs">
                  Attachment label
                </Label>
                <Input
                  id="attachment-label"
                  value={attachmentLabel}
                  onChange={(event) => setAttachmentLabel(event.target.value)}
                  maxLength={80}
                  list="complaint-evidence-suggestions"
                  placeholder="e.g. Distribution slip"
                  disabled={submitting}
                />
                <datalist id="complaint-evidence-suggestions">
                  {COMPLAINT_EVIDENCE_SUGGESTIONS.map((suggestion) => (
                    <option key={suggestion} value={suggestion} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attachment-file" className="text-xs">
                  File name
                </Label>
                <Input
                  id="attachment-file"
                  value={attachmentFileName}
                  onChange={(event) => setAttachmentFileName(event.target.value)}
                  maxLength={140}
                  placeholder="e.g. distribution-slip.jpg"
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attachment-type" className="text-xs">
                  File type
                </Label>
                <FormSelect
                  id="attachment-type"
                  value={attachmentType}
                  onValueChange={setAttachmentType}
                  options={ATTACHMENT_TYPES}
                  disabled={submitting}
                  ariaLabel="Attachment file type"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="attachment-size" className="text-xs">
                  Size (KB)
                </Label>
                <Input
                  id="attachment-size"
                  type="number"
                  min={1}
                  value={attachmentSize}
                  onChange={(event) => setAttachmentSize(event.target.value)}
                  placeholder="e.g. 320"
                  disabled={submitting}
                />
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleAddAttachment} disabled={submitting}>
              <Plus aria-hidden="true" />
              Add attachment
            </Button>
          </div>
        )}
      </div>
    </FormDialog>
  )
}
