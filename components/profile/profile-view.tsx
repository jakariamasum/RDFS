'use client'

import {
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  Info,
  Loader2,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { DemoAccountSwitcher } from '@/components/auth/demo-account-switcher'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEMO_MODE_NOTICE, DEMO_PASSWORD } from '@/lib/constants/app'
import { DEMO_ACCOUNT_BY_ROLE } from '@/lib/constants/demo-accounts'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { getNavItemsForRole } from '@/lib/constants/navigation'
import { PERMISSION_LABELS, ROLE_DESCRIPTIONS, getPermissionsForRole } from '@/lib/constants/permissions'
import { getErrorMessage, userService, type UserProfile } from '@/lib/services'
import { formatDate, formatDateTime, initials } from '@/lib/utils/format'

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
          {label}
        </dt>
        <dd className="mt-0.5 text-sm break-words text-foreground">{children}</dd>
      </div>
    </div>
  )
}

export function ProfileView() {
  const router = useRouter()
  const { actor, user, session, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  const { data: profile, error, isLoading, mutate } = useServiceQuery<UserProfile>(
    actor ? ['profile', actor.id] : null,
    () => userService.getProfile(actor!),
  )

  const account = profile?.user ?? user
  const signingOutBusy = signingOut

  if (!account) return null

  if (isLoading && !profile) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="page" label="Loading your profile" />
      </div>
    )
  }

  if (error) {
    return <ErrorState error={error} onRetry={() => mutate()} />
  }

  const definition = DEMO_ACCOUNT_BY_ROLE[account.role]
  const navItems = getNavItemsForRole(account.role)
  const permissions = profile?.permissions ?? getPermissionsForRole(account.role)
  const roleDescription = profile?.roleDescription ?? ROLE_DESCRIPTIONS[account.role]

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
      toast.success('Signed out', { description: 'Your demo session was cleared from this browser.' })
      router.replace('/login')
    } catch (signOutError) {
      toast.error('Could not sign out', { description: getErrorMessage(signOutError) })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        icon={UserRound}
        title="My profile"
        description="Your demo account, active session and the permissions attached to your role."
        meta={
          <>
            <DemoModePill />
            <StatusBadge label={ROLE_LABELS[account.role]} tone="navy" />
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section className="rounded-xl border border-border bg-card" aria-label="Account details">
            <div className="flex flex-col gap-4 border-b border-border px-5 py-5 sm:flex-row sm:items-center">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-navy text-lg font-semibold text-navy-foreground">
                {initials(account.name)}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg leading-snug font-semibold text-foreground">
                  {account.name}
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{account.designation}</p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">{account.email}</p>
              </div>
            </div>
            <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <DetailRow icon={Mail} label="Email address">
                  <span className="font-mono text-[13px] break-all">{account.email}</span>
                </DetailRow>
              </div>
              <DetailRow icon={Phone} label="Phone">
                <span className="font-mono text-[13px]">{account.phone}</span>
              </DetailRow>
              <DetailRow icon={Briefcase} label="Designation">
                {account.designation}
              </DetailRow>
              <DetailRow icon={CalendarDays} label="Account created">
                {formatDate(account.createdAt)}
              </DetailRow>
              <DetailRow icon={ShieldCheck} label="Account status">
                Active demo account
              </DetailRow>
              <div className="sm:col-span-2">
                <DetailRow icon={Building2} label="Organisation">
                  {account.organization}
                </DetailRow>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-border bg-card" aria-label="Demo session">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Demo session</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Simulated in this browser only — there is no server session or token.
                </p>
              </div>
              <DemoModePill className="shrink-0" />
            </div>
            <div className="space-y-4 px-5 py-4">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                    Signed in at
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">
                    {session ? formatDateTime(session.signedInAt) : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                    Authentication
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-foreground">
                    Demo account · shared demo password
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                    Session identifier
                  </dt>
                  <dd className="mt-0.5 font-mono text-[11px] break-all text-muted-foreground">
                    {session?.userId ?? account.id}
                  </dd>
                </div>
              </dl>

              <p className="flex items-start gap-2.5 rounded-lg border border-warning/50 bg-warning/15 px-3.5 py-3 text-xs leading-relaxed text-foreground">
                <Info
                  className="mt-0.5 size-4 shrink-0 text-warning-foreground dark:text-warning"
                  aria-hidden="true"
                />
                <span>{DEMO_MODE_NOTICE} Do not enter real personal or sensitive data.</span>
              </p>

              <Button variant="outline" onClick={handleSignOut} disabled={signingOutBusy}>
                {signingOutBusy ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut aria-hidden="true" />
                )}
                {signingOutBusy ? 'Signing out…' : 'Sign out of this demo session'}
              </Button>
            </div>
          </section>
        </div>

        <section className="rounded-xl border border-border bg-card" aria-label="Role and access">
          <div className="border-b border-border px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              Role &amp; access
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{roleDescription}</p>
          </div>
          <div className="space-y-5 px-5 py-4">
            <div>
              <h3 className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Role scope
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-foreground text-pretty">
                {definition?.scope}
              </p>
            </div>

            {navItems.length > 0 && (
              <div>
                <h3 className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                  Workspace pages
                </h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {navItems.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="inline-flex items-center rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Granted permissions · {permissions.length}
              </h3>
              <ul className="mt-2 space-y-1.5">
                {permissions.map((permission) => (
                  <li
                    key={permission}
                    className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"
                  >
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {PERMISSION_LABELS[permission]}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-border bg-card" aria-label="Switch demo account">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <h2 className="text-sm font-semibold text-foreground">Demo accounts</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Switch between the three demonstration roles. Each account uses the shared password{' '}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              {DEMO_PASSWORD}
            </code>
            .
          </p>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <DemoAccountSwitcher />
        </div>
      </section>
    </div>
  )
}
