import type {
  Application,
  AuditLog,
  AuditQuery,
  Complaint,
  Distribution,
  DistributionEntitlement,
  FraudAlert,
  FraudRule,
  InventoryItem,
  InventoryTransaction,
  Notification,
  NotificationPreference,
  PaginatedResult,
  UUID,
  Verification,
} from '@/lib/types'
import { resolveAuditModule } from '@/lib/constants/audit'
import { generateId } from '@/lib/utils/id'
import type {
  AuditLogRepository,
  ComplaintRepository,
  DistributionEntitlementRepository,
  DistributionRepository,
  DistributionTransactionOutcome,
  DistributionTransactionSnapshot,
  FraudAlertRepository,
  FraudRuleRepository,
  NotificationPreferenceRepository,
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

  async findByApplicationId(applicationId: UUID): Promise<Verification | null> {
    await simulateLatency()
    return (
      readTable<Verification>('verifications').find((item) => item.applicationId === applicationId) ?? null
    )
  }

  async create(data: Omit<Verification, 'id'>): Promise<Verification> {
    await simulateLatency()
    const row: Verification = { ...data, id: generateId() }
    writeTable('verifications', [row, ...readTable<Verification>('verifications')])
    return row
  }

  async update(
    id: UUID,
    data: Partial<
      Pick<Verification, 'officerId' | 'status' | 'score' | 'scheduledAt' | 'completedAt' | 'findings' | 'method'>
    >,
  ): Promise<Verification> {
    await simulateLatency()
    const rows = readTable<Verification>('verifications')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Verification record not found')
    const updated: Verification = { ...existing, ...data }
    writeTable(
      'verifications',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  }
}

function cloneRows<T>(rows: T[]): T[] {
  return rows.map((row) => JSON.parse(JSON.stringify(row)) as T)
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
      .sort((a, b) => (a.distributionDate < b.distributionDate ? 1 : -1))
  }

  async findByCampaignId(campaignId: UUID): Promise<Distribution[]> {
    await simulateLatency()
    return readTable<Distribution>('distributions').filter((item) => item.campaignId === campaignId)
  }

  /**
   * Simulated all-or-nothing transaction.
   *
   * Snapshots of the distribution, entitlement, inventory, stock ledger and
   * audit tables are taken before `work` runs. Every table is written together
   * when the callback returns; if it throws — or a write fails — every table is
   * restored so records can never drift apart.
   */
  async runTransaction<T>(
    work: (snapshot: DistributionTransactionSnapshot) => DistributionTransactionOutcome<T>,
  ): Promise<T> {
    await simulateLatency()
    const distributionsSnapshot = cloneRows(readTable<Distribution>('distributions'))
    const entitlementsSnapshot = cloneRows(
      readTable<DistributionEntitlement>('distributionEntitlements'),
    )
    const inventorySnapshot = cloneRows(readTable<InventoryItem>('inventory'))
    const transactionsSnapshot = cloneRows(readTable<InventoryTransaction>('inventoryTransactions'))
    const auditSnapshot = cloneRows(readTable<AuditLog>('auditLogs'))

    const restore = () => {
      writeTable('distributions', distributionsSnapshot)
      writeTable('distributionEntitlements', entitlementsSnapshot)
      writeTable('inventory', inventorySnapshot)
      writeTable('inventoryTransactions', transactionsSnapshot)
      writeTable('auditLogs', auditSnapshot)
    }

    try {
      const outcome = work({
        distributions: cloneRows(distributionsSnapshot),
        entitlements: cloneRows(entitlementsSnapshot),
        inventory: cloneRows(inventorySnapshot),
        inventoryTransactions: cloneRows(transactionsSnapshot),
        auditLogs: cloneRows(auditSnapshot),
      })
      writeTable('distributions', outcome.distributions)
      writeTable('distributionEntitlements', outcome.entitlements)
      writeTable('inventory', outcome.inventory)
      writeTable('inventoryTransactions', outcome.inventoryTransactions)
      writeTable('auditLogs', outcome.auditLogs)
      return outcome.result
    } catch (error) {
      restore()
      throw error
    }
  }
}

export class MockDistributionEntitlementRepository implements DistributionEntitlementRepository {
  async findAll(): Promise<DistributionEntitlement[]> {
    await simulateLatency()
    return readTable<DistributionEntitlement>('distributionEntitlements')
  }

