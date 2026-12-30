'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowLeftRight, Boxes, LayoutDashboard, Package } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { hasPermission, type Permission } from '@/lib/constants/permissions'
import { cn } from '@/lib/utils'

const LINKS: Array<{
  href: string
  label: string
  icon: typeof LayoutDashboard
  permission: Permission
}> = [
  { href: '/inventory', label: 'Inventory overview', icon: LayoutDashboard, permission: 'inventory.view' },
  { href: '/inventory/items', label: 'Items', icon: Boxes, permission: 'inventory.view' },
  { href: '/inventory/transactions', label: 'Transactions', icon: ArrowLeftRight, permission: 'inventory.view' },
  { href: '/relief-packages', label: 'Relief packages', icon: Package, permission: 'packages.view' },
]

function isLinkActive(pathname: string, href: string): boolean {
  if (href === '/inventory') return pathname === '/inventory'
  if (href === '/inventory/items') {
    return pathname === '/inventory/items' || pathname.startsWith('/inventory/items/')
  }
  if (href === '/relief-packages') {
    return pathname === '/relief-packages' || pathname.startsWith('/relief-packages/')
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Section switcher shared by the inventory and relief package workspaces. */
export function InventorySubnav() {
  const pathname = usePathname()
  const { user } = useAuth()
  const links = LINKS.filter((link) => user && hasPermission(user.role, link.permission))

  if (links.length === 0) return null

  return (
    <nav
      aria-label="Inventory and relief package sections"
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
