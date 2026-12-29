'use client'

import { FileText } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FileUpload } from '@/components/shared/file-upload'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  DEMO_DOCUMENT_TEMPLATES,
  DOCUMENT_ACCEPT,
  MAX_DOCUMENT_SIZE_MB,
} from '@/lib/constants/applications'
import { APPLICATION_STATUS_META, DOCUMENT_CATEGORY_LABELS } from '@/lib/constants/labels'
import { applicationService, documentService, beneficiaryService, getErrorMessage } from '@/lib/services'
import {
  DOCUMENT_CATEGORIES,
  type ApplicationListRow,
  type Beneficiary,
  type BeneficiaryDocument,
  type DocumentCategory,
  type PaginatedResult,
} from '@/lib/types'
import { formatBytes } from '@/lib/utils/intake'

interface DocumentUploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultBeneficiaryId?: string
  defaultBeneficiaryLabel?: string
  defaultApplicationId?: string
  defaultApplicationLabel?: string
  lockBeneficiary?: boolean
  lockApplication?: boolean
  onUploaded: (document: BeneficiaryDocument) => void | Promise<void>
}

export function DocumentUploadDialog({
  open,
  onOpenChange,
  defaultBeneficiaryId,
  defaultBeneficiaryLabel,
  defaultApplicationId,
  defaultApplicationLabel,
  lockBeneficiary = false,
  lockApplication = false,
  onUploaded,
}: DocumentUploadDialogProps) {
  const { actor } = useAuth()
  const [beneficiaryId, setBeneficiaryId] = useState(defaultBeneficiaryId ?? '')
  const [applicationId, setApplicationId] = useState(defaultApplicationId ?? '')
  const [category, setCategory] = useState<DocumentCategory>('NID_FRONT')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setBeneficiaryId(defaultBeneficiaryId ?? '')
    setApplicationId(defaultApplicationId ?? '')
    setCategory('NID_FRONT')
    setNotes('')
    setFile(null)
    setError(null)
    // Reset only when the dialog opens with new defaults.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultBeneficiaryId, defaultApplicationId])

  const beneficiariesQuery = useServiceQuery<PaginatedResult<Beneficiary>>(
    open && actor ? ['beneficiaries-picker', actor.id] : null,
    () =>
      beneficiaryService.list(
        {
          page: 1,
          pageSize: 200,
          status: 'ALL',
          riskLevel: 'ALL',
          division: 'ALL',
          campaignId: 'ALL',
          disasterType: 'ALL',
          sortBy: 'fullName',
          sortDirection: 'asc',
        },
        actor!,
      ),
  )

  const applicationsQuery = useServiceQuery<PaginatedResult<ApplicationListRow>>(
    open && actor ? ['applications-picker', actor.id] : null,
    () =>
      applicationService.list(
        {
          page: 1,
          pageSize: 200,
          status: 'ALL',
          campaignId: 'ALL',
          disasterType: 'ALL',
          duplicateRisk: 'ALL',
          duplicateReview: 'ALL',
          sortBy: 'submittedAt',
          sortDirection: 'desc',
        },
        actor!,
      ),
  )

  const beneficiaryOptions = useMemo(() => {
    const options = (beneficiariesQuery.data?.items ?? []).map((beneficiary) => ({
      value: beneficiary.id,
      label: `${beneficiary.code} — ${beneficiary.fullName}`,
    }))
    if (
      defaultBeneficiaryId &&
      !options.some((option) => option.value === defaultBeneficiaryId)
    ) {
      options.unshift({
        value: defaultBeneficiaryId,
        label: defaultBeneficiaryLabel ?? defaultBeneficiaryId,
      })
    }
    return options
  }, [beneficiariesQuery.data, defaultBeneficiaryId, defaultBeneficiaryLabel])

  const applicationOptions = useMemo(() => {
    const rows = (applicationsQuery.data?.items ?? []).filter(
      (row) => row.application.beneficiaryId === beneficiaryId,
    )
    const options = [
      { value: 'NONE', label: 'Not linked to an application' },
      ...rows.map((row) => ({
        value: row.application.id,
        label: `${row.application.code} · ${APPLICATION_STATUS_META[row.application.status].label}`,
      })),
    ]
    if (
      defaultApplicationId &&
      !options.some((option) => option.value === defaultApplicationId)
    ) {
      options.push({
        value: defaultApplicationId,
        label: defaultApplicationLabel ?? defaultApplicationId,
      })
    }
    return options
  }, [
    applicationsQuery.data,
    beneficiaryId,
    defaultApplicationId,
    defaultApplicationLabel,
  ])

  const template = DEMO_DOCUMENT_TEMPLATES[category]

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return
    if (!beneficiaryId) {
      setError('Select the beneficiary household this document belongs to.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const document = await documentService.create(
        {
          beneficiaryId,
          applicationId: applicationId || null,
          category,
          fileName: file ? file.name : template.fileName,
          mimeType: file ? file.type || template.mimeType : template.mimeType,
          sizeBytes: file ? file.size : template.sizeBytes,
          source: file ? 'UPLOAD' : 'DEMO',
          attachmentKey: template.attachmentKey,
          notes,
        },
        actor,
      )
      toast.success('Document attached', {
        description: `${document.code} · ${DOCUMENT_CATEGORY_LABELS[category]}`,
      })
      await onUploaded(document)
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error('Could not attach the document', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Attach document"
      description="Register document metadata for a household. Pick a safe demo attachment or choose a local file — uploaded bytes stay in your browser."
      onSubmit={handleSubmit}
      submitLabel="Attach document"
      submittingLabel="Attaching…"
      submitting={submitting}
      size="lg"
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="upload-beneficiary">Beneficiary household</Label>
          <FormSelect
            id="upload-beneficiary"
            value={beneficiaryId}
            onValueChange={(value) => {
              setBeneficiaryId(value)
              if (!lockApplication) setApplicationId('')
            }}
            options={beneficiaryOptions}
            placeholder={
              beneficiariesQuery.isLoading ? 'Loading households…' : 'Select a household'
            }
            disabled={lockBeneficiary || beneficiariesQuery.isLoading}
            invalid={Boolean(error)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="upload-application">Linked application (optional)</Label>
          <FormSelect
            id="upload-application"
            value={applicationId || 'NONE'}
            onValueChange={(value) => setApplicationId(value === 'NONE' ? '' : value)}
            options={applicationOptions}
            placeholder="Not linked to an application"
            disabled={lockApplication || !beneficiaryId}
          />
          <p className="text-xs text-muted-foreground">
            Link the document to one of the household&apos;s applications so reviewers see it on
            the application file.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="upload-category">Document category</Label>
          <FormSelect
            id="upload-category"
            value={category}
            onValueChange={(value) => setCategory(value as DocumentCategory)}
            options={DOCUMENT_CATEGORIES.map((value) => ({
              value,
              label: DOCUMENT_CATEGORY_LABELS[value],
            }))}
          />
        </div>

        <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground shadow-xs">
              <FileText className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">
                {file ? file.name : template.fileName}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                {file ? formatBytes(file.size) : formatBytes(template.sizeBytes)} ·{' '}
                {file ? 'Uploaded file (metadata only)' : 'Safe demo attachment'}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <FileUpload
            value={file ? [file] : []}
            onChange={(files) => setFile(files[0] ?? null)}
            accept={DOCUMENT_ACCEPT}
            maxSizeMb={MAX_DOCUMENT_SIZE_MB}
            maxFiles={1}
            label="Upload a supporting document instead of the demo attachment"
            hint={`Optional — leave empty to attach the demo file above. PNG, JPEG or PDF, up to ${MAX_DOCUMENT_SIZE_MB} MB.`}
            disabled={submitting}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="upload-notes">Notes (optional)</Label>
          <Textarea
            id="upload-notes"
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="e.g. Copy collected during the union parishad outreach camp."
            disabled={submitting}
          />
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
