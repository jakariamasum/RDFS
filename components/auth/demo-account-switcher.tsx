'use client'

import {
  ArrowLeftRight,
  Check,
  ClipboardCheck,
  HeartHandshake,
  Loader2,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEMO_MODE_SHORT } from '@/lib/constants/app'
import { DEMO_ACCOUNT_BY_EMAIL } from '@/lib/constants/demo-accounts'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { getLandingRoute } from '@/lib/constants/permissions'
import { authService, getErrorMessage } from '@/lib/services'
import type { Role, User } from '@/lib/types'
import { cn } from '@/lib/utils'

const ROLE_ICONS: Record<Role, LucideIcon> = {
  ADMIN: ShieldCheck,
  FIELD_OFFICER: ClipboardCheck,
  BENEFICIARY: HeartHandshake,
}

interface DemoAccountSwitcherProps {
  /** Called after a successful switch, before navigation (e.g. to close a dialog). */
  onSwitched?: () => void
  className?: string
}

/** Lists the three demonstration accounts and switches the simulated session between them. */
export function DemoAccountSwitcher({ onSwitched, className }: DemoAccountSwitcherProps) {
  const router = useRouter()
  const { user, switchDemoAccount } = useAuth()
  const [busyId, setBusyId] = useState<string | null>(null)

  const { data: accounts = [], isLoading } = useServiceQuery<User[]>(['demo-accounts'], () =>
    authService.listDemoAccounts(),
  )

  async function handleSwitch(account: User) {
    if (!user || account.id === user.id || busyId) return
    setBusyId(account.id)
    try {
      const nextUser = await switchDemoAccount(account.email)
      toast.success(`Now signed in as ${ROLE_LABELS[nextUser.role]}`, {
        description: `${nextUser.name} · ${nextUser.email}`,
      })
      onSwitched?.()
      router.replace(getLandingRoute(nextUser.role))
      window.scrollTo({ top: 0 })
    } catch (error) {
      toast.error('Could not switch demo account', { description: getErrorMessage(error) })
    } finally {
      setBusyId(null)
    }
  }

  if (isLoading) {
    return (
      <div className={cn('space-y-2', className)} aria-hidden="true">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 rounded-lg border border-border p-3">
            <Skeleton className="size-9 rounded-lg" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
            <Skeleton className="h-7 w-16 rounded-lg" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <ul className={cn('space-y-2', className)} aria-label="Demo accounts">
      {accounts.map((account) => {
        const definition = DEMO_ACCOUNT_BY_EMAIL[account.email]
        const Icon = ROLE_ICONS[account.role]
        const isCurrent = user?.id === account.id
        const isBusy = busyId === account.id
        return (
          <li
            key={account.id}
            className={cn(
              'flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between',
              isCurrent ? 'border-primary/35 bg-accent/40' : 'border-border bg-card',
            )}
          >
            <div className="flex min-w-0 items-start gap-3">
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg',
                  isCurrent
                    ? 'bg-primary/15 text-primary'
                    : 'bg-navy/10 text-navy dark:bg-foreground/10 dark:text-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-foreground">
                  {account.name}
                  {isCurrent && (
                    <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] text-primary uppercase">
                      Current
                    </span>
                  )}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {account.email} · {ROLE_LABELS[account.role]}
                </p>
                {definition && (
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {definition.summary}
                  </p>
                )}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant={isCurrent ? 'outline' : 'default'}
              className="self-start sm:self-center"
              disabled={isCurrent || busyId !== null}
              aria-label={
                isCurrent
                  ? `Current demo account: ${account.name}`
                  : `Switch to ${account.name}, ${ROLE_LABELS[account.role]}`
              }
              onClick={() => handleSwitch(account)}
            >
              {isBusy ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : isCurrent ? (
                <Check aria-hidden="true" />
              ) : (
                <ArrowLeftRight aria-hidden="true" />
              )}
              {isBusy ? 'Switching…' : isCurrent ? 'Active' : 'Switch'}
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
