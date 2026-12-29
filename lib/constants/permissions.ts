import type { Role } from '@/lib/types'

export type Permission =
  | 'profile.view'
  | 'dashboard.view'
  | 'campaigns.view'
  | 'campaigns.manage'
  | 'campaigns.changeStatus'
  | 'campaigns.cancel'
  | 'beneficiaries.view'
  | 'beneficiaries.manage'
  | 'beneficiaries.verify'
  | 'beneficiaries.delete'
  | 'applications.view'
  | 'applications.manage'
  | 'applications.review'
  | 'documents.view'
  | 'documents.manage'
  | 'documents.verify'
  | 'duplicates.view'
  | 'duplicates.review'
  | 'verification.view'
  | 'eligibility.view'
  | 'distribution.view'
  | 'inventory.view'
  | 'packages.view'
  | 'fraud.view'
  | 'complaints.view'
  | 'reports.view'
  | 'fieldOfficers.view'
  | 'users.view'
  | 'activity.view'
  | 'settings.view'
  | 'portal.view'
  | 'designSystem.view'
  | 'demo.reset'

/**
 * Central role → permission matrix for the demonstration.
 *
 * Every layer reads from this single policy: navigation filtering, the route
 * guard (`authorizeRoute` in the shared application layer) and service-level
 * `requirePermission` checks. In production the same matrix would move behind
 * a server session and database row-level rules.
 */
const ADMIN_PERMISSIONS: Permission[] = [
  'profile.view',
  'dashboard.view',
  'campaigns.view',
  'campaigns.manage',
  'campaigns.changeStatus',
  'campaigns.cancel',
  'beneficiaries.view',
  'beneficiaries.manage',
  'beneficiaries.verify',
  'beneficiaries.delete',
  'applications.view',
  'applications.manage',
  'applications.review',
  'documents.view',
  'documents.manage',
  'documents.verify',
  'duplicates.view',
  'duplicates.review',
  'verification.view',
  'eligibility.view',
  'distribution.view',
  'inventory.view',
  'packages.view',
  'fraud.view',
  'complaints.view',
  'reports.view',
  'fieldOfficers.view',
  'users.view',
  'activity.view',
  'settings.view',
  'designSystem.view',
  'demo.reset',
]

/**
 * Field officers only work on their assigned campaigns, the beneficiaries
 * linked to those campaigns, field verification and the distribution view.
 * Service methods additionally scope every query to the officer's assignment.
 */
const FIELD_OFFICER_PERMISSIONS: Permission[] = [
  'profile.view',
  'dashboard.view',
  'campaigns.view',
  'campaigns.changeStatus',
  'beneficiaries.view',
  'beneficiaries.verify',
  'applications.view',
  'applications.manage',
  'documents.view',
  'documents.manage',
  'duplicates.view',
  'verification.view',
  'distribution.view',
]

/**
 * Beneficiaries only reach their personal profile, own applications,
 * notifications, complaints and distribution history through the portal.
 */
const BENEFICIARY_PERMISSIONS: Permission[] = ['profile.view', 'portal.view']

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: ADMIN_PERMISSIONS,
  FIELD_OFFICER: FIELD_OFFICER_PERMISSIONS,
  BENEFICIARY: BENEFICIARY_PERMISSIONS,
}

