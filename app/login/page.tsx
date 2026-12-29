import type { Metadata } from 'next'
import { Suspense } from 'react'

import { LoginView } from '@/components/auth/login-view'
import { AppLoader } from '@/components/shared/app-loader'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to the ReliefCare demo workspace with a demonstration account.',
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AppLoader label="Preparing demo sign in…" />}>
      <LoginView />
    </Suspense>
  )
}
