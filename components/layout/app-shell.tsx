'use client'

import { useState } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { SidebarContent } from '@/components/layout/sidebar-content'
import { Topbar } from '@/components/layout/topbar'
import { AppLoader } from '@/components/shared/app-loader'
import { DemoModeBar } from '@/components/shared/demo-mode-indicator'
import { SIDEBAR_COOKIE } from '@/lib/constants/app'
import { cn } from '@/lib/utils'

interface AppShellProps {
  children: React.ReactNode
  defaultCollapsed?: boolean
}

function persistCollapsed(collapsed: boolean) {
  document.cookie = `${SIDEBAR_COOKIE}=${collapsed ? 'collapsed' : 'expanded'};path=/;max-age=31536000;samesite=lax`
}

export function AppShell({ children, defaultCollapsed = false }: AppShellProps) {
  const { user, status } = useAuth()
  const [collapsed, setCollapsed] = useState(defaultCollapsed)

  if (status !== 'authenticated' || !user) {
    return <AppLoader label="Loading your workspace…" />
  }

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current
      persistCollapsed(next)
      return next
    })
  }

  return (
    <div className="min-h-svh bg-background print:min-h-0 print:bg-transparent">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground print:hidden"
      >
        Skip to main content
      </a>

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col bg-sidebar transition-[width] duration-200 ease-out lg:flex print:hidden',
          collapsed ? 'w-[4.75rem]' : 'w-[17rem]',
        )}
      >
        <SidebarContent user={user} collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </aside>

      <div
        className={cn(
          'flex min-h-svh flex-col transition-[padding] duration-200 ease-out',
          collapsed ? 'lg:pl-[4.75rem]' : 'lg:pl-[17rem]',
        )}
      >
        <div className="sticky top-0 z-20 print:hidden">
          <DemoModeBar />
          <Topbar user={user} />
        </div>
        <main id="main-content" className="flex-1" tabIndex={-1}>
          <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
