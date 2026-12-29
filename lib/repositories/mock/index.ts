import type { Repositories } from '../interfaces'
import { MockBeneficiaryRepository } from './beneficiary.repository'
import { MockCampaignRepository } from './campaign.repository'
import {
  MockApplicationRepository,
  MockDocumentRepository,
  MockDuplicateReviewRepository,
} from './intake.repositories'
import {
  MockAuditLogRepository,
  MockComplaintRepository,
  MockDistributionRepository,
  MockFraudAlertRepository,
  MockInventoryRepository,
  MockNotificationRepository,
  MockVerificationRepository,
} from './support.repositories'
import { MockUserRepository } from './user.repository'

export const mockRepositories: Repositories = {
  users: new MockUserRepository(),
  campaigns: new MockCampaignRepository(),
  beneficiaries: new MockBeneficiaryRepository(),
  applications: new MockApplicationRepository(),
  documents: new MockDocumentRepository(),
  duplicateReviews: new MockDuplicateReviewRepository(),
  verifications: new MockVerificationRepository(),
  inventory: new MockInventoryRepository(),
  distributions: new MockDistributionRepository(),
  fraudAlerts: new MockFraudAlertRepository(),
  complaints: new MockComplaintRepository(),
  notifications: new MockNotificationRepository(),
  auditLogs: new MockAuditLogRepository(),
}

export { resetMockDatabase } from './database'
