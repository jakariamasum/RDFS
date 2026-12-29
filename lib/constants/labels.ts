import type {
  ApplicationStatus,
  AuditAction,
  BeneficiaryStatus,
  CampaignCategory,
  CampaignStatus,
  ComplaintCategory,
  DamageCategory,
  DisasterType,
  DisplacementStatus,
  DocumentCategory,
  DocumentStatus,
  ComplaintStatus,
  DistributionStatus,
  DuplicateMatchType,
  DuplicateOverallReviewStatus,
  DuplicateReviewStatus,
  EligibilityStatus,
  FraudAlertStatus,
  FraudAlertType,
  Gender,
  HousingCondition,
  InventoryCategory,
  InventoryUnit,
  Priority,
  RiskLevel,
  Role,
  Severity,
  VerificationMethod,
  VerificationStatus,
} from '@/lib/types'

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'navy'

export interface LabeledValue {
  label: string
  tone: Tone
}

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  FIELD_OFFICER: 'Field Officer',
  BENEFICIARY: 'Beneficiary',
}

export const CAMPAIGN_STATUS_META: Record<CampaignStatus, LabeledValue> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  ACTIVE: { label: 'Active', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  COMPLETED: { label: 'Completed', tone: 'info' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
}

export const DISASTER_TYPE_LABELS: Record<DisasterType, string> = {
  FLOOD: 'Flood',
  CYCLONE: 'Cyclone',
  RIVERBANK_EROSION: 'Riverbank erosion',
  LANDSLIDE: 'Landslide',
  DROUGHT: 'Drought',
  FIRE: 'Fire',
  EARTHQUAKE: 'Earthquake',
  WINTER_COLD_WAVE: 'Winter cold wave',
  WATERLOGGING: 'Waterlogging',
  EPIDEMIC: 'Disease outbreak',
  OTHER: 'Other emergency',
}

export const PRIORITY_META: Record<Priority, LabeledValue> = {
  LOW: { label: 'Low', tone: 'neutral' },
  MEDIUM: { label: 'Medium', tone: 'info' },
  HIGH: { label: 'High', tone: 'warning' },
  CRITICAL: { label: 'Critical', tone: 'danger' },
}

export const CAMPAIGN_CATEGORY_LABELS: Record<CampaignCategory, string> = {
  FOOD_SECURITY: 'Food Security',
  HEALTHCARE: 'Healthcare',
  SHELTER: 'Shelter & Housing',
  EDUCATION: 'Education',
  WATER_SANITATION: 'Water & Sanitation',
  WINTER_RELIEF: 'Winter Relief',
  MULTIPURPOSE: 'Multipurpose',
}

export const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
}

