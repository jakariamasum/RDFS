'use client'

import Link from 'next/link'
import { CircleCheck, Loader2, Trash2, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { DocumentPreview } from '@/components/documents/document-preview'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { DetailDrawer } from '@/components/shared/detail-drawer'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { hasPermission } from '@/lib/constants/permissions'
import { DOCUMENT_CATEGORY_LABELS, DOCUMENT_STATUS_META } from '@/lib/constants/labels'
import { documentService, getErrorMessage } from '@/lib/services'
import type { BeneficiaryDocument } from '@/lib/types'
import { formatDateTime } from '@/lib/utils/format'
import { formatBytes } from '@/lib/utils/intake'

interface DocumentDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  document: BeneficiaryDocument | null
  beneficiary?: {
    id?: string
    fullName: string
    code: string
    photographUrl?: string | null
  } | null
  applicationCode?: string | null
  campaignTitle?: string | null
  onUpdated: (document: BeneficiaryDocument) => void | Promise<void>
  onRemoved: (id: string) => void | Promise<void>
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-sm break-words text-foreground">{value}</dd>
    </div>
  )
}

export function DocumentDrawer({
  open,
  onOpenChange,
  document,
  beneficiary,
  applicationCode,
  campaignTitle,
  onUpdated,
  onRemoved,
}: DocumentDrawerProps) {
  const { actor, user } = useAuth()
  const [note, setNote] = useState('')
  const [pendingDecision, setPendingDecision] = useState<'VERIFIED' | 'REJECTED' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setNote('')
    setPendingDecision(null)
    setConfirmDelete(false)
  }, [document?.id])

  if (!document) return null

  const canVerify = Boolean(user && hasPermission(user.role, 'documents.verify'))
  const canManage = Boolean(user && hasPermission(user.role, 'documents.manage'))
  const statusMeta = DOCUMENT_STATUS_META[document.status]

  async function handleReview(decision: 'VERIFIED' | 'REJECTED') {
    if (!actor || !document) return
    setPendingDecision(decision)
    try {
      const updated = await documentService.review(document.id, decision, note, actor)
      toast.success(decision === 'VERIFIED' ? 'Document verified' : 'Document rejected', {
        description: `${DOCUMENT_CATEGORY_LABELS[document.category]} · ${document.code}`,
      })
      setNote('')
      await onUpdated(updated)
    } catch (error) {
      toast.error('Could not update the document', { description: getErrorMessage(error) })
    } finally {
      setPendingDecision(null)
    }
  }

  async function handleDelete() {
    if (!actor || !document) return
    setDeleting(true)
    try {
      await documentService.remove(document.id, actor)
      toast.success('Document removed', {
        description: `${document.fileName} (${document.code}) was removed.`,
      })
      setConfirmDelete(false)
      await onRemoved(document.id)
    } catch (error) {
      toast.error('Could not remove the document', { description: getErrorMessage(error) })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <DetailDrawer
        open={open}
        onOpenChange={onOpenChange}
        eyebrow={`${document.code} · ${document.fileName}`}
        title={DOCUMENT_CATEGORY_LABELS[document.category]}
        description={`Document preview, metadata and verification for ${document.fileName}.`}
        badges={
          <>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            <StatusBadge
              label={document.source === 'DEMO' ? 'Demo attachment' : 'Uploaded file'}
              tone="neutral"
              withDot={false}
            />
          </>
        }
        footer={
          canManage ? (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <Button
                variant="outline"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
                disabled={pendingDecision !== null || deleting}
              >
                <Trash2 aria-hidden="true" />
                Remove document
              </Button>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-5">
          <DocumentPreview
            category={document.category}
            attachmentKey={document.attachmentKey}
            fileName={document.fileName}
            mimeType={document.mimeType}
            source={document.source}
            sizeBytes={document.sizeBytes}
            photographUrl={beneficiary?.photographUrl}
            className="aspect-[4/3]"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {document.source === 'DEMO'
              ? 'Safe demo attachment shipped with ReliefCare. No real identity document is stored or displayed.'
              : 'Uploaded files are stored as metadata only in this demo; the file bytes never leave your browser.'}
          </p>

          <section className="space-y-3">
            <h3 className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Document metadata
            </h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
              <div className="col-span-2">
                <DetailRow label="File name" value={<span className="break-all">{document.fileName}</span>} />
              </div>
              <DetailRow label="File type" value={document.mimeType} />
              <DetailRow
                label="File size"
                value={<span className="tabular-nums">{formatBytes(document.sizeBytes)}</span>}
              />
              <DetailRow label="Uploaded" value={formatDateTime(document.uploadedAt)} />
              <DetailRow label="Uploaded by" value={document.uploadedByName} />
              <div className="col-span-2">
                <DetailRow
                  label="Beneficiary"
                  value={
                    beneficiary ? (
                      beneficiary.id ? (
                        <Link
                          href={`/beneficiaries/${beneficiary.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {beneficiary.fullName} ({beneficiary.code})
                        </Link>
                      ) : (
                        `${beneficiary.fullName} (${beneficiary.code})`
                      )
                    ) : (
                      '—'
                    )
                  }
                />
              </div>
              <div className="col-span-2">
                <DetailRow
                  label="Linked application"
                  value={
                    document.applicationId && applicationCode ? (
                      <span>
                        <Link
                          href={`/applications/${document.applicationId}`}
                          className="font-mono text-[13px] font-medium text-primary hover:underline"
                        >
                          {applicationCode}
                        </Link>
                        {campaignTitle ? ` · ${campaignTitle}` : ''}
                      </span>
                    ) : (
                      'Not linked to an application'
                    )
                  }
                />
              </div>
              {document.notes && (
                <div className="col-span-2">
                  <DetailRow label="Review notes" value={document.notes} />
                </div>
              )}
            </dl>
          </section>

          <section className="space-y-3 border-t border-border pt-4">
            <h3 className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Verification
            </h3>
            {document.status === 'PENDING' ? (
              <p className="text-sm text-muted-foreground">
                This document has not been verified yet.
              </p>
            ) : (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5">
                <DetailRow label="Decision" value={statusMeta.label} />
                <DetailRow
                  label={document.status === 'VERIFIED' ? 'Verified by' : 'Rejected by'}
                  value={document.reviewedByName ?? '—'}
                />
                <DetailRow label="Reviewed at" value={formatDateTime(document.reviewedAt)} />
                {document.notes && (
                  <div className="col-span-2">
                    <DetailRow label="Decision notes" value={document.notes} />
                  </div>
                )}
              </dl>
            )}

            {canVerify && (
              <div className="space-y-2.5 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="document-review-note">Verification note</Label>
                  <Textarea
                    id="document-review-note"
                    rows={2}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="e.g. Name and NID match the national register. (Required when rejecting.)"
                    disabled={pendingDecision !== null}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleReview('VERIFIED')}
                    disabled={pendingDecision !== null}
                  >
                    {pendingDecision === 'VERIFIED' ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <CircleCheck aria-hidden="true" />
                    )}
                    Verify document
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleReview('REJECTED')}
                    disabled={pendingDecision !== null}
                  >
                    {pendingDecision === 'REJECTED' ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <XCircle aria-hidden="true" />
                    )}
                    Reject document
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      </DetailDrawer>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Remove this document?"
        description={`${document.fileName} (${document.code}) will be detached from ${beneficiary?.fullName ?? 'the household'}. This demo action cannot be undone.`}
        confirmLabel="Remove document"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </>
  )
}
