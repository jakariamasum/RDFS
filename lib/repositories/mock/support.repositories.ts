import type {
  Application,
  AuditLog,
  AuditQuery,
  Complaint,
  Distribution,
  FraudAlert,
  InventoryItem,
  Notification,
  PaginatedResult,
  UUID,
  Verification,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import type {
  AuditLogRepository,
  ComplaintRepository,
  DistributionRepository,
  FraudAlertRepository,
  InventoryRepository,
  NotificationRepository,
  VerificationRepository,
} from '../interfaces'
import { readTable, writeTable } from './database'
import { compareValues, normalize, paginate, simulateLatency } from './helpers'

export class MockVerificationRepository implements VerificationRepository {
  async findAll(): Promise<Verification[]> {
    await simulateLatency()
    return readTable<Verification>('verifications')
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<Verification[]> {
    await simulateLatency()
    return readTable<Verification>('verifications').filter((item) => item.beneficiaryId === beneficiaryId)
  }

  async findByCampaignId(campaignId: UUID): Promise<Verification[]> {
    await simulateLatency()
    const applicationIds = new Set(
      readTable<Application>('applications')
        .filter((item) => item.campaignId === campaignId)
        .map((item) => item.id),
    )
    return readTable<Verification>('verifications').filter((item) => applicationIds.has(item.applicationId))
  }
}

export class MockInventoryRepository implements InventoryRepository {
  async findAll(): Promise<InventoryItem[]> {
    await simulateLatency()
    return readTable<InventoryItem>('inventory')
  }

  async findById(id: UUID): Promise<InventoryItem | null> {
    await simulateLatency()
    return readTable<InventoryItem>('inventory').find((item) => item.id === id) ?? null
  }
}

export class MockDistributionRepository implements DistributionRepository {
  async findAll(): Promise<Distribution[]> {
    await simulateLatency()
    return readTable<Distribution>('distributions')
  }

  async findById(id: UUID): Promise<Distribution | null> {
    await simulateLatency()
    return readTable<Distribution>('distributions').find((item) => item.id === id) ?? null
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<Distribution[]> {
    await simulateLatency()
    return readTable<Distribution>('distributions')
      .filter((item) => item.beneficiaryId === beneficiaryId)
      .sort((a, b) => (a.scheduledAt < b.scheduledAt ? 1 : -1))
  }

  async findByCampaignId(campaignId: UUID): Promise<Distribution[]> {
    await simulateLatency()
    return readTable<Distribution>('distributions').filter((item) => item.campaignId === campaignId)
  }

  async cancelOpenForCampaign(campaignId: UUID): Promise<Distribution[]> {
    await simulateLatency()
    const rows = readTable<Distribution>('distributions')
    const cancelled: Distribution[] = []
    const next = rows.map((item) => {
      if (
        item.campaignId !== campaignId ||
        (item.status !== 'PLANNED' && item.status !== 'IN_TRANSIT')
      ) {
        return item
      }
      const updated: Distribution = { ...item, status: 'CANCELLED' }
      cancelled.push(updated)
      return updated
    })
    if (cancelled.length > 0) writeTable('distributions', next)
    return cancelled
  }
}

export class MockFraudAlertRepository implements FraudAlertRepository {
  async findAll(): Promise<FraudAlert[]> {
    await simulateLatency()
    return readTable<FraudAlert>('fraudAlerts')
  }

  async findById(id: UUID): Promise<FraudAlert | null> {
    await simulateLatency()
    return readTable<FraudAlert>('fraudAlerts').find((item) => item.id === id) ?? null
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<FraudAlert[]> {
    await simulateLatency()
    return readTable<FraudAlert>('fraudAlerts').filter((item) => item.beneficiaryId === beneficiaryId)
  }
}

export class MockComplaintRepository implements ComplaintRepository {
  async findAll(): Promise<Complaint[]> {
    await simulateLatency()
    return readTable<Complaint>('complaints')
  }

  async findById(id: UUID): Promise<Complaint | null> {
    await simulateLatency()
    return readTable<Complaint>('complaints').find((item) => item.id === id) ?? null
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<Complaint[]> {
    await simulateLatency()
    return readTable<Complaint>('complaints').filter((item) => item.beneficiaryId === beneficiaryId)
  }
}

export class MockNotificationRepository implements NotificationRepository {
  async findByUser(userId: UUID): Promise<Notification[]> {
    await simulateLatency()
    return readTable<Notification>('notifications')
      .filter((item) => item.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }

  async create(data: Omit<Notification, 'id' | 'createdAt'>): Promise<Notification> {
    const row: Notification = { ...data, id: generateId(), createdAt: new Date().toISOString() }
    writeTable('notifications', [row, ...readTable<Notification>('notifications')])
    return row
  }

  async markRead(id: UUID, read: boolean): Promise<Notification | null> {
    await simulateLatency()
    const rows = readTable<Notification>('notifications')
    let updated: Notification | null = null
    const next = rows.map((item) => {
      if (item.id !== id) return item
      updated = { ...item, read }
      return updated
    })
    if (updated) writeTable('notifications', next)
    return updated
  }

  async markAllRead(userId: UUID): Promise<void> {
    await simulateLatency()
    const rows = readTable<Notification>('notifications')
    const next = rows.map((item) => (item.userId === userId ? { ...item, read: true } : item))
    writeTable('notifications', next)
  }
}

export class MockAuditLogRepository implements AuditLogRepository {
  async findMany(query: AuditQuery): Promise<PaginatedResult<AuditLog>> {
    await simulateLatency()
    const search = normalize(query.search)
    let rows = [...readTable<AuditLog>('auditLogs')]

    if (search) {
      rows = rows.filter((entry) =>
        [entry.summary, entry.actorName, entry.entityType].map(normalize).some((value) => value.includes(search)),
      )
    }
    if (query.action && query.action !== 'ALL') {
      rows = rows.filter((entry) => entry.action === query.action)
    }
    if (query.entityType && query.entityType !== 'ALL') {
      rows = rows.filter((entry) => entry.entityType === query.entityType)
    }

    rows.sort((a, b) => compareValues(a.createdAt, b.createdAt) * -1)
    return paginate(rows, query.page, query.pageSize)
  }

  async recent(limit: number): Promise<AuditLog[]> {
    await simulateLatency()
    return [...readTable<AuditLog>('auditLogs')]
      .sort((a, b) => compareValues(a.createdAt, b.createdAt) * -1)
      .slice(0, limit)
  }

  async append(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<AuditLog> {
    const row: AuditLog = { ...entry, id: generateId(), createdAt: new Date().toISOString() }
    const rows = readTable<AuditLog>('auditLogs')
    writeTable('auditLogs', [row, ...rows])
    return row
  }
}
