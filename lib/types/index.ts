/**
 * Domain model for ReliefCare — Relief Distribution and Transparency
 * Management System.
 *
 * Every entity is shaped as if it will become a PostgreSQL table via Prisma:
 * stable UUID ids, ISO-8601 date strings, explicit relations and string enums.
 */

export type UUID = string
export type ISODate = string

/* -------------------------------------------------------------------------- */
/*                                   Enums                                    */
/* -------------------------------------------------------------------------- */

export const ROLES = ['ADMIN', 'FIELD_OFFICER', 'BENEFICIARY'] as const
export type Role = (typeof ROLES)[number]

export const CAMPAIGN_CATEGORIES = [
  'FOOD_SECURITY',
  'HEALTHCARE',
  'SHELTER',
  'EDUCATION',
  'WATER_SANITATION',
  'WINTER_RELIEF',
  'MULTIPURPOSE',
] as const
export type CampaignCategory = (typeof CAMPAIGN_CATEGORIES)[number]

export const DISASTER_TYPES = [
  'FLOOD',
  'CYCLONE',
  'RIVERBANK_EROSION',
  'LANDSLIDE',
  'DROUGHT',
  'FIRE',
  'EARTHQUAKE',
  'WINTER_COLD_WAVE',
  'WATERLOGGING',
  'EPIDEMIC',
  'OTHER',
] as const
export type DisasterType = (typeof DISASTER_TYPES)[number]

export const CAMPAIGN_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'] as const
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number]

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export type Priority = (typeof PRIORITIES)[number]

export const GENDERS = ['MALE', 'FEMALE', 'OTHER'] as const
export type Gender = (typeof GENDERS)[number]

export const BENEFICIARY_STATUSES = ['PENDING', 'VERIFIED', 'SUSPENDED', 'REJECTED'] as const
export type BeneficiaryStatus = (typeof BENEFICIARY_STATUSES)[number]

export const RISK_LEVELS = ['LOW', 'MEDIUM', 'HIGH'] as const
export type RiskLevel = (typeof RISK_LEVELS)[number]

export const APPLICATION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'PENDING_VERIFICATION',
  'VERIFIED',
  'ELIGIBLE',
  'INELIGIBLE',
  'REJECTED',
] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export const HOUSING_CONDITIONS = [
  'OWNED_PAKKA',
  'OWNED_SEMI_PAKKA',
  'OWNED_KATCHA',
  'RENTED',
  'TEMP_SHELTER',
  'HOMELESS',
] as const
export type HousingCondition = (typeof HOUSING_CONDITIONS)[number]

export const DAMAGE_CATEGORIES = ['MINOR', 'MODERATE', 'SEVERE', 'CATASTROPHIC'] as const
export type DamageCategory = (typeof DAMAGE_CATEGORIES)[number]

export const DAMAGE_LEVELS = ['NONE', 'PARTIAL', 'SEVERE', 'TOTAL'] as const
export type DamageLevel = (typeof DAMAGE_LEVELS)[number]

export const DISPLACEMENT_STATUSES = [
  'NOT_DISPLACED',
  'TEMPORARILY_DISPLACED',
  'RELOCATED',
  'IN_SHELTER',
] as const
export type DisplacementStatus = (typeof DISPLACEMENT_STATUSES)[number]

export const DOCUMENT_CATEGORIES = [
  'NID_FRONT',
  'NID_BACK',
  'BIRTH_CERTIFICATE',
  'PHOTOGRAPH',
  'INCOME_CERTIFICATE',
  'LAND_RECORD',
  'DISABILITY_CARD',
  'HOUSE_DAMAGE_PHOTO',
  'OTHER',
] as const
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number]

export const DOCUMENT_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED'] as const
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

export const DOCUMENT_SOURCES = ['DEMO', 'UPLOAD'] as const
export type DocumentSource = (typeof DOCUMENT_SOURCES)[number]

export const DUPLICATE_REVIEW_STATUSES = ['PENDING_REVIEW', 'CLEARED', 'CONFIRMED_DUPLICATE'] as const
export type DuplicateReviewStatus = (typeof DUPLICATE_REVIEW_STATUSES)[number]

export const DUPLICATE_MATCH_TYPES = [
  'NID',
  'BIRTH_REGISTRATION',
  'MOBILE',
  'SIMILAR_NAME',
  'SIMILAR_HOUSEHOLD',
  'SAME_CAMPAIGN_APPLICATION',
] as const
export type DuplicateMatchType = (typeof DUPLICATE_MATCH_TYPES)[number]

export const VERIFICATION_METHODS = [
  'FIELD_VISIT',
  'DOCUMENT_REVIEW',
  'PHONE_INTERVIEW',
  'BIOMETRIC',
] as const
export type VerificationMethod = (typeof VERIFICATION_METHODS)[number]

