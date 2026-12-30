'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, ShieldAlert, SlidersHorizontal, type LucideIcon } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { hasPermission, type Permission } from '@/lib/constants/permissions'
import { cn } from '@/lib/utils'

const LINKS: Array<{
  href: string
  label: string
  icon: LucideIcon
  permission: Permission
}> = [
  {
    href: '/fraud-monitoring',
    label: 'Overview',
    icon: LayoutDashboard,
    permission: 'fraud.view',
  },
  {
    href: '/fraud-monitoring/alerts',
    label: 'Alerts',
    icon: ShieldAlert,
    permission: 'fraud.view',
  },
  {
    href: '/fraud-monitoring/rules',
    label: 'Rule engine',
    icon: SlidersHorizontal,
    permission: 'fraud.view',
  },
]

function isActive(pathname: string, href: string): boolean {
  if (href === '/fraud-monitoring') return pathname === '/fraud-monitoring'
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Section switcher shared by every fraud monitoring screen. */
export function FraudSubnav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const links = LINKS.filter((link) => user && hasPermission(user.role, link.permission))

  if (links.length === 0) return null

  return (
    <nav
      aria-label="Fraud monitoring sections"
      className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1.5"
    >
      {links.map((link) => {
        const Icon = link.icon
        const active = isActive(pathname, link.href)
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
