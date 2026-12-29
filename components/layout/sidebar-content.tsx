'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Building2, PanelLeftClose, PanelLeftOpen } from 'lucide-react'

import { BrandLockup, BrandMark } from '@/components/layout/brand'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { APP_ORGANIZATION } from '@/lib/constants/app'
import { getNavGroupsForRole } from '@/lib/constants/navigation'
import type { User } from '@/lib/types'
import { cn } from '@/lib/utils'

interface SidebarContentProps {
  user: User
  collapsed?: boolean
  onToggleCollapse?: () => void
  onNavigate?: () => void
}

export function SidebarContent({
  user,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: SidebarContentProps) {
  const pathname = usePathname()
  const groups = getNavGroupsForRole(user.role)

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex items-center gap-2 px-4 py-4', collapsed && 'flex-col gap-2.5 px-2')}>
        {collapsed ? (
          <BrandMark className="size-10" />
        ) : (
          <BrandLockup inverted subtitle="short" className="min-w-0 flex-1" />
        )}
        {onToggleCollapse && (
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/60 transition-colors outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-sidebar-ring/60"
                />
              }
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="size-4" aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent side="right">
              {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className={cn('h-px shrink-0 bg-sidebar-border', collapsed ? 'mx-3' : 'mx-4')} />

      <nav className="flex-1 overflow-x-hidden overflow-y-auto py-4" aria-label="Primary">
        {groups.map((group, groupIndex) => (
          <div key={group.id} className={cn(groupIndex > 0 && (collapsed ? 'mt-2' : 'mt-5'))}>
            {collapsed ? (
              groupIndex > 0 && (
                <div aria-hidden="true" className="mx-3 mb-2 h-px bg-sidebar-border" />
              )
            ) : (
              <p className="px-5 pb-1.5 text-[10.5px] font-semibold tracking-[0.14em] text-sidebar-foreground/45 uppercase">
                {group.label}
              </p>
            )}
            <ul
              className={cn(
                'space-y-0.5',
                collapsed ? 'flex flex-col items-center px-2' : 'px-3',
              )}
            >
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
                const Icon = item.icon
                const link = (
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={cn(
                      'group relative flex items-center rounded-lg text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/60',
                      collapsed ? 'size-10 justify-center' : 'gap-3 px-3 py-2',
                      active
                        ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                        : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-sidebar-primary"
                      />
                    )}
                    <Icon
                      aria-hidden="true"
                      className={cn(
                        'size-[18px] shrink-0',
                        active
                          ? 'text-sidebar-primary'
                          : 'text-sidebar-foreground/50 group-hover:text-sidebar-foreground/85',
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                )

                return (
                  <li key={item.href}>
                    {collapsed ? (
                      <Tooltip>
                        <TooltipTrigger render={link} />
                        <TooltipContent side="right">{item.label}</TooltipContent>
                      </Tooltip>
                    ) : (
                      link
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-sidebar-border">
        {collapsed ? (
          <div className="flex justify-center px-2 py-4">
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    tabIndex={0}
                    role="img"
                    aria-label={APP_ORGANIZATION}
                    className="flex size-10 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-foreground/70 outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/60"
                  />
                }
              >
                <Building2 className="size-4" aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent side="right">{APP_ORGANIZATION}</TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <div className="px-5 py-4">
            <p className="text-xs font-medium text-sidebar-foreground/85">{APP_ORGANIZATION}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-sidebar-foreground/50">
              Demo dataset stored in this browser only.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