export const VERIFICATION_STATUSES = [
  'SCHEDULED',
  'IN_PROGRESS',
  'VERIFIED',
  'FLAGGED',
] as const
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number]

export const INVENTORY_CATEGORIES = [
  'FOOD',
  'MEDICAL',
  'SHELTER',
  'EDUCATION',
  'WASH',
  'WINTER',
] as const
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number]

export const INVENTORY_UNITS = ['KG', 'LITER', 'PACK', 'PIECE', 'KIT', 'SACK'] as const
export type InventoryUnit = (typeof INVENTORY_UNITS)[number]

export const DISTRIBUTION_STATUSES = ['PLANNED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'] as const
export type DistributionStatus = (typeof DISTRIBUTION_STATUSES)[number]

export const FRAUD_ALERT_TYPES = [
  'DUPLICATE_IDENTITY',
  'REPEATED_CLAIM',
  'LOCATION_MISMATCH',
  'INCOME_DISCREPANCY',
  'DOCUMENT_TAMPERING',
  'OFFICER_ANOMALY',
] as const
export type FraudAlertType = (typeof FRAUD_ALERT_TYPES)[number]

export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export type Severity = (typeof SEVERITIES)[number]

export const FRAUD_ALERT_STATUSES = ['OPEN', 'UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'] as const
export type FraudAlertStatus = (typeof FRAUD_ALERT_STATUSES)[number]

export const COMPLAINT_CATEGORIES = [
  'DELAYED_AID',
  'INCOMPLETE_QUANTITY',
  'QUALITY_ISSUE',
  'STAFF_CONDUCT',
  'ELIGIBILITY_DISPUTE',
  'OTHER',
] as const
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number]

export const COMPLAINT_STATUSES = ['OPEN', 'IN_REVIEW', 'ESCALATED', 'RESOLVED', 'CLOSED'] as const
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number]

export const NOTIFICATION_TYPES = ['INFO', 'SUCCESS', 'WARNING', 'ERROR'] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const AUDIT_ACTIONS = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'STATUS_CHANGE',
  'LOGIN',
  'LOGOUT',
  'RESET_DATA',
] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

/* -------------------------------------------------------------------------- */
/*                               Shared shapes                                */
/* -------------------------------------------------------------------------- */

export interface LocationRef {
  division: string
  district: string
  upazila: string
  union: string
  ward: string
  village: string
}

export interface PaginationParams {
  page: number
  pageSize: number
}

export type SortDirection = 'asc' | 'desc'

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/* -------------------------------------------------------------------------- */
/*                                   Users                                    */
/* -------------------------------------------------------------------------- */

export interface User {
  id: UUID
  name: string
  email: string
  role: Role
  phone: string
  designation: string
  organization: string
  createdAt: ISODate
  isActive: boolean
}

export interface AuthSession {
  user: User
  signedInAt: ISODate
}

/* -------------------------------------------------------------------------- */
/*                                 Campaigns                                  */
/* -------------------------------------------------------------------------- */

export interface CampaignEligibilityRules {
  /** Maximum monthly household income (BDT) allowed for this campaign. */
  maxMonthlyIncomeBdt: number
  requireVerifiedHousehold: boolean
  requireApprovedApplication: boolean
  excludeOpenFraudAlerts: boolean
  minHouseholdSize: number
  maxHouseholdSize: number
}

export interface Campaign {
  id: UUID
  code: string
  title: string
  description: string
  disasterType: DisasterType
  category: CampaignCategory
  status: CampaignStatus
  priority: Priority
  startDate: ISODate
  endDate: ISODate
  targetBeneficiaries: number
  budgetBdt: number
  /** Administrative base: division, district, upazila and union of the campaign. */
  location: LocationRef
  /** Wards covered by the campaign (multi-select). */
  affectedWards: string[]
  /** Villages / paras covered by the campaign (multi-select). */
  affectedVillages: string[]
  coordinatorId: UUID
  assignedOfficerIds: UUID[]
  eligibilityRules: CampaignEligibilityRules
  cancelledAt: ISODate | null
  cancellationReason: string | null
  createdAt: ISODate
  updatedAt: ISODate
}

export type CreateCampaignDto = Omit<Campaign, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type UpdateCampaignDto = Partial<CreateCampaignDto>

export interface CampaignQuery extends PaginationParams {
  search?: string
  status?: CampaignStatus | 'ALL'
  disasterType?: DisasterType | 'ALL'
  category?: CampaignCategory | 'ALL'
  priority?: Priority | 'ALL'
  division?: string | 'ALL'
  coordinatorId?: UUID
  /** Restricts results to campaigns where this user is coordinator or an assigned field officer. */
  assignedOfficerId?: UUID
  sortBy?:
    | 'title'
    | 'status'
    | 'startDate'
    | 'endDate'
    | 'targetBeneficiaries'
    | 'budgetBdt'
    | 'createdAt'
  sortDirection?: SortDirection
}