  async findById(id: UUID): Promise<DistributionEntitlement | null> {
    await simulateLatency()
    return (
      readTable<DistributionEntitlement>('distributionEntitlements').find((item) => item.id === id) ??
      null
    )
  }

  async findByKey(key: string): Promise<DistributionEntitlement | null> {
    await simulateLatency()
    return (
      readTable<DistributionEntitlement>('distributionEntitlements').find((item) => item.key === key) ??
      null
    )
  }

  async findByCampaignId(campaignId: UUID): Promise<DistributionEntitlement[]> {
    await simulateLatency()
    return readTable<DistributionEntitlement>('distributionEntitlements').filter(
      (item) => item.campaignId === campaignId,
    )
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<DistributionEntitlement[]> {
    await simulateLatency()
    return readTable<DistributionEntitlement>('distributionEntitlements').filter(
      (item) => item.beneficiaryId === beneficiaryId,
    )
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

  async create(data: Omit<FraudAlert, 'id'>): Promise<FraudAlert> {
    await simulateLatency()
    const row: FraudAlert = { ...data, id: generateId() }
    writeTable('fraudAlerts', [row, ...readTable<FraudAlert>('fraudAlerts')])
    return row
  }

  async createMany(data: Omit<FraudAlert, 'id'>[]): Promise<FraudAlert[]> {
    await simulateLatency()
    const rows: FraudAlert[] = data.map((item) => ({ ...item, id: generateId() }))
    if (rows.length > 0) {
      writeTable('fraudAlerts', [...rows, ...readTable<FraudAlert>('fraudAlerts')])
    }
    return rows
  }

  async update(id: UUID, data: Partial<Omit<FraudAlert, 'id' | 'code'>>): Promise<FraudAlert> {
    await simulateLatency()
    const rows = readTable<FraudAlert>('fraudAlerts')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Fraud alert not found')
    const updated: FraudAlert = { ...existing, ...data, id: existing.id, code: existing.code }
    writeTable(
      'fraudAlerts',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  }
}

export class MockFraudRuleRepository implements FraudRuleRepository {
  async findAll(): Promise<FraudRule[]> {
    await simulateLatency()
    return readTable<FraudRule>('fraudRules')
  }

  async findById(id: UUID): Promise<FraudRule | null> {
    await simulateLatency()
    return readTable<FraudRule>('fraudRules').find((item) => item.id === id) ?? null
  }

  async findByCode(code: string): Promise<FraudRule | null> {
    await simulateLatency()
    return readTable<FraudRule>('fraudRules').find((item) => item.code === code) ?? null
  }

  async update(
    id: UUID,
    data: Partial<
      Pick<
        FraudRule,
        | 'name'
        | 'description'
        | 'severity'
        | 'enabled'
        | 'threshold'
        | 'lastExecutedAt'
        | 'lastRunEvaluated'
        | 'lastRunMatches'
        | 'lastRunNewAlerts'
        | 'lastRunDurationMs'
        | 'totalRuns'
        | 'totalMatches'
        | 'updatedAt'
        | 'updatedByName'
      >
    >,
  ): Promise<FraudRule> {
    await simulateLatency()
    const rows = readTable<FraudRule>('fraudRules')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Fraud rule not found')
    const updated: FraudRule = { ...existing, ...data, id: existing.id, code: existing.code }
    writeTable(
      'fraudRules',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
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

  async findByCampaignId(campaignId: UUID): Promise<Complaint[]> {
    await simulateLatency()
    return readTable<Complaint>('complaints').filter((item) => item.campaignId === campaignId)
  }

  async create(data: Complaint): Promise<Complaint> {
    await simulateLatency()
    const row: Complaint = { ...data, id: data.id || generateId() }
    writeTable('complaints', [row, ...readTable<Complaint>('complaints')])
    return row
  }

  async update(
    id: UUID,
    data: Partial<Omit<Complaint, 'id' | 'code' | 'beneficiaryId' | 'submittedAt'>>,
  ): Promise<Complaint> {
    await simulateLatency()
    const rows = readTable<Complaint>('complaints')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Complaint not found')
    const updated: Complaint = { ...existing, ...data, id: existing.id, code: existing.code }
    writeTable(
      'complaints',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  }
}

export class MockNotificationRepository implements NotificationRepository {
  async findByUser(userId: UUID): Promise<Notification[]> {
    await simulateLatency()
    return readTable<Notification>('notifications')
      .filter((item) => item.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }

  async findById(id: UUID): Promise<Notification | null> {
    await simulateLatency()
    return readTable<Notification>('notifications').find((item) => item.id === id) ?? null
  }

  async create(data: Omit<Notification, 'id' | 'createdAt'>): Promise<Notification> {
    const row: Notification = { ...data, id: generateId(), createdAt: new Date().toISOString() }
    writeTable('notifications', [row, ...readTable<Notification>('notifications')])
    return row
  }

  async createMany(data: Array<Omit<Notification, 'id' | 'createdAt'>>): Promise<Notification[]> {
    if (data.length === 0) return []
    const createdAt = new Date().toISOString()
    const rows: Notification[] = data.map((item) => ({ ...item, id: generateId(), createdAt }))
    writeTable('notifications', [...rows, ...readTable<Notification>('notifications')])
    return rows
  }

  async markRead(id: UUID, read: boolean): Promise<Notification | null> {
    await simulateLatency()
    const rows = readTable<Notification>('notifications')
    let updated: Notification | null = null
    const next = rows.map((item) => {
      if (item.id !== id) return item
      updated = { ...item, read, readAt: read ? new Date().toISOString() : null }
      return updated
    })
    if (updated) writeTable('notifications', next)
    return updated
  }

  async markAllRead(userId: UUID): Promise<void> {
    await simulateLatency()
    const rows = readTable<Notification>('notifications')
    const readAt = new Date().toISOString()
    const next = rows.map((item) =>
      item.userId === userId && !item.read ? { ...item, read: true, readAt } : item,
    )
    writeTable('notifications', next)
  }
}

export class MockNotificationPreferenceRepository implements NotificationPreferenceRepository {
  async findByUser(userId: UUID): Promise<NotificationPreference | null> {
    await simulateLatency()
    return (
      readTable<NotificationPreference>('notificationPreferences').find(
        (item) => item.userId === userId,
      ) ?? null
    )
  }

  async upsert(
    userId: UUID,
    data: Pick<NotificationPreference, 'categories' | 'channels' | 'updatedAt'>,
  ): Promise<NotificationPreference> {
    await simulateLatency()
    const rows = readTable<NotificationPreference>('notificationPreferences')
    const existing = rows.find((item) => item.userId === userId)
    const row: NotificationPreference = existing
      ? { ...existing, ...data }
      : { userId, ...data }
    writeTable(
      'notificationPreferences',
      existing ? rows.map((item) => (item.userId === userId ? row : item)) : [row, ...rows],
    )
    return row
  }
}

export class MockAuditLogRepository implements AuditLogRepository {
  async findMany(query: AuditQuery): Promise<PaginatedResult<AuditLog>> {
    await simulateLatency()
    const search = normalize(query.search)
    let rows = [...readTable<AuditLog>('auditLogs')]

    const moduleOf = (entry: AuditLog) => entry.module ?? resolveAuditModule(entry.entityType)

    if (search) {
      rows = rows.filter((entry) =>
        [
          entry.summary,
          entry.actorName,
          entry.entityType,
          moduleOf(entry),
          entry.entityId ?? '',
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.action && query.action !== 'ALL') {
      rows = rows.filter((entry) => entry.action === query.action)
    }
    if (query.entityType && query.entityType !== 'ALL') {
      rows = rows.filter((entry) => entry.entityType === query.entityType)
    }
    if (query.module && query.module !== 'ALL') {
      rows = rows.filter((entry) => moduleOf(entry) === query.module)
    }
    if (query.actorId && query.actorId !== 'ALL') {
      rows = rows.filter((entry) => entry.actorId === query.actorId)
    }
    if (query.entityId) {
      rows = rows.filter((entry) => entry.entityId === query.entityId)
    }
    if (query.from) {
      rows = rows.filter((entry) => entry.createdAt >= query.from!)
    }
    if (query.to) {
      rows = rows.filter((entry) => entry.createdAt <= query.to!)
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
