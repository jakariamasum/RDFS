import type { ComplaintCategory, ComplaintStatus, Priority } from '@/lib/types'
import type { Tone } from './labels'

export const COMPLAINT_CODE_PREFIX = 'CMP'

export const COMPLAINT_SUBJECT_MIN = 8
export const COMPLAINT_SUBJECT_MAX = 120
export const COMPLAINT_DESCRIPTION_MIN = 20
export const COMPLAINT_DESCRIPTION_MAX = 2000
export const COMPLAINT_RESOLUTION_MIN = 10
export const COMPLAINT_RESOLUTION_MAX = 1000
export const COMPLAINT_NOTE_MIN = 2
export const COMPLAINT_NOTE_MAX = 1000
export const COMPLAINT_MAX_ATTACHMENTS = 5
export const COMPLAINT_ATTACHMENT_LABEL_MAX = 80
export const COMPLAINT_ATTACHMENT_FILENAME_MAX = 140
export const COMPLAINT_ATTACHMENT_TYPE_MAX = 40
export const COMPLAINT_ATTACHMENT_MAX_KB = 10_240

export interface ComplaintCategoryMeta {
  label: string
  shortLabel: string
  description: string
  tone: Tone
  /** What the beneficiary should include when filing this category. */
  guidance: string
}

export const COMPLAINT_CATEGORY_ORDER: ComplaintCategory[] = [
  'RELIEF_NOT_RECEIVED',
  'INCORRECT_PACKAGE',
  'INCORRECT_QUANTITY',
  'UNFAIR_DISTRIBUTION',
  'OFFICER_MISCONDUCT',
  'APPLICATION_REJECTION',
  'VERIFICATION_ISSUE',
  'OTHER',
]

export const COMPLAINT_CATEGORY_META: Record<ComplaintCategory, ComplaintCategoryMeta> = {
  RELIEF_NOT_RECEIVED: {
    label: 'Relief not received',
    shortLabel: 'Not received',
    description: 'Approved or scheduled relief was never handed over or the distribution did not take place.',
    tone: 'warning',
    guidance: 'Include the campaign, the scheduled date and the distribution point if you know them.',
  },
  INCORRECT_PACKAGE: {
    label: 'Incorrect relief package',
    shortLabel: 'Wrong package',
    description: 'A different package or different items were handed over than the approved package.',
    tone: 'info',
    guidance: 'List the items you received and the items you expected from the approved package.',
  },
  INCORRECT_QUANTITY: {
    label: 'Incorrect item quantity',
    shortLabel: 'Wrong quantity',
    description: 'An item was missing or the quantity received did not match the announced amount.',
    tone: 'warning',
    guidance: 'State the announced quantity and the quantity you actually received for each item.',
  },
  UNFAIR_DISTRIBUTION: {
    label: 'Unfair distribution',
    shortLabel: 'Unfair distribution',
    description: 'Eligible households were skipped, queue order was changed or distribution favoured some households.',
    tone: 'danger',
    guidance: 'Describe what happened, where, and who else was affected if you know.',
  },
  OFFICER_MISCONDUCT: {
    label: 'Field Officer misconduct',
    shortLabel: 'Officer misconduct',
    description: 'A field officer, volunteer or distribution staff member behaved improperly or asked for payment.',
    tone: 'danger',
    guidance: 'Describe the conduct, when it happened and any person you can identify.',
  },
  APPLICATION_REJECTION: {
    label: 'Application rejection',
    shortLabel: 'Rejection',
    description: 'An application was rejected without a clear reason or the decision looks incorrect.',
    tone: 'navy',
    guidance: 'Share your application ID and why you believe the decision is wrong.',
  },
  VERIFICATION_ISSUE: {
    label: 'Verification issues',
    shortLabel: 'Verification',
    description: 'A verification visit was not conducted, details were recorded incorrectly or the status did not change.',
    tone: 'info',
    guidance: 'Include the visit date, the officer\u2019s name if known and what was recorded incorrectly.',
  },
  OTHER: {
    label: 'Other concerns',
    shortLabel: 'Other',
    description: 'Any other grievance about the relief programme or a household record.',
    tone: 'neutral',
    guidance: 'Describe the concern clearly so the relief desk can route it to the right team.',
  },
}

export const COMPLAINT_STATUS_ORDER: ComplaintStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'INVESTIGATING',
  'RESOLVED',
  'REJECTED',
  'CLOSED',
]

/** Statuses that still need work from the relief desk. */
export const COMPLAINT_OPEN_STATUSES: ComplaintStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'INVESTIGATING',
]

export const COMPLAINT_CLOSED_STATUSES: ComplaintStatus[] = ['RESOLVED', 'REJECTED', 'CLOSED']

export const COMPLAINT_STATUS_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'ASSIGNED', 'RESOLVED', 'REJECTED', 'CLOSED'],
  UNDER_REVIEW: ['ASSIGNED', 'INVESTIGATING', 'RESOLVED', 'REJECTED', 'CLOSED'],
  ASSIGNED: ['INVESTIGATING', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'],
  INVESTIGATING: ['ASSIGNED', 'UNDER_REVIEW', 'RESOLVED', 'REJECTED'],
  RESOLVED: ['CLOSED', 'INVESTIGATING'],
  REJECTED: ['CLOSED', 'UNDER_REVIEW'],
  CLOSED: [],
}

export const COMPLAINT_PRIORITY_ORDER: Priority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']

export const COMPLAINT_PRIORITY_HINTS: Record<Priority, string> = {
  CRITICAL: 'Immediate risk to safety, misconduct at a distribution point or repeat failure — within 24 hours.',
  HIGH: 'Relief not received or a wrong package at handover — within 2 working days.',
  MEDIUM: 'Quantity differences, verification or application concerns — within 5 working days.',
  LOW: 'General questions or record updates — within 10 working days.',
}

/** Priority suggested by category when the beneficiary does not choose one. */
export const COMPLAINT_DEFAULT_PRIORITY: Record<ComplaintCategory, Priority> = {
  RELIEF_NOT_RECEIVED: 'HIGH',
  INCORRECT_PACKAGE: 'MEDIUM',
  INCORRECT_QUANTITY: 'MEDIUM',
  UNFAIR_DISTRIBUTION: 'HIGH',
  OFFICER_MISCONDUCT: 'HIGH',
  APPLICATION_REJECTION: 'MEDIUM',
  VERIFICATION_ISSUE: 'MEDIUM',
  OTHER: 'LOW',
}

export const COMPLAINT_EVIDENCE_SUGGESTIONS = [
  'Photo of distribution point',
  'Distribution slip',
  'Receipt or token',
  'SMS screenshot',
  'Signed statement',
]

export const COMPLAINT_NOTICE =
  'Evidence attachments record file metadata only during this demonstration. Email, SMS and push updates are simulated — no message is sent.'

export const COMPLAINT_INTERNAL_NOTICE =
  'Internal notes and internal investigation events are visible to administrators only and are never shown to the beneficiary.'
