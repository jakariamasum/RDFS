import type { PermissionAction, PermissionMatrixModule, Role } from '@/lib/types'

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
  | 'verification.manage'
  | 'verification.submit'
  | 'eligibility.view'
  | 'eligibility.assess'
  | 'eligibility.override'
  | 'distribution.view'
  | 'distribution.manage'
  | 'distribution.review'
  | 'inventory.view'
  | 'inventory.manage'
  | 'inventory.adjust'
  | 'inventory.transfer'
  | 'packages.view'
  | 'packages.manage'
  | 'fraud.view'
  | 'fraud.manage'
  | 'complaints.view'
  | 'complaints.manage'
  | 'reports.view'
  | 'fieldOfficers.view'
  | 'fieldOfficers.manage'
  | 'users.view'
  | 'users.manage'
  | 'activity.view'
  | 'settings.view'
  | 'settings.manage'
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
  'verification.manage',
  'verification.submit',
  'eligibility.view',
  'eligibility.assess',
  'eligibility.override',
  'distribution.view',
  'distribution.manage',
  'distribution.review',
  'inventory.view',
  'inventory.manage',
  'inventory.adjust',
  'inventory.transfer',
  'packages.view',
  'packages.manage',
  'fraud.view',
  'fraud.manage',
  'complaints.view',
  'complaints.manage',
  'reports.view',
  'fieldOfficers.view',
  'fieldOfficers.manage',
  'users.view',
  'users.manage',
  'activity.view',
  'settings.view',
  'settings.manage',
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
  'verification.submit',
  'distribution.view',
  'distribution.manage',
  'reports.view',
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
  'verification.manage': 'Assign verification work, set deadlines and review reports',
  'verification.submit': 'Conduct field verification and submit reports',
  'eligibility.view': 'View eligibility assessments',
  'eligibility.assess': 'Run eligibility assessments',
  'eligibility.override': 'Override eligibility with a recorded reason',
  'distribution.view': 'View distributions',
  'distribution.manage': 'Confirm, complete and cancel distributions',
  'distribution.review': 'Flag distributions for review and return them to the workflow',
  'inventory.view': 'View inventory',
  'inventory.manage': 'Add and edit inventory items',
  'inventory.adjust': 'Receive stock and record stock adjustments',
  'inventory.transfer': 'Transfer stock between storage locations',
  'packages.view': 'View relief packages',
  'packages.manage': 'Create, edit and enable or disable relief packages',
  'fraud.view': 'View fraud monitoring',
  'fraud.manage': 'Run fraud rules and investigate fraud alerts',
  'complaints.view': 'View complaints',
  'complaints.manage': 'Assign, investigate and resolve complaints',
  'reports.view': 'View reports',
  'fieldOfficers.view': 'View field officers',
  'fieldOfficers.manage': 'Edit officer coverage, status and campaign assignments',
  'users.view': 'View users',
  'users.manage': 'Create, edit, assign roles, deactivate and reset users',
  'activity.view': 'View audit logs',
  'settings.view': 'View settings',
  'settings.manage': 'Edit system settings',
  'portal.view': 'Use the beneficiary portal',
  'designSystem.view': 'View the design system',
  'demo.reset': 'Reset demo data',
}

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  ADMIN: 'Full demonstration access across every workspace module.',
  FIELD_OFFICER:
    'Assigned campaigns only, their beneficiaries, relief applications, document uploads, field verification, authorised distribution features and reports scoped to assigned campaigns.',
  BENEFICIARY:
    'Personal profile, own applications, notifications, complaints and distribution history only.',
}

export const PERMISSION_ACTION_LABELS: Record<PermissionAction, string> = {
  view: 'View',
  create: 'Create',
  edit: 'Edit',
  delete: 'Delete',
  approve: 'Approve',
  manage: 'Manage',
}

/**
 * Module → permission catalogue behind the administration permission matrix.
 * The allowed role cells are derived from `ROLE_PERMISSIONS`, so the matrix can
 * never drift from the policy that guards navigation, routes and services.
 */
