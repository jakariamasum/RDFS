import {
  BadgeCheck,
  Boxes,
  ClipboardList,
  FileText,
  MessageSquareWarning,
  Scale,
  ShieldAlert,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'

import type { ReportCategoryId } from '@/lib/types'
import type { Permission } from './permissions'

export interface ReportCategoryCatalogEntry {
  id: ReportCategoryId
  label: string
  description: string
  icon: LucideIcon
  /** Extra permission (on top of reports.view) required to open this report. */
  permission: Permission
}

/**
 * Report catalog in display order. The reporting service filters this list by
 * the actor's permissions, so a role only ever receives reports it may read.
 */
export const REPORT_CATEGORY_CATALOG: ReportCategoryCatalogEntry[] = [
  {
    id: 'campaign-performance',
    label: 'Campaign Performance',
    description:
      'Reach, budget utilisation and delivery outcomes for every relief campaign in scope.',
    icon: ClipboardList,
    permission: 'campaigns.view',
  },
  {
    id: 'beneficiary-registration',
    label: 'Beneficiary Registration',
    description:
      'Household registrations, verification status and location breakdown of the beneficiary registry.',
    icon: Users,
    permission: 'beneficiaries.view',
  },
  {
    id: 'application-status',
    label: 'Application Status',
    description:
      'Relief applications by workflow status, disaster category and administrative location.',
    icon: FileText,
    permission: 'applications.view',
  },
  {
    id: 'verification-performance',
    label: 'Verification Performance',
    description:
      'Field verification caseload, completion rate, outcomes and overdue visits.',
    icon: BadgeCheck,
    permission: 'verification.view',
  },
  {
    id: 'eligibility-statistics',
    label: 'Eligibility Statistics',
    description:
      'Eligibility assessment outcomes, criteria pass rates, overrides and review volumes.',
    icon: Scale,
    permission: 'eligibility.view',
  },
  {
    id: 'relief-distribution',
    label: 'Relief Distribution',
    description:
      'Relief handovers by package, household, value, status and field officer.',
    icon: Truck,
    permission: 'distribution.view',
  },
  {
    id: 'inventory-consumption',
    label: 'Inventory Consumption',
    description:
      'Stock on hand, quantities issued and distributed, stock value and utilisation per item.',
    icon: Boxes,
    permission: 'inventory.view',
  },
  {
    id: 'field-officer-performance',
    label: 'Field Officer Performance',
    description:
      'Campaign coverage, distributions, verification output and exception counts per field officer.',
    icon: UserCog,
    permission: 'fieldOfficers.view',
  },
  {
    id: 'fraud-monitoring',
    label: 'Fraud Monitoring',
    description:
      'Fraud alerts by rule category, severity, status and resolution outcome. Alerts are risk indicators, not proof of fraud.',
    icon: ShieldAlert,
    permission: 'fraud.view',
  },
  {
    id: 'complaint-management',
    label: 'Complaint Management',
    description:
      'Beneficiary complaints by category, priority, status, assignment and resolution time.',
    icon: MessageSquareWarning,
    permission: 'complaints.view',
  },
]

export function getReportCatalogEntry(id: ReportCategoryId): ReportCategoryCatalogEntry {
  const entry = REPORT_CATEGORY_CATALOG.find((item) => item.id === id)
  if (!entry) throw new Error(`Unknown report category: ${id}`)
  return entry
}
