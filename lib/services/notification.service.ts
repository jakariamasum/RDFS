import {
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_CATEGORY_ORDER,
  defaultNotificationPreference,
  notificationChannelsFor,
} from '@/lib/constants/notifications'
import { repositories } from '@/lib/repositories'
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_EXTERNAL_CHANNELS,
  type Notification,
  type NotificationCenterData,
  type NotificationCategory,
  type NotificationExternalChannel,
  type NotificationPreference,
  type NotificationPreferenceInput,
  type NotificationQuery,
  type NotificationRelatedRecord,
  type NotificationSeverity,
  type UUID,
} from '@/lib/types'
import type { Actor } from './audit.service'
import { requirePermission, requireSelf } from './authorization'
import { ServiceError } from './errors'

const DEFAULT_SEVERITY: Record<NotificationCategory, NotificationSeverity> = {
  APPLICATION_UPDATE: 'INFO',
  VERIFICATION_UPDATE: 'INFO',
  ELIGIBILITY_DECISION: 'SUCCESS',
  DISTRIBUTION_UPDATE: 'INFO',
  COMPLAINT_UPDATE: 'INFO',
  CAMPAIGN_ANNOUNCEMENT: 'INFO',
  SYSTEM: 'INFO',
  FRAUD_INVESTIGATION_ASSIGNMENT: 'WARNING',
}

export interface NotificationDispatchInput {
  userId: UUID
  category: NotificationCategory
  title: string
  message: string
  severity?: NotificationSeverity
  href?: string | null
  related?: NotificationRelatedRecord | null
  source: string
}

export interface NotificationDispatchResult {
  delivered: boolean
  notification: Notification | null
}

async function loadOrCreatePreference(userId: UUID): Promise<NotificationPreference> {
  const existing = await repositories.notificationPreferences.findByUser(userId)
  if (existing) return existing
  return repositories.notificationPreferences.upsert(userId, {
    ...defaultNotificationPreference(),
    updatedAt: new Date().toISOString(),
  })
}

/**
 * Mock notification generation used by business operations.
 *
 * Respects the recipient's category and channel preferences. In-app delivery
 * is recorded in the notification center; EMAIL, SMS and PUSH channels are
 * simulated labels only — nothing is sent anywhere.
 */
export async function dispatchNotification(
  input: NotificationDispatchInput,
): Promise<NotificationDispatchResult> {
  const users = await repositories.users.findAll()
  if (!users.some((user) => user.id === input.userId)) {
    return { delivered: false, notification: null }
  }
  const preference = await loadOrCreatePreference(input.userId)
  if (input.category !== 'SYSTEM' && preference.categories[input.category] === false) {
    return { delivered: false, notification: null }
  }
  const related = input.related ?? null
  const notification = await repositories.notifications.create({
    userId: input.userId,
    category: input.category,
    title: input.title,
    message: input.message,
    severity: input.severity ?? DEFAULT_SEVERITY[input.category],
    read: false,
    readAt: null,
    href: input.href ?? related?.href ?? null,
    related,
    channels: notificationChannelsFor(input.category, preference.channels),
    source: input.source,
  })
  return { delivered: true, notification }
}

export async function dispatchNotificationToUsers(
  userIds: UUID[],
  input: Omit<NotificationDispatchInput, 'userId'>,
): Promise<NotificationDispatchResult[]> {
  const unique = [...new Set(userIds)]
  const results: NotificationDispatchResult[] = []
  for (const userId of unique) {
    results.push(await dispatchNotification({ ...input, userId }))
  }
  return results
}

export const notificationService = {
  async listForUser(userId: UUID, actor: Actor): Promise<Notification[]> {
    requireSelf(actor, userId, 'read those notifications')
    return repositories.notifications.findByUser(userId)
  },

  async markRead(userId: UUID, notificationId: UUID, actor: Actor): Promise<void> {
    requireSelf(actor, userId, 'update those notifications')
    const notification = await repositories.notifications.findById(notificationId)
    if (!notification || notification.userId !== userId) {
      throw new ServiceError('That notification could not be found.')
    }
    await repositories.notifications.markRead(notificationId, true)
  },

  async markAllRead(userId: UUID, actor: Actor): Promise<void> {
    requireSelf(actor, userId, 'update those notifications')
    await repositories.notifications.markAllRead(userId)
  },

  async getCenter(actor: Actor, query: NotificationQuery): Promise<NotificationCenterData> {
    requirePermission(actor, 'profile.view', 'open the notification center')
    const [all, preference] = await Promise.all([
      repositories.notifications.findByUser(actor.id),
      loadOrCreatePreference(actor.id),
    ])

    const category = query.category ?? 'ALL'
    const readState = query.readState ?? 'ALL'
    const search = (query.search ?? '').toLowerCase().trim()

    const categories = NOTIFICATION_CATEGORY_ORDER.map((entry) => {
      const rows = all.filter((item) => item.category === entry)
      return {
        category: entry,
        total: rows.length,
        unread: rows.filter((item) => !item.read).length,
      }
    })

    let rows = all
    if (category !== 'ALL') rows = rows.filter((item) => item.category === category)
    if (readState === 'UNREAD') rows = rows.filter((item) => !item.read)
    if (readState === 'READ') rows = rows.filter((item) => item.read)
    if (search.length > 0) {
      rows = rows.filter((item) =>
        [
          item.title,
          item.message,
          NOTIFICATION_CATEGORY_META[item.category].label,
          item.related?.label ?? '',
        ].some((value) => value.toLowerCase().includes(search)),
      )
    }

    const pageSize = Math.max(1, query.pageSize)
    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))
    const page = Math.min(Math.max(1, query.page), totalPages)
    const start = (page - 1) * pageSize

    return {
      items: rows.slice(start, start + pageSize),
      total: rows.length,
      page,
      pageSize,
      totalPages,
      unread: all.filter((item) => !item.read).length,
      totalAll: all.length,
      categories,
      preferences: preference,
    }
  },

  async updatePreferences(
    actor: Actor,
    input: NotificationPreferenceInput,
  ): Promise<NotificationPreference> {
    requirePermission(actor, 'profile.view', 'update notification preferences')
    const current = await loadOrCreatePreference(actor.id)

    const categories = { ...current.categories }
    for (const [key, value] of Object.entries(input.categories ?? {})) {
      if (!NOTIFICATION_CATEGORIES.includes(key as NotificationCategory)) {
        throw new ServiceError('That notification category could not be recognised.')
      }
      if (typeof value !== 'boolean') {
        throw new ServiceError('Notification preferences must be switched on or off.')
      }
      if (key === 'SYSTEM' && value === false) {
        throw new ServiceError('System notifications cannot be turned off. They carry workspace and account notices.')
      }
      categories[key as NotificationCategory] = value
    }

    const channels = { ...current.channels }
    for (const [key, value] of Object.entries(input.channels ?? {})) {
      if (!NOTIFICATION_EXTERNAL_CHANNELS.includes(key as NotificationExternalChannel)) {
        throw new ServiceError('That notification channel could not be recognised.')
      }
      if (typeof value !== 'boolean') {
        throw new ServiceError('Notification preferences must be switched on or off.')
      }
      channels[key as NotificationExternalChannel] = value
    }

    return repositories.notificationPreferences.upsert(actor.id, {
      categories,
      channels,
      updatedAt: new Date().toISOString(),
    })
  },
}
