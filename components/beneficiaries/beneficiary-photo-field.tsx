'use client'

import { ImagePlus, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const DEMO_PORTRAITS = [
  '/demo/photos/portrait-1.png',
  '/demo/photos/portrait-2.png',
  '/demo/photos/portrait-3.png',
  '/demo/photos/portrait-4.png',
  '/demo/photos/portrait-5.png',
] as const

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read that image.'))
    reader.onload = () => {
      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.onload = () => {
        const size = 256
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const context = canvas.getContext('2d')
        if (!context) {
          reject(new Error('This browser cannot process images.'))
          return
        }
        const side = Math.min(image.width, image.height)
        const offsetX = (image.width - side) / 2
        const offsetY = (image.height - side) / 2
        context.drawImage(image, offsetX, offsetY, side, side, 0, 0, size, size)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      image.onerror = () => reject(new Error('Could not load that image file.'))
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

interface BeneficiaryPhotoFieldProps {
  name: string
  value: string | null | undefined
  onChange: (value: string | null) => void
  disabled?: boolean
}

/** Photograph picker with safe demo portraits and a resized local upload. */
export function BeneficiaryPhotoField({
  name,
  value,
  onChange,
  disabled = false,
}: BeneficiaryPhotoFieldProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const hasImage = Boolean(value && (value.startsWith('/') || value.startsWith('data:')))

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)
    if (!file.type.startsWith('image/')) {
      setError('Choose a PNG or JPEG photograph.')
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('Photograph must be 8 MB or smaller.')
      return
    }
    setProcessing(true)
    try {
      const dataUrl = await resizeImageFile(file)
      onChange(dataUrl)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not process that photograph.')
    } finally {
      setProcessing(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
          {hasImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value ?? ''}
              alt="Selected beneficiary photograph"
              className="size-full object-cover"
            />
          ) : (
            <span className="flex flex-col items-center gap-1 text-muted-foreground">
              <ImagePlus className="size-5" aria-hidden="true" />
              <span className="text-[11px]">No photo</span>
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              disabled={disabled || processing}
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || processing}
              onClick={() => inputRef.current?.click()}
            >
              <ImagePlus aria-hidden="true" />
              {processing ? 'Processing…' : 'Upload photograph'}
            </Button>
            {value && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || processing}
                onClick={() => {
                  onChange(null)
                  setError(null)
                }}
              >
                <X aria-hidden="true" />
                Remove
              </Button>
            )}
            <label htmlFor={inputId} className="sr-only">
              Upload beneficiary photograph
            </label>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Upload a clear head-and-shoulders photograph or pick a safe demo portrait. Uploads are
            resized to 256×256 and stored with this demo record only.
          </p>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-medium text-muted-foreground">Demo portraits</legend>
        <div className="flex flex-wrap gap-2">
          {DEMO_PORTRAITS.map((src, index) => {
            const selected = value === src
            return (
              <button
                key={src}
                type="button"
                aria-pressed={selected}
                aria-label={`Use demo portrait ${index + 1}`}
                disabled={disabled || processing}
                onClick={() => {
                  onChange(src)
                  setError(null)
                }}
                className={cn(
                  'size-14 overflow-hidden rounded-lg border-2 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
                  selected
                    ? 'border-primary ring-2 ring-primary/30'
                    : 'border-border hover:border-primary/40',
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="size-full object-cover" loading="lazy" />
              </button>
            )
          })}
        </div>
      </fieldset>
      <p className="sr-only">{name}</p>
    </div>
  )
}
