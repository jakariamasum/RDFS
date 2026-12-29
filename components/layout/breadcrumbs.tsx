'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRight, House } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { getRouteInfo } from '@/lib/constants/navigation'
import { getLandingRoute } from '@/lib/constants/permissions'

export function Breadcrumbs() {
  const pathname = usePathname()
  const { user } = useAuth()
  const info = getRouteInfo(pathname)
  const homeHref = user ? getLandingRoute(user.role) : '/login'

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-1.5">
        <li className="flex shrink-0 items-center">
          <Link
            href={homeHref}
            aria-label="Home"
            className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <House className="size-4" aria-hidden="true" />
          </Link>
        </li>
        {info.group && (
          <>
            <li aria-hidden="true" className="hidden text-muted-foreground/45 sm:block">
              <ChevronRight className="size-3.5" />
            </li>
            <li className="hidden shrink-0 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase sm:block">
              {info.group}
            </li>
          </>
        )}
        <li aria-hidden="true" className="text-muted-foreground/45">
          <ChevronRight className="size-3.5" />
        </li>
        <li className="min-w-0">
          <span
            aria-current="page"
            className="block truncate text-sm font-semibold text-foreground"
          >
            {info.label}
          </span>
        </li>
      </ol>
    </nav>
  )
}
