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

/** Permission actions shown in the administration permission matrix. */
export const PERMISSION_ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'manage'] as const
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number]

/** Field officer / staff work status managed in Phase 13 administration. */
export const WORK_STATUSES = ['ACTIVE', 'ON_LEAVE', 'INACTIVE'] as const
export type WorkStatus = (typeof WORK_STATUSES)[number]

export const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD MMM YYYY'] as const
export type AppDateFormat = (typeof DATE_FORMATS)[number]

export const CURRENCY_CODES = ['BDT', 'USD'] as const
export type AppCurrencyCode = (typeof CURRENCY_CODES)[number]

export const TIME_FORMATS = ['12H', '24H'] as const
export type AppTimeFormat = (typeof TIME_FORMATS)[number]

export const APP_LANGUAGES = ['EN', 'BN'] as const
export type AppLanguage = (typeof APP_LANGUAGES)[number]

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
  'WATER',
  'MEDICINE',
  'HYGIENE',
  'CLOTHING',
  'SHELTER',
  'OTHER',
] as const
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number]

export const INVENTORY_UNITS = ['KG', 'LITER', 'PACK', 'PIECE', 'KIT', 'SACK'] as const
export type InventoryUnit = (typeof INVENTORY_UNITS)[number]

export const INVENTORY_ITEM_STATUSES = ['ACTIVE', 'INACTIVE'] as const
export type InventoryItemStatus = (typeof INVENTORY_ITEM_STATUSES)[number]

export const INVENTORY_STOCK_STATES = [
  'IN_STOCK',
  'LOW_STOCK',
  'OUT_OF_STOCK',
  'EXPIRED',
  'INACTIVE',
] as const
export type InventoryStockState = (typeof INVENTORY_STOCK_STATES)[number]

export const INVENTORY_TRANSACTION_TYPES = [
  'STOCK_RECEIVED',
  'STOCK_ADJUSTMENT',
  'STOCK_TRANSFER',
  'STOCK_RESERVED',
  'STOCK_RELEASED',
  'STOCK_DISTRIBUTED',
] as const
export type InventoryTransactionType = (typeof INVENTORY_TRANSACTION_TYPES)[number]

export const INVENTORY_TRANSACTION_DIRECTIONS = ['IN', 'OUT'] as const
export type InventoryTransactionDirection = (typeof INVENTORY_TRANSACTION_DIRECTIONS)[number]

export const RELIEF_PACKAGE_STATUSES = ['ACTIVE', 'INACTIVE'] as const
export type ReliefPackageStatus = (typeof RELIEF_PACKAGE_STATUSES)[number]

export const PACKAGE_AVAILABILITY_STATES = ['AVAILABLE', 'PARTIAL', 'UNAVAILABLE'] as const
export type PackageAvailabilityState = (typeof PACKAGE_AVAILABILITY_STATES)[number]

export const DISTRIBUTION_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'REQUIRES_REVIEW',
] as const
export type DistributionStatus = (typeof DISTRIBUTION_STATUSES)[number]

export const DISTRIBUTION_CONFIRMATION_METHODS = [
  'MANUAL',
  'SIGNATURE',
  'OTP',
  'QR_CODE',
  'BIOMETRIC',
] as const
export type DistributionConfirmationMethod = (typeof DISTRIBUTION_CONFIRMATION_METHODS)[number]

export const DISTRIBUTION_EVENT_KINDS = [
  'CREATED',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'FLAGGED',
  'RETURNED',
] as const
export type DistributionEventKind = (typeof DISTRIBUTION_EVENT_KINDS)[number]

export const ENTITLEMENT_STATUSES = ['AVAILABLE', 'RESERVED', 'CONSUMED', 'REVOKED'] as const
export type EntitlementStatus = (typeof ENTITLEMENT_STATUSES)[number]

export const FRAUD_ALERT_TYPES = [
  'DUPLICATE_IDENTITY',
  'REPEATED_CLAIM',
  'LOCATION_MISMATCH',
  'INCOME_DISCREPANCY',
  'DOCUMENT_TAMPERING',
  'OFFICER_ANOMALY',
  'INVENTORY_ANOMALY',
  'UNAUTHORIZED_ACTIVITY',
  'RECORD_INCONSISTENCY',
] as const
export type FraudAlertType = (typeof FRAUD_ALERT_TYPES)[number]

export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export type Severity = (typeof SEVERITIES)[number]

export const FRAUD_ALERT_STATUSES = ['OPEN', 'UNDER_INVESTIGATION', 'RESOLVED', 'DISMISSED'] as const
export type FraudAlertStatus = (typeof FRAUD_ALERT_STATUSES)[number]

export const FRAUD_CATEGORIES = [
  'DUPLICATE_APPLICATION',
  'DUPLICATE_DISTRIBUTION',
  'UNUSUAL_DISTRIBUTION',
  'INVENTORY_IRREGULARITY',
  'UNAUTHORIZED_ACTIVITY',
  'INCONSISTENT_RECORDS',
] as const
export type FraudCategory = (typeof FRAUD_CATEGORIES)[number]

export const FRAUD_EVIDENCE_KINDS = ['DETECTION', 'UPLOAD'] as const
export type FraudEvidenceKind = (typeof FRAUD_EVIDENCE_KINDS)[number]

export const FRAUD_INVESTIGATION_EVENT_KINDS = [
  'DETECTED',
  'ASSIGNED',
  'INVESTIGATION_STARTED',
  'NOTE',
  'EVIDENCE',
  'STATUS_CHANGE',
  'RESOLVED',
  'DISMISSED',
] as const
export type FraudInvestigationEventKind = (typeof FRAUD_INVESTIGATION_EVENT_KINDS)[number]

export const COMPLAINT_CATEGORIES = [
  'RELIEF_NOT_RECEIVED',
  'INCORRECT_PACKAGE',
  'INCORRECT_QUANTITY',
  'UNFAIR_DISTRIBUTION',
  'OFFICER_MISCONDUCT',
  'APPLICATION_REJECTION',
  'VERIFICATION_ISSUE',
  'OTHER',
] as const
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number]

export const COMPLAINT_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'INVESTIGATING',
  'RESOLVED',
  'REJECTED',
  'CLOSED',
] as const
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number]

export const COMPLAINT_EVENT_KINDS = [
  'SUBMITTED',
  'STATUS_CHANGE',
  'ASSIGNED',
  'PRIORITY_CHANGE',
  'NOTE',
  'EVIDENCE',
  'RESOLVED',
  'REJECTED',
  'CLOSED',
] as const
export type ComplaintEventKind = (typeof COMPLAINT_EVENT_KINDS)[number]

export const COMPLAINT_ATTACHMENT_SOURCES = ['BENEFICIARY', 'ADMIN'] as const
export type ComplaintAttachmentSource = (typeof COMPLAINT_ATTACHMENT_SOURCES)[number]

export const NOTIFICATION_CATEGORIES = [
  'APPLICATION_UPDATE',
  'VERIFICATION_UPDATE',
  'ELIGIBILITY_DECISION',
  'DISTRIBUTION_UPDATE',
  'COMPLAINT_UPDATE',
  'CAMPAIGN_ANNOUNCEMENT',
  'SYSTEM',
  'FRAUD_INVESTIGATION_ASSIGNMENT',
] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]

export const NOTIFICATION_SEVERITIES = ['INFO', 'SUCCESS', 'WARNING', 'ERROR'] as const
export type NotificationSeverity = (typeof NOTIFICATION_SEVERITIES)[number]

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'SMS', 'PUSH'] as const
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number]

/** Channels other than the in-app notification center. Delivery is simulated. */
export const NOTIFICATION_EXTERNAL_CHANNELS = ['EMAIL', 'SMS', 'PUSH'] as const
export type NotificationExternalChannel = (typeof NOTIFICATION_EXTERNAL_CHANNELS)[number]

export const NOTIFICATION_RELATED_TYPES = [
  'APPLICATION',
  'VERIFICATION',
  'ELIGIBILITY',
  'DISTRIBUTION',
  'COMPLAINT',
  'CAMPAIGN',
  'FRAUD_ALERT',
  'INVENTORY',
  'PORTAL',
  'HOME',
] as const
export type NotificationRelatedType = (typeof NOTIFICATION_RELATED_TYPES)[number]

