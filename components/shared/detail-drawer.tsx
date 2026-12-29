'use client'

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

const WIDTH_CLASSES = {
  md: 'data-[side=right]:sm:max-w-md',
  lg: 'data-[side=right]:sm:max-w-lg',
  xl: 'data-[side=right]:sm:max-w-2xl',
} as const

export interface DetailDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  eyebrow?: React.ReactNode
  title: React.ReactNode
  /** Accessible description; supply a meaningful summary for screen readers. */
  description: string
  badges?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  width?: keyof typeof WIDTH_CLASSES
  className?: string
}

/** Right-hand slide-over for record details, with a scrollable body and sticky footer. */
export function DetailDrawer({
  open,
  onOpenChange,
  eyebrow,
  title,
  description,
  badges,
  children,
  footer,
  width = 'lg',
  className,
}: DetailDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className={cn(
          'w-full gap-0 overflow-hidden p-0 data-[side=right]:w-full',
          WIDTH_CLASSES[width],
          className,
        )}
      >
        <SheetHeader className="space-y-1 border-b border-border p-5 pr-12">
          {eyebrow && (
            <p className="font-mono text-[11px] tracking-wide text-muted-foreground">{eyebrow}</p>
          )}
          <SheetTitle className="text-lg leading-snug font-semibold text-balance text-foreground">
            {title}
          </SheetTitle>
          <SheetDescription className="sr-only">{description}</SheetDescription>
          {badges && <div className="flex flex-wrap items-center gap-2 pt-1.5">{badges}</div>}
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">{children}</div>

        {footer && (
          <div className="mt-auto border-t border-border bg-muted/40 p-4">{footer}</div>
        )}
      </SheetContent>
    </Sheet>
  )
}
