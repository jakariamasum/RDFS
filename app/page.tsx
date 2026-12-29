'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { AppLoader } from '@/components/shared/app-loader'
import { getLandingRoute } from '@/lib/constants/permissions'

export default function HomePage() {
  const { user, status } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (status === 'loading') return
    if (status === 'authenticated' && user) {
      router.replace(getLandingRoute(user.role))
    } else {
      router.replace('/login')
    }
  }, [status, user, router])

  return <AppLoader label="Opening the workspace…" />
}