const PERMISSION_MODULE_CONFIG: Array<{
  id: string
  label: string
  description: string
  permissions: Array<{ permission: Permission; action: PermissionAction }>
}> = [
  {
    id: 'profile',
    label: 'Profile',
    description: 'Personal account details and demo session.',
    permissions: [{ permission: 'profile.view', action: 'view' }],
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Operational overview and workspace KPIs.',
    permissions: [{ permission: 'dashboard.view', action: 'view' }],
  },
  {
    id: 'campaigns',
    label: 'Campaigns',
    description: 'Plan, fund, staff and track relief campaigns.',
    permissions: [
      { permission: 'campaigns.view', action: 'view' },
      { permission: 'campaigns.manage', action: 'manage' },
      { permission: 'campaigns.changeStatus', action: 'approve' },
      { permission: 'campaigns.cancel', action: 'delete' },
    ],
  },
  {
    id: 'beneficiaries',
    label: 'Beneficiaries',
    description: 'Household registry and verification status.',
    permissions: [
      { permission: 'beneficiaries.view', action: 'view' },
      { permission: 'beneficiaries.manage', action: 'edit' },
      { permission: 'beneficiaries.verify', action: 'approve' },
      { permission: 'beneficiaries.delete', action: 'delete' },
    ],
  },
  {
    id: 'applications',
    label: 'Applications',
    description: 'Relief applications and review decisions.',
    permissions: [
      { permission: 'applications.view', action: 'view' },
      { permission: 'applications.manage', action: 'edit' },
      { permission: 'applications.review', action: 'approve' },
    ],
  },
  {
    id: 'documents',
    label: 'Documents',
    description: 'Supporting documents and verification.',
    permissions: [
      { permission: 'documents.view', action: 'view' },
      { permission: 'documents.manage', action: 'edit' },
      { permission: 'documents.verify', action: 'approve' },
    ],
  },
  {
    id: 'duplicates',
    label: 'Duplicate detection',
    description: 'Potential duplicate matches and review decisions.',
    permissions: [
      { permission: 'duplicates.view', action: 'view' },
      { permission: 'duplicates.review', action: 'approve' },
    ],
  },
  {
    id: 'verification',
    label: 'Field verification',
    description: 'Field visit assignments, reports and reviews.',
    permissions: [
      { permission: 'verification.view', action: 'view' },
      { permission: 'verification.manage', action: 'manage' },
      { permission: 'verification.submit', action: 'create' },
    ],
  },
  {
    id: 'eligibility',
    label: 'Eligibility',
    description: 'Eligibility assessments and overrides.',
    permissions: [
      { permission: 'eligibility.view', action: 'view' },
      { permission: 'eligibility.assess', action: 'create' },
      { permission: 'eligibility.override', action: 'approve' },
    ],
  },
  {
    id: 'distribution',
    label: 'Distribution',
    description: 'Relief handovers, receipts and workflow review.',
    permissions: [
      { permission: 'distribution.view', action: 'view' },
      { permission: 'distribution.manage', action: 'manage' },
      { permission: 'distribution.review', action: 'approve' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    description: 'Stock on hand, ledger and stock transfers.',
    permissions: [
      { permission: 'inventory.view', action: 'view' },
      { permission: 'inventory.manage', action: 'edit' },
      { permission: 'inventory.adjust', action: 'edit' },
      { permission: 'inventory.transfer', action: 'manage' },
    ],
  },
  {
    id: 'packages',
    label: 'Relief packages',
    description: 'Standard package definitions and availability.',
    permissions: [
      { permission: 'packages.view', action: 'view' },
      { permission: 'packages.manage', action: 'manage' },
    ],
  },
  {
    id: 'fraud',
    label: 'Fraud monitoring',
    description: 'Fraud rules, alerts and investigations.',
    permissions: [
      { permission: 'fraud.view', action: 'view' },
      { permission: 'fraud.manage', action: 'manage' },
    ],
  },
  {
    id: 'complaints',
    label: 'Complaints',
    description: 'Beneficiary grievances, investigations and resolutions.',
    permissions: [
      { permission: 'complaints.view', action: 'view' },
      { permission: 'complaints.manage', action: 'manage' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    description: 'Reporting and analytics centre.',
    permissions: [{ permission: 'reports.view', action: 'view' }],
  },
  {
    id: 'field-officers',
    label: 'Field officers',
    description: 'Officer coverage, campaign assignments and work status.',
    permissions: [
      { permission: 'fieldOfficers.view', action: 'view' },
      { permission: 'fieldOfficers.manage', action: 'manage' },
    ],
  },
  {
    id: 'users',
    label: 'User management',
    description: 'Workspace accounts, roles and access status.',
    permissions: [
      { permission: 'users.view', action: 'view' },
      { permission: 'users.manage', action: 'manage' },
    ],
  },
  {
    id: 'audit-logs',
    label: 'Audit logs',
    description: 'Immutable workspace audit trail.',
    permissions: [{ permission: 'activity.view', action: 'view' }],
  },
  {
    id: 'settings',
    label: 'System settings',
    description: 'Workspace configuration and preferences.',
    permissions: [
      { permission: 'settings.view', action: 'view' },
      { permission: 'settings.manage', action: 'manage' },
    ],
  },
  {
    id: 'portal',
    label: 'Beneficiary portal',
    description: 'Personal household support portal.',
    permissions: [{ permission: 'portal.view', action: 'view' }],
  },
  {
    id: 'design-system',
    label: 'Design system',
    description: 'ReliefCare UI tokens and shared components.',
    permissions: [{ permission: 'designSystem.view', action: 'view' }],
  },
  {
    id: 'demo-data',
    label: 'Demo data',
    description: 'Reset and restore the browser-local demonstration dataset.',
    permissions: [{ permission: 'demo.reset', action: 'delete' }],
  },
]

export const PERMISSION_MATRIX: PermissionMatrixModule[] = PERMISSION_MODULE_CONFIG.map((module) => ({
  id: module.id,
  label: module.label,
  description: module.description,
  entries: module.permissions.map(({ permission, action }) => ({
    permission,
    label: PERMISSION_LABELS[permission],
    action,
    allowed: {
      ADMIN: hasPermission('ADMIN', permission),
      FIELD_OFFICER: hasPermission('FIELD_OFFICER', permission),
      BENEFICIARY: hasPermission('BENEFICIARY', permission),
    },
  })),
}))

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
  '/notifications': ['profile.view'],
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