export interface CampaignStats {
  campaignId: UUID
  approvedBeneficiaries: number
  deliveredHouseholds: number
  budgetUtilizedBdt: number
  openFraudAlerts: number
  progressPercent: number
}

/* -------------------------------------------------------------------------- */
/*                                Beneficiaries                               */
/* -------------------------------------------------------------------------- */

export interface Beneficiary {
  id: UUID
  code: string
  /** Login account for the beneficiary portal, when one exists. */
  userId: UUID | null
  fullName: string
  fatherName: string
  motherName: string
  nid: string
  birthRegistrationNumber: string
  phone: string
  gender: Gender
  dateOfBirth: ISODate
  /** Local demo portrait path or a small inline data URL. */
  photographUrl: string | null
  householdSize: number
  childrenCount: number
  elderlyCount: number
  disabilityCount: number
  monthlyIncomeBdt: number
  occupation: string
  housingCondition: HousingCondition
  location: LocationRef
  detailedAddress: string
  disasterType: DisasterType
  damageCategory: DamageCategory
  houseDamage: DamageLevel
  livelihoodDamage: DamageLevel
  displacementStatus: DisplacementStatus
  disasterDescription: string
  status: BeneficiaryStatus
  riskLevel: RiskLevel
  registeredAt: ISODate
  verifiedAt: ISODate | null
  verifiedBy: UUID | null
  campaignIds: UUID[]
  notes: string
}

const BENEFICIARY_WRITABLE_KEYS = [
  'fullName',
  'fatherName',
  'motherName',
  'nid',
  'birthRegistrationNumber',
  'phone',
  'gender',
  'dateOfBirth',
  'photographUrl',
  'householdSize',
  'childrenCount',
  'elderlyCount',
  'disabilityCount',
  'monthlyIncomeBdt',
  'occupation',
  'housingCondition',
  'location',
  'detailedAddress',
  'disasterType',
  'damageCategory',
  'houseDamage',
  'livelihoodDamage',
  'displacementStatus',
  'disasterDescription',
  'notes',
] as const

export type CreateBeneficiaryDto = Pick<Beneficiary, (typeof BENEFICIARY_WRITABLE_KEYS)[number]> & {
  /** Campaigns the household is enrolling in at the time of registration. */
  campaignIds?: UUID[]
}
export type UpdateBeneficiaryDto = Partial<CreateBeneficiaryDto>

export interface BeneficiaryQuery extends PaginationParams {
  search?: string
  status?: BeneficiaryStatus | 'ALL'
  riskLevel?: RiskLevel | 'ALL'
  division?: string | 'ALL'
  campaignId?: UUID | 'ALL'
  disasterType?: DisasterType | 'ALL'
  housingCondition?: HousingCondition | 'ALL'
  damageCategory?: DamageCategory | 'ALL'
  /** Assignment scope: matches households linked to any of these campaigns. */
  campaignIds?: UUID[]
  /** Assignment scope: matches households verified by this officer. */
  verifiedBy?: UUID
  sortBy?: 'fullName' | 'registeredAt' | 'householdSize' | 'monthlyIncomeBdt'
  sortDirection?: SortDirection
}

export interface BeneficiaryApplicationSummary {
  application: Application
  campaignCode: string
  campaignTitle: string
  campaignStatus: CampaignStatus | null
  duplicateRisk: RiskLevel | 'NONE'
}

export interface BeneficiaryActivityEntry {
  id: string
  kind: 'registered' | 'verified' | 'updated' | 'application' | 'document' | 'duplicate' | 'note'
  title: string
  description: string | null
  timestamp: ISODate
  actorName: string | null
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'navy'
}

export interface BeneficiaryProfileStats {
  applicationCount: number
  openApplicationCount: number
  eligibleApplicationCount: number
  documentCount: number
  verifiedDocumentCount: number
  pendingDocumentCount: number
}

export interface BeneficiaryProfileData {
  beneficiary: Beneficiary
  applications: BeneficiaryApplicationSummary[]
  documents: BeneficiaryDocument[]
  activity: BeneficiaryActivityEntry[]
  eligibility: EligibilityEvaluation
  stats: BeneficiaryProfileStats
}

/* -------------------------------------------------------------------------- */
/*                       Applications & verifications                         */
/* -------------------------------------------------------------------------- */

export interface ApplicationPersonalInfo {
  fullName: string
  fatherName: string
  motherName: string
  dateOfBirth: ISODate
  gender: Gender
  phone: string
  nid: string
  birthRegistrationNumber: string
  photographUrl: string | null
}

