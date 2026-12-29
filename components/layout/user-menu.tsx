'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useSWRConfig } from 'swr'
import {
  ArrowLeftRight,
  ChevronDown,
  LogOut,
  Palette,
  RotateCcw,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { DemoAccountSwitcher } from '@/components/auth/demo-account-switcher'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { getErrorMessage } from '@/lib/services'
import type { User } from '@/lib/types'
import { initials } from '@/lib/utils/format'

export function UserMenu({ user }: { user: User }) {
  const router = useRouter()
  const { signOut, resetDemoData } = useAuth()
  const { mutate: globalMutate } = useSWRConfig()
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [switchOpen, setSwitchOpen] = useState(false)

  const canReset = hasPermission(user.role, 'demo.reset')
  const canOpenDesignSystem = hasPermission(user.role, 'designSystem.view')

  async function handleSignOut() {
    await signOut()
    router.replace('/login')
  }

  async function handleReset() {
    setResetting(true)
    try {
      await resetDemoData()
      await globalMutate(() => true, undefined, { revalidate: true })
      toast.success('Demo data restored', {
        description: 'Campaigns, beneficiaries, distributions and alerts are back to the seeded snapshot.',
      })
      setResetOpen(false)
    } catch (error) {
      toast.error('Reset failed', { description: getErrorMessage(error) })
    } finally {
      setResetting(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Account menu"
          className="flex items-center gap-2 rounded-lg border border-border bg-card py-1 pr-1.5 pl-1 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-[11px] font-semibold text-primary">
            {initials(user.name)}
          </span>
          <span className="hidden min-w-0 md:block">
            <span className="block max-w-36 truncate text-xs font-semibold text-foreground">
              {user.name}
            </span>
            <span className="block text-[11px] text-muted-foreground">{ROLE_LABELS[user.role]}</span>
          </span>
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <div className="space-y-1 px-2 py-2">
            <p className="text-sm font-semibold text-foreground">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <p className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-medium text-primary">{ROLE_LABELS[user.role]}</span>
              <span className="rounded-full border border-warning/60 bg-warning/85 px-1.5 py-0.5 text-[9px] font-semibold tracking-[0.12em] text-warning-foreground uppercase">
                Demo mode
              </span>
            </p>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => router.push('/profile')} className="gap-2 py-1.5">
            <UserRound aria-hidden="true" />
            My profile
          </DropdownMenuItem>
          {canOpenDesignSystem && (
            <DropdownMenuItem
              onClick={() => router.push('/design-system')}
              className="gap-2 py-1.5"
            >
              <Palette aria-hidden="true" />
              Design system
            </DropdownMenuItem>
          )}
          {canReset && (
            <DropdownMenuItem onClick={() => setResetOpen(true)} className="gap-2 py-1.5">
              <RotateCcw aria-hidden="true" />
              Reset demo data
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setSwitchOpen(true)} className="gap-2 py-1.5">
            <ArrowLeftRight aria-hidden="true" />
            Switch demo account
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={handleSignOut} className="gap-2 py-1.5">
            <LogOut aria-hidden="true" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={switchOpen} onOpenChange={setSwitchOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Switch demo account</DialogTitle>
            <DialogDescription>
              Sign in as another demonstration role. Navigation, data scope and permissions update
              to match. Demo mode only — not production authentication.
            </DialogDescription>
          </DialogHeader>
          <DemoAccountSwitcher onSwitched={() => setSwitchOpen(false)} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset demo data?"
        description="Every campaign, beneficiary, distribution, alert and audit entry created in this browser will be replaced with the original seeded snapshot. This cannot be undone."
        confirmLabel="Reset demo data"
        destructive
        loading={resetting}
        onConfirm={handleReset}
      />
    </>
  )
}
