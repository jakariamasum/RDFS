import { hasPermission } from '@/lib/constants/permissions'
import type {
  ApplicationStatus,
  DocumentCategory,
  RiskLevel,
  Role,
} from '@/lib/types'

/**
 * Application lifecycle policy shared by services, route guards and UI.
 *
 * DRAFT is officer/beneficiary intake; SUBMITTED onwards is the review pipeline.
 * ELIGIBLE, INELIGIBLE and REJECTED are terminal and locked to preserve history.
 */
export const APPLICATION_STATUS_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['PENDING_VERIFICATION', 'VERIFIED', 'INELIGIBLE', 'REJECTED'],
  PENDING_VERIFICATION: ['VERIFIED', 'INELIGIBLE', 'REJECTED'],
  VERIFIED: ['ELIGIBLE', 'INELIGIBLE', 'REJECTED'],
  ELIGIBLE: [],
  INELIGIBLE: [],
  REJECTED: [],
}

export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'PENDING_VERIFICATION',
  'VERIFIED',
  'ELIGIBLE',
  'INELIGIBLE',
  'REJECTED',
]

export const APPLICATION_REVIEW_ACTIVE_STATUSES: ApplicationStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'PENDING_VERIFICATION',
  'VERIFIED',
]

export const APPLICATION_APPROVED_STATUS: ApplicationStatus = 'ELIGIBLE'
export const APPLICATION_REJECTED_STATUSES: ApplicationStatus[] = ['INELIGIBLE', 'REJECTED']

export function isApplicationDraft(status: ApplicationStatus): boolean {
  return status === 'DRAFT'
}

export function isApplicationApproved(status: ApplicationStatus): boolean {
  return status === APPLICATION_APPROVED_STATUS
}

export function isApplicationPending(status: ApplicationStatus): boolean {
  return APPLICATION_REVIEW_ACTIVE_STATUSES.includes(status)
}

export function isApplicationRejected(status: ApplicationStatus): boolean {
  return APPLICATION_REJECTED_STATUSES.includes(status)
}

export function isApplicationFinal(status: ApplicationStatus): boolean {
  return status === 'ELIGIBLE' || isApplicationRejected(status)
}

/** Ineligible and rejected decisions always require a written reason. */
export function applicationTransitionRequiresNote(to: ApplicationStatus): boolean {
  return to === 'INELIGIBLE' || to === 'REJECTED'
}

export function applicationTransitionLabel(from: ApplicationStatus, to: ApplicationStatus): string {
  if (to === 'SUBMITTED') return from === 'DRAFT' ? 'Submit application' : 'Re-submit'
  if (to === 'UNDER_REVIEW') return 'Start review'
  if (to === 'PENDING_VERIFICATION') return 'Send for field verification'
  if (to === 'VERIFIED') return 'Mark household verified'
  if (to === 'ELIGIBLE') return 'Approve as eligible'
  if (to === 'INELIGIBLE') return 'Mark ineligible'
  if (to === 'REJECTED') return 'Reject application'
  return 'Save as draft'
}

/**
 * Lifecycle transitions the role may perform. Draft submission is managed by
 * `applications.manage`; every review decision requires `applications.review`.
 */
export function getPermittedApplicationTransitions(
  role: Role | undefined | null,
  from: ApplicationStatus,
): ApplicationStatus[] {
  if (from === 'DRAFT') {
    return hasPermission(role, 'applications.manage') ? ['SUBMITTED'] : []
  }
  if (!hasPermission(role, 'applications.review')) return []
  return [...APPLICATION_STATUS_TRANSITIONS[from]]
}

/** Field officers submit applications for their assigned campaigns and may not review decisions. */
export function canReviewApplications(role: Role | undefined | null): boolean {
  return hasPermission(role, 'applications.review')
}

export const DUPLICATE_RISK_RANK: Record<RiskLevel | 'NONE', number> = {
  NONE: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
}

