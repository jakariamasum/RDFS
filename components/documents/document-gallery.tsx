'use client'

import { Eye } from 'lucide-react'

import { DocumentPreview } from '@/components/documents/document-preview'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { DOCUMENT_CATEGORY_LABELS, DOCUMENT_STATUS_META } from '@/lib/constants/labels'
import type { BeneficiaryDocument } from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { formatBytes } from '@/lib/utils/intake'

interface DocumentGalleryProps {
  documents: BeneficiaryDocument[]
  photographUrl?: string | null
  onSelect: (document: BeneficiaryDocument) => void
}

/** Responsive grid of document cards with safe previews. */
export function DocumentGallery({ documents, photographUrl, onSelect }: DocumentGalleryProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {documents.map((document) => {
        const statusBadge = DOCUMENT_STATUS_META[document.status]
        return (
          <li
            key={document.id}
            className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
          >
            <button
              type="button"
              onClick={() => onSelect(document)}
              aria-label={`Preview ${DOCUMENT_CATEGORY_LABELS[document.category]} — ${document.fileName}`}
              className="block text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <DocumentPreview
                category={document.category}
                attachmentKey={document.attachmentKey}
                fileName={document.fileName}
                mimeType={document.mimeType}
                source={document.source}
                sizeBytes={document.sizeBytes}
                photographUrl={photographUrl}
                className="aspect-[4/3] rounded-none border-0 border-b"
              />
            </button>
            <div className="flex flex-1 flex-col gap-2 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {DOCUMENT_CATEGORY_LABELS[document.category]}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{document.fileName}</p>
                </div>
                <StatusBadge label={statusBadge.label} tone={statusBadge.tone} />
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {document.code} · {formatBytes(document.sizeBytes)} · {formatDate(document.uploadedAt)}
              </p>
              <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-muted-foreground">
                  {document.source === 'DEMO'
                    ? 'Safe demo attachment'
                    : 'Uploaded file (metadata only)'}
                </span>
                <Button variant="outline" size="sm" onClick={() => onSelect(document)}>
                  <Eye aria-hidden="true" />
                  Preview
                </Button>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