export interface ApplicationHouseholdInfo {
  householdSize: number
  childrenCount: number
  elderlyCount: number
  disabilityCount: number
  occupation: string
  monthlyIncomeBdt: number
  housingCondition: HousingCondition
}

export interface ApplicationAddressInfo extends LocationRef {
  detailedAddress: string
}

export interface ApplicationDisasterInfo {
  disasterType: DisasterType
  damageCategory: DamageCategory
  houseDamage: DamageLevel
  livelihoodDamage: DamageLevel
  displacementStatus: DisplacementStatus
  description: string
}

export interface ApplicationStatusEvent {
  status: ApplicationStatus
  at: ISODate
  byId: UUID | null
  byName: string
  note: string | null
}

export interface Application {
  id: UUID
  code: string
  campaignId: UUID
  beneficiaryId: UUID
  status: ApplicationStatus
  householdSize: number
  /**
   * Submission timestamp. Drafts carry their creation timestamp here; use
   * `updatedAt` for the last save and `history` for the actual submission event.
   */
  submittedAt: ISODate
  reviewedAt: ISODate | null
  reviewedBy: UUID | null
  decisionNotes: string | null
  personal: ApplicationPersonalInfo
  household: ApplicationHouseholdInfo
  address: ApplicationAddressInfo
  disaster: ApplicationDisasterInfo
  submittedBy: UUID | null
  lastUpdatedBy: UUID | null
  createdAt: ISODate
  updatedAt: ISODate
  history: ApplicationStatusEvent[]
}

export type CreateApplicationDto = Omit<Application, 'id' | 'code' | 'createdAt' | 'updatedAt'>
export type UpdateApplicationDto = Partial<Omit<Application, 'id' | 'code' | 'createdAt'>>

export interface ApplicationQuery extends PaginationParams {
  search?: string
  status?: ApplicationStatus | 'ALL'
  campaignId?: UUID | 'ALL'
  disasterType?: DisasterType | 'ALL'
  duplicateRisk?: RiskLevel | 'ALL'
  duplicateReview?: 'PENDING_REVIEW' | 'REVIEWED' | 'ALL'
  /** Assignment scope for field officers (applications in these campaigns). */
  assignedCampaignIds?: UUID[]
  sortBy?: 'submittedAt' | 'updatedAt' | 'status' | 'code'
  sortDirection?: SortDirection
}

export type DuplicateOverallReviewStatus = 'NO_MATCHES' | 'PENDING_REVIEW' | 'REVIEWED'

export interface DuplicateReason {
  type: DuplicateMatchType
  label: string
  detail: string
  risk: RiskLevel
  confidence: number
}

export interface DuplicateReviewRecord {
  id: UUID
  applicationId: UUID
  /** Stable key for the matched record, e.g. `beneficiary:<id>` or `application:<id>`. */
  matchKey: string
  status: DuplicateReviewStatus
  riskLevel: RiskLevel
  reasonSummary: string
  reviewerId: UUID | null
  reviewerName: string | null
  notes: string | null
  reviewedAt: ISODate | null
  createdAt: ISODate
}

export interface DuplicateCandidate {
  key: string
  matchedBeneficiaryId: UUID | null
  matchedBeneficiaryCode: string | null
  matchedBeneficiaryName: string | null
  matchedBeneficiaryStatus: BeneficiaryStatus | null
  matchedApplicationId: UUID | null
  matchedApplicationCode: string | null
  matchedApplicationStatus: ApplicationStatus | null
  matchedCampaignTitle: string | null
  reasons: DuplicateReason[]
  confidence: number
  riskLevel: RiskLevel
  reviewStatus: DuplicateReviewStatus
  review: DuplicateReviewRecord | null
}

export interface DuplicateSummary {
  matches: DuplicateCandidate[]
  totalMatches: number
  highRiskCount: number
  mediumRiskCount: number
  lowRiskCount: number
  overallRisk: RiskLevel | 'NONE'
  reviewStatus: DuplicateOverallReviewStatus
  pendingReviews: number
  confirmedDuplicates: number
  clearedMatches: number
}

export interface ApplicationListRow {
  application: Application
  beneficiaryName: string
  beneficiaryCode: string
  campaignCode: string
  campaignTitle: string
  campaignStatus: CampaignStatus | null
  duplicateRisk: RiskLevel | 'NONE'
  duplicateMatches: number
  duplicatePending: number
  duplicateConfirmed: number
  duplicateReviewStatus: DuplicateOverallReviewStatus
}

export interface ApplicationOverviewStats {
  total: number
  drafts: number
  submitted: number
  pendingReview: number
  pendingVerification: number
  verified: number
  eligible: number
  ineligibleOrRejected: number
  highRiskDuplicates: number
  pendingDuplicateReview: number
}

