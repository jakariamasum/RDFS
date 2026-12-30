import { hasPermission } from '@/lib/constants/permissions'
import type {
  Campaign,
  CampaignEligibilityRules,
  CampaignStatus,
  Role,
} from '@/lib/types'

/**
 * Campaign lifecycle policy shared by the service layer, route guards and UI.
 *
 * - DRAFT can be activated or cancelled.
 * - ACTIVE can be paused, completed or cancelled.
 * - PAUSED can be resumed, completed or cancelled.
 * - COMPLETED and CANCELLED are terminal and locked to preserve history.
 */
export const CAMPAIGN_STATUS_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  DRAFT: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: ['ACTIVE', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

export const CAMPAIGN_CLOSED_STATUSES: CampaignStatus[] = ['COMPLETED', 'CANCELLED']

export const DEFAULT_CAMPAIGN_ELIGIBILITY_RULES: CampaignEligibilityRules = {
  maxMonthlyIncomeBdt: 10_000,
  requireVerifiedHousehold: true,
  requireApprovedApplication: true,
  excludeOpenFraudAlerts: true,
  minHouseholdSize: 1,
  maxHouseholdSize: 12,
  requireAffectedArea: true,
  requireVerifiedApplication: true,
  requireRequiredDocuments: true,
  requireNoConfirmedDuplicate: true,
}

export function isCampaignClosed(status: CampaignStatus): boolean {
  return CAMPAIGN_CLOSED_STATUSES.includes(status)
}

/** Completed and cancelled campaigns cannot receive new distributions. */
export function campaignAcceptsDistributions(status: CampaignStatus): boolean {
  return !isCampaignClosed(status)
}

export function isOfficerAssignedToCampaign(
  campaign: Pick<Campaign, 'coordinatorId' | 'assignedOfficerIds'>,
  userId: string,
): boolean {
  return campaign.coordinatorId === userId || campaign.assignedOfficerIds.includes(userId)
}

export function getCampaignTransitions(status: CampaignStatus): CampaignStatus[] {
  return [...CAMPAIGN_STATUS_TRANSITIONS[status]]
}

export function getPermittedCampaignTransitions(
  role: Role | undefined | null,
  status: CampaignStatus,
): CampaignStatus[] {
  return CAMPAIGN_STATUS_TRANSITIONS[status].filter((next) =>
    next === 'CANCELLED'
      ? hasPermission(role, 'campaigns.cancel')
      : hasPermission(role, 'campaigns.changeStatus'),
  )
}

export function campaignTransitionLabel(from: CampaignStatus, to: CampaignStatus): string {
  if (to === 'ACTIVE') return from === 'PAUSED' ? 'Resume campaign' : 'Activate campaign'
  if (to === 'PAUSED') return 'Pause campaign'
  if (to === 'COMPLETED') return 'Mark as completed'
  if (to === 'CANCELLED') return 'Cancel campaign'
  return 'Move to draft'
}
