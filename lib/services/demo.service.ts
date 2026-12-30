import { DATA_VERSION, SEED_VERSION, STORAGE_NAMESPACE } from '@/lib/constants/app'
import {
  COLLECTIONS,
  readTable,
  resetMockDatabase,
} from '@/lib/repositories/mock'
import { mockStorage } from '@/lib/repositories/mock/storage'
import type { DemoDataInfo } from '@/lib/types'
import { auditService, type Actor } from './audit.service'
import { requirePermission } from './authorization'

const COLLECTION_LABELS: Record<string, string> = {
  users: 'Users',
  campaigns: 'Campaigns',
  beneficiaries: 'Beneficiaries',
  applications: 'Applications',
  documents: 'Documents',
  duplicateReviews: 'Duplicate reviews',
  verifications: 'Verifications',
  verificationCases: 'Verification cases',
  eligibilityAssessments: 'Eligibility assessments',
  inventory: 'Inventory items',
  inventoryTransactions: 'Stock transactions',
  reliefPackages: 'Relief packages',
  distributions: 'Distributions',
  distributionEntitlements: 'Entitlements',
  fraudAlerts: 'Fraud alerts',
  fraudRules: 'Fraud rules',
  complaints: 'Complaints',
  notifications: 'Notifications',
  notificationPreferences: 'Notification preferences',
  auditLogs: 'Audit records',
  settings: 'System settings',
}

export const demoService = {
  /** Counts every browser-local collection so the demo panel can report the live state. */
  async getDemoDataInfo(actor: Actor): Promise<DemoDataInfo> {
    requirePermission(actor, 'demo.reset', 'view demo data management')
    const collections = COLLECTIONS.map((name) => ({
      name,
      label: COLLECTION_LABELS[name] ?? name,
      count: readTable<unknown>(name).length,
    }))
    return {
      dataVersion: DATA_VERSION,
      seedVersion: SEED_VERSION,
      generatedAt: new Date().toISOString(),
      storageNamespace: STORAGE_NAMESPACE,
      persistent: mockStorage.isPersistent(),
      totalRecords: collections.reduce((total, collection) => total + collection.count, 0),
      collections,
    }
  },

  /** Restores every collection to the deterministic demo seed. */
  async resetDemoData(actor: Actor): Promise<void> {
    requirePermission(actor, 'demo.reset', 'reset demo data')
    resetMockDatabase()
    await auditService.record(actor, {
      action: 'RESET_DATA',
      entityType: 'System',
      entityId: null,
      module: 'Demo Data',
      summary: `${actor.name} reset all demo data to the seeded state`,
      changes: [
        { field: 'dataset', before: 'Modified demo data', after: `Seed ${SEED_VERSION} (${DATA_VERSION})` },
      ],
    })
  },

  /**
   * Re-seeds every operational collection from the original seed while keeping
   * workspace accounts and system settings. Confirmation is enforced in the UI.
   */
  async restoreSeedData(actor: Actor): Promise<void> {
    requirePermission(actor, 'demo.reset', 'restore the seed data')
    resetMockDatabase(['users', 'settings'])
    await auditService.record(actor, {
      action: 'RESET_DATA',
      entityType: 'System',
      entityId: null,
      module: 'Demo Data',
      summary: `${actor.name} restored the original seed data (accounts and settings kept)`,
      changes: [
        { field: 'dataset', before: 'Modified demo data', after: `Original seed ${SEED_VERSION}` },
      ],
    })
  },
}
