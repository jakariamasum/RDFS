'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ChartColumn,
  History,
  LayoutDashboard,
  PlusCircle,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { hasPermission, type Permission } from '@/lib/constants/permissions'
import { cn } from '@/lib/utils'

const LINKS: Array<{
  href: string
  label: string
  icon: LucideIcon
  permission: Permission
}> = [
  { href: '/distribution', label: 'Overview', icon: LayoutDashboard, permission: 'distribution.view' },
  {
    href: '/distribution/eligible',
    label: 'Eligible households',
    icon: Users,
    permission: 'distribution.view',
  },
  {
    href: '/distribution/new',
    label: 'New distribution',
    icon: PlusCircle,
    permission: 'distribution.manage',
  },
  { href: '/distribution/history', label: 'History', icon: History, permission: 'distribution.view' },
  { href: '/distribution/reports', label: 'Reports', icon: ChartColumn, permission: 'distribution.view' },
]

const RECORD_LINKS = ['/distribution/eligible', '/distribution/new', '/distribution/history', '/distribution/reports']

function isLinkActive(pathname: string, href: string): boolean {
  if (href === '/distribution') return pathname === '/distribution'
  if (href === '/distribution/history') {
    if (pathname === '/distribution/history' || pathname.startsWith('/distribution/history/')) return true
    if (!pathname.startsWith('/distribution/')) return false
    const rest = pathname.slice('/distribution/'.length)
    return rest.length > 0 && !RECORD_LINKS.some((link) => pathname === link || pathname.startsWith(`${link}/`))
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Section switcher shared by every distribution management screen. */
export function DistributionSubnav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const links = LINKS.filter((link) => user && hasPermission(user.role, link.permission))

  if (links.length === 0) return null

  return (
    <nav
      aria-label="Distribution sections"
      className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1.5"
    >
      {links.map((link) => {
        const Icon = link.icon
        const active = isLinkActive(pathname, link.href)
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
    </nav>
  )
}
