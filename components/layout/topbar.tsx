'use client'

import { useState } from 'react'
import { Menu } from 'lucide-react'

import { Breadcrumbs } from '@/components/layout/breadcrumbs'
import { GlobalSearch } from '@/components/layout/global-search'
import { NotificationsMenu } from '@/components/layout/notifications-menu'
import { SidebarContent } from '@/components/layout/sidebar-content'
import { ThemeSwitcher } from '@/components/layout/theme-switcher'
import { UserMenu } from '@/components/layout/user-menu'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import type { User } from '@/lib/types'

interface TopbarProps {
  user: User
}

export function Topbar({ user }: TopbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="flex h-16 items-center gap-2 border-b border-border bg-card/90 px-3 backdrop-blur supports-backdrop-filter:bg-card/80 sm:gap-3 sm:px-6 lg:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 lg:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation menu"
      >
        <Menu aria-hidden="true" />
      </Button>

      <Breadcrumbs />

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <GlobalSearch />
        <ThemeSwitcher />
        <NotificationsMenu />
        <UserMenu user={user} />
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-72 max-w-[85vw] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Primary navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Navigate between workspace modules
          </SheetDescription>
          <SidebarContent user={user} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
    </header>
  )
}
