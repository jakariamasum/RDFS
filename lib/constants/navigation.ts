import {
  BadgeCheck,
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
        description: 'Schedule field visits and record verification outcomes for each household.',
        icon: BadgeCheck,
        permission: 'verification.view',
        group: 'operations',
        status: 'planned',
        keywords: ['field visit', 'inspection', 'verification score'],
      },
      {
        href: '/eligibility',
        label: 'Eligibility',
        description: 'Apply eligibility rules and scoring against household profiles.',
        icon: Scale,
        permission: 'eligibility.view',
        group: 'operations',
        status: 'planned',
        keywords: ['criteria', 'scoring', 'assessment'],
      },
      {
        href: '/distribution',
        label: 'Distribution',
        description: 'Plan dispatches, track delivery and confirm household acknowledgement.',
        icon: Truck,
        permission: 'distribution.view',
        group: 'operations',
        status: 'planned',
        keywords: ['delivery', 'dispatch', 'aid'],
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
        description: 'Stock on hand, reserved quantities, reorder levels and warehouses.',
        icon: Boxes,
        permission: 'inventory.view',
        group: 'resources',
        status: 'planned',
        keywords: ['stock', 'warehouse', 'sku', 'reorder'],
      },
      {
        href: '/relief-packages',
        label: 'Relief Packages',
        description: 'Define standard relief packages and the items each household receives.',
        icon: Package,
        permission: 'packages.view',
        group: 'resources',
        status: 'planned',
        keywords: ['kits', 'items', 'allocation'],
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
        status: 'planned',
        keywords: ['alerts', 'duplicate', 'anomaly', 'investigation'],
      },
      {
        href: '/complaints',
        label: 'Complaints',
        description: 'Track beneficiary grievances from receipt through resolution.',
        icon: MessageSquareWarning,
        permission: 'complaints.view',
        group: 'monitoring',
        status: 'planned',
        keywords: ['grievance', 'tickets', 'feedback'],
      },
      {
        href: '/reports',
        label: 'Reports',
        description: 'Coverage, spend and verification analytics with export options.',
        icon: ChartColumn,
        permission: 'reports.view',
        group: 'monitoring',
        status: 'planned',
        keywords: ['analytics', 'insights', 'export'],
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
        description: 'Manage field officer assignments, coverage areas and activity.',
        icon: UserCog,
        permission: 'fieldOfficers.view',
        group: 'administration',
        status: 'planned',
        keywords: ['staff', 'officers', 'assignments'],
      },
      {
        href: '/users',
        label: 'Users',
        description: 'Workspace accounts, roles and access status.',
        icon: UsersRound,
        permission: 'users.view',
        group: 'administration',
        status: 'planned',
        keywords: ['accounts', 'roles', 'access'],
      },
      {
        href: '/audit-logs',
        label: 'Audit Logs',
        description: 'Immutable trail of every change recorded by every actor.',
        icon: History,
        permission: 'activity.view',
        group: 'administration',
        status: 'ready',
        keywords: ['activity', 'trail', 'history', 'audit'],
      },
      {
        href: '/settings',
        label: 'Settings',
        description: 'Workspace preferences, notifications and system configuration.',
        icon: Settings,
        permission: 'settings.view',
        group: 'administration',
        status: 'planned',
        keywords: ['preferences', 'configuration', 'administration'],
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
