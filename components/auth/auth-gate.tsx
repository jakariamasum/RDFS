'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { AppLoader } from '@/components/shared/app-loader'
import { authorizeRoute } from '@/lib/services'

/**
 * Route-level guard for the authenticated workspace.
 *
 * Unauthenticated visitors are sent to sign in with a `next` target; signed-in
 * users without the route permission are sent to the access-denied page. The
 * decision comes from the shared application-layer `authorizeRoute` helper —
 * the same central policy every service method enforces.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const currentPath = pathname || '/'
  const authorization = authorizeRoute(user, currentPath)

  useEffect(() => {
    if (status === 'loading') return
    if (status !== 'authenticated' || !user) {
      router.replace(`/login?next=${encodeURIComponent(currentPath)}`)
      return
    }
    if (!authorization.allowed) {
      router.replace(`/access-denied?from=${encodeURIComponent(currentPath)}`)
    }
  }, [status, user, currentPath, authorization.allowed, router])

  if (status === 'loading') return <AppLoader label="Checking your demo session…" />
  if (status !== 'authenticated' || !user) return <AppLoader label="Redirecting to sign in…" />
  if (!authorization.allowed) return <AppLoader label="Checking permissions…" />

  return <>{children}</>
}
