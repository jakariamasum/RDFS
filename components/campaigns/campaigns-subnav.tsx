'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutGrid, List, Plus } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { hasPermission } from '@/lib/constants/permissions'
import { cn } from '@/lib/utils'

const LINKS = [
  { href: '/campaigns', label: 'Overview', icon: LayoutGrid },
  { href: '/campaigns/list', label: 'All campaigns', icon: List },
] as const

export function CampaignsSubnav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const canManage = Boolean(user && hasPermission(user.role, 'campaigns.manage'))

  const isDetailRoute =
    pathname.startsWith('/campaigns/') &&
    pathname !== '/campaigns/new' &&
    pathname !== '/campaigns/list'

  return (
    <nav
      aria-label="Campaign sections"
      className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1.5"
    >
      {LINKS.map((link) => {
        const Icon = link.icon
        const active =
          link.href === '/campaigns'
            ? pathname === '/campaigns'
            : pathname === '/campaigns/list' || isDetailRoute
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              active
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {link.label}
          </Link>
        )
      })}
      {canManage && (
        <Link
          href="/campaigns/new"
          aria-current={pathname === '/campaigns/new' ? 'page' : undefined}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
            pathname === '/campaigns/new'
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          New campaign
        </Link>
      )}
    </nav>
  )
}