export const PERMISSION_LABELS: Record<Permission, string> = {
  'profile.view': 'View own profile',
  'dashboard.view': 'View dashboard',
  'campaigns.view': 'View campaigns',
  'campaigns.manage': 'Create, edit and delete campaigns',
  'campaigns.changeStatus': 'Activate, pause and complete campaigns',
  'campaigns.cancel': 'Authorise campaign cancellation',
  'beneficiaries.view': 'View beneficiaries',
  'beneficiaries.manage': 'Register and edit beneficiaries',
  'beneficiaries.verify': 'Verify beneficiaries and change status',
  'beneficiaries.delete': 'Delete beneficiary records',
  'applications.view': 'View applications',
  'applications.manage': 'Create, edit and submit applications',
  'applications.review': 'Review applications and record decisions',
  'documents.view': 'View beneficiary documents',
  'documents.manage': 'Attach, edit and remove documents',
  'documents.verify': 'Verify or reject documents',
  'duplicates.view': 'View duplicate detection results',
  'duplicates.review': 'Review and clear potential duplicate matches',
  'verification.view': 'View field verification',
  'eligibility.view': 'View eligibility rules',
  'distribution.view': 'View distributions',
  'inventory.view': 'View inventory',
  'packages.view': 'View relief packages',
  'fraud.view': 'View fraud monitoring',
  'complaints.view': 'View complaints',
  'reports.view': 'View reports',
  'fieldOfficers.view': 'View field officers',
  'users.view': 'View users',
  'activity.view': 'View audit logs',
  'settings.view': 'View settings',
  'portal.view': 'Use the beneficiary portal',
  'designSystem.view': 'View the design system',
  'demo.reset': 'Reset demo data',
}

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: 'Full demonstration access across every workspace module.',
  FIELD_OFFICER:
    'Assigned campaigns only, their beneficiaries, relief applications, document uploads, field verification and authorised distribution features.',
  BENEFICIARY:
    'Personal profile, own applications, notifications, complaints and distribution history only.',
}

export function hasPermission(role: Role | undefined | null, permission: Permission): boolean {
  if (!role) return false
  return ROLE_PERMISSIONS[role].includes(permission)
}

export function hasAnyPermission(
  role: Role | undefined | null,
  permissions: readonly Permission[],
): boolean {
  if (!role || permissions.length === 0) return false
  return permissions.some((permission) => hasPermission(role, permission))
}

export function getPermissionsForRole(role: Role): Permission[] {
  return [...ROLE_PERMISSIONS[role]]
}

/** Route path segments that require a specific permission. */
const ROUTE_PERMISSIONS: Record<string, Permission[]> = {
  '/profile': ['profile.view'],
  '/dashboard': ['dashboard.view'],
  '/campaigns': ['campaigns.view'],
  '/beneficiaries': ['beneficiaries.view'],
  '/applications': ['applications.view'],
  '/documents': ['documents.view'],
  '/verification': ['verification.view'],
  '/eligibility': ['eligibility.view'],
  '/distribution': ['distribution.view'],
  '/inventory': ['inventory.view'],
  '/relief-packages': ['packages.view'],
  '/fraud-monitoring': ['fraud.view'],
  '/complaints': ['complaints.view'],
  '/reports': ['reports.view'],
  '/field-officers': ['fieldOfficers.view'],
  '/users': ['users.view'],
  '/audit-logs': ['activity.view'],
  '/activity': ['activity.view'],
  '/settings': ['settings.view'],
  '/portal': ['portal.view'],
  '/design-system': ['designSystem.view'],
}

/** Normalises a pathname or URL to its first route segment (`/campaigns`). */
export function normalizeRoute(pathname: string | null | undefined): string {
  const path = (pathname ?? '').split('?')[0].split('#')[0]
  const segment = path.split('/').filter(Boolean)[0]
  return segment ? `/${segment}` : '/'
}

export function getRequiredPermissions(pathname: string | null | undefined): Permission[] {
  const required = ROUTE_PERMISSIONS[normalizeRoute(pathname)]
  return required ? [...required] : []
}

export function isRestrictedRoute(pathname: string | null | undefined): boolean {
  return Boolean(ROUTE_PERMISSIONS[normalizeRoute(pathname)])
}

export function canAccessRoute(role: Role | undefined | null, pathname: string): boolean {
  if (!role) return false
  const required = ROUTE_PERMISSIONS[normalizeRoute(pathname)]
  // `/access-denied`, the entry route and routes without a rule are open to any
  // authenticated user; unknown modules still fall through to not-found.
  if (!required) return true
  return required.some((permission) => hasPermission(role, permission))
}

export function getLandingRoute(role: Role): string {
  return role === 'BENEFICIARY' ? '/portal' : '/dashboard'
}
