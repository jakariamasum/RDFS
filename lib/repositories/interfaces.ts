import type {
  Application,
  ApplicationQuery,
  AppSettings,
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
  DistributionEntitlement,
  DocumentQuery,
  DuplicateReviewRecord,
  EligibilityAssessment,
  FraudAlert,
  FraudRule,
  InventoryItem,
  InventoryTransaction,
  Notification,
  NotificationPreference,
  PaginatedResult,
  ReliefPackage,
  UpdateApplicationDto,
  UpdateBeneficiaryDto,
  UpdateCampaignDto,
  UpdateDocumentDto,
  User,
  UUID,
  Verification,
  VerificationCase,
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
  create(data: User): Promise<User>
  update(id: UUID, data: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User>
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
  findByApplicationId(applicationId: UUID): Promise<Verification | null>
  create(data: Omit<Verification, 'id'>): Promise<Verification>
  update(
    id: UUID,
    data: Partial<Pick<Verification, 'officerId' | 'status' | 'score' | 'scheduledAt' | 'completedAt' | 'findings' | 'method'>>,
  ): Promise<Verification>
}

export interface VerificationCaseRepository {
  findAll(): Promise<VerificationCase[]>
  findById(id: UUID): Promise<VerificationCase | null>
  findByApplicationId(applicationId: UUID): Promise<VerificationCase | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<VerificationCase[]>
  findByCampaignId(campaignId: UUID): Promise<VerificationCase[]>
  create(data: Omit<VerificationCase, 'id' | 'code' | 'createdAt' | 'updatedAt'>): Promise<VerificationCase>
  update(id: UUID, data: Partial<VerificationCase>): Promise<VerificationCase>
}

export interface EligibilityAssessmentRepository {
  findAll(): Promise<EligibilityAssessment[]>
  findById(id: UUID): Promise<EligibilityAssessment | null>
  findByApplicationId(applicationId: UUID): Promise<EligibilityAssessment[]>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<EligibilityAssessment[]>
  findByCampaignId(campaignId: UUID): Promise<EligibilityAssessment[]>
  create(
    data: Omit<EligibilityAssessment, 'id' | 'code' | 'updatedAt'>,
  ): Promise<EligibilityAssessment>
  update(
    id: UUID,
    data: Partial<Pick<EligibilityAssessment, 'result' | 'explanation' | 'criteria' | 'reviewedById' | 'reviewedByName' | 'reviewedAt' | 'overrides' | 'history'>>,
  ): Promise<EligibilityAssessment>
}

export interface StockOperationSnapshot {
  items: InventoryItem[]
  transactions: InventoryTransaction[]
}

export interface StockOperationOutcome<T> {
  items: InventoryItem[]
  transactions: InventoryTransaction[]
  result: T
}

export interface InventoryRepository {
  findAll(): Promise<InventoryItem[]>
  findById(id: UUID): Promise<InventoryItem | null>
  findByProductKey(productKey: string): Promise<InventoryItem[]>
  create(data: Omit<InventoryItem, 'id'>): Promise<InventoryItem>
  update(
    id: UUID,
    data: Partial<
      Pick<
        InventoryItem,
        | 'sku'
        | 'productKey'
        | 'name'
        | 'category'
        | 'description'
        | 'unit'
        | 'reorderLevel'
        | 'warehouse'
        | 'unitCostBdt'
        | 'expiryDate'
        | 'status'
      >
    >,
  ): Promise<InventoryItem>
  /**
   * Simulated atomic operation across the inventory and stock-ledger tables.
   * The mock adapter commits both tables together when `work` returns and
   * leaves them untouched (rolled back) if it throws — mirroring a database
   * transaction. Services put every stock-changing calculation inside `work`.
   */
  runStockOperation<T>(
    work: (snapshot: StockOperationSnapshot) => StockOperationOutcome<T>,
  ): Promise<T>
}

export interface InventoryTransactionRepository {
  findAll(): Promise<InventoryTransaction[]>
  findByItemId(itemId: UUID): Promise<InventoryTransaction[]>
}

export interface ReliefPackageRepository {
  findAll(): Promise<ReliefPackage[]>
  findById(id: UUID): Promise<ReliefPackage | null>
  create(data: Omit<ReliefPackage, 'id' | 'code' | 'createdAt' | 'updatedAt'>): Promise<ReliefPackage>
  update(
    id: UUID,
    data: Partial<
      Omit<ReliefPackage, 'id' | 'code' | 'createdAt' | 'createdBy' | 'createdByName'>
    >,
  ): Promise<ReliefPackage>
}

export interface DistributionTransactionSnapshot {
  distributions: Distribution[]
  entitlements: DistributionEntitlement[]
  inventory: InventoryItem[]
  inventoryTransactions: InventoryTransaction[]
  auditLogs: AuditLog[]
}

export interface DistributionTransactionOutcome<T> {
  distributions: Distribution[]
  entitlements: DistributionEntitlement[]
  inventory: InventoryItem[]
  inventoryTransactions: InventoryTransaction[]
  auditLogs: AuditLog[]
  result: T
}

export interface DistributionRepository {
  findAll(): Promise<Distribution[]>
  findById(id: UUID): Promise<Distribution | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<Distribution[]>
  findByCampaignId(campaignId: UUID): Promise<Distribution[]>
  /**
   * Simulated all-or-nothing transaction across distributions, entitlements,
   * inventory, the stock ledger and audit records. The mock adapter commits
   * every table together when `work` returns and restores each snapshot if it
   * throws, mirroring a single database transaction.
   */
  runTransaction<T>(
    work: (snapshot: DistributionTransactionSnapshot) => DistributionTransactionOutcome<T>,
  ): Promise<T>
}

export interface DistributionEntitlementRepository {
  findAll(): Promise<DistributionEntitlement[]>
  findById(id: UUID): Promise<DistributionEntitlement | null>
  findByKey(key: string): Promise<DistributionEntitlement | null>
  findByCampaignId(campaignId: UUID): Promise<DistributionEntitlement[]>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<DistributionEntitlement[]>
}

export interface FraudAlertRepository {
  findAll(): Promise<FraudAlert[]>
  findById(id: UUID): Promise<FraudAlert | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<FraudAlert[]>
  create(data: Omit<FraudAlert, 'id'>): Promise<FraudAlert>
  createMany(data: Omit<FraudAlert, 'id'>[]): Promise<FraudAlert[]>
  update(id: UUID, data: Partial<Omit<FraudAlert, 'id' | 'code'>>): Promise<FraudAlert>
}

export interface FraudRuleRepository {
  findAll(): Promise<FraudRule[]>
  findById(id: UUID): Promise<FraudRule | null>
  findByCode(code: string): Promise<FraudRule | null>
  update(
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
  ): Promise<FraudRule>
}

export interface ComplaintRepository {
  findAll(): Promise<Complaint[]>
  findById(id: UUID): Promise<Complaint | null>
  findByBeneficiaryId(beneficiaryId: UUID): Promise<Complaint[]>
  findByCampaignId(campaignId: UUID): Promise<Complaint[]>
  create(data: Complaint): Promise<Complaint>
  update(
    id: UUID,
    data: Partial<Omit<Complaint, 'id' | 'code' | 'beneficiaryId' | 'submittedAt'>>,
  ): Promise<Complaint>
}

export interface NotificationRepository {
  findByUser(userId: UUID): Promise<Notification[]>
  findById(id: UUID): Promise<Notification | null>
  create(data: Omit<Notification, 'id' | 'createdAt'>): Promise<Notification>
  createMany(data: Array<Omit<Notification, 'id' | 'createdAt'>>): Promise<Notification[]>
  markRead(id: UUID, read: boolean): Promise<Notification | null>
  markAllRead(userId: UUID): Promise<void>
}

export interface NotificationPreferenceRepository {
  findByUser(userId: UUID): Promise<NotificationPreference | null>
  upsert(
    userId: UUID,
    data: Pick<NotificationPreference, 'categories' | 'channels' | 'updatedAt'>,
  ): Promise<NotificationPreference>
}

export interface AuditLogRepository {
  findMany(query: AuditQuery): Promise<PaginatedResult<AuditLog>>
  recent(limit: number): Promise<AuditLog[]>
  append(entry: Omit<AuditLog, 'id' | 'createdAt'>): Promise<AuditLog>
}

export interface SettingsRepository {
  get(): Promise<AppSettings | null>
  save(settings: AppSettings): Promise<AppSettings>
}

export interface Repositories {
  users: UserRepository
  campaigns: CampaignRepository
  beneficiaries: BeneficiaryRepository
  applications: ApplicationRepository
  documents: DocumentRepository
  duplicateReviews: DuplicateReviewRepository
  verifications: VerificationRepository
  verificationCases: VerificationCaseRepository
  eligibilityAssessments: EligibilityAssessmentRepository
  inventory: InventoryRepository
  inventoryTransactions: InventoryTransactionRepository
  reliefPackages: ReliefPackageRepository
  distributions: DistributionRepository
  distributionEntitlements: DistributionEntitlementRepository
  fraudAlerts: FraudAlertRepository
  fraudRules: FraudRuleRepository
  complaints: ComplaintRepository
  notifications: NotificationRepository
  notificationPreferences: NotificationPreferenceRepository
  auditLogs: AuditLogRepository
  settings: SettingsRepository
}