export interface ApplicationActivityEntry {
  id: string
  kind: 'created' | 'submitted' | 'status' | 'document' | 'duplicate' | 'verification'
  title: string
  description: string | null
  timestamp: ISODate
  actorName: string | null
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'navy'
}

export interface ApplicationEditData {
  application: Application
  documents: BeneficiaryDocument[]
}

export interface ApplicationDetailData {
  application: Application
  beneficiary: Beneficiary | null
  campaign: Campaign | null
  documents: BeneficiaryDocument[]
  duplicate: DuplicateSummary
  eligibility: EligibilityEvaluation | null
  activity: ApplicationActivityEntry[]
  allowedTransitions: ApplicationStatus[]
}

export interface BeneficiaryDocument {
  id: UUID
  code: string
  beneficiaryId: UUID
  applicationId: UUID | null
  category: DocumentCategory
  fileName: string
  mimeType: string
  sizeBytes: number
  source: DocumentSource
  /** Safe demo attachment key resolved by the preview component. */
  attachmentKey: string
  status: DocumentStatus
  notes: string | null
  uploadedAt: ISODate
  uploadedBy: UUID | null
  uploadedByName: string
  reviewedAt: ISODate | null
  reviewedBy: UUID | null
  reviewedByName: string | null
}

export type CreateDocumentDto = Omit<
  BeneficiaryDocument,
  'id' | 'code' | 'uploadedAt' | 'reviewedAt' | 'reviewedBy' | 'reviewedByName'
>
export type UpdateDocumentDto = Partial<
  Pick<BeneficiaryDocument, 'category' | 'fileName' | 'notes' | 'status' | 'reviewedAt' | 'reviewedBy' | 'reviewedByName'>
>

export interface DocumentQuery extends PaginationParams {
  search?: string
  category?: DocumentCategory | 'ALL'
  status?: DocumentStatus | 'ALL'
  beneficiaryId?: UUID
  applicationId?: UUID
  sortBy?: 'uploadedAt' | 'fileName' | 'category' | 'status'
  sortDirection?: SortDirection
}

export interface DocumentListRow {
  document: BeneficiaryDocument
  beneficiaryName: string
  beneficiaryCode: string
  beneficiaryPhotographUrl: string | null
  applicationCode: string | null
  campaignTitle: string | null
}

export interface DocumentOverview {
  total: number
  pending: number
  verified: number
  rejected: number
  linkedToApplications: number
}

export interface Verification {
  id: UUID
  applicationId: UUID
  beneficiaryId: UUID
  officerId: UUID
  method: VerificationMethod
  status: VerificationStatus
  score: number | null
  scheduledAt: ISODate
  completedAt: ISODate | null
  findings: string | null
}

/* -------------------------------------------------------------------------- */
/*                          Inventory & distributions                         */
/* -------------------------------------------------------------------------- */

export interface InventoryItem {
  id: UUID
  sku: string
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  quantityOnHand: number
  quantityReserved: number
  reorderLevel: number
  warehouse: string
  unitCostBdt: number
  expiryDate: ISODate | null
  updatedAt: ISODate
}

export interface Distribution {
  id: UUID
  code: string
  campaignId: UUID
  beneficiaryId: UUID
  inventoryItemId: UUID
  quantity: number
  unit: InventoryUnit
  status: DistributionStatus
  scheduledAt: ISODate
  deliveredAt: ISODate | null
  officerId: UUID
  location: LocationRef
}

/* -------------------------------------------------------------------------- */
/*                             Fraud & complaints                             */
/* -------------------------------------------------------------------------- */

export interface FraudAlert {
  id: UUID
  code: string
  type: FraudAlertType
  severity: Severity
  status: FraudAlertStatus
  beneficiaryId: UUID | null
  campaignId: UUID | null
  applicationId: UUID | null
  distributionId: UUID | null
  summary: string
  detail: string
  detectedAt: ISODate
  assignedTo: UUID | null
  resolvedAt: ISODate | null
  resolution: string | null
}

export interface Complaint {
  id: UUID
  ticketNo: string
  beneficiaryId: UUID | null
  campaignId: UUID | null
  category: ComplaintCategory
  subject: string
  description: string
  priority: Priority
  status: ComplaintStatus
  submittedAt: ISODate
  assignedTo: UUID | null
  resolvedAt: ISODate | null
  resolution: string | null
}

/* -------------------------------------------------------------------------- */
/*                       Notifications, audit & dashboard                     */
/* -------------------------------------------------------------------------- */

export interface Notification {
  id: UUID
  userId: UUID
  title: string
  message: string
  type: NotificationType
  read: boolean
  createdAt: ISODate
  href: string | null
}

export interface AuditLog {
  id: UUID
  actorId: UUID | null
  actorName: string
  actorRole: Role | 'SYSTEM'
  action: AuditAction
  entityType: string
  entityId: UUID | null
  summary: string
  createdAt: ISODate
}

