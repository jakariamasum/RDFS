import { cookies } from 'next/headers'

import { AuthGate } from '@/components/auth/auth-gate'
import { AppShell } from '@/components/layout/app-shell'
import { SIDEBAR_COOKIE } from '@/lib/constants/app'

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const defaultCollapsed = cookieStore.get(SIDEBAR_COOKIE)?.value === 'collapsed'

  return (
    <AuthGate>
      <AppShell defaultCollapsed={defaultCollapsed}>{children}</AppShell>
    </AuthGate>
  )
}
