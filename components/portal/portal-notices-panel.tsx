'use client'

import { useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { toast } from 'sonner'

import { SectionPanel } from '@/components/shared/section-panel'
import { Button } from '@/components/ui/button'
import { getErrorMessage, portalService, type Actor } from '@/lib/services'
import { NOTIFICATION_CATEGORY_META, NOTIFICATION_CHANNEL_META } from '@/lib/constants/notifications'
import type { Notification } from '@/lib/types'
import { formatRelativeTime } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

interface PortalNoticesPanelProps {
  actor: Actor
  notifications: Notification[]
  onChanged: () => Promise<unknown>
}

export function PortalNoticesPanel({ actor, notifications, onChanged }: PortalNoticesPanelProps) {
  const [markingAll, setMarkingAll] = useState(false)
  const hasUnread = notifications.some((notification) => !notification.read)

  async function handleMarkRead(id: string) {
    try {
      await portalService.markNotificationRead(actor, id)
      await onChanged()
    } catch (readError) {
      toast.error('Could not update notice', { description: getErrorMessage(readError) })
    }
  }

  async function handleMarkAllRead() {
    setMarkingAll(true)
    try {
      await portalService.markAllRead(actor)
      await onChanged()
    } catch (readError) {
      toast.error('Could not update notices', { description: getErrorMessage(readError) })
    } finally {
      setMarkingAll(false)
    }
  }

  return (
    <SectionPanel
      id="notices"
      title="Notices"
      description="Updates about your applications, verification and deliveries."
      action={
        hasUnread ? (
          <Button variant="ghost" size="sm" onClick={handleMarkAllRead} disabled={markingAll}>
            <CheckCheck aria-hidden="true" />
            Mark all read
          </Button>
        ) : undefined
      }
      className="h-full"
    >
      {notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Bell className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No notices yet</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            Updates about your applications and deliveries will appear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {notifications.map((notification) => (
            <li key={notification.id}>
              <button
                type="button"
                onClick={() => !notification.read && handleMarkRead(notification.id)}
                disabled={notification.read}
                className={cn(
                  'w-full rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  notification.read
                    ? 'cursor-default border-transparent bg-transparent'
                    : 'border-primary/20 bg-accent/50 hover:bg-accent',
                )}
              >
                <span className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-1.5 size-2 shrink-0 rounded-full',
                      notification.read ? 'bg-border' : 'bg-primary',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                      {NOTIFICATION_CATEGORY_META[notification.category].label}
                    </span>
                    <span
                      className={cn(
                        'block text-sm leading-snug text-foreground',
                        notification.read ? 'font-normal' : 'font-medium',
                      )}
                    >
                      {notification.title}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      {notification.message}
                    </span>
                    <span className="mt-1 block text-[11px] text-muted-foreground">
                      {formatRelativeTime(notification.createdAt)}
                      {notification.read ? '' : ' · Select to mark as read'}
                    </span>
                    {notification.channels.some((channel) => channel !== 'IN_APP') && (
                      <span className="mt-0.5 block text-[10px] text-muted-foreground">
                        {notification.channels
                          .filter((channel) => channel !== 'IN_APP')
                          .map((channel) => `${NOTIFICATION_CHANNEL_META[channel].label} (simulated)`)
                          .join(' · ')}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </SectionPanel>
  )
}
