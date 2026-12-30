import type { Repositories } from '../interfaces'
import { MockBeneficiaryRepository } from './beneficiary.repository'
import { MockCampaignRepository } from './campaign.repository'
import {
  MockApplicationRepository,
  MockDocumentRepository,
  MockDuplicateReviewRepository,
} from './intake.repositories'
import {
  MockInventoryRepository,
  MockInventoryTransactionRepository,
  MockReliefPackageRepository,
} from './inventory.repositories'
import {
  MockAuditLogRepository,
  MockComplaintRepository,
  MockDistributionEntitlementRepository,
  MockDistributionRepository,
  MockFraudAlertRepository,
  MockFraudRuleRepository,
  MockNotificationPreferenceRepository,
  MockNotificationRepository,
  MockVerificationRepository,
} from './support.repositories'
import { MockSettingsRepository } from './settings.repository'
import { MockUserRepository } from './user.repository'
import {
  MockEligibilityAssessmentRepository,
  MockVerificationCaseRepository,
} from './verification.repositories'

export const mockRepositories: Repositories = {
  users: new MockUserRepository(),
  campaigns: new MockCampaignRepository(),
  beneficiaries: new MockBeneficiaryRepository(),
  applications: new MockApplicationRepository(),
  documents: new MockDocumentRepository(),
  duplicateReviews: new MockDuplicateReviewRepository(),
  verifications: new MockVerificationRepository(),
  verificationCases: new MockVerificationCaseRepository(),
  eligibilityAssessments: new MockEligibilityAssessmentRepository(),
  inventory: new MockInventoryRepository(),
  inventoryTransactions: new MockInventoryTransactionRepository(),
  reliefPackages: new MockReliefPackageRepository(),
  distributions: new MockDistributionRepository(),
  distributionEntitlements: new MockDistributionEntitlementRepository(),
  fraudAlerts: new MockFraudAlertRepository(),
  fraudRules: new MockFraudRuleRepository(),
  complaints: new MockComplaintRepository(),
  notifications: new MockNotificationRepository(),
  notificationPreferences: new MockNotificationPreferenceRepository(),
  auditLogs: new MockAuditLogRepository(),
  settings: new MockSettingsRepository(),
}

export { readTable, resetMockDatabase } from './database'
export { COLLECTIONS } from './seed'
