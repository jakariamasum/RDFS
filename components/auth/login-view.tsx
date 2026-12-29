'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { BrandLockup } from '@/components/layout/brand'
import { AppLoader } from '@/components/shared/app-loader'
import { DemoModePill } from '@/components/shared/demo-mode-indicator'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useServiceQuery } from '@/hooks/use-service-query'
import { APP_NAME, APP_ORGANIZATION, DEMO_MODE_NOTICE, DEMO_PASSWORD } from '@/lib/constants/app'
import { DEMO_ACCOUNT_BY_EMAIL } from '@/lib/constants/demo-accounts'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { canAccessRoute, getLandingRoute } from '@/lib/constants/permissions'
import { authService, getErrorMessage } from '@/lib/services'
import type { User } from '@/lib/types'
import { initials } from '@/lib/utils/format'
import { loginFormSchema, type LoginFormValues } from '@/lib/validations/auth'

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: 'Fraud alerts on every claim',
    description:
      'Duplicate NIDs, repeated claims and officer anomalies surface before aid leaves the warehouse.',
  },
  {
    icon: MapPin,
    title: 'Union-level coverage',
    description:
      'Every campaign and household is mapped from division down to ward and village.',
  },
  {
    icon: ClipboardCheck,
    title: 'Audited field verification',
    description:
      'Applications move through scheduled visits, verification scores and traceable decisions.',
  },
]

/** Returns the requested internal page when the role may open it, otherwise the role landing page. */
function resolveDestination(account: User, nextTarget: string | null): string {
  if (nextTarget && nextTarget.startsWith('/') && !nextTarget.startsWith('//')) {
    const path = nextTarget.split('?')[0].split('#')[0]
    if (path !== '/login' && path !== '/' && canAccessRoute(account.role, path)) {
      return nextTarget
    }
  }
  return getLandingRoute(account.role)
}

export function LoginView() {
  const { user, status, signIn } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextTarget = searchParams.get('next')
  const [formError, setFormError] = useState<string | null>(null)
  const [busyEmail, setBusyEmail] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const { data: accounts = [], isLoading: accountsLoading } = useServiceQuery('demo-accounts', () =>
    authService.listDemoAccounts(),
  )

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    if (status === 'authenticated' && user) {
      router.replace(resolveDestination(user, nextTarget))
    }
  }, [status, user, nextTarget, router])

  if (status === 'authenticated' && user) {
    return <AppLoader label="Redirecting to your workspace…" />
  }

  async function finishSignIn(signedIn: User) {
    toast.success(`Welcome back, ${signedIn.name.split(' ')[0]}`, {
      description: `Signed in as ${ROLE_LABELS[signedIn.role]} in demo mode.`,
    })
    router.replace(resolveDestination(signedIn, nextTarget))
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    try {
      const signedIn = await signIn(values.email, values.password)
      await finishSignIn(signedIn)
    } catch (error) {
      const message = getErrorMessage(error)
      setFormError(message)
      toast.error('Sign-in failed', { description: message })
    }
  })

  async function handleQuickSignIn(account: User) {
    setFormError(null)
    setBusyEmail(account.email)
    try {
      const signedIn = await signIn(account.email, DEMO_PASSWORD)
      await finishSignIn(signedIn)
    } catch (error) {
      const message = getErrorMessage(error)
      setFormError(message)
      toast.error('Sign-in failed', { description: message })
    } finally {
      setBusyEmail(null)
    }
  }

  const busy = isSubmitting || busyEmail !== null

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-sidebar px-10 py-10 text-sidebar-foreground lg:flex xl:px-14">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-primary" />

        <BrandLockup inverted className="max-w-sm" />

        <div className="max-w-lg space-y-8">
          <div className="space-y-3">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-sidebar-primary uppercase">
              {APP_ORGANIZATION}
            </p>
            <h1 className="text-3xl leading-tight font-semibold text-sidebar-accent-foreground text-balance xl:text-4xl">
              Relief reaches the right household. Every time.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-sidebar-foreground/70 text-pretty">
              One workspace for planning campaigns, verifying beneficiaries in the field and stopping
              fraudulent claims before aid is dispatched.
            </p>
          </div>

          <ul className="space-y-4">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex gap-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary/15 text-sidebar-primary">
                  <item.icon className="size-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-sidebar-accent-foreground">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block max-w-sm text-xs leading-relaxed text-sidebar-foreground/60">
                    {item.description}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-sidebar-border bg-sidebar-accent/60 px-3.5 py-3">
          <Info className="mt-0.5 size-4 shrink-0 text-sidebar-primary" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-sidebar-foreground/70">{DEMO_MODE_NOTICE}</p>
        </div>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BrandLockup className="lg:hidden" />
            <DemoModePill />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">Sign in to the workspace</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Use one of the three demo accounts below, or enter its credentials manually.{' '}
              {APP_NAME} is a demonstration build — sign-in is simulated and is not production
              authentication or security.
            </p>
          </div>

          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-xs leading-relaxed text-destructive"
              >
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="name@reliefcare.demo"
                aria-invalid={Boolean(errors.email) || undefined}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                {...register('email')}
              />
              {errors.email && (
                <p id="login-email-error" className="text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter the demo password"
                  className="pr-10"
                  aria-invalid={Boolean(errors.password) || undefined}
                  aria-describedby={errors.password ? 'login-password-error' : undefined}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p id="login-password-error" className="text-xs text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Demo account selector
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground">
              One click signs you in as that role. Shared demo password:{' '}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                {DEMO_PASSWORD}
              </code>
              . These credentials are for demonstration only.
            </p>

            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {accountsLoading
                ? Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5">
                      <Skeleton className="size-8 rounded-md" />
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-32" />
                        <Skeleton className="h-3 w-44" />
                        <Skeleton className="h-3 w-52 max-w-full" />
                      </div>
                    </div>
                  ))
                : accounts.map((account) => {
                    const definition = DEMO_ACCOUNT_BY_EMAIL[account.email]
                    return (
                      <button
                        key={account.id}
                        type="button"
                        onClick={() => handleQuickSignIn(account)}
                        disabled={busy}
                        aria-label={`Sign in as ${account.name}, ${ROLE_LABELS[account.role]}`}
                        className="flex w-full items-start gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60"
                      >
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-navy/10 text-[11px] font-semibold text-navy dark:bg-foreground/10 dark:text-foreground">
                          {initials(account.name)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">
                            {account.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {account.email}
                          </span>
                          {definition && (
                            <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                              {definition.summary}
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 self-center">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            {ROLE_LABELS[account.role]}
                          </span>
                          {busyEmail === account.email ? (
                            <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                          ) : (
                            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    )
                  })}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
