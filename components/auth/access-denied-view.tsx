'use client'

import { ArrowLeft, ShieldX, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useAuth } from '@/components/auth/auth-provider'
import { DemoAccountSwitcher } from '@/components/auth/demo-account-switcher'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { buttonVariants } from '@/components/ui/button'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { getRouteInfo, getNavItemsForRole } from '@/lib/constants/navigation'
import {
  PERMISSION_LABELS,
  ROLE_DESCRIPTIONS,
  getLandingRoute,
} from '@/lib/constants/permissions'
import { authorizeRoute } from '@/lib/services'

export function AccessDeniedView() {
  const { user } = useAuth()
  const searchParams = useSearchParams()
  const fromParam = searchParams.get('from') ?? ''
  const requestedPath = fromParam.startsWith('/') && !fromParam.startsWith('//') ? fromParam : ''

  if (!user) return null

  const landing = getLandingRoute(user.role)
  const routeInfo = requestedPath ? getRouteInfo(requestedPath) : null
  const authorization = requestedPath ? authorizeRoute(user, requestedPath) : null
  const requiredLabels = authorization?.requiredPermissions.map(
    (permission) => PERMISSION_LABELS[permission],
  )
  const navItems = getNavItemsForRole(user.role)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border bg-muted/40 px-6 py-6 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-destructive/25 bg-destructive/10 text-destructive">
                <ShieldX className="size-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1.5">
                <p className="text-[11px] font-semibold tracking-[0.16em] text-destructive uppercase">
                  Access denied
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance">
                  This page is outside your demo role
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-muted-foreground text-pretty">
                  {routeInfo
                    ? `You are signed in as ${ROLE_LABELS[user.role]}, which cannot open ${routeInfo.label}. ${ROLE_DESCRIPTIONS[user.role]}`
                    : `Your current demo role (${ROLE_LABELS[user.role]}) cannot open the page you requested. ${ROLE_DESCRIPTIONS[user.role]}`}
                </p>
              </div>
            </div>
            <DemoModePill className="self-start" />
          </div>
        </div>

        <div className="space-y-6 px-6 py-6 sm:px-8">
          <dl className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-background/60 p-3.5">
              <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Signed in as
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-foreground">{user.name}</dd>
              <dd className="mt-0.5 text-xs text-muted-foreground">{ROLE_LABELS[user.role]}</dd>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-3.5">
              <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Requested page
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-foreground">
                {routeInfo?.label ?? 'Unknown page'}
              </dd>
              {requestedPath && (
                <dd className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                  {requestedPath}
                </dd>
              )}
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-3.5">
              <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Permission required
              </dt>
              <dd className="mt-1.5 text-sm leading-snug font-medium text-foreground">
                {requiredLabels && requiredLabels.length > 0 ? requiredLabels.join(' or ') : 'Restricted area'}
              </dd>
              <dd className="mt-0.5 text-xs text-muted-foreground">
                Not granted to {ROLE_LABELS[user.role]}
              </dd>
            </div>
          </dl>

          <p className="rounded-lg border border-border bg-muted/30 px-4 py-3.5 text-xs leading-relaxed text-muted-foreground">
            Permissions are enforced in the shared demo application layer: the workspace route guard,
            navigation and every service call read the same central role policy. Hiding sidebar links
            alone is not the enforcement point. This is still a simulation — not production
            authentication or security.
          </p>

          {navItems.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">Pages your role can open</h2>
              <ul className="flex flex-wrap gap-2">
                {navItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        {item.label}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Link href={landing} className={buttonVariants({ size: 'lg' })}>
              <ArrowLeft aria-hidden="true" />
              Back to my workspace
            </Link>
            <Link
              href="/profile"
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
            >
              <UserRound aria-hidden="true" />
              View my profile
            </Link>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-6 py-4 sm:px-8">
          <h2 className="text-sm font-semibold text-foreground">
            Continue with another demo account
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Switch roles to see how the same page changes for each demonstration account.
          </p>
        </div>
        <div className="px-6 py-5 sm:px-8">
          <DemoAccountSwitcher />
        </div>
      </section>
    </div>
  )
}
