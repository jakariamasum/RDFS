import type { DistributionConfirmationMethod, EntitlementStatus } from '@/lib/types'

export const DISTRIBUTION_CODE_PREFIX = 'DST'
export const ENTITLEMENT_CODE_PREFIX = 'ENT'
export const DISTRIBUTION_RECEIPT_PREFIX = 'RCP'

export const DISTRIBUTION_REASON_MIN_LENGTH = 5
export const DISTRIBUTION_REASON_MAX_LENGTH = 240
export const DISTRIBUTION_NOTES_MAX_LENGTH = 300
export const DISTRIBUTION_LOCATION_MAX_LENGTH = 80
export const MAX_PACKAGE_COUNT = 10

/** Days ahead a distribution may be scheduled when it is confirmed. */
export const MAX_SCHEDULE_DAYS_AHEAD = 90

export const CONFIRMATION_METHOD_META: Record<
  DistributionConfirmationMethod,
  { label: string; shortLabel: string; description: string; simulated: boolean }
> = {
  MANUAL: {
    label: 'Manual acknowledgement',
    shortLabel: 'Manual',
    description: 'The recipient confirms handover in person and the officer records the acknowledgement.',
    simulated: false,
  },
  SIGNATURE: {
    label: 'Digital signature',
    shortLabel: 'Signature',
    description: 'Recipient signs on the officer device. Simulated in this demo — no signature is captured.',
    simulated: true,
  },
  OTP: {
    label: 'OTP verification',
    shortLabel: 'OTP',
    description: 'A one-time code is sent to the registered mobile. Simulated in this demo — no SMS is sent.',
    simulated: true,
  },
  QR_CODE: {
    label: 'QR code verification',
    shortLabel: 'QR code',
    description: 'The household entitlement QR is scanned at the distribution point. Simulated in this demo.',
    simulated: true,
  },
  BIOMETRIC: {
    label: 'Biometric fingerprint',
    shortLabel: 'Biometric',
    description: 'Fingerprint matching against the household record. Simulated in this demo — no biometric data is read.',
    simulated: true,
  },
}

export const ENTITLEMENT_STATUS_META: Record<
  EntitlementStatus,
  { label: string; description: string }
> = {
  AVAILABLE: {
    label: 'Available',
    description: 'The household can receive its campaign entitlement.',
  },
  RESERVED: {
    label: 'Reserved',
    description: 'An open distribution holds this entitlement until it is completed or cancelled.',
  },
  CONSUMED: {
    label: 'Consumed',
    description: 'The campaign entitlement has been handed over and cannot be used again.',
  },
  REVOKED: {
    label: 'Revoked',
    description: 'The entitlement was withdrawn by an administrator with a recorded reason.',
  },
}

/** Shown wherever a simulated confirmation channel is offered or recorded. */
export const SIMULATED_FEATURE_NOTICE =
  'Digital signatures, OTP codes, QR verification, biometric matching and SMS notices are simulated in this demo. No message is sent and no device sensor is used.'

export const DEFAULT_CONFIRMATION_METHOD: DistributionConfirmationMethod = 'MANUAL'

/** Prefix used for the simulated confirmation reference recorded at handover. */
export const CONFIRMATION_REFERENCE_PREFIX: Record<DistributionConfirmationMethod, string> = {
  MANUAL: 'MAN',
  SIGNATURE: 'SIG',
  OTP: 'OTP',
  QR_CODE: 'QRV',
  BIOMETRIC: 'BIO',
}
