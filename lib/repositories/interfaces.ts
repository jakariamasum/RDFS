import type {
  Application,
  ApplicationQuery,
  AuditLog,
  AuditQuery,
  Beneficiary,
  BeneficiaryDocument,
  BeneficiaryQuery,
  BeneficiaryStatus,
  Campaign,
  CampaignQuery,
  Complaint,
  CreateApplicationDto,
  CreateBeneficiaryDto,
  CreateCampaignDto,
  CreateDocumentDto,
  Distribution,
  DocumentQuery,
  DuplicateReviewRecord,
  FraudAlert,
  InventoryItem,
  Notification,
  PaginatedResult,
  UpdateApplicationDto,
  UpdateBeneficiaryDto,
  UpdateCampaignDto,
  UpdateDocumentDto,
  User,
  UUID,
  Verification,
} from '@/lib/types'

/**
 * Repository contracts. The UI never imports a concrete implementation —
 * services depend only on these interfaces, so the mock adapters can later be
 * swapped for Prisma-backed adapters without touching features.
 */

export interface UserRepository {
  findAll(): Promise<User[]>
  findById(id: UUID): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
}

export interface CampaignRepository {
  findAll(): Promise<Campaign[]>
  findById(id: UUID): Promise<Campaign | null>
  findMany(query: CampaignQuery): Promise<PaginatedResult<Campaign>>
  create(data: CreateCampaignDto): Promise<Campaign>
  update(id: UUID, data: UpdateCampaignDto): Promise<Campaign>
  delete(id: UUID): Promise<boolean>
}

export interface BeneficiaryRepository {
  findAll(): Promise<Beneficiary[]>
  findById(id: UUID): Promise<Beneficiary | null>
  findByUserId(userId: UUID): Promise<Beneficiary | null>
  findMany(query: BeneficiaryQuery): Promise<PaginatedResult<Beneficiary>>
  create(data: CreateBeneficiaryDto): Promise<Beneficiary>
  update(id: UUID, data: UpdateBeneficiaryDto): Promise<Beneficiary>
  updateStatus(
    id: UUID,
    status: BeneficiaryStatus,
    meta: { actorId: UUID; note?: string },
  ): Promise<Beneficiary>
  delete(id: UUID): Promise<boolean>
}

export interface ApplicationRepository {
  findAll(): Promise<Application[]>
  findById(id: UUID): Promise<Application | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<Application[]>
  findByCampaignId(campaignId: UUID): Promise<Application[]>
  findMany(query: ApplicationQuery): Promise<PaginatedResult<Application>>
  create(data: CreateApplicationDto): Promise<Application>
  update(id: UUID, data: UpdateApplicationDto): Promise<Application>
  delete(id: UUID): Promise<boolean>
}

export interface DocumentRepository {
  findAll(): Promise<BeneficiaryDocument[]>
  findById(id: UUID): Promise<BeneficiaryDocument | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<BeneficiaryDocument[]>
  findByApplicationId(applicationId: UUID): Promise<BeneficiaryDocument[]>
  findMany(query: DocumentQuery): Promise<PaginatedResult<BeneficiaryDocument>>
  create(data: CreateDocumentDto): Promise<BeneficiaryDocument>
  createMany(data: CreateDocumentDto[]): Promise<BeneficiaryDocument[]>
  update(id: UUID, data: UpdateDocumentDto): Promise<BeneficiaryDocument>
  delete(id: UUID): Promise<boolean>
}

export interface DuplicateReviewRepository {
  findAll(): Promise<DuplicateReviewRecord[]>
  findByApplication(applicationId: UUID): Promise<DuplicateReviewRecord[]>
  /** Creates or replaces the review decision for one application + match key. */
  upsert(data: Omit<DuplicateReviewRecord, 'id' | 'createdAt'>): Promise<DuplicateReviewRecord>
  deleteByApplication(applicationId: UUID): Promise<void>
}

export interface VerificationRepository {
  findAll(): Promise<Verification[]>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<Verification[]>
  findByCampaignId(campaignId: UUID): Promise<Verification[]>
}

export interface InventoryRepository {
  findAll(): Promise<InventoryItem[]>
  findById(id: UUID): Promise<InventoryItem | null>
}

export interface DistributionRepository {
  findAll(): Promise<Distribution[]>
  findById(id: UUID): Promise<Distribution | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<Distribution[]>
  findByCampaignId(campaignId: UUID): Promise<Distribution[]>
  /** Cancels PLANNED and IN_TRANSIT distributions for a campaign and returns the updated rows. */
  cancelOpenForCampaign(campaignId: UUID): Promise<Distribution[]>
}

export interface FraudAlertRepository {
  findAll(): Promise<FraudAlert[]>
  findById(id: UUID): Promise<FraudAlert | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<FraudAlert[]>
}

export interface ComplaintRepository {
  findAll(): Promise<Complaint[]>
  findById(id: UUID): Promise<Complaint | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<Complaint[]>
}

export interface NotificationRepository {
  findByUser(userId: UUID): Promise<Notification[]>
  create(data: Omit<Notification, 'id' | 'createdAt'>): Promise<Notification>
  markRead(id: UUID, read: boolean): Promise<Notification | null>
  markAllRead(userId: UUID): Promise<void>
}

export interface AuditLogRepository {
  findMany(query: AuditQuery): Promise<PaginatedResult<AuditLog>>
  recent(limit: number): Promise<AuditLog[]>
  append(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<AuditLog>
}

export interface Repositories {
  users: UserRepository
  campaigns: CampaignRepository
  beneficiaries: BeneficiaryRepository
  applications: ApplicationRepository
  documents: DocumentRepository
  duplicateReviews: DuplicateReviewRepository
  verifications: VerificationRepository
  inventory: InventoryRepository
  distributions: DistributionRepository
  fraudAlerts: FraudAlertRepository
  complaints: ComplaintRepository
  notifications: NotificationRepository
  auditLogs: AuditLogRepository
}
