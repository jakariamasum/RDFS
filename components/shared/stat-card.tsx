import Link from 'next/link'
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

export type StatCardTone = 'default' | 'danger' | 'warning' | 'success' | 'info' | 'navy'

const TONE_CLASSES: Record<StatCardTone, string> = {
  default: 'bg-primary/10 text-primary',
  danger: 'bg-destructive/10 text-destructive',
  warning: 'bg-warning/20 text-warning-foreground dark:text-warning',
  success: 'bg-success/10 text-success',
  info: 'bg-info/10 text-info',
  navy: 'bg-navy/10 text-navy dark:bg-foreground/10 dark:text-foreground',
}

export interface StatCardTrend {
  direction: 'up' | 'down' | 'flat'
  label: string
  tone?: 'success' | 'danger' | 'neutral'
}

export interface StatCardProps {
  label: string
  value: React.ReactNode
  hint?: string
  icon?: LucideIcon
  tone?: StatCardTone
  href?: string
  linkLabel?: string
  trend?: StatCardTrend
  className?: string
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
  href,
  linkLabel,
  trend,
  className,
}: StatCardProps) {
  const TrendIcon =
    trend?.direction === 'up' ? ArrowUpRight : trend?.direction === 'down' ? ArrowDownRight : Minus

  return (
    <div
      className={cn(
        'relative rounded-xl border border-border bg-card p-4 transition-shadow focus-within:ring-3 focus-within:ring-ring/50 sm:p-5',
        href && 'hover:border-primary/30 hover:shadow-sm',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="pt-1 text-xs font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-lg',
              TONE_CLASSES[tone],
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className="mt-2 text-[26px] leading-none font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
        {value}
      </p>
      {trend && (
        <p
          className={cn(
            'mt-2 inline-flex items-center gap-1 text-xs font-medium',
            trend.tone === 'danger'
              ? 'text-destructive'
              : trend.tone === 'success'
                ? 'text-success'
                : 'text-muted-foreground',
          )}
        >
          <TrendIcon className="size-3.5" aria-hidden="true" />
          {trend.label}
        </p>
      )}
      {hint && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{hint}</p>}
      {href && (
        <Link
          href={href}
          aria-label={`${label}: ${typeof value === 'string' ? value : ''}. ${linkLabel ?? 'View details'}`}
          className="absolute inset-0 rounded-xl focus-visible:outline-none"
        />
      )}
    </div>
  )
}
