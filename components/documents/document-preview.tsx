import { FileImage, FileText, ImageOff } from 'lucide-react'

import { DOCUMENT_CATEGORY_LABELS } from '@/lib/constants/labels'
import type { DocumentCategory, DocumentSource } from '@/lib/types'
import { cn } from '@/lib/utils'
import { documentPreviewPath, formatBytes } from '@/lib/utils/intake'

interface DocumentPreviewProps {
  category: DocumentCategory
  attachmentKey: string
  fileName: string
  mimeType: string
  source: DocumentSource
  sizeBytes?: number
  photographUrl?: string | null
  className?: string
  compact?: boolean
}

/**
 * Safe demo document preview. Seeded attachments resolve to shipped demo images;
 * uploaded files stay metadata-only and render a clearly labelled placeholder.
 */
export function DocumentPreview({
  category,
  attachmentKey,
  fileName,
  mimeType,
  source,
  sizeBytes,
  photographUrl,
  className,
  compact = false,
}: DocumentPreviewProps) {
  const label = DOCUMENT_CATEGORY_LABELS[category]
  const isDemo = source === 'DEMO'
  const imageSrc = isDemo ? documentPreviewPath(attachmentKey) : null
  const photoSrc = isDemo && attachmentKey === 'photograph' ? photographUrl || null : null
  const resolvedImage = photoSrc ?? imageSrc
  const isPdf = mimeType === 'application/pdf'

  return (
    <div
      className={cn(
        'relative flex w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/40',
        compact ? 'aspect-[4/3]' : 'aspect-[4/3]',
        className,
      )}
    >
      {resolvedImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedImage}
          alt={`${label} preview — ${fileName}`}
          className="size-full object-cover"
          loading="lazy"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 px-3 text-center">
          <span className="flex size-10 items-center justify-center rounded-lg bg-card text-muted-foreground shadow-xs">
            {isPdf ? (
              <FileText className="size-5" aria-hidden="true" />
            ) : mimeType.startsWith('image/') ? (
              <FileImage className="size-5" aria-hidden="true" />
            ) : (
              <ImageOff className="size-5" aria-hidden="true" />
            )}
          </span>
          {!compact && (
            <>
              <p className="line-clamp-2 max-w-[220px] text-xs leading-snug font-medium text-foreground">
                {label}
              </p>
              <p className="max-w-[220px] truncate text-[11px] text-muted-foreground">{fileName}</p>
              {sizeBytes !== undefined && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {formatBytes(sizeBytes)} ·{' '}
                  {source === 'UPLOAD' ? 'Uploaded metadata only' : 'Demo attachment'}
                </p>
              )}
            </>
          )}
        </div>
      )}
      {compact && (
        <span className="absolute right-1.5 bottom-1.5 rounded bg-card/90 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground shadow-xs">
          {source === 'UPLOAD' ? 'Upload' : 'Demo'}
        </span>
      )}
    </div>
  )
}