export const AUDIT_ACTIONS = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'STATUS_CHANGE',
  'LOGIN',
  'LOGOUT',
  'RESET_DATA',
  'ROLE_CHANGE',
  'PASSWORD_RESET',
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
  /** Phase 13 — field officer identifier (`FO-0001`) and assigned coverage. */
  officerCode?: string | null
  assignedDivision?: string | null
  assignedDistrict?: string | null
  assignedUpazila?: string | null
  workStatus?: WorkStatus
  passwordResetAt?: ISODate | null
  updatedAt?: ISODate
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
  /** Phase 07 criteria — households must reside in the campaign's affected area. */
  requireAffectedArea: boolean
  /** Phase 07 criteria — the relief application must carry a completed field verification. */
  requireVerifiedApplication: boolean
  /** Phase 07 criteria — identity and photograph documents must be on file. */
  requireRequiredDocuments: boolean
  /** Phase 07 criteria — confirmed duplicate matches block distribution until reviewed. */
  requireNoConfirmedDuplicate: boolean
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
  verificationCase: VerificationCase | null
  eligibilityAssessment: EligibilityAssessment | null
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
/*                    Phase 07 — field verification workflow                  */
/* -------------------------------------------------------------------------- */

export const VERIFICATION_CASE_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'VERIFIED',
  'REJECTED',
  'REQUIRES_INVESTIGATION',
] as const
export type VerificationCaseStatus = (typeof VERIFICATION_CASE_STATUSES)[number]

export const VERIFICATION_REPORT_OUTCOMES = [
  'VERIFIED',
  'REJECTED',
  'REQUIRES_INVESTIGATION',
] as const
export type VerificationReportOutcome = (typeof VERIFICATION_REPORT_OUTCOMES)[number]

export const VERIFICATION_EVIDENCE_KINDS = [
  'IDENTITY',
  'HOUSEHOLD',
  'ADDRESS',
  'DISASTER_DAMAGE',
  'INCOME',
  'OTHER',
] as const
export type VerificationEvidenceKind = (typeof VERIFICATION_EVIDENCE_KINDS)[number]

export interface VerificationEvidence {
  id: UUID
  kind: VerificationEvidenceKind
  label: string
  fileName: string
  /** Safe demo preview key resolved by the preview component, or `generic`. */
  attachmentKey: string
  capturedAt: ISODate
}

export interface VerificationReport {
  id: UUID
  applicationId: UUID
  outcome: VerificationReportOutcome
  verificationDate: ISODate
  submittedAt: ISODate
  submittedById: UUID
  submittedByName: string
  identity: {
    nidSighted: boolean
    nameMatches: boolean
    photoMatches: boolean
    notes: string
  }
  household: {
    verifiedMemberCount: number
    childrenCount: number
    elderlyCount: number
    disabilityCount: number
    matchesDeclared: boolean
    notes: string
  }
  address: {
    matchesDeclared: boolean
    landmark: string
    latitude: string
    longitude: string
    notes: string
  }
  disaster: {
    houseDamage: DamageLevel
    matchesDeclared: boolean
    notes: string
  }
  income: {
    verifiedMonthlyIncomeBdt: number
    matchesDeclared: boolean
    notes: string
  }
  evidence: VerificationEvidence[]
  remarks: string
}

export type VerificationCaseEventKind =
  | 'created'
  | 'assigned'
  | 'reassigned'
  | 'deadline'
  | 'started'
  | 'note'
  | 'report'
  | 'review'
  | 'status'

export interface VerificationCaseEvent {
  id: UUID
  kind: VerificationCaseEventKind
  title: string
  description: string | null
  at: ISODate
  byId: UUID | null
  byName: string
}

export interface VerificationReview {
  decision: 'ACCEPTED' | 'RETURNED'
  note: string
  reviewedAt: ISODate
  reviewedById: UUID
  reviewedByName: string
}

export interface VerificationCase {
  id: UUID
  code: string
  applicationId: UUID
  beneficiaryId: UUID
  campaignId: UUID
  status: VerificationCaseStatus
  priority: Priority
  assignedOfficerId: UUID | null
  assignedOfficerName: string | null
  assignedById: UUID | null
  assignedByName: string | null
  assignedAt: ISODate | null
  deadline: ISODate | null
  report: VerificationReport | null
  review: VerificationReview | null
  history: VerificationCaseEvent[]
  createdAt: ISODate
  updatedAt: ISODate
}

export type CreateVerificationCaseDto = Omit<
  VerificationCase,
  'id' | 'code' | 'createdAt' | 'updatedAt'
>

export interface VerificationCaseRow {
  caseId: UUID
  code: string
  status: VerificationCaseStatus
  priority: Priority
  applicationId: UUID
  applicationCode: string
  applicationStatus: ApplicationStatus
  beneficiaryId: UUID
  beneficiaryName: string
  beneficiaryCode: string
  campaignId: UUID
  campaignCode: string
  campaignTitle: string
  assignedOfficerId: UUID | null
  assignedOfficerName: string | null
  deadline: ISODate | null
  assignedAt: ISODate | null
  completedAt: ISODate | null
  isOverdue: boolean
  reportOutcome: VerificationReportOutcome | null
  reviewDecision: 'ACCEPTED' | 'RETURNED' | null
  district: string
  upazila: string
  union: string
  village: string
  hasAssessment: boolean
}

export interface VerificationCaseQuery extends PaginationParams {
  search?: string
  status?: VerificationCaseStatus | 'ALL'
  campaignId?: UUID | 'ALL'
  /** Officer id, `UNASSIGNED`, or `ALL`. */
  officerId?: UUID | 'UNASSIGNED' | 'ALL'
  /** Restrict to cases past their deadline and not yet completed. */
  overdueOnly?: boolean
  /** Restrict to submitted reports waiting for an administrator decision. */
  awaitingReview?: boolean
  sortBy?: 'deadline' | 'createdAt' | 'status'
  sortDirection?: SortDirection
}

export interface VerificationDashboardStats {
  total: number
  pending: number
  inProgress: number
  verified: number
  rejected: number
  requiresInvestigation: number
  unassigned: number
  overdue: number
  dueSoon: number
  reportsAwaitingReview: number
  awaitingEligibility: number
  completionRate: number
}

export interface VerificationOfficerLoad {
  officerId: UUID
  officerName: string
  designation: string
  organization: string
  assigned: number
  pending: number
  inProgress: number
  completed: number
  overdue: number
  awaitingReview: number
}

export interface VerificationEventRow {
  id: string
  caseId: UUID
  caseCode: string
  beneficiaryName: string
  campaignTitle: string
  kind: VerificationCaseEventKind
  title: string
  description: string | null
  at: ISODate
  byName: string
}

export interface VerificationDashboardData {
  stats: VerificationDashboardStats
  officerLoads: VerificationOfficerLoad[]
  upcomingDeadlines: VerificationCaseRow[]
  reviewQueue: VerificationCaseRow[]
  recentActivity: VerificationEventRow[]
}

export interface VerificationCaseDetailData {
  verificationCase: VerificationCase
  application: Application
  beneficiary: Beneficiary | null
  campaign: Campaign | null
  documents: BeneficiaryDocument[]
  eligibility: EligibilityAssessment | null
  officer: User | null
  canManage: boolean
  canSubmitReport: boolean
  canStart: boolean
  canReviewReport: boolean
  canResumeReport: boolean
}

/* -------------------------------------------------------------------------- */
/*                    Phase 07 — eligibility assessments                      */
/* -------------------------------------------------------------------------- */

export const ELIGIBILITY_RESULTS = ['PENDING', 'ELIGIBLE', 'INELIGIBLE', 'REQUIRES_REVIEW'] as const
export type EligibilityResult = (typeof ELIGIBILITY_RESULTS)[number]

export const ELIGIBILITY_CRITERION_KEYS = [
  'affected_area',
  'verification',
  'household',
  'income',
  'documents',
  'duplicate',
  'fraud',
] as const
export type EligibilityCriterionKey = (typeof ELIGIBILITY_CRITERION_KEYS)[number]

