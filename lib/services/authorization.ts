import { isOfficerAssignedToCampaign } from '@/lib/constants/campaigns'
import {
  canAccessRoute,
  getLandingRoute,
  getRequiredPermissions,
  hasAnyPermission,
  hasPermission,
  normalizeRoute,
  type Permission,
} from '@/lib/constants/permissions'
import { repositories } from '@/lib/repositories'
import type { Beneficiary, UUID } from '@/lib/types'
import type { Actor } from './audit.service'
import { PermissionError } from './errors'

/**
 * Shared application-layer authorization for the demonstration.
 *
 * Route guards, navigation and every service method call these helpers so the
 * same policy applies everywhere — permissions are never enforced only by
 * hiding sidebar links. This is a simulated, client-side check and provides no
 * production security.
 */

export function can(actor: Actor | null | undefined, permission: Permission): boolean {
  return Boolean(actor && hasPermission(actor.role, permission))
}

export function requirePermission(actor: Actor, permission: Permission, action: string): void {
  if (!hasPermission(actor.role, permission)) throw new PermissionError(action)
}

export function requireAnyPermission(
  actor: Actor,
  permissions: Permission[],
  action: string,
): void {
  if (!hasAnyPermission(actor.role, permissions)) throw new PermissionError(action)
}

export function requireSelf(actor: Actor, ownerId: UUID, action: string): void {
  if (actor.id !== ownerId) throw new PermissionError(action)
}

export interface RouteAuthorization {
  allowed: boolean
  route: string
  requiredPermissions: Permission[]
  landingRoute: string | null
}

/** Route-level permission check shared by the workspace guard and access-denied view. */
export function authorizeRoute(
  actor: Pick<Actor, 'role'> | null | undefined,
  pathname: string,
): RouteAuthorization {
  const route = normalizeRoute(pathname)
  const requiredPermissions = getRequiredPermissions(route)
  if (!actor) return { allowed: false, route, requiredPermissions, landingRoute: null }
  return {
    allowed: canAccessRoute(actor.role, pathname),
    route,
    requiredPermissions,
    landingRoute: getLandingRoute(actor.role),
  }
}

/**
 * Campaigns assigned to a field officer (campaigns they manage). Returns an
 * empty list for other roles — callers treat non-field-officer roles as
 * unrestricted through their own permission checks.
 */
export async function getAssignedCampaignIds(actor: Actor): Promise<UUID[]> {
  if (actor.role !== 'FIELD_OFFICER') return []
  const campaigns = await repositories.campaigns.findAll()
  return campaigns
    .filter((campaign) => isOfficerAssignedToCampaign(campaign, actor.id))
    .map((campaign) => campaign.id)
}

export function isBeneficiaryInOfficerScope(
  actor: Actor,
  assignedCampaignIds: UUID[],
  beneficiary: Beneficiary,
): boolean {
  if (actor.role !== 'FIELD_OFFICER') return false
  if (beneficiary.verifiedBy === actor.id) return true
  return beneficiary.campaignIds.some((id) => assignedCampaignIds.includes(id))
}
