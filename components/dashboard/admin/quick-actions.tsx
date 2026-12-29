import Link from 'next/link'
import {
  ChartColumn,
  ChevronRight,
  ListChecks,
  Plus,
  ShieldAlert,
  Truck,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { cn } from '@/lib/utils'

type ActionTone = 'primary' | 'warning' | 'danger' | 'navy'

const TONE_CLASSES: Record<ActionTone, string> = {
  primary: 'bg-primary/10 text-primary',
  warning: 'bg-warning/20 text-warning-foreground dark:text-warning',
  danger: 'bg-destructive/10 text-destructive',
  navy: 'bg-navy/10 text-navy dark:bg-foreground/10 dark:text-foreground',
}

interface QuickAction {
  href: string
  label: string
  description: string
  icon: LucideIcon
  tone: ActionTone
  count?: number
  countTone?: 'warning' | 'danger'
}

interface AdminQuickActionsProps {
  pendingApplications: number
  openFraudAlerts: number
}

export function AdminQuickActions({ pendingApplications, openFraudAlerts }: AdminQuickActionsProps) {
  const actions: QuickAction[] = [
    {
      href: '/campaigns',
      label: 'Create campaign',
      description: 'Plan a new relief drive and set its target',
      icon: Plus,
      tone: 'primary',
    },
    {
      href: '/beneficiaries',
      label: 'Register beneficiary',
      description: 'Add a household to the verified registry',
      icon: UserPlus,
      tone: 'navy',
    },
    {
      href: '/applications',
      label: 'Review applications',
      description: 'Record decisions on pending enrolment requests',
      icon: ListChecks,
      tone: 'warning',
      count: pendingApplications,
      countTone: 'warning',
    },
    {
      href: '/distribution',
      label: 'Track distributions',
      description: 'Follow scheduled and delivered relief packages',
      icon: Truck,
      tone: 'primary',
    },
    {
      href: '/fraud-monitoring',
      label: 'Triage fraud alerts',
      description: 'Investigate anomalies and record outcomes',
      icon: ShieldAlert,
      tone: 'danger',
      count: openFraudAlerts,
      countTone: 'danger',
    },
    {
      href: '/reports',
      label: 'Open reports',
      description: 'Coverage, spend and verification analytics',
      icon: ChartColumn,
      tone: 'navy',
    },
  ]

  return (
    <SectionPanel
      title="Quick actions"
      description="Jump straight into the most common administrative tasks."
      className="h-full"
    >
      <ul className="space-y-2">
        {actions.map((action) => {
          const Icon = action.icon
          return (
            <li key={action.label}>
              <Link
                href={action.href}
                className="group flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg',
                    TONE_CLASSES[action.tone],
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {action.label}
                    </span>
                    {typeof action.count === 'number' && action.count > 0 && (
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                          action.countTone === 'danger'
                            ? 'bg-destructive/10 text-destructive'
                            : 'bg-warning/20 text-warning-foreground dark:text-warning',
                        )}
                      >
                        {action.count}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    {action.description}
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </SectionPanel>
  )
}
