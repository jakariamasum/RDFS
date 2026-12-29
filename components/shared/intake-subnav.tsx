'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FilePlus2, FileText, FolderOpen, Plus, Users } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { hasPermission } from '@/lib/constants/permissions'
import { cn } from '@/lib/utils'

const LINKS = [
  { href: '/beneficiaries', label: 'Beneficiaries', icon: Users },
  { href: '/applications', label: 'Applications', icon: FileText },
  { href: '/documents', label: 'Documents', icon: FolderOpen },
] as const

/** Shared section switcher for the beneficiary intake workspace. */
export function IntakeSubnav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const canRegisterBeneficiary = Boolean(user && hasPermission(user.role, 'beneficiaries.manage'))
  const canCreateApplication = Boolean(user && hasPermission(user.role, 'applications.manage'))

  return (
    <nav
      aria-label="Beneficiary intake sections"
      className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1.5"
    >
      {LINKS.map((link) => {
        const Icon = link.icon
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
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
      <span className="ml-auto flex flex-wrap items-center gap-1">
        {canRegisterBeneficiary && (
          <Link
            href="/beneficiaries/new"
            aria-current={pathname === '/beneficiaries/new' ? 'page' : undefined}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              pathname === '/beneficiaries/new'
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Register beneficiary
          </Link>
        )}
        {canCreateApplication && (
          <Link
            href="/applications/new"
            aria-current={pathname === '/applications/new' ? 'page' : undefined}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              pathname === '/applications/new'
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <FilePlus2 className="size-3.5" aria-hidden="true" />
            New application
          </Link>
        )}
      </span>
    </nav>
  )
}