export interface AuditQuery extends PaginationParams {
  search?: string
  action?: AuditAction | 'ALL'
  entityType?: string | 'ALL'
}

/* -------------------------------------------------------------------------- */
/*                                 Dashboards                                 */
/* -------------------------------------------------------------------------- */

export interface DashboardQuery {
  /** Inclusive lower bound of the reporting period (yyyy-MM-dd or ISO date-time). */
  from?: ISODate
  /** Inclusive upper bound of the reporting period (yyyy-MM-dd or ISO date-time). */
  to?: ISODate
  /** Restrict every widget to one campaign; `ALL` keeps the full scope. */
  campaignId?: UUID | 'ALL'
}

export interface DashboardCampaignOption {
  id: UUID
  code: string
  title: string
  status: CampaignStatus
}

export interface DashboardFilterState {
  from: ISODate | null
  to: ISODate | null
  campaignId: UUID | null
  campaignLabel: string
  periodLabel: string
  isFiltered: boolean
}

export interface MonthlyDistributionPoint {
  month: string
  label: string
  delivered: number
  scheduled: number
  valueBdt: number
}

export interface RegistrationTrendPoint {
  month: string
  label: string
  registered: number
  verified: number
}

export interface FraudTrendPoint {
  month: string
  label: string
  detected: number
  critical: number
}

export interface CampaignStatusSlice {
  status: CampaignStatus
  count: number
}

export interface GeographicDistributionPoint {
  division: string
  count: number
  verified: number
}

export interface InventoryConsumptionPoint {
  category: InventoryCategory
  deliveries: number
  valueBdt: number
}

export interface InventoryCategoryOverview {
  category: InventoryCategory
  itemCount: number
  quantityOnHand: number
  quantityReserved: number
  valueBdt: number
  lowStockItems: number
}

export interface RecentDistributionRow {
  id: UUID
  code: string
  campaignId: UUID
  campaignTitle: string
  beneficiaryId: UUID
  beneficiaryName: string
  beneficiaryCode: string
  itemName: string
  unit: InventoryUnit
  quantity: number
  valueBdt: number
  status: DistributionStatus
  scheduledAt: ISODate
  deliveredAt: ISODate | null
  officerName: string
}

export interface PendingApprovalRow {
  id: UUID
  code: string
  campaignId: UUID
  campaignTitle: string
  beneficiaryId: UUID
  beneficiaryName: string
  beneficiaryCode: string
  householdSize: number
  status: ApplicationStatus
  submittedAt: ISODate
}

export interface CriticalAlertRow {
  id: UUID
  code: string
  type: FraudAlertType
  severity: Severity
  status: FraudAlertStatus
  summary: string
  detectedAt: ISODate
  beneficiaryName: string | null
  campaignTitle: string | null
}

export interface CampaignPerformanceRow {
  campaignId: UUID
  code: string
  title: string
  status: CampaignStatus
  priority: Priority
  managerName: string
  district: string
  upazila: string
  target: number
  approved: number
  progressPercent: number
  packagesDelivered: number
  householdsDelivered: number
  budgetBdt: number
  budgetUtilizedBdt: number
  budgetUtilizationPercent: number
  openFraudAlerts: number
}

export interface AdminDashboardStats {
  totalCampaigns: number
  activeCampaigns: number
  registeredBeneficiaries: number
  registeredInPeriod: number
  pendingApplications: number
  pendingApplicationsInPeriod: number
  verifiedBeneficiaries: number
  verifiedInPeriod: number
  eligibleBeneficiaries: number
  pendingEligibility: number
  distributedPackages: number
  deliveredHouseholds: number
  distributionValueBdt: number
  inventorySkus: number
  inventoryValueBdt: number
  lowStockItems: number
  openFraudAlerts: number
  criticalAlerts: number
  pendingComplaints: number
}

export interface AdminDashboardData {
  role: 'ADMIN'
  generatedAt: ISODate
  filter: DashboardFilterState
  campaignOptions: DashboardCampaignOption[]
  stats: AdminDashboardStats
  distributionTrend: MonthlyDistributionPoint[]
  registrationTrend: RegistrationTrendPoint[]
  campaignStatusDistribution: CampaignStatusSlice[]
  geographicDistribution: GeographicDistributionPoint[]
  inventoryConsumption: InventoryConsumptionPoint[]
  inventoryOverview: InventoryCategoryOverview[]
  fraudAlertTrend: FraudTrendPoint[]
  recentActivity: AuditLog[]
  recentDistributions: RecentDistributionRow[]
  pendingApprovals: PendingApprovalRow[]
  criticalAlerts: CriticalAlertRow[]
  campaignPerformance: CampaignPerformanceRow[]
}

