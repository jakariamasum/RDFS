'use client'

import { useRouter } from 'next/navigation'
import { Bell, CheckCheck } from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useServiceQuery } from '@/hooks/use-service-query'
import { NOTIFICATION_CATEGORY_META, NOTIFICATION_CHANNEL_META } from '@/lib/constants/notifications'
import { getErrorMessage, notificationService } from '@/lib/services'
import { formatRelativeTime } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

export function NotificationsMenu() {
  const router = useRouter()
  const { actor } = useAuth()
  const {
    data: notifications = [],
    isLoading,
    mutate,
  } = useServiceQuery(actor ? ['notifications', actor.id] : null, () =>
    notificationService.listForUser(actor!.id, actor!),
  )

  const unread = notifications.filter((item) => !item.read).length

  async function handleNotificationClick(id: string, href: string | null, read: boolean) {
    if (!actor) return
    try {
      if (!read) {
        await notificationService.markRead(actor.id, id, actor)
        await mutate()
      }
      if (href) router.push(href)
    } catch (error) {
      toast.error('Could not open notification', { description: getErrorMessage(error) })
    }
  }

  async function handleMarkAllRead() {
    if (!actor) return
    try {
      await notificationService.markAllRead(actor.id, actor)
      await mutate()
    } catch (error) {
      toast.error('Could not update notifications', { description: getErrorMessage(error) })
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        className="relative inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Bell className="size-4" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
          <div className="flex items-baseline gap-2">
            <p className="text-sm font-semibold text-foreground">Notifications</p>
            <span className="text-[11px] text-muted-foreground">
              {unread > 0 ? `${unread} unread` : 'All read'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unread === 0}
            className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-primary transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
          >
            <CheckCheck className="size-3.5" aria-hidden="true" />
            Mark all read
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-1">
          {isLoading ? (
            <div className="space-y-3 p-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="space-y-1.5">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-full" />
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              You&apos;re all caught up.
            </p>
          ) : (
            notifications.slice(0, 8).map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                onClick={() =>
                  handleNotificationClick(
                    notification.id,
                    notification.href ?? notification.related?.href ?? null,
                    notification.read,
                  )
                }
                className="items-start gap-2.5 px-2.5 py-2.5 whitespace-normal"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 size-2 shrink-0 rounded-full',
                    notification.read ? 'bg-border' : 'bg-primary',
                  )}
                />
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                      {NOTIFICATION_CATEGORY_META[notification.category].label}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {formatRelativeTime(notification.createdAt)}
                    </span>
                  </span>
                  <span className="block text-[13px] leading-snug font-medium text-foreground">
                    {notification.title}
                  </span>
                  <span className="block text-xs leading-relaxed text-muted-foreground">
                    {notification.message}
                  </span>
                  {notification.channels.some((channel) => channel !== 'IN_APP') && (
                    <span className="block text-[10px] text-muted-foreground">
                      {notification.channels
                        .filter((channel) => channel !== 'IN_APP')
                        .map((channel) => `${NOTIFICATION_CHANNEL_META[channel].label} (simulated)`)
                        .join(' · ')}
                    </span>
                  )}
                </span>
              </DropdownMenuItem>
            ))
          )}
        </div>
        <div className="border-t border-border p-1">
          <DropdownMenuItem
            onClick={() => router.push('/notifications')}
            className="justify-center text-xs font-medium text-primary"
          >
            View all notifications
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
