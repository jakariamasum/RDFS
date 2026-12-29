'use client'

import { CloudUpload, FileText, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'

import { cn } from '@/lib/utils'

export interface FileUploadProps {
  value: File[]
  onChange: (files: File[]) => void
  /** Comma-separated accept list, e.g. `image/*,.pdf`. */
  accept?: string
  maxSizeMb?: number
  maxFiles?: number
  hint?: string
  label?: string
  disabled?: boolean
  className?: string
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true
  const fileName = file.name.toLowerCase()
  const fileType = file.type.toLowerCase()
  return accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith('.')) return fileName.endsWith(rule)
      if (rule.endsWith('/*')) return fileType.startsWith(rule.slice(0, -1))
      return fileType === rule
    })
}

export function FileUpload({
  value,
  onChange,
  accept,
  maxSizeMb = 5,
  maxFiles = 5,
  hint,
  label = 'Upload supporting documents',
  disabled = false,
  className,
}: FileUploadProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList)
    if (incoming.length === 0) return

    const remaining = Math.max(0, maxFiles - value.length)
    const accepted: File[] = []
    const rejected: string[] = []

    incoming.forEach((file) => {
      if (!matchesAccept(file, accept)) {
        rejected.push(`${file.name} (unsupported type)`)
      } else if (file.size > maxSizeMb * 1024 * 1024) {
        rejected.push(`${file.name} (over ${maxSizeMb} MB)`)
      } else if (accepted.length >= remaining) {
        rejected.push(`${file.name} (limit ${maxFiles} files)`)
      } else {
        accepted.push(file)
      }
    })

    if (accepted.length > 0) onChange([...value, ...accepted])
    setError(
      rejected.length > 0
        ? `Not added: ${rejected.join(', ')}`
        : null,
    )
  }

  function removeFile(index: number) {
    onChange(value.filter((_, fileIndex) => fileIndex !== index))
    setError(null)
  }

  const details = [
    accept ? `Accepted: ${accept.split(',').map((part) => part.trim()).join(', ')}` : null,
    `Up to ${maxFiles} file${maxFiles === 1 ? '' : 's'}`,
    `Max ${maxSizeMb} MB each`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className={cn('space-y-2.5', className)}>
      <label
        htmlFor={inputId}
        onDragEnter={(event) => {
          event.preventDefault()
          if (!disabled) setDragActive(true)
        }}
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setDragActive(true)
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          setDragActive(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragActive(false)
          if (disabled) return
          if (event.dataTransfer.files?.length) handleFiles(event.dataTransfer.files)
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors focus-within:ring-3 focus-within:ring-ring/50',
          dragActive
            ? 'border-primary bg-primary/5'
            : 'border-border bg-muted/30 hover:border-primary/40 hover:bg-muted/50',
          disabled && 'pointer-events-none opacity-60',
        )}
      >
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <CloudUpload className="size-4.5" aria-hidden="true" />
        </span>
        <span className="text-sm text-foreground">
          <span className="font-medium text-primary">Click to upload</span>{' '}
          <span className="text-muted-foreground">or drag and drop</span>
        </span>
        <span className="max-w-sm text-xs leading-relaxed text-muted-foreground">
          {hint ?? details}
        </span>
        <span className="sr-only">{label}</span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="sr-only"
          accept={accept}
          multiple={maxFiles !== 1}
          disabled={disabled}
          aria-label={label}
          onChange={(event) => {
            if (event.target.files) handleFiles(event.target.files)
            event.target.value = ''
          }}
        />
      </label>

      {error && (
        <p role="alert" className="text-xs leading-relaxed text-destructive">
          {error}
        </p>
      )}

      {value.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {value.map((file, index) => (
            <li key={`${file.name}-${file.size}-${index}`} className="flex items-center gap-2.5 px-3 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <FileText className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-foreground">{file.name}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {formatBytes(file.size)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => removeFile(index)}
                disabled={disabled}
                aria-label={`Remove ${file.name}`}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
