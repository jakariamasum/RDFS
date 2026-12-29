import { FlaskConical } from 'lucide-react'

import { DEMO_MODE_BANNER } from '@/lib/constants/app'
import { cn } from '@/lib/utils'

/** Compact DEMO MODE pill used on the sign-in screen, profile and notices. */
export function DemoModePill({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-warning/60 bg-warning/85 px-2.5 py-1 text-[10.5px] leading-none font-semibold tracking-[0.14em] text-warning-foreground uppercase',
        className,
      )}
    >
      <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
      Demo mode
    </span>
  )
}

/**
 * Persistent workspace strip that states clearly that this is a simulated
 * demonstration and not production authentication or security.
 */
export function DemoModeBar({ className }: { className?: string }) {
  return (
    <div
      role="note"
      aria-label="Demo mode notice"
      className={cn(
        'flex items-center justify-center gap-2 border-b border-warning/60 bg-warning/85 px-3 py-1.5 text-center text-[11px] leading-snug font-medium text-warning-foreground',
        className,
      )}
    >
      <FlaskConical className="hidden size-3.5 shrink-0 sm:block" aria-hidden="true" />
      <span className="sm:hidden">{'DEMO MODE · Simulated auth — not production security'}</span>
      <span className="hidden sm:inline">{DEMO_MODE_BANNER}</span>
    </div>
  )
}