export interface EligibilityCriterionResult {
  key: EligibilityCriterionKey
  label: string
  passed: boolean
  detail: string
  /** HARD failures make a household automatically ineligible; REVIEW failures need an administrator. */
  severity: 'HARD' | 'REVIEW'
  required: boolean
}

export interface EligibilityRuleOutcome {
  result: EligibilityResult
  criteria: EligibilityCriterionResult[]
  explanation: string
}

export interface EligibilityAssessmentEvent {
  id: UUID
  kind: 'assessed' | 'override' | 'returned'
  title: string
  description: string | null
  at: ISODate
  byId: UUID | null
  byName: string
  result: EligibilityResult
}

export interface EligibilityOverrideRecord {
  id: UUID
  previousResult: EligibilityResult
  newResult: EligibilityResult
  reason: string
  at: ISODate
  byId: UUID
  byName: string
}

export interface EligibilityAssessment {
  id: UUID
  code: string
  applicationId: UUID
  beneficiaryId: UUID
  campaignId: UUID
  /** Final result — equals `automaticResult` unless an administrator overrode it. */
  result: EligibilityResult
  automaticResult: EligibilityResult
  explanation: string
  criteria: EligibilityCriterionResult[]
  assessedAt: ISODate
  assessedById: UUID | null
  assessedByName: string
  reviewedById: UUID | null
  reviewedByName: string | null
  reviewedAt: ISODate | null
  rulesSnapshot: CampaignEligibilityRules
  overrides: EligibilityOverrideRecord[]
  history: EligibilityAssessmentEvent[]
  updatedAt: ISODate
}

export type CreateEligibilityAssessmentDto = Omit<
  EligibilityAssessment,
  'id' | 'code' | 'updatedAt'
>

export interface EligibilityAssessmentRow {
  assessmentId: UUID | null
  applicationId: UUID
  applicationCode: string
  applicationStatus: ApplicationStatus
  beneficiaryId: UUID
  beneficiaryName: string
  beneficiaryCode: string
  campaignId: UUID
  campaignCode: string
  campaignTitle: string
  result: EligibilityResult | null
  automaticResult: EligibilityResult | null
  passedCriteria: number
  failedCriteria: number
  totalCriteria: number
  assessedAt: ISODate | null
  reviewingOfficerName: string | null
  overrideCount: number
  hasConfirmedDuplicate: boolean
  isOverridden: boolean
}

export interface EligibilityAssessmentQuery extends PaginationParams {
  search?: string
  result?: EligibilityResult | 'NOT_ASSESSED' | 'ALL'
  campaignId?: UUID | 'ALL'
  overriddenOnly?: boolean
  sortBy?: 'assessedAt' | 'beneficiaryName' | 'result'
  sortDirection?: SortDirection
}

export interface EligibilityOverviewStats {
  assessed: number
  eligible: number
  ineligible: number
  requiresReview: number
  pending: number
  overridden: number
  awaitingAssessment: number
  passedCriteriaTotal: number
  failedCriteriaTotal: number
}

export interface EligibilityCampaignCriteriaRow {
  campaignId: UUID
  code: string
  title: string
  status: CampaignStatus
  rules: CampaignEligibilityRules
  assessed: number
  eligible: number
  ineligible: number
  requiresReview: number
  pending: number
}

export interface EligibilityHistoryItem {
  id: string
  assessmentId: UUID
  assessmentCode: string
  applicationId: UUID
  applicationCode: string
  beneficiaryName: string
  campaignTitle: string
  kind: EligibilityAssessmentEvent['kind']
  title: string
  description: string | null
  result: EligibilityResult
  at: ISODate
  byName: string
}

export interface EligibilityDashboardData {
  stats: EligibilityOverviewStats
  campaignCriteria: EligibilityCampaignCriteriaRow[]
  recentHistory: EligibilityHistoryItem[]
}

export interface EligibilityDetailData {
  assessment: EligibilityAssessment
  application: Application
  beneficiary: Beneficiary | null
  campaign: Campaign | null
  verificationCase: VerificationCase | null
  /** Criteria recalculated against the current records and campaign rules. */
  current: EligibilityRuleOutcome
  rulesChanged: boolean
}

/* -------------------------------------------------------------------------- */
/*                          Inventory & distributions                         */
/* -------------------------------------------------------------------------- */

export interface InventoryItem {
  id: UUID
  /** Unique item code (item ID) shown across the workspace. */
  sku: string
  /** Product key shared by the same product stored at multiple locations. */
  productKey: string
  name: string
  category: InventoryCategory
  description: string
  unit: InventoryUnit
  quantityOnHand: number
  quantityReserved: number
  reorderLevel: number
  warehouse: string
  unitCostBdt: number
  expiryDate: ISODate | null
  status: InventoryItemStatus
  updatedAt: ISODate
}

/**
 * Immutable stock ledger entry. `previousQuantity` and `newQuantity` track the
 * item's available quantity (on hand minus reserved) before and after the
 * operation, so every movement can be reconciled line by line.
 */
export interface InventoryTransaction {
  id: UUID
  code: string
  itemId: UUID
  itemCode: string
  itemName: string
  type: InventoryTransactionType
  direction: InventoryTransactionDirection
  quantity: number
  previousQuantity: number
  newQuantity: number
  location: string
  destinationLocation: string | null
  reference: string | null
  responsibleUserId: UUID | null
  responsibleUserName: string
  reason: string
  createdAt: ISODate
}

export interface InventoryItemRow {
  item: InventoryItem
  availableQuantity: number
  stockValueBdt: number
  stockState: InventoryStockState
  expiryDays: number | null
  isExpired: boolean
  isExpiringSoon: boolean
}

export interface InventoryQuery extends PaginationParams {
  search?: string
  category?: InventoryCategory | 'ALL'
  location?: string | 'ALL'
  status?: InventoryStockState | 'ALL'
  expiry?: 'ALL' | 'EXPIRED' | 'EXPIRING_SOON' | 'OK'
  lowStockOnly?: boolean
  sortBy?: 'name' | 'category' | 'availableQuantity' | 'stockValueBdt' | 'expiryDate' | 'updatedAt'
  sortDirection?: SortDirection
}

export interface InventoryDashboardStats {
  totalItems: number
  activeItems: number
  totalOnHand: number
  totalReserved: number
  totalAvailable: number
  totalValueBdt: number
  lowStockItems: number
  outOfStockItems: number
  expiringSoonItems: number
  expiredItems: number
  locationCount: number
  transactionsLast30Days: number
  packageCount: number
}

export interface InventoryCategoryValuation {
  category: InventoryCategory
  itemCount: number
  quantityOnHand: number
  availableQuantity: number
  reservedQuantity: number
  valueBdt: number
  lowStockCount: number
}

export interface InventoryLocationSummary {
  location: string
  itemCount: number
  availableQuantity: number
  valueBdt: number
  lowStockCount: number
}

export interface InventoryDashboardData {
  stats: InventoryDashboardStats
  categories: InventoryCategoryValuation[]
  locations: InventoryLocationSummary[]
  lowStock: InventoryItemRow[]
  expiring: InventoryItemRow[]
  recentTransactions: InventoryTransaction[]
}

export interface InventoryPackageUsage {
  packageId: UUID
  packageCode: string
  packageName: string
  quantity: number
  packageStatus: ReliefPackageStatus
  requiredForOne: number
}

export interface InventoryItemDetailData {
  row: InventoryItemRow
  transactions: InventoryTransaction[]
  usedInPackages: InventoryPackageUsage[]
  otherLocations: Array<{
    itemId: UUID
    sku: string
    warehouse: string
    availableQuantity: number
    quantityOnHand: number
  }>
}

export interface InventoryTransactionQuery extends PaginationParams {
  search?: string
  type?: InventoryTransactionType | 'ALL'
  itemId?: UUID
  location?: string | 'ALL'
  direction?: InventoryTransactionDirection | 'ALL'
  sortDirection?: SortDirection
}

