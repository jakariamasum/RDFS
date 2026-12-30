'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSWRConfig } from 'swr'

import { DEMO_PASSWORD } from '@/lib/constants/app'
import { authService, demoService } from '@/lib/services'
import type { Actor } from '@/lib/services'
import type { User } from '@/lib/types'

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'
type StoredSession = NonNullable<ReturnType<typeof authService.readDemoSession>>

interface AuthContextValue {
  user: User | null
  actor: Actor | null
  status: AuthStatus
  session: StoredSession | null
  signIn: (email: string, password: string) => Promise<User>
  signOut: () => Promise<void>
  switchDemoAccount: (email: string) => Promise<User>
  resetDemoData: (mode?: 'all' | 'seed') => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * Demo session provider.
 *
 * Keeps the simulated session in browser storage and exposes the current user
 * as both `user` and the service-layer `actor`. This is a demonstration only —
 * there is no server session, token or production security here.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { mutate: globalMutate } = useSWRConfig()
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<ReturnType<typeof authService.readDemoSession>>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  const clearQueryCache = useCallback(async () => {
    await globalMutate(() => true, undefined, { revalidate: false })
  }, [globalMutate])

  useEffect(() => {
    let cancelled = false
    const stored = authService.readDemoSession()
    if (!stored) {
      setStatus('unauthenticated')
      return
    }
    setSession(stored)
    authService
      .getUser(stored.userId)
      .then((found) => {
        if (cancelled) return
        if (found) {
          setUser(found)
          setStatus('authenticated')
        } else {
          authService.clearDemoSession()
          setSession(null)
          setStatus('unauthenticated')
        }
      })
      .catch(() => {
        if (!cancelled) {
          authService.clearDemoSession()
          setSession(null)
          setStatus('unauthenticated')
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const authenticated = await authService.signIn(email, password)
      const nextSession: StoredSession = {
        userId: authenticated.id,
        signedInAt: new Date().toISOString(),
      }
      authService.writeDemoSession(nextSession)
      await clearQueryCache()
      setSession(nextSession)
      setUser(authenticated)
      setStatus('authenticated')
      return authenticated
    },
    [clearQueryCache],
  )

  const signOut = useCallback(async () => {
    if (user) {
      await authService.signOut(user).catch(() => undefined)
    }
    authService.clearDemoSession()
    await clearQueryCache()
    setSession(null)
    setUser(null)
    setStatus('unauthenticated')
  }, [user, clearQueryCache])

  const switchDemoAccount = useCallback(
    async (email: string) => {
      if (user) {
        await authService.signOut(user).catch(() => undefined)
      }
      try {
        // Keep the previous session active until the next account is ready, so the
        // route guard never sees a transient signed-out state during a role switch.
        const nextUser = await authService.signIn(email, DEMO_PASSWORD)
        const nextSession: StoredSession = {
          userId: nextUser.id,
          signedInAt: new Date().toISOString(),
        }
        authService.writeDemoSession(nextSession)
        await clearQueryCache()
        setSession(nextSession)
        setUser(nextUser)
        setStatus('authenticated')
        return nextUser
      } catch (error) {
        authService.clearDemoSession()
        setSession(null)
        setUser(null)
        setStatus('unauthenticated')
        await clearQueryCache()
        throw error
      }
    },
    [user, clearQueryCache],
  )

  const resetDemoData = useCallback(async (mode: 'all' | 'seed' = 'all') => {
    if (!user) return
    const actor = { id: user.id, name: user.name, role: user.role }
    if (mode === 'seed') {
      await demoService.restoreSeedData(actor)
    } else {
      await demoService.resetDemoData(actor)
    }
    // The reset clears browser storage (including the session); re-establish the session for the same demo account.
    const refreshed = await authService.signIn(user.email, DEMO_PASSWORD)
    const nextSession: StoredSession = {
      userId: refreshed.id,
      signedInAt: new Date().toISOString(),
    }
    authService.writeDemoSession(nextSession)
    await clearQueryCache()
    setSession(nextSession)
    setUser(refreshed)
    setStatus('authenticated')
  }, [user, clearQueryCache])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      actor: user ? { id: user.id, name: user.name, role: user.role } : null,
      status,
      session,
      signIn,
      signOut,
      switchDemoAccount,
      resetDemoData,
    }),
    [user, status, session, signIn, signOut, switchDemoAccount, resetDemoData],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