export interface FieldOfficerStats {
  assignedCampaigns: number
  activeCampaigns: number
  assignedBeneficiaries: number
  pendingVerification: number
  completedVerifications: number
  scheduledVerifications: number
  eligibleBeneficiaries: number
  pendingDistributions: number
  deliveredInPeriod: number
  aidValueInPeriodBdt: number
}

export interface OfficerAssignment {
  campaignId: UUID
  code: string
  title: string
  status: CampaignStatus
  priority: Priority
  category: CampaignCategory
  district: string
  upazila: string
  union: string
  startDate: ISODate
  endDate: ISODate
  target: number
  approved: number
  progressPercent: number
  eligibleHouseholds: number
  pendingVerifications: number
  deliveredHouseholds: number
  upcomingDistributions: number
}

export interface OfficerActivity {
  id: string
  kind: 'VERIFICATION' | 'DISTRIBUTION'
  title: string
  subject: string
  campaignTitle: string
  location: string
  scheduledAt: ISODate
  status: VerificationStatus | DistributionStatus
  meta: string
}

export interface OfficerVerificationRow {
  id: UUID
  applicationCode: string
  beneficiaryId: UUID
  beneficiaryName: string
  beneficiaryCode: string
  campaignTitle: string
  method: VerificationMethod
  status: VerificationStatus
  score: number | null
  scheduledAt: ISODate
  completedAt: ISODate | null
  findings: string | null
}

export interface OfficerDistributionRow {
  id: UUID
  code: string
  beneficiaryName: string
  beneficiaryCode: string
  campaignTitle: string
  itemName: string
  unit: InventoryUnit
  quantity: number
  status: DistributionStatus
  scheduledAt: ISODate
  deliveredAt: ISODate | null
}

export interface FieldOfficerDashboardData {
  role: 'FIELD_OFFICER'
  generatedAt: ISODate
  filter: DashboardFilterState
  campaignOptions: DashboardCampaignOption[]
  stats: FieldOfficerStats
  assignments: OfficerAssignment[]
  upcomingActivities: OfficerActivity[]
  verificationRecords: OfficerVerificationRow[]
  distributionActivities: OfficerDistributionRow[]
}

/* -------------------------------------------------------------------------- */
/*                          Eligibility & beneficiary view                    */
/* -------------------------------------------------------------------------- */

export const ELIGIBILITY_STATUSES = ['ELIGIBLE', 'PENDING', 'NOT_ELIGIBLE'] as const
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number]

export interface EligibilityCheck {
  key: 'verification' | 'income' | 'application' | 'fraud' | 'household'
  label: string
  passed: boolean
  detail: string
}

export interface EligibilityEvaluation {
  status: EligibilityStatus
  summary: string
  checks: EligibilityCheck[]
  incomeCeilingBdt: number
}

export type ProgressStepState = 'complete' | 'current' | 'upcoming' | 'blocked'

export interface ApplicationProgressStep {
  key: string
  title: string
  description: string
  state: ProgressStepState
  timestamp: ISODate | null
}

export interface ApplicationTimeline {
  applicationId: UUID
  applicationCode: string
  campaignTitle: string
  status: ApplicationStatus
  steps: ApplicationProgressStep[]
}

export type ReliefPackageStatus = DistributionStatus | 'AWAITING'

export interface ReliefPackageItem {
  distributionId: UUID
  inventoryItemId: UUID
  name: string
  unit: InventoryUnit
  quantity: number
  valueBdt: number
  status: DistributionStatus
  scheduledAt: ISODate
  deliveredAt: ISODate | null
}

export interface ApprovedReliefPackage {
  applicationId: UUID
  applicationCode: string
  campaignId: UUID
  campaignTitle: string
  approvedAt: ISODate | null
  status: ReliefPackageStatus
  items: ReliefPackageItem[]
  totalValueBdt: number
}

export interface BeneficiaryPortalSummary {
  applicationCount: number
  approvedApplications: number
  deliveredPackages: number
  upcomingDeliveries: number
  receivedValueBdt: number
  unreadNotifications: number
  totalNotifications: number
  openComplaints: number
  totalComplaints: number
}

export interface BeneficiaryPortalData {
  beneficiary: Beneficiary
  applications: Array<{ application: Application; campaignTitle: string }>
  distributions: Array<{
    distribution: Distribution
    campaignTitle: string
    itemName: string
    itemUnit: InventoryUnit
  }>
  notifications: Notification[]
  complaints: Complaint[]
  openComplaints: number
  verification: Verification | null
  verifications: Array<{ verification: Verification; campaignTitle: string }>
  eligibility: EligibilityEvaluation
  approvedPackage: ApprovedReliefPackage | null
  applicationTimelines: ApplicationTimeline[]
  summary: BeneficiaryPortalSummary
}

