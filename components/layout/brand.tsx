import { HandHeart } from 'lucide-react'

import { APP_NAME, APP_SUBTITLE } from '@/lib/constants/app'
import { cn } from '@/lib/utils'

export function BrandMark({ className = 'size-9' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground ring-1 ring-white/15 ring-inset',
        className,
      )}
    >
      <HandHeart className="size-[56%]" />
    </span>
  )
}

interface BrandLockupProps {
  collapsed?: boolean
  inverted?: boolean
  subtitle?: 'full' | 'short'
  className?: string
}

/** ReliefCare wordmark with the programme subtitle. */
export function BrandLockup({
  collapsed = false,
  inverted = false,
  subtitle = 'full',
  className,
}: BrandLockupProps) {
  if (collapsed) {
    return (
      <span className={cn('flex items-center justify-center', className)}>
        <BrandMark />
      </span>
    )
  }

  return (
    <span className={cn('flex min-w-0 items-center gap-3', className)}>
      <BrandMark />
      <span className="min-w-0">
        <span
          className={cn(
            'block truncate text-[15px] leading-tight font-semibold tracking-tight',
            inverted ? 'text-sidebar-accent-foreground' : 'text-foreground',
          )}
        >
          {APP_NAME}
        </span>
        <span
          className={cn(
            'mt-0.5 block line-clamp-2 text-[11px] leading-snug',
            inverted ? 'text-sidebar-foreground/60' : 'text-muted-foreground',
          )}
          title={APP_SUBTITLE}
        >
          {subtitle === 'full' ? APP_SUBTITLE : 'Relief distribution & transparency'}
        </span>
      </span>
    </span>
  )
}
