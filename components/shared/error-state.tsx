'use client'

import { AlertTriangle, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/services'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  error?: unknown
  onRetry?: () => void
  title?: string
  description?: string
  className?: string
}

export function ErrorState({
  error,
  onRetry,
  title = 'We couldn’t load this data',
  description,
  className,
}: ErrorStateProps) {
  const message =
    description ?? (error !== undefined ? getErrorMessage(error) : 'An unexpected error occurred.')

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-destructive/25 bg-destructive/5 px-6 py-10 text-center',
        className,
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground text-pretty">{message}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      )}
    </div>
  )
}
