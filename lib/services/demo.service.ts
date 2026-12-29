import { resetMockDatabase } from '@/lib/repositories/mock'
import { auditService, type Actor } from './audit.service'
import { requirePermission } from './authorization'

export const demoService = {
  /** Restores every collection to the deterministic demo seed. */
  async resetDemoData(actor: Actor): Promise<void> {
    requirePermission(actor, 'demo.reset', 'reset demo data')
    resetMockDatabase()
    await auditService.record(actor, {
      action: 'RESET_DATA',
      entityType: 'System',
      entityId: null,
      summary: `${actor.name} reset the demo dataset to its seeded state`,
    })
  },
}
