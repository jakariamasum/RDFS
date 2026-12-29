'use client'

import { CircleCheck, FileCheck2, Plus, Trash2, Upload, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { toast } from 'sonner'

import { DocumentPreview } from '@/components/documents/document-preview'
import { FileUpload } from '@/components/shared/file-upload'
import { FormSelect } from '@/components/shared/form-select'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  DEMO_DOCUMENT_TEMPLATES,
  DOCUMENT_ACCEPT,
  MAX_DOCUMENT_SIZE_MB,
  STANDARD_DEMO_DOCUMENT_CATEGORIES,
  hasIdentityDocument,
  hasPhotographDocument,
} from '@/lib/constants/applications'
import { DOCUMENT_CATEGORY_LABELS } from '@/lib/constants/labels'
import { DOCUMENT_CATEGORIES, type DocumentCategory } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBytes } from '@/lib/utils/intake'
import { generateId } from '@/lib/utils/id'
import type { ApplicationDocumentDraft, ApplicationFormValues } from '@/lib/validations/application'

const MAX_DOCUMENTS = 12

export function WizardStepDocuments() {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<ApplicationFormValues>()

  const documents = watch('documents') ?? []
  const photographUrl = watch('personal.photographUrl')
  const [demoCategory, setDemoCategory] = useState<DocumentCategory>('BIRTH_CERTIFICATE')
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('OTHER')

  const categories = documents.map((document) => document.category)
  const identityAttached = hasIdentityDocument(categories)
  const photographAttached = hasPhotographDocument(categories)
  const missingStandard = STANDARD_DEMO_DOCUMENT_CATEGORIES.filter(
    (category) => !categories.includes(category),
  )
  const demoAlreadyAttached = categories.includes(demoCategory)
  const atLimit = documents.length >= MAX_DOCUMENTS

  function updateDocuments(next: ApplicationDocumentDraft[]) {
    setValue('documents', next, { shouldDirty: true, shouldValidate: true })
  }

  function addDemoDocument(category: DocumentCategory) {
    if (documents.some((document) => document.category === category)) {
      toast.info('Already attached', {
        description: `${DOCUMENT_CATEGORY_LABELS[category]} is already part of this application.`,
      })
      return
    }
    if (documents.length >= MAX_DOCUMENTS) {
      toast.error('Document limit reached', {
        description: `An application can carry up to ${MAX_DOCUMENTS} documents.`,
      })
      return
    }
    const template = DEMO_DOCUMENT_TEMPLATES[category]
    updateDocuments([
      ...documents,
      {
        tempId: `new:${generateId()}`,
        category,
        fileName: template.fileName,
        mimeType: template.mimeType,
        sizeBytes: template.sizeBytes,
        source: 'DEMO',
        attachmentKey: template.attachmentKey,
        notes: '',
      },
    ])
  }

  function attachStandardDemoSet() {
    if (missingStandard.length === 0) {
      toast.info('Standard demo set already attached')
      return
    }
    const room = MAX_DOCUMENTS - documents.length
    const additions = missingStandard.slice(0, room).map((category) => {
      const template = DEMO_DOCUMENT_TEMPLATES[category]
      return {
        tempId: `new:${generateId()}`,
        category,
        fileName: template.fileName,
        mimeType: template.mimeType,
        sizeBytes: template.sizeBytes,
        source: 'DEMO' as const,
        attachmentKey: template.attachmentKey,
        notes: '',
      }
    })
    updateDocuments([...documents, ...additions])
    toast.success('Standard demo documents attached', {
      description: `${additions.length} safe demo document${additions.length === 1 ? '' : 's'} added.`,
    })
  }

  function handleUpload(files: File[]) {
    if (files.length === 0) return
    const room = MAX_DOCUMENTS - documents.length
    if (room <= 0) {
      toast.error('Document limit reached', {
        description: `An application can carry up to ${MAX_DOCUMENTS} documents.`,
      })
      return
    }
    const accepted = files.slice(0, room)
    const template = DEMO_DOCUMENT_TEMPLATES[uploadCategory]
    const additions = accepted.map((file) => ({
      tempId: `new:${generateId()}`,
      category: uploadCategory,
      fileName: file.name,
      mimeType: file.type || template.mimeType,
      sizeBytes: file.size,
      source: 'UPLOAD' as const,
      attachmentKey: template.attachmentKey,
      notes: '',
    }))
    updateDocuments([...documents, ...additions])
    if (files.length > accepted.length) {
      toast.error('Some files were not added', {
        description: `Only ${accepted.length} more document${accepted.length === 1 ? '' : 's'} fit within the limit of ${MAX_DOCUMENTS}.`,
      })
    }
  }

  function removeDocument(tempId: string) {
    updateDocuments(documents.filter((document) => document.tempId !== tempId))
  }

  return (
    <SectionPanel
      title="Supporting documents"
      description="Attach identity papers, a recent photograph and disaster evidence. Use the safe demo attachments or upload local files (stored as metadata only)."
    >
      <div className="space-y-5">
        <div className="grid gap-2 sm:grid-cols-2">
          <div
            className={cn(
              'flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5',
              identityAttached
                ? 'border-success/25 bg-success/10'
                : 'border-warning/40 bg-warning/10',
            )}
          >
            {identityAttached ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 size-4 shrink-0 text-warning-foreground dark:text-warning" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">
                Identity document {identityAttached ? '· attached' : '· required'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                National ID (front or back) or birth registration certificate.
              </p>
            </div>
          </div>
          <div
            className={cn(
              'flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5',
              photographAttached
                ? 'border-success/25 bg-success/10'
                : 'border-warning/40 bg-warning/10',
            )}
          >
            {photographAttached ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <XCircle className="mt-0.5 size-4 shrink-0 text-warning-foreground dark:text-warning" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground">
                Passport photograph {photographAttached ? '· attached' : '· required'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                A recent passport-size photograph of the applicant.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="app-demo-category">Safe demo attachment</Label>
            <FormSelect
              id="app-demo-category"
              value={demoCategory}
              onValueChange={(value) => setDemoCategory(value as DocumentCategory)}
              options={DOCUMENT_CATEGORIES.map((value) => ({
                value,
                label: DOCUMENT_CATEGORY_LABELS[value],
              }))}
              size="sm"
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Demo file: {DEMO_DOCUMENT_TEMPLATES[demoCategory].fileName} ({formatBytes(DEMO_DOCUMENT_TEMPLATES[demoCategory].sizeBytes)}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => addDemoDocument(demoCategory)}
              disabled={demoAlreadyAttached || atLimit}
            >
              <Plus aria-hidden="true" />
              {demoAlreadyAttached ? 'Already attached' : 'Add demo document'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={attachStandardDemoSet}
              disabled={missingStandard.length === 0 || atLimit}
            >
              <FileCheck2 aria-hidden="true" />
              Attach standard demo set
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="app-upload-category">Upload category</Label>
          <div className="grid gap-3 sm:grid-cols-[240px_1fr] sm:items-start">
            <FormSelect
              id="app-upload-category"
              value={uploadCategory}
              onValueChange={(value) => setUploadCategory(value as DocumentCategory)}
              options={DOCUMENT_CATEGORIES.map((value) => ({
                value,
                label: DOCUMENT_CATEGORY_LABELS[value],
              }))}
              size="sm"
            />
            <FileUpload
              value={[]}
              onChange={handleUpload}
              accept={DOCUMENT_ACCEPT}
              maxSizeMb={MAX_DOCUMENT_SIZE_MB}
              maxFiles={5}
              label="Upload supporting documents"
              hint={`Uploaded files are stored as metadata only in this demo. PNG, JPEG or PDF, up to ${MAX_DOCUMENT_SIZE_MB} MB each.`}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Attached documents
            </h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {documents.length} of {MAX_DOCUMENTS}
            </span>
          </div>

          {documents.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-7 text-center">
              <Upload className="size-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">No documents attached yet</p>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                Use &ldquo;Attach standard demo set&rdquo; to add the national ID, photograph,
                income certificate and house damage photo in one click.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {documents.map((document) => (
                <li key={document.tempId} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="w-14 shrink-0 overflow-hidden rounded-md border border-border">
                    <DocumentPreview
                      category={document.category}
                      attachmentKey={document.attachmentKey}
                      fileName={document.fileName}
                      mimeType={document.mimeType}
                      source={document.source}
                      photographUrl={photographUrl}
                      compact
                      className="aspect-[4/3] rounded-none border-0"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-foreground">
                      {DOCUMENT_CATEGORY_LABELS[document.category]}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{document.fileName}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {formatBytes(document.sizeBytes)} ·{' '}
                      {document.source === 'DEMO' ? 'Safe demo attachment' : 'Uploaded file (metadata only)'}
                      {document.tempId.startsWith('existing:') ? ' · Saved on draft' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeDocument(document.tempId)}
                    aria-label={`Remove ${document.fileName}`}
                    className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {errors.documents?.message && (
            <p className="text-xs text-destructive">{errors.documents.message}</p>
          )}
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Drafts can be saved with any documents. Submission requires at least one identity document
          and a passport photograph.
        </p>
      </div>
    </SectionPanel>
  )
}