/* -------------------------------------------------------------------------- */
/*                            Campaign management                             */
/* -------------------------------------------------------------------------- */

export type ActivityTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'navy'

export interface CampaignBudgetSummary {
  allocatedBdt: number
  spentBdt: number
  committedBdt: number
  /** Allocated budget not yet spent or committed (can be negative when over-committed). */
  remainingBdt: number
  utilizationPercent: number
  committedPercent: number
  totalUtilizedPercent: number
}

export interface CampaignBeneficiaryRow {
  beneficiary: Beneficiary
  applicationId: UUID | null
  applicationCode: string | null
  applicationStatus: ApplicationStatus | null
  eligibilityStatus: EligibilityStatus
  eligibilitySummary: string
  deliveredPackages: number
}

export interface CampaignApplicationRow {
  id: UUID
  code: string
  beneficiaryId: UUID
  beneficiaryName: string
  beneficiaryCode: string
  householdSize: number
  status: ApplicationStatus
  submittedAt: ISODate
  reviewedAt: ISODate | null
  decisionNotes: string | null
  reviewedByName: string | null
}

export interface CampaignDistributionRow {
  id: UUID
  code: string
  beneficiaryId: UUID
  beneficiaryName: string
  beneficiaryCode: string
  inventoryItemId: UUID
  itemName: string
  unit: InventoryUnit
  quantity: number
  valueBdt: number
  status: DistributionStatus
  scheduledAt: ISODate
  deliveredAt: ISODate | null
  officerId: UUID
  officerName: string
}

export interface CampaignInventoryRow {
  inventoryItemId: UUID
  sku: string
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  deliveredQuantity: number
  plannedQuantity: number
  totalQuantity: number
  valueBdt: number
  householdCount: number
  quantityOnHand: number
  quantityReserved: number
  reorderLevel: number
  warehouse: string
  unitCostBdt: number
}

export interface CampaignOfficerRow {
  id: UUID
  name: string
  email: string
  role: Role
  designation: string
  organization: string
  phone: string
  isCoordinator: boolean
  portfolioAssignments: number
  completedVerifications: number
  pendingVerifications: number
  deliveredDistributions: number
}

export interface CampaignActivityEntry {
  id: string
  kind: 'status' | 'update' | 'create' | 'assignment' | 'eligibility' | 'application' | 'distribution'
  title: string
  description: string
  timestamp: ISODate
  actorName: string | null
  tone: ActivityTone
}

export interface CampaignDetailStats {
  targetHouseholds: number
  registeredHouseholds: number
  verifiedHouseholds: number
  eligibleHouseholds: number
  pendingEligibility: number
  approvedApplications: number
  pendingApplications: number
  rejectedApplications: number
  deliveredHouseholds: number
  deliveredPackages: number
  pendingDistributions: number
  progressPercent: number
  coveragePercent: number
  openFraudAlerts: number
  assignedOfficers: number
  affectedWards: number
  affectedVillages: number
  daysRemaining: number
}

export interface CampaignEligibilitySummary {
  total: number
  eligible: number
  pending: number
  notEligible: number
}

export interface CampaignDetailData {
  campaign: Campaign
  coordinator: User | null
  assignedOfficers: User[]
  coordinatorName: string
  beneficiaries: CampaignBeneficiaryRow[]
  applications: CampaignApplicationRow[]
  distributions: CampaignDistributionRow[]
  inventory: CampaignInventoryRow[]
  officers: CampaignOfficerRow[]
  activity: CampaignActivityEntry[]
  budget: CampaignBudgetSummary
  stats: CampaignDetailStats
  eligibilitySummary: CampaignEligibilitySummary
  canReceiveDistributions: boolean
}

export interface CampaignOverviewRow {
  campaign: Campaign
  coordinatorName: string
  registeredHouseholds: number
  approvedApplications: number
  deliveredHouseholds: number
  progressPercent: number
  budgetSpentBdt: number
  budgetUtilizationPercent: number
}

export interface CampaignOverviewDisasterRow {
  disasterType: DisasterType
  campaigns: number
  budgetBdt: number
  targetHouseholds: number
}

export interface CampaignOverviewData {
  totalCampaigns: number
  activeCampaigns: number
  pausedCampaigns: number
  draftCampaigns: number
  completedCampaigns: number
  cancelledCampaigns: number
  totalBudgetBdt: number
  spentBdt: number
  committedBdt: number
  remainingBdt: number
  budgetUtilizationPercent: number
  targetHouseholds: number
  registeredHouseholds: number
  approvedApplications: number
  deliveredHouseholds: number
  assignedOfficers: number
  statusSlices: CampaignStatusSlice[]
  disasterBreakdown: CampaignOverviewDisasterRow[]
  featured: CampaignOverviewRow[]
  recentActivity: CampaignActivityEntry[]
}
