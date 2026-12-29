import { repositories } from '@/lib/repositories'
import type { Notification, UUID } from '@/lib/types'
import type { Actor } from './audit.service'
import { requireSelf } from './authorization'
import { ServiceError } from './errors'

export const notificationService = {
  async listForUser(userId: UUID, actor: Actor): Promise<Notification[]> {
    requireSelf(actor, userId, 'read those notifications')
    return repositories.notifications.findByUser(userId)
  },

  async markRead(userId: UUID, notificationId: UUID, actor: Actor): Promise<void> {
    requireSelf(actor, userId, 'update those notifications')
    const notifications = await repositories.notifications.findByUser(userId)
    if (!notifications.some((item) => item.id === notificationId)) {
      throw new ServiceError('That notification could not be found.')
    }
    await repositories.notifications.markRead(notificationId, true)
  },

  async markAllRead(userId: UUID, actor: Actor): Promise<void> {
    requireSelf(actor, userId, 'update those notifications')
    await repositories.notifications.markAllRead(userId)
  },
}
