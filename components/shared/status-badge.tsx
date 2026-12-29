import { Badge } from '@/components/ui/badge'
import type { Tone } from '@/lib/constants/labels'
import { cn } from '@/lib/utils'

const TONE_CLASSES: Record<Tone, string> = {
  success: 'border-success/25 bg-success/10 text-success',
  warning: 'border-warning/40 bg-warning/15 text-warning-foreground dark:text-warning',
  danger: 'border-destructive/25 bg-destructive/10 text-destructive',
  info: 'border-info/25 bg-info/10 text-info',
  navy: 'border-navy/20 bg-navy/10 text-navy dark:border-foreground/15 dark:bg-foreground/10 dark:text-foreground',
  neutral: 'border-border bg-muted text-muted-foreground',
}

const DOT_CLASSES: Record<Tone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
  info: 'bg-info',
  navy: 'bg-navy dark:bg-foreground/70',
  neutral: 'bg-muted-foreground/60',
}

export interface StatusBadgeProps {
  label: string
  tone: Tone
  className?: string
  withDot?: boolean
}

export function StatusBadge({ label, tone, className, withDot = true }: StatusBadgeProps) {
  return (
    <Badge variant="outline" className={cn('gap-1.5 border font-medium', TONE_CLASSES[tone], className)}>
      {withDot && <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', DOT_CLASSES[tone])} />}
      {label}
    </Badge>
  )
}
