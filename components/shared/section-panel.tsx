import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

import { cn } from '@/lib/utils'

interface SectionPanelProps {
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
  bodyClassName?: string
  id?: string
  children: React.ReactNode
}

export function SectionPanel({
  title,
  description,
  action,
  className,
  bodyClassName,
  id,
  children,
}: SectionPanelProps) {
  return (
    <section
      id={id}
      className={cn('min-w-0 scroll-mt-28 rounded-xl border border-border bg-card', className)}
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      <div className={cn('px-5 py-4', bodyClassName)}>{children}</div>
    </section>
  )
}

export function SectionPanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-primary transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      {children}
      <ArrowUpRight className="size-3.5" aria-hidden="true" />
    </Link>
  )
}