export const APPLICATION_DOCUMENT_CATEGORIES: Array<{
  category: DocumentCategory
  hint: string
  required: boolean
}> = [
  { category: 'NID_FRONT', hint: 'Front side of the national ID card', required: true },
  { category: 'NID_BACK', hint: 'Back side of the national ID card', required: false },
  { category: 'BIRTH_CERTIFICATE', hint: 'Birth registration certificate (if no NID)', required: false },
  { category: 'PHOTOGRAPH', hint: 'Recent passport-size photograph', required: true },
  { category: 'INCOME_CERTIFICATE', hint: 'Union parishad or employer income certificate', required: false },
  { category: 'LAND_RECORD', hint: 'Land, homestead or eviction record', required: false },
  { category: 'DISABILITY_CARD', hint: 'Government disability card, if applicable', required: false },
  { category: 'HOUSE_DAMAGE_PHOTO', hint: 'Photograph of house damage from the disaster', required: false },
  { category: 'OTHER', hint: 'Any other supporting paper', required: false },
]

export const IDENTITY_DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'NID_FRONT',
  'NID_BACK',
  'BIRTH_CERTIFICATE',
]

export interface DocumentTemplate {
  fileName: string
  mimeType: string
  sizeBytes: number
  attachmentKey: string
}

/** Fake but plausible metadata for the safe demo attachments shipped with the app. */
export const DEMO_DOCUMENT_TEMPLATES: Record<DocumentCategory, DocumentTemplate> = {
  NID_FRONT: {
    fileName: 'national-id-front-demo.png',
    mimeType: 'image/png',
    sizeBytes: 248_320,
    attachmentKey: 'nid-card',
  },
  NID_BACK: {
    fileName: 'national-id-back-demo.png',
    mimeType: 'image/png',
    sizeBytes: 231_424,
    attachmentKey: 'nid-card',
  },
  BIRTH_CERTIFICATE: {
    fileName: 'birth-registration-certificate-demo.png',
    mimeType: 'image/png',
    sizeBytes: 312_576,
    attachmentKey: 'birth-certificate',
  },
  PHOTOGRAPH: {
    fileName: 'passport-photograph-demo.png',
    mimeType: 'image/png',
    sizeBytes: 164_864,
    attachmentKey: 'photograph',
  },
  INCOME_CERTIFICATE: {
    fileName: 'income-certificate-demo.png',
    mimeType: 'image/png',
    sizeBytes: 198_656,
    attachmentKey: 'income-certificate',
  },
  LAND_RECORD: {
    fileName: 'land-record-demo.png',
    mimeType: 'image/png',
    sizeBytes: 276_480,
    attachmentKey: 'land-record',
  },
  DISABILITY_CARD: {
    fileName: 'disability-card-demo.png',
    mimeType: 'image/png',
    sizeBytes: 152_576,
    attachmentKey: 'generic',
  },
  HOUSE_DAMAGE_PHOTO: {
    fileName: 'house-damage-photo-demo.png',
    mimeType: 'image/png',
    sizeBytes: 428_032,
    attachmentKey: 'house-damage',
  },
  OTHER: {
    fileName: 'supporting-document-demo.png',
    mimeType: 'image/png',
    sizeBytes: 184_320,
    attachmentKey: 'generic',
  },
}

/** Categories the one-click standard demo document set attaches. */
export const STANDARD_DEMO_DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'NID_FRONT',
  'PHOTOGRAPH',
  'INCOME_CERTIFICATE',
  'HOUSE_DAMAGE_PHOTO',
]

export const DOCUMENT_ACCEPT = 'image/png,image/jpeg,application/pdf'
export const MAX_DOCUMENT_SIZE_MB = 5

export function hasIdentityDocument(categories: DocumentCategory[]): boolean {
  return categories.some((category) => IDENTITY_DOCUMENT_CATEGORIES.includes(category))
}

export function hasPhotographDocument(categories: DocumentCategory[]): boolean {
  return categories.includes('PHOTOGRAPH')
}