export interface InventoryTransactionStats {
  total: number
  received: number
  adjusted: number
  transferred: number
  reserved: number
  released: number
  distributed: number
  receivedValueBdt: number
  distributedValueBdt: number
}

export interface InventoryTransactionListData {
  items: InventoryTransaction[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  stats: InventoryTransactionStats
}

export interface InventoryCreateInput {
  sku?: string
  name: string
  category: InventoryCategory
  description: string
  unit: InventoryUnit
  initialQuantity: number
  reorderLevel: number
  warehouse: string
  unitCostBdt: number
  expiryDate: string | null
  status: InventoryItemStatus
  reference?: string | null
}

export interface InventoryUpdateInput {
  name: string
  category: InventoryCategory
  description: string
  unit: InventoryUnit
  reorderLevel: number
  warehouse: string
  unitCostBdt: number
  expiryDate: string | null
  status: InventoryItemStatus
}

export interface StockReceiveInput {
  quantity: number
  reference?: string | null
  reason: string
  expiryDate?: string | null
  unitCostBdt?: number
}

export interface StockAdjustmentInput {
  mode: 'INCREASE' | 'DECREASE' | 'SET'
  quantity: number
  reference?: string | null
  reason: string
}

export interface StockTransferInput {
  destinationLocation: string
  quantity: number
  reference?: string | null
  reason: string
}

export interface StockReservationInput {
  quantity: number
  reference?: string | null
  reason: string
}

export interface StockOperationResult {
  item: InventoryItem
  transaction: InventoryTransaction
}

export interface StockTransferResult {
  source: InventoryItem
  destination: InventoryItem
  transactions: InventoryTransaction[]
}

/* -------------------------------------------------------------------------- */
/*                              Relief packages                               */
/* -------------------------------------------------------------------------- */

export interface ReliefPackageLine {
  inventoryItemId: UUID
  quantity: number
}

export interface ReliefPackage {
  id: UUID
  code: string
  name: string
  description: string
  status: ReliefPackageStatus
  items: ReliefPackageLine[]
  campaignIds: UUID[]
  notes: string
  createdBy: UUID | null
  createdByName: string
  updatedBy: UUID | null
  updatedByName: string
  createdAt: ISODate
  updatedAt: ISODate
}

export interface ReliefPackageLineInput {
  inventoryItemId: UUID
  quantity: number
}

export interface ReliefPackageInput {
  name: string
  description: string
  status: ReliefPackageStatus
  items: ReliefPackageLineInput[]
  campaignIds: UUID[]
  notes: string
}

export interface ReliefPackageQuery extends PaginationParams {
  search?: string
  status?: ReliefPackageStatus | 'ALL'
  availability?: PackageAvailabilityState | 'ALL'
  campaignId?: UUID | 'ALL'
  sortBy?: 'name' | 'estimatedValueBdt' | 'availability' | 'updatedAt'
  sortDirection?: SortDirection
}

export interface ReliefPackageCampaignLink {
  id: UUID
  code: string
  title: string
  status: CampaignStatus
  startDate: ISODate
  endDate: ISODate
}

export interface ReliefPackageLineDetail {
  inventoryItemId: UUID
  sku: string
  name: string
  category: InventoryCategory | null
  unit: InventoryUnit | null
  quantity: number
  unitCostBdt: number
  lineValueBdt: number
  onHand: number
  reserved: number
  availableQuantity: number
  usableQuantity: number
  maxBuildable: number
  sufficient: boolean
  shortfall: number
  stockState: InventoryStockState | null
  warehouse: string | null
  expiryDate: ISODate | null
  itemActive: boolean
}

export interface ReliefPackageRow {
  pkg: ReliefPackage
  itemCount: number
  totalUnits: number
  estimatedValueBdt: number
  availability: PackageAvailabilityState
  buildablePackages: number
  shortageCount: number
  itemPreview: Array<{
    inventoryItemId: UUID
    name: string
    unit: InventoryUnit | null
    quantity: number
    sufficient: boolean
    usableQuantity: number
  }>
  campaigns: ReliefPackageCampaignLink[]
}

export interface ReliefPackageDetailData {
  pkg: ReliefPackage
  lines: ReliefPackageLineDetail[]
  itemCount: number
  totalUnits: number
  totalValueBdt: number
  availability: PackageAvailabilityState
  buildablePackages: number
  shortageCount: number
  campaigns: ReliefPackageCampaignLink[]
}

export interface ReliefPackageDashboardStats {
  totalPackages: number
  activePackages: number
  inactivePackages: number
  totalEstimatedValueBdt: number
  availablePackages: number
  partialPackages: number
  unavailablePackages: number
  linkedCampaigns: number
}

export interface ReliefPackageDashboardData {
  stats: ReliefPackageDashboardStats
  packages: ReliefPackageRow[]
}

export interface ReliefPackageFormOptions {
  inventoryItems: InventoryItemRow[]
  campaigns: ReliefPackageCampaignLink[]
}

export interface ReliefPackageOperationResult {
  pkg: ReliefPackage
  row: ReliefPackageRow
}

/* -------------------------------------------------------------------------- */
/*                       Phase 09 — distribution management                   */
/* -------------------------------------------------------------------------- */

/** One resolved inventory line held on a distribution record. */
export interface DistributionItemLine {
  inventoryItemId: UUID
  sku: string
  name: string
  category: InventoryCategory | null
  unit: InventoryUnit
  /** Quantity for one package before the package count multiplier. */
  quantityPerPackage: number
  /** Total quantity issued by this distribution line. */
  quantity: number
  unitCostBdt: number
  lineValueBdt: number
  warehouse: string
}

export interface DistributionEvent {
  id: UUID
  kind: DistributionEventKind
  title: string
  description: string | null
  at: ISODate
  byId: UUID | null
  byName: string
  status: DistributionStatus
}

/**
 * A relief package allocation for one household in one campaign.
 *
 * `entitlementKey` (`campaignId:beneficiaryId`) links the record to the
 * household's single campaign entitlement so a second, prohibited distribution
 * cannot be recorded for the same campaign.
 */
export interface Distribution {
  id: UUID
  code: string
  /** Unique entitlement key `campaignId:beneficiaryId`. */
  entitlementKey: string
  campaignId: UUID
  beneficiaryId: UUID
  packageId: UUID
  packageCode: string
  packageName: string
  /** Packages covered by this distribution (each line quantity × count). */
  packageCount: number
  officerId: UUID
  officerName: string
  distributionDate: ISODate
  location: LocationRef
  locationLabel: string
  items: DistributionItemLine[]
  totalQuantity: number
  estimatedValueBdt: number
  confirmationMethod: DistributionConfirmationMethod
  /** Simulated OTP / QR / signature reference captured at handover. */
  confirmationReference: string | null
  status: DistributionStatus
  notes: string
  receiptCode: string
  /** Reason recorded for a cancellation, review flag or returned correction. */
  reason: string | null
  /** Status to restore when a record flagged for review is returned. */
  previousStatus: DistributionStatus | null
  createdAt: ISODate
  createdById: UUID | null
  createdByName: string
  confirmedAt: ISODate | null
  completedAt: ISODate | null
  cancelledAt: ISODate | null
  updatedAt: ISODate
  history: DistributionEvent[]
}

/**
 * A household's single distribution entitlement for a campaign. The unique
 * `campaignId:beneficiaryId` key is the duplicate-distribution guard: a
 * consumed or reserved entitlement blocks any new distribution in that
 * campaign until the open record is cancelled.
 */
export interface DistributionEntitlement {
  id: UUID
  code: string
  key: string
  campaignId: UUID
  beneficiaryId: UUID
  status: EntitlementStatus
  distributionId: UUID | null
  distributionCode: string | null
  packageId: UUID | null
  issuedAt: ISODate
  updatedAt: ISODate
  reservedAt: ISODate | null
  consumedAt: ISODate | null
  releasedAt: ISODate | null
  releaseReason: string | null
}

export interface DistributionQuery extends PaginationParams {
  search?: string
  status?: DistributionStatus | 'ALL'
  campaignId?: UUID | 'ALL'
  packageId?: UUID | 'ALL'
  officerId?: UUID | 'ALL'
  from?: ISODate
  to?: ISODate
  sortBy?: 'distributionDate' | 'createdAt' | 'estimatedValueBdt' | 'code' | 'status'
  sortDirection?: SortDirection
}

export interface DistributionRow {
  distribution: Distribution
  campaignCode: string
  campaignTitle: string
  campaignStatus: CampaignStatus | null
  beneficiaryName: string
  beneficiaryCode: string
  beneficiaryPhone: string
  householdSize: number
  officerName: string
  entitlementStatus: EntitlementStatus | null
  itemCount: number
}

export interface DistributionStatusCount {
  status: DistributionStatus
  count: number
  valueBdt: number
}

export interface DistributionCampaignBreakdown {
  campaignId: UUID
  code: string
  title: string
  status: CampaignStatus
  completed: number
  pending: number
  requiresReview: number
  cancelled: number
  households: number
  valueBdt: number
}

export interface DistributionDashboardStats {
  total: number
  pending: number
  confirmed: number
  completed: number
  cancelled: number
  requiresReview: number
  completedHouseholds: number
  completedValueBdt: number
  committedValueBdt: number
  reservedValueBdt: number
  eligibleHouseholds: number
  awaitingDistribution: number
  activeCampaigns: number
}

export interface DistributionDashboardData {
  stats: DistributionDashboardStats
  statusBreakdown: DistributionStatusCount[]
  campaignBreakdown: DistributionCampaignBreakdown[]
  pendingQueue: DistributionRow[]
  recentCompleted: DistributionRow[]
}

export interface DistributionDetailData {
  distribution: Distribution
  campaign: Campaign | null
  beneficiary: Beneficiary | null
  package: ReliefPackage | null
  officer: User | null
  entitlement: DistributionEntitlement | null
  stockTransactions: InventoryTransaction[]
  receipt: DistributionReceipt
  actions: DistributionActions
}

export interface DistributionActions {
  canConfirm: boolean
  canComplete: boolean
  canCancel: boolean
  canFlag: boolean
  canResume: boolean
}

export interface DistributionReceiptItem {
  sku: string
  name: string
  unit: InventoryUnit
  quantityPerPackage: number
  quantity: number
  unitCostBdt: number
  lineValueBdt: number
}

export interface DistributionReceipt {
  receiptCode: string
  distributionCode: string
  issuedAt: ISODate
  status: DistributionStatus
  campaignCode: string
  campaignTitle: string
  beneficiaryName: string
  beneficiaryCode: string
  beneficiaryPhone: string
  householdSize: number
  packageCode: string
  packageName: string
  packageCount: number
  officerName: string
  locationLabel: string
  addressLabel: string
  distributionDate: ISODate
  completedAt: ISODate | null
  items: DistributionReceiptItem[]
  totalQuantity: number
  estimatedValueBdt: number
  confirmationMethod: DistributionConfirmationMethod
  confirmationReference: string | null
  entitlementKey: string
  notes: string
}

export interface DistributionFormOptions {
  campaigns: Array<{
    id: UUID
    code: string
    title: string
    status: CampaignStatus
    eligibleCount: number
    distributableCount: number
  }>
  officers: Array<{
    id: UUID
    name: string
    email: string
    designation: string
    campaignIds: UUID[]
  }>
  packages: ReliefPackageRow[]
}

export interface DistributionCandidateData {
  campaign: Campaign
  beneficiary: Beneficiary
  assessment: EligibilityAssessment | null
  entitlement: DistributionEntitlement | null
  previousDistributions: Distribution[]
  packages: ReliefPackageRow[]
  officers: User[]
  blockers: string[]
}

export interface EligibleBeneficiaryQuery extends PaginationParams {
  search?: string
  campaignId?: UUID | 'ALL'
  entitlementStatus?: EntitlementStatus | 'NOT_ISSUED' | 'ALL'
  readiness?: 'ALL' | 'READY' | 'BLOCKED'
  onlyDistributable?: boolean
  sortBy?: 'beneficiaryName' | 'campaignTitle' | 'assessedAt'
  sortDirection?: SortDirection
}

export interface EligibleBeneficiaryRow {
  entitlementId: UUID | null
  entitlementCode: string | null
  entitlementKey: string
  entitlementStatus: EntitlementStatus
  campaignId: UUID
  campaignCode: string
  campaignTitle: string
  campaignStatus: CampaignStatus
  beneficiaryId: UUID
  beneficiaryCode: string
  beneficiaryName: string
  beneficiaryPhone: string
  householdSize: number
  locationLabel: string
  assessmentId: UUID | null
  assessmentCode: string
  assessmentResult: EligibilityResult
  assessedAt: ISODate
  previousDistributionId: UUID | null
  previousDistributionCode: string | null
  previousDistributionStatus: DistributionStatus | null
  distributable: boolean
  blockers: string[]
}

export interface EligibleBeneficiaryListData {
  rows: EligibleBeneficiaryRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  stats: {
    eligibleHouseholds: number
    awaitingDistribution: number
    reserved: number
    consumed: number
  }
}

export interface DistributionCreateInput {
  campaignId: UUID
  beneficiaryId: UUID
  packageId: UUID
  packageCount?: number
  officerId: UUID
  distributionDate: string
  locationLabel: string
  confirmationMethod: DistributionConfirmationMethod
  notes: string
  saveAsPending?: boolean
}

export interface DistributionCompleteInput {
  confirmationMethod?: DistributionConfirmationMethod
  confirmationReference?: string | null
  receivedByName?: string
  notes?: string
}

export interface DistributionOfficerReportRow {
  officerId: UUID
  name: string
  completed: number
  pending: number
  households: number
  valueBdt: number
}

export interface DistributionPackageReportRow {
  packageId: UUID
  code: string
  name: string
  completed: number
  pending: number
  cancelled: number
  quantity: number
  valueBdt: number
}

export interface DistributionMonthlyReportRow {
  month: string
  label: string
  completed: number
  valueBdt: number
}

export interface DistributionReportData {
  generatedAt: ISODate
  totals: DistributionDashboardStats
  statusRows: DistributionStatusCount[]
  campaignRows: DistributionCampaignBreakdown[]
  packageRows: DistributionPackageReportRow[]
  officerRows: DistributionOfficerReportRow[]
  monthlyRows: DistributionMonthlyReportRow[]
  cancellations: Distribution[]
  reviewQueue: Distribution[]
}

/* -------------------------------------------------------------------------- */
/*                             Fraud & complaints                             */
/* -------------------------------------------------------------------------- */

export interface FraudRuleCondition {
  field: string
  operator: 'gte' | 'gt' | 'lte' | 'lt' | 'eq' | 'neq' | 'within' | 'outside'
  value: string | number
  description: string
}

/**
 * A configurable fraud detection rule. `threshold` is read by the evaluation
 * engine on every run, so changing it changes what the rule detects.
 */
export interface FraudRule {
  id: UUID
  code: string
  name: string
  description: string
  category: FraudCategory
  severity: Severity
  type: FraudAlertType
  enabled: boolean
  threshold: number
  thresholdUnit: string
  thresholdLabel: string
  conditionSummary: string
  conditions: FraudRuleCondition[]
  lastExecutedAt: ISODate | null
  lastRunEvaluated: number
  lastRunMatches: number
  lastRunNewAlerts: number
  lastRunDurationMs: number
  totalRuns: number
  totalMatches: number
  createdAt: ISODate
  updatedAt: ISODate
  updatedByName: string | null
}

/** Explainable evidence attached to an alert. Uploads store metadata only. */
export interface FraudEvidence {
  id: UUID
  kind: FraudEvidenceKind
  label: string
  value: string
  source: string
  entityType: string
  entityId: UUID | null
  href: string | null
  recordedAt: ISODate
  recordedByName: string
}

export interface FraudInvestigationEvent {
  id: UUID
  kind: FraudInvestigationEventKind
  title: string
  note: string | null
  at: ISODate
  byId: UUID | null
  byName: string
  status: FraudAlertStatus
  evidenceId: UUID | null
}

/**
 * A risk indicator raised by the rule engine. An alert is never proof of
 * fraud and must not be treated as a finding against a person.
 */
export interface FraudAlert {
  id: UUID
  code: string
  type: FraudAlertType
  category: FraudCategory
  ruleId: UUID | null
  ruleCode: string
  ruleName: string
  severity: Severity
  status: FraudAlertStatus
  /** Stable rule + subject key so repeat evaluations do not duplicate alerts. */
  subjectKey: string
  beneficiaryId: UUID | null
  campaignId: UUID | null
  applicationId: UUID | null
  distributionId: UUID | null
  officerId: UUID | null
  inventoryTransactionId: UUID | null
  summary: string
  detail: string
  detectionReason: string
  evidence: FraudEvidence[]
  detectedAt: ISODate
  assignedTo: UUID | null
  assignedToName: string | null
  resolvedAt: ISODate | null
  resolution: string | null
  history: FraudInvestigationEvent[]
  updatedAt: ISODate
}

export interface FraudAlertQuery extends PaginationParams {
  search?: string
  category?: FraudCategory | 'ALL'
  severity?: Severity | 'ALL'
  status?: FraudAlertStatus | 'ALL'
  ruleCode?: string | 'ALL'
  campaignId?: UUID | 'ALL'
  assignedTo?: UUID | 'ALL'
  sortBy?: 'detectedAt' | 'severity' | 'status' | 'code' | 'updatedAt'
  sortDirection?: SortDirection
}

export interface FraudAlertRow {
  alert: FraudAlert
  ruleName: string
  category: FraudCategory
  beneficiaryName: string | null
  beneficiaryCode: string | null
  campaignTitle: string | null
  campaignCode: string | null
  officerName: string | null
  distributionCode: string | null
  assignedToName: string | null
}

export interface FraudAlertDetailData {
  alert: FraudAlert
  rule: FraudRule | null
  beneficiary: Beneficiary | null
  campaign: Campaign | null
  application: Application | null
  distribution: Distribution | null
  officer: User | null
  inventoryTransaction: InventoryTransaction | null
  investigators: Array<{ id: UUID; name: string; role: Role; designation: string }>
  relatedAlerts: FraudAlert[]
}

export interface FraudCategorySummary {
  category: FraudCategory
  label: string
  total: number
  open: number
  active: number
  critical: number
  resolved: number
  dismissed: number
}

export interface FraudSeveritySummary {
  severity: Severity
  total: number
  active: number
}

export interface FraudStatusSummary {
  status: FraudAlertStatus
  count: number
}

export interface FraudAlertTrendPoint {
  month: string
  label: string
  total: number
  critical: number
  high: number
  resolved: number
}

export interface FraudHighRiskRecord {
  key: string
  kind: 'BENEFICIARY' | 'OFFICER' | 'CAMPAIGN' | 'DISTRIBUTION' | 'APPLICATION'
  id: UUID
  label: string
  sublabel: string
  href: string
  score: number
  alertCount: number
  activeAlerts: number
  highestSeverity: Severity
  categories: FraudCategory[]
}

export interface FraudRulePerformance {
  ruleId: UUID
  code: string
  name: string
  category: FraudCategory
  severity: Severity
  enabled: boolean
  lastExecutedAt: ISODate | null
  totalRuns: number
  lastRunEvaluated: number
  lastRunMatches: number
  lastRunDurationMs: number
  matches: number
  alertsRaised: number
  openAlerts: number
  resolvedAlerts: number
  dismissedAlerts: number
  /** Share of closed alerts dismissed as false positives, 0–100. */
  dismissedRate: number
}

export interface FraudDashboardStats {
  totalAlerts: number
  openAlerts: number
  criticalAlerts: number
  highAlerts: number
  underInvestigation: number
  resolvedAlerts: number
  dismissedAlerts: number
  newAlerts30Days: number
  rulesEnabled: number
  rulesTotal: number
}

export interface FraudDashboardData {
  generatedAt: ISODate
  stats: FraudDashboardStats
  categoryCounts: FraudCategorySummary[]
  severityCounts: FraudSeveritySummary[]
  statusCounts: FraudStatusSummary[]
  trend: FraudAlertTrendPoint[]
  recentIncidents: FraudAlertRow[]
  highRiskRecords: FraudHighRiskRecord[]
  rulePerformance: FraudRulePerformance[]
}

export interface FraudRuleRow {
  rule: FraudRule
  alertsRaised: number
  openAlerts: number
  resolvedAlerts: number
  dismissedAlerts: number
  dismissedRate: number
}

export interface FraudEvaluationRuleResult {
  ruleId: UUID
  code: string
  name: string
  category: FraudCategory
  severity: Severity
  enabled: boolean
  evaluatedEvents: number
  matches: number
  newAlerts: number
  durationMs: number
  lastExecutedAt: ISODate
}

export interface FraudEvaluationResult {
  runAt: ISODate
  durationMs: number
  rulesEvaluated: number
  rulesSkipped: number
  eventsEvaluated: number
  findingsTotal: number
  newAlerts: number
  results: FraudEvaluationRuleResult[]
}

export interface FraudRuleUpdateInput {
  enabled?: boolean
  threshold?: number
}

export interface FraudEvidenceUploadInput {
  label: string
  evidenceType: string
  reference?: string
  notes?: string
  sizeKb?: number
}

/* -------------------------------------------------------------------------- */
/*                           Complaints & grievances                          */
/* -------------------------------------------------------------------------- */

export interface ComplaintAttachment {
  id: UUID
  label: string
  fileName: string
  fileType: string
  sizeKb: number
  /** Beneficiary evidence is visible to the household; admin evidence is internal. */
  source: ComplaintAttachmentSource
  uploadedAt: ISODate
  uploadedByName: string
}

export interface ComplaintInternalNote {
  id: UUID
  body: string
  authorId: UUID
  authorName: string
  createdAt: ISODate
}

export interface ComplaintEvent {
  id: UUID
  kind: ComplaintEventKind
  title: string
  description: string | null
  actorId: UUID | null
  actorName: string
  createdAt: ISODate
  /** Internal investigation history — never returned to the beneficiary. */
  internal: boolean
}

export interface Complaint {
  id: UUID
  /** Public complaint ID, e.g. CMP-2026-0007. */
  code: string
  beneficiaryId: UUID | null
  campaignId: UUID | null
  category: ComplaintCategory
  subject: string
  description: string
  attachments: ComplaintAttachment[]
  submittedAt: ISODate
  updatedAt: ISODate
  priority: Priority
  assignedTo: UUID | null
  assignedToName: string | null
  status: ComplaintStatus
  resolution: string | null
  resolvedAt: ISODate | null
  /** Internal notes — administrator only, never exposed to the beneficiary. */
  internalNotes: ComplaintInternalNote[]
  history: ComplaintEvent[]
}

export interface ComplaintRow {
  complaint: Complaint
  beneficiaryName: string
  beneficiaryCode: string
  campaignTitle: string
  assignedToName: string | null
  attachmentCount: number
  noteCount: number
}

export interface ComplaintAssignee {
  id: UUID
  name: string
  role: Role
  designation: string
  activeComplaints: number
}

export interface ComplaintQuery extends PaginationParams {
  search?: string
  status?: ComplaintStatus | 'ALL'
  category?: ComplaintCategory | 'ALL'
  priority?: Priority | 'ALL'
  assignee?: UUID | 'ALL' | 'UNASSIGNED'
  sortBy?: 'submittedAt' | 'updatedAt' | 'priority' | 'code'
  sortDirection?: SortDirection
}

export interface ComplaintStatusCount {
  status: ComplaintStatus
  count: number
}

export interface ComplaintCategoryCount {
  category: ComplaintCategory
  total: number
  open: number
  resolved: number
}

export interface ComplaintPriorityCount {
  priority: Priority
  count: number
  open: number
}

export interface ComplaintTrendPoint {
  month: string
  label: string
  submitted: number
  resolved: number
}

export interface ComplaintDashboardStats {
  total: number
  open: number
  submitted: number
  underReview: number
  assigned: number
  investigating: number
  resolved: number
  rejected: number
  closed: number
  unassigned: number
  highPriorityOpen: number
  newLast30Days: number
  /** Share of all complaints that reached a resolved or closed outcome, 0–100. */
  resolutionRate: number
  /** Mean hours from submission to resolution, or null when none resolved yet. */
  avgResolutionHours: number | null
}

export interface ComplaintDashboardData {
  generatedAt: ISODate
  stats: ComplaintDashboardStats
  statusCounts: ComplaintStatusCount[]
  categoryCounts: ComplaintCategoryCount[]
  priorityCounts: ComplaintPriorityCount[]
  trend: ComplaintTrendPoint[]
  recent: ComplaintRow[]
  unassignedQueue: ComplaintRow[]
  assignees: ComplaintAssignee[]
}

export interface ComplaintRelatedAlert {
  id: UUID
  code: string
  category: FraudCategory
  severity: Severity
  status: FraudAlertStatus
  summary: string
  detectedAt: ISODate
}

export interface ComplaintDetailData {
  complaint: Complaint
  beneficiary: Beneficiary | null
  campaign: Campaign | null
  assignee: User | null
  assignees: ComplaintAssignee[]
  relatedDistributions: Array<{
    id: UUID
    code: string
    packageName: string
    status: DistributionStatus
    distributionDate: ISODate
    completedAt: ISODate | null
  }>
  relatedAlerts: ComplaintRelatedAlert[]
}

export interface ComplaintAttachmentInput {
  label: string
  fileName: string
  fileType: string
  sizeKb: number
}

export interface CreateComplaintInput {
  category: ComplaintCategory
  subject: string
  description: string
  campaignId?: UUID | null
  priority?: Priority
  attachments?: ComplaintAttachmentInput[]
}

export interface ComplaintStatusChangeInput {
  status: ComplaintStatus
  note?: string
  resolution?: string
}

/** Beneficiary-facing complaint record — internal notes and history are stripped. */
export interface ComplaintBeneficiaryView {
  complaint: Pick<
    Complaint,
    | 'id'
    | 'code'
    | 'campaignId'
    | 'category'
    | 'subject'
    | 'description'
    | 'priority'
    | 'status'
    | 'submittedAt'
    | 'updatedAt'
    | 'resolvedAt'
    | 'resolution'
  >
  campaignTitle: string
  attachments: ComplaintAttachment[]
  investigatorName: string | null
  steps: ComplaintProgressStep[]
  updates: Array<{
    id: UUID
    title: string
    description: string | null
    at: ISODate
    actorName: string
  }>
}

/* -------------------------------------------------------------------------- */
/*                       Notifications, audit & dashboard                     */
/* -------------------------------------------------------------------------- */

export interface NotificationRelatedRecord {
  type: NotificationRelatedType
  id: UUID | null
  label: string
  href: string | null
}

export interface Notification {
  id: UUID
  userId: UUID
  category: NotificationCategory
  title: string
  message: string
  severity: NotificationSeverity
  read: boolean
  readAt: ISODate | null
  createdAt: ISODate
  href: string | null
  related: NotificationRelatedRecord | null
  /** Channels the notice was delivered on. EMAIL, SMS and PUSH are simulated. */
  channels: NotificationChannel[]
  /** Business operation or seed key that generated this notice. */
  source: string
}

export interface NotificationPreference {
  userId: UUID
  /** In-app delivery per category. */
  categories: Record<NotificationCategory, boolean>
  /** Simulated external channels the account opted into. */
  channels: Record<NotificationExternalChannel, boolean>
  updatedAt: ISODate
}

export interface NotificationPreferenceInput {
  categories?: Partial<Record<NotificationCategory, boolean>>
  channels?: Partial<Record<NotificationExternalChannel, boolean>>
}

export interface NotificationQuery extends PaginationParams {
  category?: NotificationCategory | 'ALL'
  readState?: 'ALL' | 'UNREAD' | 'READ'
  search?: string
}

export interface NotificationCategorySummary {
  category: NotificationCategory
  total: number
  unread: number
}

export interface NotificationCenterData {
  items: Notification[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  unread: number
  totalAll: number
  categories: NotificationCategorySummary[]
  preferences: NotificationPreference
}

export interface AuditChange {
  field: string
  before: string | null
  after: string | null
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
  /** Phase 13 — workspace module the recorded operation belongs to. */
  module?: string
  /** Phase 13 — placeholder only; the demo has no network source address. */
  ipAddress?: string
  /** Phase 13 — field-level before/after values where appropriate. */
  changes?: AuditChange[]
}

export interface AuditQuery extends PaginationParams {
  search?: string
  action?: AuditAction | 'ALL'
  entityType?: string | 'ALL'
  module?: string | 'ALL'
  actorId?: UUID | 'ALL'
  entityId?: UUID
  from?: ISODate
  to?: ISODate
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
  packageName: string
  itemCount: number
  totalQuantity: number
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
  packageName: string
  itemCount: number
  totalQuantity: number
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

export interface ComplaintProgressStep {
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

export type PortalPackageStatus = DistributionStatus | 'AWAITING'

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
  packageName: string
}

export interface ApprovedReliefPackage {
  applicationId: UUID
  applicationCode: string
  campaignId: UUID
  campaignTitle: string
  approvedAt: ISODate | null
  status: PortalPackageStatus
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

export interface PortalCampaignOption {
  id: UUID
  code: string
  title: string
  status: CampaignStatus
}

export interface BeneficiaryPortalData {
  beneficiary: Beneficiary
  campaigns: PortalCampaignOption[]
  applications: Array<{ application: Application; campaignTitle: string }>
  distributions: Array<{
    distribution: Distribution
    campaignTitle: string
    packageName: string
    itemCount: number
  }>
  notifications: Notification[]
  complaints: ComplaintBeneficiaryView[]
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
  packageCode: string
  packageName: string
  itemCount: number
  totalQuantity: number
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

/* -------------------------------------------------------------------------- */
/*                      Reporting & analytics (Phase 12)                      */
/* -------------------------------------------------------------------------- */

export const REPORT_CATEGORY_IDS = [
  'campaign-performance',
  'beneficiary-registration',
  'application-status',
  'verification-performance',
  'eligibility-statistics',
  'relief-distribution',
  'inventory-consumption',
  'field-officer-performance',
  'fraud-monitoring',
  'complaint-management',
] as const
export type ReportCategoryId = (typeof REPORT_CATEGORY_IDS)[number]

export type ReportColumnType =
  | 'text'
  | 'number'
  | 'currency'
  | 'percent'
  | 'date'
  | 'status'
  | 'category'

export type ReportTone = 'success' | 'warning' | 'danger' | 'info' | 'navy' | 'neutral'

export interface ReportColumn {
  key: string
  label: string
  type: ReportColumnType
  align?: 'left' | 'right'
  /** Renders the cell as a link when the row carries an href. */
  primary?: boolean
  /** Whether the column is visible before the user customises column visibility. */
  defaultVisible: boolean
}

export interface ReportRow {
  id: string
  href?: string | null
  /** ISO timestamp used by the report table's row-level date filter. */
  date: ISODate | null
  /** Raw status code used by the status filter (never shown). */
  statusKey?: string | null
  statusTone?: ReportTone | null
  /** Raw category code used by the category filter (never shown). */
  categoryKey?: string | null
  cells: Record<string, string | number | null>
}

export interface ReportOption {
  value: string
  label: string
}

export type ReportSummaryFormat = 'number' | 'currency' | 'percent' | 'text'

export interface ReportSummaryItem {
  key: string
  label: string
  value: number | string | null
  format: ReportSummaryFormat
  hint?: string
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info'
}

export interface ReportCategoryOption {
  id: ReportCategoryId
  label: string
  description: string
}

export interface ReportCategoryView {
  id: ReportCategoryId
  label: string
  description: string
  statusLabel: string
  categoryLabel: string
  dateLabel: string
  statusOptions: ReportOption[]
  categoryOptions: ReportOption[]
  summary: ReportSummaryItem[]
  columns: ReportColumn[]
  rows: ReportRow[]
}

export const REPORT_METRIC_KEYS = [
  'totalBeneficiaries',
  'householdsAssisted',
  'packagesDistributed',
  'distributionValueBdt',
  'activeCampaigns',
  'pendingApplications',
  'verificationCompletionRate',
  'inventoryUtilization',
  'fraudAlertResolutionRate',
  'complaintResolutionRate',
] as const
export type ReportMetricKey = (typeof REPORT_METRIC_KEYS)[number]

export interface ReportingMetric {
  key: ReportMetricKey
  label: string
  format: 'number' | 'currency' | 'percent'
  /** Null when the actor's role may not see the metric. */
  value: number | null
  hint: string
  restricted: boolean
}

export interface ReportingTrendPoint {
  month: string
  label: string
  registrations: number
  applications: number
  distributions: number
  valueBdt: number
}

export interface ReportingStatusSlice {
  status: string
  label: string
  count: number
}

export interface ReportingDivisionPoint {
  division: string
  beneficiaries: number
  householdsAssisted: number
  valueBdt: number
}

export interface ReportingGeographicRow {
  division: string
  district: string
  beneficiaries: number
  verifiedBeneficiaries: number
  householdsAssisted: number
  distributions: number
  valueBdt: number
}

export interface ReportingFilterOptions {
  campaigns: Array<{ value: UUID; label: string; code: string }>
  divisions: string[]
  districts: string[]
  upazilas: string[]
  unions: string[]
  officers: Array<{ value: UUID; label: string }>
}

export type ReportingFilterKey =
  | 'period'
  | 'campaignId'
  | 'division'
  | 'district'
  | 'upazila'
  | 'union'
  | 'officerId'
  | 'status'
  | 'category'

export interface ReportingActiveFilter {
  key: ReportingFilterKey
  label: string
  value: string
}

export interface ReportingQuery {
  from?: ISODate
  to?: ISODate
  campaignId?: UUID | 'ALL'
  division?: string | 'ALL'
  district?: string | 'ALL'
  upazila?: string | 'ALL'
  union?: string | 'ALL'
  officerId?: UUID | 'ALL'
  /** Applied to the active report table only. */
  status?: string | 'ALL'
  /** Applied to the active report table only. */
  category?: string | 'ALL'
  reportId?: ReportCategoryId
}

export interface ReportingCenterData {
  generatedAt: ISODate
  periodLabel: string
  scopeLabel: string
  isFiltered: boolean
  activeFilters: ReportingActiveFilter[]
  filters: ReportingFilterOptions
  metrics: ReportingMetric[]
  chartData: {
    trend: ReportingTrendPoint[]
    distributionStatus: ReportingStatusSlice[]
    divisions: ReportingDivisionPoint[]
    geographic: ReportingGeographicRow[]
  }
  reports: ReportCategoryOption[]
  activeReport: ReportCategoryView
}

/* -------------------------------------------------------------------------- */
/*                 Phase 13 — administration & system settings                */
/* -------------------------------------------------------------------------- */

export interface GeneralSettings {
  workspaceName: string
  supportEmail: string
  timezone: string
  language: AppLanguage
}

export interface OrganizationSettings {
  organizationName: string
  organizationCode: string
  address: string
  contactEmail: string
  contactPhone: string
  website: string
}

export interface RegionalSettings {
  defaultDivision: string
  defaultDistrict: string
  defaultUpazila: string
  timezone: string
  currencyCode: AppCurrencyCode
  currencySymbol: string
  dateFormat: AppDateFormat
  timeFormat: AppTimeFormat
}

export interface NotificationSettings {
  defaultCategories: Record<NotificationCategory, boolean>
  defaultChannels: Record<NotificationExternalChannel, boolean>
  digestTime: string
  criticalAlertsOnly: boolean
}

export interface AppSettings {
  id: string
  general: GeneralSettings
  organization: OrganizationSettings
  regional: RegionalSettings
  notifications: NotificationSettings
  updatedAt: ISODate
  updatedById: UUID | null
  updatedByName: string
}

export interface SettingsUpdateInput {
  general?: Partial<GeneralSettings>
  organization?: Partial<OrganizationSettings>
  regional?: Partial<RegionalSettings>
  notifications?: Partial<NotificationSettings>
}

export interface PermissionMatrixModule {
  id: string
  label: string
  description: string
  entries: Array<{
    permission: string
    label: string
    action: PermissionAction
    allowed: Record<Role, boolean>
  }>
}

export interface UserAdminQuery extends PaginationParams {
  search?: string
  role?: Role | 'ALL'
  status?: 'ALL' | 'ACTIVE' | 'INACTIVE'
  sortBy?: 'name' | 'email' | 'role' | 'createdAt'
  sortDirection?: SortDirection
}

export interface UserCampaignAssignment {
  id: UUID
  code: string
  title: string
  status: CampaignStatus
  isCoordinator: boolean
}

export interface UserAdminStats {
  assignedCampaigns: number
  verificationCompleted: number
  distributionCompleted: number
  distributionValueBdt: number
}

export interface UserAdminRow {
  user: User
  workStatus: WorkStatus
  officerCode: string | null
  assignedCampaigns: number
  verificationCompleted: number
  distributionCompleted: number
  isDemoAccount: boolean
  lastPasswordResetAt: ISODate | null
}

export interface UserAdminSummary {
  total: number
  admins: number
  fieldOfficers: number
  beneficiaries: number
  active: number
  inactive: number
}

export interface UserAdminListResult extends PaginatedResult<UserAdminRow> {
  summary: UserAdminSummary
}

export interface UserAdminDetail extends UserAdminRow {
  roleDescription: string
  permissionLabels: string[]
  campaigns: UserCampaignAssignment[]
  stats: UserAdminStats
  recentActivity: AuditLog[]
  notificationPreference: NotificationPreference | null
}

export interface CreateUserInput {
  name: string
  email: string
  phone: string
  role: Role
  designation: string
  organization: string
  assignedDivision?: string | null
  assignedDistrict?: string | null
  assignedUpazila?: string | null
  workStatus?: WorkStatus
  isActive?: boolean
}

export type UpdateUserInput = Partial<CreateUserInput>

export interface FieldOfficerCampaign {
  id: UUID
  code: string
  title: string
  status: CampaignStatus
  isCoordinator: boolean
}

export interface FieldOfficerVerificationStats {
  assigned: number
  completed: number
  approved: number
  rejected: number
  investigation: number
  pending: number
  completionRate: number
}

export interface FieldOfficerDistributionStats {
  total: number
  completed: number
  pending: number
  cancelled: number
  households: number
  valueBdt: number
}

export interface FieldOfficerRow {
  id: UUID
  officerCode: string
  name: string
  email: string
  phone: string
  designation: string
  organization: string
  division: string | null
  district: string | null
  upazila: string | null
  workStatus: WorkStatus
  isActive: boolean
  campaigns: FieldOfficerCampaign[]
  verification: FieldOfficerVerificationStats
  distribution: FieldOfficerDistributionStats
}

export interface FieldOfficerQuery extends PaginationParams {
  search?: string
  division?: string | 'ALL'
  district?: string | 'ALL'
  workStatus?: WorkStatus | 'ALL'
  campaignId?: UUID | 'ALL'
  sortBy?: 'name' | 'officerCode' | 'campaigns' | 'verifications' | 'distributions'
  sortDirection?: SortDirection
}

export interface FieldOfficerSummary {
  total: number
  active: number
  onLeave: number
  inactive: number
  campaignsCovered: number
  verificationsCompleted: number
  distributionsCompleted: number
  distributionValueBdt: number
}

export interface FieldOfficerListResult extends PaginatedResult<FieldOfficerRow> {
  summary: FieldOfficerSummary
  divisions: string[]
  districts: string[]
  campaigns: Array<{ id: UUID; code: string; title: string }>
}

export interface FieldOfficerUpdateInput {
  assignedDivision: string | null
  assignedDistrict: string | null
  assignedUpazila: string | null
  workStatus: WorkStatus
  assignedCampaignIds: UUID[]
}

export interface DemoCollectionInfo {
  name: string
  label: string
  count: number
}

export interface DemoDataInfo {
  dataVersion: string
  seedVersion: string
  generatedAt: ISODate
  storageNamespace: string
  persistent: boolean
  totalRecords: number
  collections: DemoCollectionInfo[]
}
