import Link from 'next/link'
import { ArrowLeft, type LucideIcon } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { PageHeader } from '@/components/shared/page-header'
import { buttonVariants } from '@/components/ui/button'

interface ModulePlaceholderProps {
  title: string
  description: string
  group: string
  icon: LucideIcon
}

export function ModulePlaceholder({ title, description, group, icon }: ModulePlaceholderProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        icon={icon}
        title={title}
        description={description}
        meta={
          <>
            <span className="rounded-full border border-warning/40 bg-warning/20 px-2.5 py-0.5 text-[11px] font-medium text-warning-foreground dark:text-warning">
              Planned module
            </span>
            <span className="text-xs text-muted-foreground">{group}</span>
          </>
        }
      />

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <EmptyState
          icon={icon}
          title={`${title} is coming in a later phase`}
          description="Phase 02 delivered the ReliefCare application shell and shared design system. Navigation, permissions, breadcrumbs and global search already route to this module — its workflow screens arrive in a later phase."
          action={
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              <ArrowLeft aria-hidden="true" />
              Back to dashboard
            </Link>
          }
        />
        <div className="border-t border-border bg-muted/30 px-6 py-4">
          <p className="mx-auto max-w-2xl text-center text-xs leading-relaxed text-muted-foreground text-pretty">
            This route is permission-gated and role-aware. Sidebar entries, breadcrumbs and search
            results are generated from one central configuration, so this module will light up
            automatically once its screens are added.
          </p>
        </div>
      </section>
    </div>
  )
}
