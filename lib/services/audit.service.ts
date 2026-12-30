import { DEMO_IP_ADDRESS, resolveAuditModule } from '@/lib/constants/audit'
import { repositories } from '@/lib/repositories'
import type { AuditAction, AuditChange, AuditLog, AuditQuery, Role, UUID } from '@/lib/types'
import { requirePermission } from './authorization'

export interface Actor {
  id: UUID
  name: string
  role: Role
}

export interface AuditRecordInput {
  action: AuditAction
  entityType: string
  entityId: UUID | null
  summary: string
  /** Workspace module; derived from `entityType` when omitted. */
  module?: string
  /** Field-level before/after values where appropriate. */
  changes?: AuditChange[]
  /** Placeholder only — the demo has no real source address. */
  ipAddress?: string
}

export const auditService = {
  async record(actor: Actor | null, entry: AuditRecordInput): Promise<AuditLog> {
    return repositories.auditLogs.append({
      actorId: actor?.id ?? null,
      actorName: actor?.name ?? 'System',
      actorRole: actor?.role ?? 'SYSTEM',
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      summary: entry.summary,
      module: entry.module ?? resolveAuditModule(entry.entityType),
      ipAddress: entry.ipAddress ?? DEMO_IP_ADDRESS,
      changes: entry.changes ?? [],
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
