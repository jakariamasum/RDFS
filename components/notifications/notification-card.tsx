'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  Bell,
  FileText,
  Megaphone,
  MessageSquareWarning,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Truck,
  type LucideIcon,
} from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_CATEGORY_TAG,
  NOTIFICATION_CHANNEL_META,
} from '@/lib/constants/notifications'
import type { Tone } from '@/lib/constants/labels'
import type { Notification, NotificationCategory } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDateTime, formatRelativeTime } from '@/lib/utils/format'

export const NOTIFICATION_CATEGORY_ICONS: Record<NotificationCategory, LucideIcon> = {
  APPLICATION_UPDATE: FileText,
  VERIFICATION_UPDATE: ShieldCheck,
  ELIGIBILITY_DECISION: Scale,
  DISTRIBUTION_UPDATE: Truck,
  COMPLAINT_UPDATE: MessageSquareWarning,
  CAMPAIGN_ANNOUNCEMENT: Megaphone,
  SYSTEM: Bell,
  FRAUD_INVESTIGATION_ASSIGNMENT: ShieldAlert,
}

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/15 text-warning-foreground dark:text-warning',
  danger: 'bg-destructive/10 text-destructive',
  info: 'bg-info/10 text-info',
  navy: 'bg-navy/10 text-navy dark:bg-foreground/10 dark:text-foreground',
  neutral: 'bg-muted text-muted-foreground',
}

interface NotificationCardProps {
  notification: Notification
  busy: boolean
  onMarkRead: (notification: Notification) => void
}

export function NotificationCard({ notification, busy, onMarkRead }: NotificationCardProps) {
  const meta = NOTIFICATION_CATEGORY_META[notification.category]
  const Icon = NOTIFICATION_CATEGORY_ICONS[notification.category]
  const related = notification.related
  const href = related?.href ?? notification.href

  return (
    <article
      className={cn(
        'rounded-xl border p-4 transition-colors',
        notification.read
          ? 'border-border bg-card'
          : 'border-primary/25 bg-accent/40',
      )}
      aria-label={`${notification.read ? 'Read' : 'Unread'} ${meta.label}: ${notification.title}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg',
            TONE_CLASSES[meta.tone],
          )}
        >
          <Icon className="size-4" />
        </span>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-start gap-2 text-sm leading-snug text-foreground">
                {!notification.read && (
                  <span
                    aria-hidden="true"
                    className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                  />
                )}
                <span className={cn('text-pretty', notification.read ? 'font-normal' : 'font-semibold')}>
                  {notification.title}
                </span>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground/80">{meta.label}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
                  {formatRelativeTime(notification.createdAt)}
                </time>
                <span aria-hidden="true">·</span>
                <span>{formatDateTime(notification.createdAt)}</span>
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {!notification.read && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onMarkRead(notification)}
                  disabled={busy}
                >
                  {busy ? 'Marking…' : 'Mark as read'}
                </Button>
              )}
              {href && (
                <Link
                  href={href}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
                  aria-label={`Open related record for ${notification.title}`}
                >
                  Open
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
            {notification.message}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {notification.channels.map((channel) => {
              const channelMeta = NOTIFICATION_CHANNEL_META[channel]
              return (
                <StatusBadge
                  key={channel}
                  label={channelMeta.simulated ? `${channelMeta.label} · simulated` : channelMeta.label}
                  tone={channelMeta.simulated ? 'neutral' : 'navy'}
                  withDot={false}
                  className="text-[10px]"
                />
              )
            })}
            {related && (
              <span className="text-[11px] text-muted-foreground">
                Related: {NOTIFICATION_CATEGORY_TAG[related.type]} · {related.label}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
