import type { LucideIcon } from 'lucide-react'

import type { Tone } from '@/lib/constants/labels'
import { cn } from '@/lib/utils'
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format'

export interface ActivityTimelineItem {
  id: string
  title: string
  description?: string
  timestamp: string
  actor?: string
  icon?: LucideIcon
  tone?: Tone
}

interface ActivityTimelineProps {
  items: ActivityTimelineItem[]
  emptyLabel?: string
  className?: string
}

const TONE_CLASSES: Record<Tone, string> = {
  success: 'border-success/25 bg-success/10 text-success',
  warning: 'border-warning/40 bg-warning/20 text-warning-foreground dark:text-warning',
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
  navy: 'bg-navy',
  neutral: 'bg-muted-foreground/60',
}

export function ActivityTimeline({
  items,
  emptyLabel = 'No activity recorded yet.',
  className,
}: ActivityTimelineProps) {
  if (items.length === 0) {
    return <p className={cn('text-sm text-muted-foreground', className)}>{emptyLabel}</p>
  }

  return (
    <ol className={cn('space-y-0', className)}>
      {items.map((item, index) => {
        const Icon = item.icon
        const tone = item.tone ?? 'neutral'
        const isLast = index === items.length - 1
        return (
          <li key={`${item.id}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute top-8 -bottom-1 left-4 w-px bg-border"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border',
                TONE_CLASSES[tone],
              )}
            >
              {Icon ? (
                <Icon className="size-3.5" />
              ) : (
                <span className={cn('size-2 rounded-full', DOT_CLASSES[tone])} />
              )}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm leading-snug font-medium text-foreground text-pretty">
                {item.title}
              </p>
              {item.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground text-pretty">
                  {item.description}
                </p>
              )}
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
                {item.actor && (
                  <>
                    <span className="font-medium text-foreground/80">{item.actor}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <time dateTime={item.timestamp} title={formatDateTime(item.timestamp)}>
                  {formatRelativeTime(item.timestamp)}
                </time>
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
