import { repositories } from '@/lib/repositories'
import type { AuditAction, AuditLog, AuditQuery, Role, UUID } from '@/lib/types'
import { requirePermission } from './authorization'

export interface Actor {
  id: UUID
  name: string
  role: Role
}

export const auditService = {
  async record(
    actor: Actor | null,
    entry: {
      action: AuditAction
      entityType: string
      entityId: UUID | null
      summary: string
    },
  ): Promise<AuditLog> {
    return repositories.auditLogs.append({
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? 'System',
      actorRole: actor?.role ?? 'SYSTEM',
      ...entry,
    })
  },

  async list(
    query: AuditQuery,
    actor: Actor,
  ): Promise<{ items: AuditLog[]; total: number; page: number; pageSize: number; totalPages: number }> {
    requirePermission(actor, 'activity.view', 'view the activity log')
    return repositories.auditLogs.findMany(query)
  },
}