export const BENEFICIARY_STATUS_META: Record<BeneficiaryStatus, LabeledValue> = {
  PENDING: { label: 'Pending verification', tone: 'warning' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
  REJECTED: { label: 'Rejected', tone: 'neutral' },
}

export const RISK_LEVEL_META: Record<RiskLevel, LabeledValue> = {
  LOW: { label: 'Low risk', tone: 'success' },
  MEDIUM: { label: 'Medium risk', tone: 'warning' },
  HIGH: { label: 'High risk', tone: 'danger' },
}

export const APPLICATION_STATUS_META: Record<ApplicationStatus, LabeledValue> = {
  DRAFT: { label: 'Draft', tone: 'neutral' },
  SUBMITTED: { label: 'Submitted', tone: 'info' },
  UNDER_REVIEW: { label: 'Under review', tone: 'warning' },
  PENDING_VERIFICATION: { label: 'Pending verification', tone: 'warning' },
  VERIFIED: { label: 'Verified', tone: 'navy' },
  ELIGIBLE: { label: 'Eligible', tone: 'success' },
  INELIGIBLE: { label: 'Ineligible', tone: 'danger' },
  REJECTED: { label: 'Rejected', tone: 'neutral' },
}

export const HOUSING_CONDITION_LABELS: Record<HousingCondition, string> = {
  OWNED_PAKKA: 'Owned — pucca house',
  OWNED_SEMI_PAKKA: 'Owned — semi-pucca house',
  OWNED_KATCHA: 'Owned — katcha house',
  RENTED: 'Rented accommodation',
  TEMP_SHELTER: 'Temporary shelter',
  HOMELESS: 'Homeless / no shelter',
}

export const DAMAGE_CATEGORY_META: Record<DamageCategory, LabeledValue> = {
  MINOR: { label: 'Minor damage', tone: 'neutral' },
  MODERATE: { label: 'Moderate damage', tone: 'info' },
  SEVERE: { label: 'Severe damage', tone: 'warning' },
  CATASTROPHIC: { label: 'Catastrophic damage', tone: 'danger' },
}

export const HOUSE_DAMAGE_LABELS: Record<'NONE' | 'PARTIAL' | 'SEVERE' | 'TOTAL', string> = {
  NONE: 'No house damage',
  PARTIAL: 'Partially damaged',
  SEVERE: 'Severely damaged',
  TOTAL: 'Completely destroyed',
}

export const LIVELIHOOD_DAMAGE_LABELS: Record<'NONE' | 'PARTIAL' | 'SEVERE' | 'TOTAL', string> = {
  NONE: 'No livelihood loss',
  PARTIAL: 'Partial livelihood loss',
  SEVERE: 'Severe livelihood loss',
  TOTAL: 'Total livelihood loss',
}

export const DISPLACEMENT_STATUS_META: Record<DisplacementStatus, LabeledValue> = {
  NOT_DISPLACED: { label: 'Not displaced', tone: 'neutral' },
  TEMPORARILY_DISPLACED: { label: 'Temporarily displaced', tone: 'warning' },
  RELOCATED: { label: 'Relocated', tone: 'info' },
  IN_SHELTER: { label: 'In emergency shelter', tone: 'danger' },
}

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  NID_FRONT: 'National ID — front',
  NID_BACK: 'National ID — back',
  BIRTH_CERTIFICATE: 'Birth registration certificate',
  PHOTOGRAPH: 'Passport photograph',
  INCOME_CERTIFICATE: 'Income certificate',
  LAND_RECORD: 'Land or homestead record',
  DISABILITY_CARD: 'Disability card',
  HOUSE_DAMAGE_PHOTO: 'House damage photograph',
  OTHER: 'Other supporting document',
}

