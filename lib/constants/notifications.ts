import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_EXTERNAL_CHANNELS,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationExternalChannel,
  type NotificationPreference,
  type NotificationRelatedType,
} from '@/lib/types'
import type { Tone } from './labels'

export const NOTIFICATION_CENTER_PAGE_SIZE = 10
export const NOTIFICATION_MENU_LIMIT = 8
export const NOTIFICATION_SEARCH_MIN = 2

export interface NotificationCategoryMeta {
  label: string
  description: string
  tone: Tone
  /** External channels this category can use, when enabled in preferences. */
  simulatedChannels: NotificationExternalChannel[]
}

export const NOTIFICATION_CATEGORY_ORDER: NotificationCategory[] = [
  'APPLICATION_UPDATE',
  'VERIFICATION_UPDATE',
  'ELIGIBILITY_DECISION',
  'DISTRIBUTION_UPDATE',
  'COMPLAINT_UPDATE',
  'CAMPAIGN_ANNOUNCEMENT',
  'SYSTEM',
  'FRAUD_INVESTIGATION_ASSIGNMENT',
]

export const NOTIFICATION_CATEGORY_META: Record<NotificationCategory, NotificationCategoryMeta> = {
  APPLICATION_UPDATE: {
    label: 'Application update',
    description: 'Application submission, review, document checks and status changes.',
    tone: 'info',
    simulatedChannels: ['EMAIL', 'SMS'],
  },
  VERIFICATION_UPDATE: {
    label: 'Verification update',
    description: 'Field verification assignments, household verification outcomes and status updates.',
    tone: 'navy',
    simulatedChannels: ['SMS'],
  },
  ELIGIBILITY_DECISION: {
    label: 'Eligibility decision',
    description: 'Eligibility assessments, overrides and final household decisions.',
    tone: 'success',
    simulatedChannels: ['EMAIL', 'SMS'],
  },
  DISTRIBUTION_UPDATE: {
    label: 'Distribution update',
    description: 'Distribution scheduling, handover confirmation, completion and cancellation.',
    tone: 'info',
    simulatedChannels: ['SMS'],
  },
  COMPLAINT_UPDATE: {
    label: 'Complaint update',
    description: 'Complaint submission receipts, assignment, investigation progress and resolutions.',
    tone: 'warning',
    simulatedChannels: ['EMAIL'],
  },
  CAMPAIGN_ANNOUNCEMENT: {
    label: 'Campaign announcement',
    description: 'Campaign launches, pauses, cancellations and team announcements.',
    tone: 'navy',
    simulatedChannels: ['EMAIL', 'SMS', 'PUSH'],
  },
  SYSTEM: {
    label: 'System notification',
    description: 'Workspace notices, demonstration reminders and account messages.',
    tone: 'neutral',
    simulatedChannels: ['EMAIL'],
  },
  FRAUD_INVESTIGATION_ASSIGNMENT: {
    label: 'Fraud investigation assignment',
    description: 'Fraud alerts assigned to you for investigation and case outcome updates.',
    tone: 'danger',
    simulatedChannels: ['EMAIL', 'PUSH'],
  },
}

export interface NotificationChannelMeta {
  label: string
  /** Email, SMS and push are always simulated in this demonstration. */
  simulated: boolean
  description: string
  tone: Tone
}

export const NOTIFICATION_CHANNEL_META: Record<NotificationChannel, NotificationChannelMeta> = {
  IN_APP: {
    label: 'In-app',
    simulated: false,
    description: 'Shown in the notification center and the topbar bell.',
    tone: 'navy',
  },
  EMAIL: {
    label: 'Email',
    simulated: true,
    description: 'Simulated email — no message leaves this browser.',
    tone: 'info',
  },
  SMS: {
    label: 'SMS',
    simulated: true,
    description: 'Simulated SMS — no message is sent to a phone.',
    tone: 'warning',
  },
  PUSH: {
    label: 'Push',
    simulated: true,
    description: 'Simulated push notification — no device is contacted.',
    tone: 'neutral',
  },
}

export const NOTIFICATION_CHANNEL_ORDER: NotificationChannel[] = [
  'IN_APP',
  ...NOTIFICATION_EXTERNAL_CHANNELS,
]

export const NOTIFICATION_EXTERNAL_CHANNEL_ORDER: NotificationExternalChannel[] = [
  'EMAIL',
  'SMS',
  'PUSH',
]

export const NOTIFICATION_SIMULATED_NOTICE =
  'Email, SMS and push delivery is simulated — nothing leaves this browser. Notification preferences and history are stored in browser-local demonstration storage.'

export const NOTIFICATION_CATEGORY_TAG: Record<NotificationRelatedType, string> = {
  APPLICATION: 'Application',
  VERIFICATION: 'Verification',
  ELIGIBILITY: 'Eligibility',
  DISTRIBUTION: 'Distribution',
  COMPLAINT: 'Complaint',
  CAMPAIGN: 'Campaign',
  FRAUD_ALERT: 'Fraud alert',
  INVENTORY: 'Inventory',
  PORTAL: 'Beneficiary portal',
  HOME: 'Dashboard',
}

export function defaultNotificationPreference(): Pick<NotificationPreference, 'categories' | 'channels'> {
  const categories = Object.fromEntries(
    NOTIFICATION_CATEGORIES.map((category) => [category, true]),
  ) as Record<NotificationCategory, boolean>
  return {
    categories,
    channels: { EMAIL: true, SMS: true, PUSH: false },
  }
}

export function notificationChannelsFor(
  category: NotificationCategory,
  channels: NotificationPreference['channels'],
): NotificationChannel[] {
  const allowed = NOTIFICATION_CATEGORY_META[category].simulatedChannels
  return ['IN_APP', ...allowed.filter((channel) => channels[channel])]
}
