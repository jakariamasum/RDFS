'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { History, LayoutDashboard, ListChecks, Scale, UserCheck } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { hasPermission, type Permission } from '@/lib/constants/permissions'
import { cn } from '@/lib/utils'

const LINKS: Array<{
  href: string
  label: string
  icon: typeof LayoutDashboard
  permission: Permission
}> = [
  { href: '/verification', label: 'Verification dashboard', icon: LayoutDashboard, permission: 'verification.view' },
  { href: '/verification/assignments', label: 'Assignments', icon: UserCheck, permission: 'verification.manage' },
  { href: '/verification/queue', label: 'Verification queue', icon: ListChecks, permission: 'verification.view' },
  { href: '/eligibility', label: 'Eligibility', icon: Scale, permission: 'eligibility.view' },
  { href: '/eligibility/history', label: 'Assessment history', icon: History, permission: 'eligibility.view' },
]

function isLinkActive(pathname: string, href: string): boolean {
  if (href === '/verification') {
    if (pathname === '/verification') return true
    if (!pathname.startsWith('/verification/')) return false
    const next = pathname.split('/')[2]
    return next !== 'assignments' && next !== 'queue'
  }
  if (href === '/eligibility') {
    if (pathname === '/eligibility') return true
    if (!pathname.startsWith('/eligibility/')) return false
    return pathname.split('/')[2] !== 'history'
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Section switcher shared by the verification and eligibility workspaces. */
export function VerificationSubnav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const links = LINKS.filter((link) => user && hasPermission(user.role, link.permission))

  if (links.length === 0) return null

  return (
    <nav
      aria-label="Verification and eligibility sections"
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