export const DOCUMENT_STATUS_META: Record<DocumentStatus, LabeledValue> = {
  PENDING: { label: 'Pending review', tone: 'warning' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
}

export const DUPLICATE_REVIEW_STATUS_META: Record<DuplicateReviewStatus, LabeledValue> = {
  PENDING_REVIEW: { label: 'Pending review', tone: 'warning' },
  CLEARED: { label: 'Cleared — not a duplicate', tone: 'success' },
  CONFIRMED_DUPLICATE: { label: 'Confirmed duplicate', tone: 'danger' },
}

export const DUPLICATE_OVERALL_REVIEW_META: Record<DuplicateOverallReviewStatus, LabeledValue> = {
  NO_MATCHES: { label: 'No matches found', tone: 'neutral' },
  PENDING_REVIEW: { label: 'Pending review', tone: 'warning' },
  REVIEWED: { label: 'Reviewed', tone: 'success' },
}

export const DUPLICATE_MATCH_TYPE_LABELS: Record<DuplicateMatchType, string> = {
  NID: 'Exact NID match',
  BIRTH_REGISTRATION: 'Exact birth registration match',
  MOBILE: 'Matching mobile number',
  SIMILAR_NAME: 'Similar full name',
  SIMILAR_HOUSEHOLD: 'Similar household record',
  SAME_CAMPAIGN_APPLICATION: 'Existing application in the same campaign',
}

export const VERIFICATION_STATUS_META: Record<VerificationStatus, LabeledValue> = {
  SCHEDULED: { label: 'Scheduled', tone: 'neutral' },
  IN_PROGRESS: { label: 'In progress', tone: 'info' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  FLAGGED: { label: 'Flagged', tone: 'danger' },
}

export const VERIFICATION_METHOD_LABELS: Record<VerificationMethod, string> = {
  FIELD_VISIT: 'Field visit',
  DOCUMENT_REVIEW: 'Document review',
  PHONE_INTERVIEW: 'Phone interview',
  BIOMETRIC: 'Biometric check',
}

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  FOOD: 'Food',
  MEDICAL: 'Medical',
  SHELTER: 'Shelter',
  EDUCATION: 'Education',
  WASH: 'Water & Sanitation',
  WINTER: 'Winter',
}

export const INVENTORY_UNIT_LABELS: Record<InventoryUnit, string> = {
  KG: 'kg',
  LITER: 'L',
  PACK: 'packs',
  PIECE: 'pieces',
  KIT: 'kits',
  SACK: 'sacks',
}

export const DISTRIBUTION_STATUS_META: Record<DistributionStatus, LabeledValue> = {
  PLANNED: { label: 'Planned', tone: 'neutral' },
  IN_TRANSIT: { label: 'In transit', tone: 'info' },
  DELIVERED: { label: 'Delivered', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
}

export const FRAUD_TYPE_LABELS: Record<FraudAlertType, string> = {
  DUPLICATE_IDENTITY: 'Duplicate identity',
  REPEATED_CLAIM: 'Repeated claim',
  LOCATION_MISMATCH: 'Location mismatch',
  INCOME_DISCREPANCY: 'Income discrepancy',
  DOCUMENT_TAMPERING: 'Document tampering',
  OFFICER_ANOMALY: 'Officer anomaly',
}

export const SEVERITY_META: Record<Severity, LabeledValue> = {
  LOW: { label: 'Low', tone: 'neutral' },
  MEDIUM: { label: 'Medium', tone: 'warning' },
  HIGH: { label: 'High', tone: 'danger' },
  CRITICAL: { label: 'Critical', tone: 'danger' },
}

export const FRAUD_STATUS_META: Record<FraudAlertStatus, LabeledValue> = {
  OPEN: { label: 'Open', tone: 'danger' },
  UNDER_INVESTIGATION: { label: 'Under investigation', tone: 'warning' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  DISMISSED: { label: 'Dismissed', tone: 'neutral' },
}

export const COMPLAINT_CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  DELAYED_AID: 'Delayed aid',
  INCOMPLETE_QUANTITY: 'Incomplete quantity',
  QUALITY_ISSUE: 'Quality issue',
  STAFF_CONDUCT: 'Staff conduct',
  ELIGIBILITY_DISPUTE: 'Eligibility dispute',
  OTHER: 'Other',
}

export const COMPLAINT_STATUS_META: Record<ComplaintStatus, LabeledValue> = {
  OPEN: { label: 'Open', tone: 'danger' },
  IN_REVIEW: { label: 'In review', tone: 'warning' },
  ESCALATED: { label: 'Escalated', tone: 'danger' },
  RESOLVED: { label: 'Resolved', tone: 'success' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
}

export const ELIGIBILITY_STATUS_META: Record<EligibilityStatus, LabeledValue> = {
  ELIGIBLE: { label: 'Eligible', tone: 'success' },
  PENDING: { label: 'Pending eligibility', tone: 'warning' },
  NOT_ELIGIBLE: { label: 'Not eligible', tone: 'danger' },
}

export const PACKAGE_STATUS_META: Record<DistributionStatus | 'AWAITING', LabeledValue> = {
  AWAITING: { label: 'Awaiting schedule', tone: 'neutral' },
  PLANNED: { label: 'Scheduled', tone: 'info' },
  IN_TRANSIT: { label: 'In transit', tone: 'info' },
  DELIVERED: { label: 'Delivered', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'danger' },
}

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: 'Created',
  UPDATE: 'Updated',
  DELETE: 'Deleted',
  STATUS_CHANGE: 'Status changed',
  LOGIN: 'Signed in',
  LOGOUT: 'Signed out',
  RESET_DATA: 'Reset demo data',
}
