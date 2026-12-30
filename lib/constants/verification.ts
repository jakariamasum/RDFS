import type {
  EligibilityResult,
  Priority,
  VerificationCaseStatus,
  VerificationEvidenceKind,
  VerificationReportOutcome,
} from '@/lib/types'

/** Workflow order for the verification queue and dashboard tabs. */
export const VERIFICATION_CASE_STATUS_ORDER: VerificationCaseStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'VERIFIED',
  'REJECTED',
  'REQUIRES_INVESTIGATION',
]

/** Cases that still need field work before a report is accepted. */
export const OPEN_VERIFICATION_STATUSES: VerificationCaseStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'REQUIRES_INVESTIGATION',
]

/** Cases with a final field outcome — a report was submitted. */
export const REPORTED_VERIFICATION_STATUSES: VerificationCaseStatus[] = [
  'VERIFIED',
  'REJECTED',
  'REQUIRES_INVESTIGATION',
]

export function isVerificationCaseOpen(status: VerificationCaseStatus): boolean {
  return OPEN_VERIFICATION_STATUSES.includes(status)
}

export function isVerificationCaseOverdue(
  input: { deadline: string | null; status: VerificationCaseStatus },
  now: Date = new Date(),
): boolean {
  if (!input.deadline || !isVerificationCaseOpen(input.status)) return false
  const deadline = new Date(input.deadline)
  if (Number.isNaN(deadline.getTime())) return false
  // A deadline date is inclusive: the case turns overdue at the end of that day.
  deadline.setHours(23, 59, 59, 999)
  return deadline.getTime() < now.getTime()
}

export function isVerificationCaseDueSoon(
  input: { deadline: string | null; status: VerificationCaseStatus },
  now: Date = new Date(),
  withinDays = 2,
): boolean {
  if (!input.deadline || !isVerificationCaseOpen(input.status)) return false
  const deadline = new Date(input.deadline)
  if (Number.isNaN(deadline.getTime())) return false
  const diff = deadline.getTime() - now.getTime()
  return diff >= 0 && diff <= withinDays * 86_400_000
}

export const REPORT_OUTCOME_DESCRIPTIONS: Record<VerificationReportOutcome, string> = {
  VERIFIED: 'Identity, household, address, disaster impact and income were confirmed on the field visit.',
  REQUIRES_INVESTIGATION: 'The visit found discrepancies that need a follow-up investigation before a decision.',
  REJECTED: 'The household could not be verified — for example the applicant was not found at the address.',
}

export const REPORT_OUTCOME_LABELS: Record<VerificationReportOutcome, string> = {
  VERIFIED: 'Verified',
  REQUIRES_INVESTIGATION: 'Requires investigation',
  REJECTED: 'Rejected',
}

export interface VerificationEvidenceTemplate {
  kind: VerificationEvidenceKind
  label: string
  fileName: string
  attachmentKey: string
  mimeType: string
  sizeBytes: number
}

/**
 * Safe demo evidence templates. Files are never uploaded — only metadata is
 * recorded and previews reuse the shipped fictional demo mockups.
 */
export const VERIFICATION_EVIDENCE_TEMPLATES: VerificationEvidenceTemplate[] = [
  {
    kind: 'DISASTER_DAMAGE',
    label: 'House damage — front elevation',
    fileName: 'house-damage-photo-demo.png',
    attachmentKey: 'house-damage',
    mimeType: 'image/png',
    sizeBytes: 428_032,
  },
  {
    kind: 'IDENTITY',
    label: 'National ID sighted on visit',
    fileName: 'national-id-front-demo.png',
    attachmentKey: 'nid-card',
    mimeType: 'image/png',
    sizeBytes: 248_320,
  },
  {
    kind: 'ADDRESS',
    label: 'Homestead / land record sighting',
    fileName: 'land-record-demo.png',
    attachmentKey: 'land-record',
    mimeType: 'image/png',
    sizeBytes: 276_480,
  },
  {
    kind: 'INCOME',
    label: 'Income certificate held by household',
    fileName: 'income-certificate-demo.png',
    attachmentKey: 'income-certificate',
    mimeType: 'image/png',
    sizeBytes: 198_656,
  },
  {
    kind: 'HOUSEHOLD',
    label: 'Birth registration certificate of a child member',
    fileName: 'birth-registration-certificate-demo.png',
    attachmentKey: 'birth-certificate',
    mimeType: 'image/png',
    sizeBytes: 312_576,
  },
  {
    kind: 'OTHER',
    label: 'Additional field evidence',
    fileName: 'supporting-document-demo.png',
    attachmentKey: 'generic',
    mimeType: 'image/png',
    sizeBytes: 184_320,
  },
]

export function evidenceTemplateForKind(kind: VerificationEvidenceKind): VerificationEvidenceTemplate {
  return (
    VERIFICATION_EVIDENCE_TEMPLATES.find((template) => template.kind === kind) ??
    VERIFICATION_EVIDENCE_TEMPLATES[VERIFICATION_EVIDENCE_TEMPLATES.length - 1]
  )
}

export interface DemoGpsSite {
  label: string
  latitude: string
  longitude: string
}

/** Demonstration-only coordinates near typical distribution areas. */
export const DEMO_GPS_SITES: DemoGpsSite[] = [
  { label: 'Demo point — Palongkhali, Ukhia', latitude: '21.2854', longitude: '92.1196' },
  { label: 'Demo point — Burigoalini, Shyamnagar', latitude: '22.3352', longitude: '89.1524' },
  { label: 'Demo point — Chilmari, Kurigram', latitude: '25.5321', longitude: '89.7218' },
  { label: 'Demo point — Savar, Dhaka', latitude: '23.8486', longitude: '90.2587' },
  { label: 'Demo point — Bakerganj, Barishal', latitude: '22.7081', longitude: '90.3094' },
]

/** Priority order used when sorting the verification queue by urgency. */
export const PRIORITY_RANK: Record<Priority, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
}

export const ELIGIBILITY_RESULT_ORDER: EligibilityResult[] = [
  'ELIGIBLE',
  'REQUIRES_REVIEW',
  'PENDING',
  'INELIGIBLE',
]

/** Minimum characters for an administrator's override reason. */
export const ELIGIBILITY_OVERRIDE_REASON_MIN = 10
