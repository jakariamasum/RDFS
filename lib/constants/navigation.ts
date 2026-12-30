import {
  BadgeCheck,
  Bell,
  Boxes,
  ChartColumn,
  ClipboardList,
  FileText,
  FolderOpen,
  HeartHandshake,
  History,
  LayoutDashboard,
  MessageSquareWarning,
  Package,
  Scale,
  Settings,
  ShieldAlert,
  Truck,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'

import { hasPermission, type Permission } from '@/lib/constants/permissions'
import type { Role } from '@/lib/types'

export type NavGroupId =
  | 'overview'
  | 'operations'
  | 'resources'
  | 'monitoring'
  | 'administration'
  | 'personal'

export type ModuleStatus = 'ready' | 'planned'

export interface NavItem {
  href: string
  label: string
  description: string
  icon: LucideIcon
  permission: Permission
  group: NavGroupId
  status: ModuleStatus
  keywords?: string[]
}

export interface NavGroup {
  id: NavGroupId
  label: string
  items: NavItem[]
}

/**
 * Single source of truth for workspace navigation. Sidebar, breadcrumbs,
 * global search, route guards and placeholder pages all derive from this list,
 * so adding a module never requires touching a layout.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        href: '/dashboard',
        label: 'Dashboard',
        description: 'Operational overview across campaigns, verification, distribution and alerts.',
        icon: LayoutDashboard,
        permission: 'dashboard.view',
        group: 'overview',
        status: 'ready',
        keywords: ['home', 'overview', 'kpi', 'pulse'],
      },
      {
        href: '/notifications',
        label: 'Notifications',
        description: 'Notification center — categories, history, preferences and simulated delivery channels.',
        icon: Bell,
        permission: 'profile.view',
        group: 'overview',
        status: 'ready',
        keywords: ['inbox', 'alerts', 'messages', 'preferences', 'email', 'sms', 'push'],
      },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    items: [
      {
        href: '/campaigns',
        label: 'Campaigns',
        description: 'Plan, fund and track relief drives from draft to completion.',
        icon: ClipboardList,
        permission: 'campaigns.view',
        group: 'operations',
        status: 'ready',
        keywords: ['programmes', 'relief drives', 'budget'],
      },
      {
        href: '/beneficiaries',
        label: 'Beneficiaries',
        description: 'Household registry with verification status, risk level and location.',
        icon: Users,
        permission: 'beneficiaries.view',
        group: 'operations',
        status: 'ready',
        keywords: ['households', 'registry', 'nid'],
      },
      {
        href: '/applications',
        label: 'Applications',
        description: 'Submit and review relief applications, track verification and record eligibility decisions.',
        icon: FileText,
        permission: 'applications.view',
        group: 'operations',
        status: 'ready',
        keywords: ['review queue', 'approval', 'enrolment', 'duplicate check', 'draft'],
      },
      {
        href: '/documents',
        label: 'Documents',
        description: 'Supporting documents attached to households and applications, with preview and verification.',
        icon: FolderOpen,
        permission: 'documents.view',
        group: 'operations',
        status: 'ready',
        keywords: ['nid', 'birth certificate', 'attachments', 'verification'],
      },
      {
        href: '/verification',
        label: 'Verification',
        description: 'Assign field visits, capture verification reports and review field evidence.',
        icon: BadgeCheck,
        permission: 'verification.view',
        group: 'operations',
        status: 'ready',
        keywords: ['field visit', 'inspection', 'assignment', 'field report', 'queue'],
      },
      {
        href: '/eligibility',
        label: 'Eligibility',
        description: 'Assess households against campaign criteria, review outcomes and record overrides.',
        icon: Scale,
        permission: 'eligibility.view',
        group: 'operations',
        status: 'ready',
        keywords: ['criteria', 'scoring', 'assessment', 'override', 'assessment history'],
      },
      {
        href: '/distribution',
        label: 'Distribution',
        description: 'Distribute relief packages to eligible households, confirm handover and issue receipts.',
        icon: Truck,
        permission: 'distribution.view',
        group: 'operations',
        status: 'ready',
        keywords: ['delivery', 'dispatch', 'aid', 'entitlement', 'receipt', 'handover'],
      },
    ],
  },
  {
    id: 'resources',
    label: 'Resources',
    items: [
      {
        href: '/inventory',
        label: 'Inventory',
        description: 'Stock on hand, reserved quantities, reorder levels, transactions and warehouses.',
        icon: Boxes,
        permission: 'inventory.view',
        group: 'resources',
        status: 'ready',
        keywords: ['stock', 'warehouse', 'sku', 'reorder', 'stock ledger', 'expiry', 'transfer'],
      },
      {
        href: '/relief-packages',
        label: 'Relief Packages',
        description: 'Define standard relief packages, configure item quantities and check stock availability.',
        icon: Package,
        permission: 'packages.view',
        group: 'resources',
        status: 'ready',
        keywords: ['kits', 'items', 'allocation', 'packages', 'campaigns'],
      },
    ],
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    items: [
      {
        href: '/fraud-monitoring',
        label: 'Fraud Monitoring',
        description: 'Triage fraud alerts, investigate anomalies and record case outcomes.',
        icon: ShieldAlert,
        permission: 'fraud.view',
        group: 'monitoring',
        status: 'ready',
        keywords: ['alerts', 'duplicate', 'anomaly', 'investigation', 'rules', 'engine'],
      },
      {
        href: '/complaints',
        label: 'Complaints',
        description: 'Triage beneficiary grievances, assign investigators, record findings and resolve cases.',
        icon: MessageSquareWarning,
        permission: 'complaints.view',
        group: 'monitoring',
        status: 'ready',
        keywords: ['grievance', 'tickets', 'feedback', 'investigation', 'resolution'],
      },
      {
        href: '/reports',
        label: 'Reports',
        description:
          'Reporting and analytics centre — ten report categories, dashboards, charts and CSV, PDF and print exports.',
        icon: ChartColumn,
        permission: 'reports.view',
        group: 'monitoring',
        status: 'ready',
        keywords: ['analytics', 'insights', 'export', 'csv', 'pdf', 'print', 'statistics'],
      },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    items: [
      {
        href: '/field-officers',
        label: 'Field Officers',
        description:
          'Officer identifiers, coverage areas, campaign assignments, work status and verification and distribution statistics.',
        icon: UserCog,
        permission: 'fieldOfficers.view',
        group: 'administration',
        status: 'ready',
        keywords: ['staff', 'officers', 'assignments', 'coverage', 'workload', 'statistics'],
      },
      {
        href: '/users',
        label: 'Users',
        description:
          'Workspace accounts, role assignment, activation, demo password resets and access status.',
        icon: UsersRound,
        permission: 'users.view',
        group: 'administration',
        status: 'ready',
        keywords: ['accounts', 'roles', 'access', 'administrators', 'beneficiaries', 'password'],
      },
      {
        href: '/audit-logs',
        label: 'Audit Logs',
        description:
          'Append-only trail of every operation with actor, role, module, record, IP placeholder and before/after values.',
        icon: History,
        permission: 'activity.view',
        group: 'administration',
        status: 'ready',
        keywords: ['activity', 'trail', 'history', 'audit', 'module', 'before', 'after'],
      },
      {
        href: '/settings',
        label: 'Settings',
        description:
          'General, organisation, regional, currency and notification settings, the role permission matrix, demo data controls and application information.',
        icon: Settings,
        permission: 'settings.view',
        group: 'administration',
        status: 'ready',
        keywords: ['preferences', 'configuration', 'administration', 'permissions', 'demo data'],
      },
    ],
  },
  {
    id: 'personal',
    label: 'My household',
    items: [
      {
        href: '/portal',
        label: 'My support',
        description: 'Track your applications, scheduled relief deliveries and notices.',
        icon: HeartHandshake,
        permission: 'portal.view',
        group: 'personal',
        status: 'ready',
        keywords: ['applications', 'aid', 'notices', 'portal'],
      },
    ],
  },
]

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items)

export function getNavItemsForRole(role: Role | undefined | null): NavItem[] {
  if (!role) return []
  return ALL_NAV_ITEMS.filter((item) => hasPermission(role, item.permission))
}

export function getNavGroupsForRole(
  role: Role | undefined | null,
): Array<NavGroup & { items: NavItem[] }> {
  if (!role) return []
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasPermission(role, item.permission)),
  })).filter((group) => group.items.length > 0)
}

export function findNavItem(pathname: string | null | undefined): NavItem | undefined {
  if (!pathname) return undefined
  return [...ALL_NAV_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
}

export interface RouteInfo {
  label: string
  group: string
  description: string
  item?: NavItem
}

const EXTRA_ROUTES: Record<string, RouteInfo> = {
  '/profile': {
    label: 'My profile',
    group: 'Account',
    description: 'Your demo account, active session and role permissions.',
  },
  '/access-denied': {
    label: 'Access denied',
    group: 'Account',
    description: 'Your demo role does not have permission to open the requested page.',
  },
  '/design-system': {
    label: 'Design system',
    group: 'Workspace',
    description: 'ReliefCare UI tokens, shared components and interaction patterns.',
  },
}

export function getRouteInfo(pathname: string | null | undefined): RouteInfo {
  const item = findNavItem(pathname)
  if (item) {
    const group = NAV_GROUPS.find((entry) => entry.id === item.group)
    return {
      label: item.label,
      group: group?.label ?? '',
      description: item.description,
      item,
    }
  }
  const firstSegment = `/${(pathname ?? '').split('/').filter(Boolean)[0] ?? ''}`
  if (EXTRA_ROUTES[firstSegment]) return EXTRA_ROUTES[firstSegment]
  return { label: 'Workspace', group: '', description: '' }
}

/** Planned modules rendered by the shared placeholder route. */
export const PLANNED_MODULES: Record<string, NavItem> = Object.fromEntries(
  ALL_NAV_ITEMS.filter((item) => item.status === 'planned').map((item) => [
    item.href.replace(/^\//, ''),
    item,
  ]),
) as Record<string, NavItem>
