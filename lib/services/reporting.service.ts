import { addMonths, endOfDay, format, parseISO, startOfDay, startOfMonth, subMonths } from 'date-fns'

import { isApplicationPending } from '@/lib/constants/applications'
import { isOfficerAssignedToCampaign } from '@/lib/constants/campaigns'
import { FRAUD_CATEGORY_META } from '@/lib/constants/fraud'
import {
  APPLICATION_STATUS_META,
  BENEFICIARY_STATUS_META,
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_STATUS_META,
  DISASTER_TYPE_LABELS,
  DISTRIBUTION_STATUS_META,
  ELIGIBILITY_RESULT_META,
  FRAUD_STATUS_META,
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_STOCK_STATE_META,
  INVENTORY_UNIT_LABELS,
  PRIORITY_META,
  SEVERITY_META,
  VERIFICATION_CASE_STATUS_META,
} from '@/lib/constants/labels'
import { hasPermission, type Permission } from '@/lib/constants/permissions'
import { getReportCatalogEntry, REPORT_CATEGORY_CATALOG } from '@/lib/constants/reports'
import { repositories } from '@/lib/repositories'
import {
  APPLICATION_STATUSES,
  BENEFICIARY_STATUSES,
  CAMPAIGN_CATEGORIES,
  CAMPAIGN_STATUSES,
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  DISASTER_TYPES,
  DISTRIBUTION_STATUSES,
  ELIGIBILITY_RESULTS,
  FRAUD_ALERT_STATUSES,
  FRAUD_CATEGORIES,
  INVENTORY_CATEGORIES,
  INVENTORY_STOCK_STATES,
  PRIORITIES,
  VERIFICATION_CASE_STATUSES,
} from '@/lib/types'
import type {
  Application,
  Beneficiary,
  Campaign,
  Complaint,
  ComplaintStatus,
  Distribution,
  EligibilityAssessment,
  FraudAlert,
  FraudAlertStatus,
  ISODate,
  InventoryItem,
  InventoryTransaction,
  LocationRef,
  ReportCategoryId,
  ReportCategoryOption,
  ReportCategoryView,
  ReportColumn,
  ReportMetricKey,
  ReportOption,
  ReportRow,
  ReportSummaryItem,
  ReportingActiveFilter,
  ReportingCenterData,
  ReportingDivisionPoint,
  ReportingFilterOptions,
  ReportingGeographicRow,
  ReportingMetric,
  ReportingQuery,
  ReportingStatusSlice,
  ReportingTrendPoint,
  User,
  UUID,
  VerificationCase,
} from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { requirePermission } from './authorization'
import type { Actor } from './audit.service'
import { PermissionError, ServiceError } from './errors'
import { calculateAvailableQuantity, calculateStockState } from './stock-calculations'

const MONTHLY_WINDOW = 6
const MAX_MONTHS = 12

const COMPLAINT_OPEN_STATUSES: ComplaintStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'INVESTIGATING',
]
const FRAUD_ACTIVE_STATUSES: FraudAlertStatus[] = ['OPEN', 'UNDER_INVESTIGATION']
const ELIGIBILITY_RESULT_ORDER: readonly string[] = ['ELIGIBLE', 'INELIGIBLE', 'REQUIRES_REVIEW', 'PENDING']
const OFFICER_STATUS_ORDER: readonly string[] = ['ACTIVE', 'INACTIVE']
const VERIFICATION_OUTCOME_LABELS: Record<string, string> = {
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  REQUIRES_INVESTIGATION: 'Requires investigation',
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

interface DateBounds {
  fromMs: number | null
  toMs: number | null
}

interface LocationFilter {
  division: string | null
  district: string | null
  upazila: string | null
  union: string | null
}

interface MonthBucket {
  key: string
  label: string
  startMs: number
  endMs: number
}

function normalizeFilter(value: string | null | undefined): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed || trimmed === 'ALL') return null
  return trimmed
}

function parseBoundary(value: string | undefined, boundary: 'start' | 'end'): number | null {
  if (!value) return null
  const parsed = parseISO(value)
  if (Number.isNaN(parsed.getTime())) return null
  return (boundary === 'start' ? startOfDay(parsed) : endOfDay(parsed)).getTime()
}

function resolveBounds(from?: string, to?: string): DateBounds {
  return { fromMs: parseBoundary(from, 'start'), toMs: parseBoundary(to, 'end') }
}

function hasBounds(bounds: DateBounds): boolean {
  return bounds.fromMs !== null || bounds.toMs !== null
}

function inBounds(value: ISODate | null | undefined, bounds: DateBounds): boolean {
  if (!value) return false
  if (!hasBounds(bounds)) return true
  const time = new Date(value).getTime()
  if (Number.isNaN(time)) return false
  if (bounds.fromMs !== null && time < bounds.fromMs) return false
  if (bounds.toMs !== null && time > bounds.toMs) return false
  return true
}

function overlapsBounds(
  start: ISODate | null | undefined,
  end: ISODate | null | undefined,
  bounds: DateBounds,
): boolean {
  if (!hasBounds(bounds)) return true
  if (!start || !end) return false
  const startMs = new Date(start).getTime()
  const endMs = new Date(end).getTime()
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return false
  if (bounds.fromMs !== null && endMs < bounds.fromMs) return false
  if (bounds.toMs !== null && startMs > bounds.toMs) return false
  return true
}

function inBucket(value: ISODate | null | undefined, bucket: MonthBucket): boolean {
  if (!value) return false
  const time = new Date(value).getTime()
  return time >= bucket.startMs && time < bucket.endMs
}

function buildMonthBuckets(bounds: DateBounds): MonthBucket[] {
  const endRef = bounds.toMs !== null ? new Date(bounds.toMs) : new Date()
  const endMonth = startOfMonth(endRef)
  let startMonth =
    bounds.fromMs !== null ? startOfMonth(new Date(bounds.fromMs)) : subMonths(endMonth, MONTHLY_WINDOW - 1)
  const earliest = subMonths(endMonth, MAX_MONTHS - 1)
  if (startMonth < earliest) startMonth = earliest
  if (startMonth > endMonth) startMonth = endMonth

  const buckets: MonthBucket[] = []
  for (let cursor = startMonth; cursor <= endMonth; cursor = addMonths(cursor, 1)) {
    buckets.push({
      key: format(cursor, 'yyyy-MM'),
      label: format(cursor, 'MMM yy'),
      startMs: startOfMonth(cursor).getTime(),
      endMs: startOfMonth(addMonths(cursor, 1)).getTime(),
    })
  }
  return buckets
}

function resolveLocationFilter(query: ReportingQuery): LocationFilter {
  return {
    division: normalizeFilter(query.division),
    district: normalizeFilter(query.district),
    upazila: normalizeFilter(query.upazila),
    union: normalizeFilter(query.union),
  }
}

function hasLocationFilter(filter: LocationFilter): boolean {
  return Boolean(filter.division || filter.district || filter.upazila || filter.union)
}

function matchesLocation(location: LocationRef | null | undefined, filter: LocationFilter): boolean {
  if (!hasLocationFilter(filter)) return true
  if (!location) return false
  if (filter.division && location.division !== filter.division) return false
  if (filter.district && location.district !== filter.district) return false
  if (filter.upazila && location.upazila !== filter.upazila) return false
  if (filter.union && location.union !== filter.union) return false
  return true
}

function sum<T>(items: T[], pick: (item: T) => number): number {
  return items.reduce((total, item) => total + pick(item), 0)
}

function uniqueCount<T>(items: T[], pick: (item: T) => string | null | undefined): number {
  const set = new Set<string>()
  items.forEach((item) => {
    const value = pick(item)
    if (value) set.add(value)
  })
  return set.size
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

function percentOf(part: number, total: number): number {
  if (total <= 0) return 0
  return round1((part / total) * 100)
}

function formatPeriodLabel(query: ReportingQuery): string {
  if (query.from && query.to) {
    return `${formatDate(query.from, 'd MMM yyyy')} – ${formatDate(query.to, 'd MMM yyyy')}`
  }
  if (query.from) return `From ${formatDate(query.from, 'd MMM yyyy')}`
  if (query.to) return `Until ${formatDate(query.to, 'd MMM yyyy')}`
  return 'All time'
}

function sortUnique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b))
}

function distributionPrimaryDate(distribution: Distribution): ISODate {
  return distribution.completedAt ?? distribution.cancelledAt ?? distribution.distributionDate
}

function verificationPrimaryDate(item: VerificationCase): ISODate {
  return item.report?.submittedAt ?? item.updatedAt
}

/* -------------------------------------------------------------------------- */
/*                              Report building                               */
/* -------------------------------------------------------------------------- */

interface ReportBuildContext {
  actor: Actor
  now: Date
  officerId: UUID | null
  campaignsForReport: Campaign[]
  beneficiaries: Beneficiary[]
  applications: Application[]
  verificationCases: VerificationCase[]
  assessments: EligibilityAssessment[]
  distributions: Distribution[]
  completedDistributions: Distribution[]
  alerts: FraudAlert[]
  complaints: Complaint[]
  inventory: InventoryItem[]
  inventoryTransactions: InventoryTransaction[]
  users: User[]
  beneficiaryById: Map<UUID, Beneficiary>
  campaignById: Map<UUID, Campaign>
  distributionById: Map<UUID, Distribution>
}

interface BuiltReport {
  label: string
  description: string
  statusLabel: string
  categoryLabel: string
  dateLabel: string
  columns: ReportColumn[]
  rows: ReportRow[]
  statusOrder?: readonly string[]
  categoryOrder?: readonly string[]
  buildSummary: (rows: ReportRow[]) => ReportSummaryItem[]
}

function cell(value: unknown): string | number | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string') return value
  return String(value)
}

function countByStatus(rows: ReportRow[], status: string): number {
  return rows.filter((row) => row.statusKey === status).length
}

function sumCell(rows: ReportRow[], key: string, predicate?: (row: ReportRow) => boolean): number {
  return sum(
    predicate ? rows.filter(predicate) : rows,
    (row) => {
      const value = row.cells[key]
      return typeof value === 'number' ? value : 0
    },
  )
}

function distinctOptions(
  rows: ReportRow[],
  keyField: 'statusKey' | 'categoryKey',
  cellField: 'status' | 'category',
  order?: readonly string[],
): ReportOption[] {
  const map = new Map<string, string>()
  rows.forEach((row) => {
    const value = row[keyField]
    if (!value || map.has(value)) return
    const label = row.cells[cellField]
    map.set(value, typeof label === 'string' && label ? label : value)
  })
  const entries = Array.from(map.entries())
  if (order) {
    entries.sort((a, b) => {
      const aIndex = order.indexOf(a[0])
      const bIndex = order.indexOf(b[0])
      return (aIndex === -1 ? 999 : aIndex) - (bIndex === -1 ? 999 : bIndex)
    })
  } else {
    entries.sort((a, b) => a[1].localeCompare(b[1]))
  }
  return entries.map(([value, label]) => ({ value, label }))
}

function sortRowsByDateDesc(rows: ReportRow[]): ReportRow[] {
  return [...rows].sort((a, b) => {
    if (!a.date && !b.date) return 0
    if (!a.date) return 1
    if (!b.date) return -1
    return new Date(b.date).getTime() - new Date(a.date).getTime()
  })
}

/* ---------------------------- 1. Campaign report --------------------------- */

function buildCampaignReport(ctx: ReportBuildContext): BuiltReport {
  const rows: ReportRow[] = ctx.campaignsForReport.map((campaign) => {
    const linkedBeneficiaries = ctx.beneficiaries.filter((beneficiary) =>
      beneficiary.campaignIds.includes(campaign.id),
    )
    const campaignApplications = ctx.applications.filter(
      (application) => application.campaignId === campaign.id,
    )
    const approved = campaignApplications.filter((application) => application.status === 'ELIGIBLE').length
    const campaignDistributions = ctx.distributions.filter(
      (distribution) => distribution.campaignId === campaign.id,
    )
    const completed = campaignDistributions.filter(
      (distribution) => distribution.status === 'COMPLETED' && distribution.completedAt,
    )
    const householdsAssisted = uniqueCount(completed, (distribution) => distribution.beneficiaryId)
    const packagesDistributed = sum(completed, (distribution) => distribution.packageCount)
    const valueBdt = sum(completed, (distribution) => distribution.estimatedValueBdt)
    const openFraudAlerts = ctx.alerts.filter(
      (alert) =>
        alert.campaignId === campaign.id && FRAUD_ACTIVE_STATUSES.includes(alert.status),
    ).length

    return {
      id: campaign.id,
      href: `/campaigns/${campaign.id}`,
      date: campaign.startDate,
      statusKey: campaign.status,
      statusTone: CAMPAIGN_STATUS_META[campaign.status].tone,
      categoryKey: campaign.category,
      cells: {
        campaign: campaign.title,
        code: campaign.code,
        status: CAMPAIGN_STATUS_META[campaign.status].label,
        category: CAMPAIGN_CATEGORY_LABELS[campaign.category],
        disaster: DISASTER_TYPE_LABELS[campaign.disasterType],
        division: campaign.location.division,
        district: campaign.location.district,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
        target: campaign.targetBeneficiaries,
        registered: linkedBeneficiaries.length,
        applications: campaignApplications.length,
        approved,
        householdsAssisted,
        packages: packagesDistributed,
        valueBdt,
        budgetBdt: campaign.budgetBdt,
        budgetUtilization: percentOf(valueBdt, campaign.budgetBdt),
        targetAchievement: percentOf(householdsAssisted, campaign.targetBeneficiaries),
        openAlerts: openFraudAlerts,
      },
    }
  })

  const columns: ReportColumn[] = [
    { key: 'campaign', label: 'Campaign', type: 'text', primary: true, defaultVisible: true },
    { key: 'code', label: 'Code', type: 'text', defaultVisible: false },
    { key: 'status', label: 'Status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Category', type: 'category', defaultVisible: false },
    { key: 'disaster', label: 'Disaster type', type: 'text', defaultVisible: false },
    { key: 'division', label: 'Division', type: 'text', defaultVisible: true },
    { key: 'district', label: 'District', type: 'text', defaultVisible: false },
    { key: 'startDate', label: 'Start date', type: 'date', defaultVisible: false },
    { key: 'endDate', label: 'End date', type: 'date', defaultVisible: false },
    { key: 'target', label: 'Target households', type: 'number', align: 'right', defaultVisible: true },
    { key: 'registered', label: 'Beneficiaries', type: 'number', align: 'right', defaultVisible: true },
    { key: 'applications', label: 'Applications', type: 'number', align: 'right', defaultVisible: false },
    { key: 'approved', label: 'Approved applications', type: 'number', align: 'right', defaultVisible: false },
    { key: 'householdsAssisted', label: 'Households assisted', type: 'number', align: 'right', defaultVisible: true },
    { key: 'packages', label: 'Packages distributed', type: 'number', align: 'right', defaultVisible: true },
    { key: 'valueBdt', label: 'Distribution value (BDT)', type: 'currency', align: 'right', defaultVisible: true },
    { key: 'budgetBdt', label: 'Budget (BDT)', type: 'currency', align: 'right', defaultVisible: false },
    { key: 'budgetUtilization', label: 'Budget utilisation (%)', type: 'percent', align: 'right', defaultVisible: true },
    { key: 'targetAchievement', label: 'Target achievement (%)', type: 'percent', align: 'right', defaultVisible: false },
    { key: 'openAlerts', label: 'Active fraud alerts', type: 'number', align: 'right', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('campaign-performance').label,
    description: getReportCatalogEntry('campaign-performance').description,
    statusLabel: 'Campaign status',
    categoryLabel: 'Campaign category',
    dateLabel: 'Start date',
    columns,
    rows,
    statusOrder: CAMPAIGN_STATUSES,
    categoryOrder: CAMPAIGN_CATEGORIES,
    buildSummary: (filtered) => [
      { key: 'campaigns', label: 'Campaigns', value: filtered.length, format: 'number' },
      { key: 'active', label: 'Active', value: countByStatus(filtered, 'ACTIVE'), format: 'number', tone: 'success' },
      {
        key: 'households',
        label: 'Households assisted',
        value: sumCell(filtered, 'householdsAssisted'),
        format: 'number',
      },
      { key: 'packages', label: 'Packages distributed', value: sumCell(filtered, 'packages'), format: 'number' },
      {
        key: 'value',
        label: 'Distribution value',
        value: sumCell(filtered, 'valueBdt'),
        format: 'currency',
      },
      {
        key: 'budgetUtilization',
        label: 'Budget utilisation',
        value: percentOf(sumCell(filtered, 'valueBdt'), sumCell(filtered, 'budgetBdt')),
        format: 'percent',
      },
    ],
  }
}

/* -------------------------- 2. Beneficiary report -------------------------- */

function buildBeneficiaryReport(ctx: ReportBuildContext): BuiltReport {
  const rows: ReportRow[] = sortRowsByDateDesc(
    ctx.beneficiaries.map((beneficiary) => {
      const campaignNames = beneficiary.campaignIds
        .map((id) => ctx.campaignById.get(id)?.title)
        .filter((title): title is string => Boolean(title))
      const meta = BENEFICIARY_STATUS_META[beneficiary.status]

      return {
        id: beneficiary.id,
        href: `/beneficiaries/${beneficiary.id}`,
        date: beneficiary.registeredAt,
        statusKey: beneficiary.status,
        statusTone: meta.tone,
        categoryKey: beneficiary.disasterType,
        cells: {
          beneficiary: beneficiary.fullName,
          code: beneficiary.code,
          status: meta.label,
          category: DISASTER_TYPE_LABELS[beneficiary.disasterType],
          division: beneficiary.location.division,
          district: beneficiary.location.district,
          upazila: beneficiary.location.upazila,
          union: beneficiary.location.union,
          householdSize: beneficiary.householdSize,
          registeredAt: beneficiary.registeredAt,
          verifiedAt: beneficiary.verifiedAt,
          riskLevel: beneficiary.riskLevel,
          campaigns: campaignNames.length > 0 ? campaignNames.join(', ') : '—',
          monthlyIncomeBdt: beneficiary.monthlyIncomeBdt,
        },
      }
    }),
  )

  const columns: ReportColumn[] = [
    { key: 'beneficiary', label: 'Household head', type: 'text', primary: true, defaultVisible: true },
    { key: 'code', label: 'Beneficiary ID', type: 'text', defaultVisible: false },
    { key: 'status', label: 'Verification status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Disaster type', type: 'category', defaultVisible: true },
    { key: 'division', label: 'Division', type: 'text', defaultVisible: true },
    { key: 'district', label: 'District', type: 'text', defaultVisible: true },
    { key: 'upazila', label: 'Upazila', type: 'text', defaultVisible: false },
    { key: 'union', label: 'Union', type: 'text', defaultVisible: false },
    { key: 'householdSize', label: 'Household size', type: 'number', align: 'right', defaultVisible: true },
    { key: 'registeredAt', label: 'Registered on', type: 'date', defaultVisible: true },
    { key: 'verifiedAt', label: 'Verified on', type: 'date', defaultVisible: false },
    { key: 'riskLevel', label: 'Risk level', type: 'text', defaultVisible: false },
    { key: 'campaigns', label: 'Campaigns', type: 'text', defaultVisible: false },
    { key: 'monthlyIncomeBdt', label: 'Monthly income (BDT)', type: 'currency', align: 'right', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('beneficiary-registration').label,
    description: getReportCatalogEntry('beneficiary-registration').description,
    statusLabel: 'Verification status',
    categoryLabel: 'Disaster type',
    dateLabel: 'Registration date',
    columns,
    rows,
    statusOrder: BENEFICIARY_STATUSES,
    categoryOrder: DISASTER_TYPES,
    buildSummary: (filtered) => [
      { key: 'registered', label: 'Registered households', value: filtered.length, format: 'number' },
      {
        key: 'verified',
        label: 'Verified',
        value: countByStatus(filtered, 'VERIFIED'),
        format: 'number',
        tone: 'success',
      },
      {
        key: 'pending',
        label: 'Pending verification',
        value: countByStatus(filtered, 'PENDING'),
        format: 'number',
        tone: 'warning',
      },
      {
        key: 'verifiedRate',
        label: 'Verification rate',
        value: percentOf(countByStatus(filtered, 'VERIFIED'), filtered.length),
        format: 'percent',
      },
      {
        key: 'householdMembers',
        label: 'People in households',
        value: sumCell(filtered, 'householdSize'),
        format: 'number',
      },
    ],
  }
}

/* --------------------------- 3. Application report -------------------------- */

function buildApplicationReport(ctx: ReportBuildContext): BuiltReport {
  const rows: ReportRow[] = sortRowsByDateDesc(
    ctx.applications.map((application) => {
      const beneficiary = ctx.beneficiaryById.get(application.beneficiaryId)
      const campaign = ctx.campaignById.get(application.campaignId)
      const meta = APPLICATION_STATUS_META[application.status]
      const disasterType = application.disaster.disasterType
      const location = application.address

      return {
        id: application.id,
        href: `/applications/${application.id}`,
        date: application.submittedAt,
        statusKey: application.status,
        statusTone: meta.tone,
        categoryKey: disasterType,
        cells: {
          application: application.code,
          beneficiary: beneficiary?.fullName ?? '—',
          campaign: campaign?.title ?? '—',
          status: meta.label,
          category: DISASTER_TYPE_LABELS[disasterType],
          division: location.division,
          district: location.district,
          upazila: location.upazila,
          union: location.union,
          householdSize: application.householdSize,
          submittedAt: application.submittedAt,
          reviewedAt: application.reviewedAt,
        },
      }
    }),
  )

  const columns: ReportColumn[] = [
    { key: 'application', label: 'Application', type: 'text', primary: true, defaultVisible: true },
    { key: 'beneficiary', label: 'Beneficiary', type: 'text', defaultVisible: true },
    { key: 'campaign', label: 'Campaign', type: 'text', defaultVisible: true },
    { key: 'status', label: 'Status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Disaster type', type: 'category', defaultVisible: true },
    { key: 'division', label: 'Division', type: 'text', defaultVisible: true },
    { key: 'district', label: 'District', type: 'text', defaultVisible: true },
    { key: 'upazila', label: 'Upazila', type: 'text', defaultVisible: false },
    { key: 'union', label: 'Union', type: 'text', defaultVisible: false },
    { key: 'householdSize', label: 'Household size', type: 'number', align: 'right', defaultVisible: false },
    { key: 'submittedAt', label: 'Submitted on', type: 'date', defaultVisible: true },
    { key: 'reviewedAt', label: 'Reviewed on', type: 'date', defaultVisible: false },
  ]

  const isPendingStatus = (statusKey: string | null | undefined) =>
    Boolean(statusKey && isApplicationPending(statusKey as Application['status']))

  return {
    label: getReportCatalogEntry('application-status').label,
    description: getReportCatalogEntry('application-status').description,
    statusLabel: 'Application status',
    categoryLabel: 'Disaster type',
    dateLabel: 'Submission date',
    columns,
    rows,
    statusOrder: APPLICATION_STATUSES,
    categoryOrder: DISASTER_TYPES,
    buildSummary: (filtered) => {
      const pending = filtered.filter((row) => isPendingStatus(row.statusKey)).length
      const approved = countByStatus(filtered, 'ELIGIBLE')
      const rejected =
        countByStatus(filtered, 'INELIGIBLE') + countByStatus(filtered, 'REJECTED')
      return [
        { key: 'applications', label: 'Applications', value: filtered.length, format: 'number' },
        { key: 'pending', label: 'Pending', value: pending, format: 'number', tone: 'warning' },
        { key: 'approved', label: 'Approved', value: approved, format: 'number', tone: 'success' },
        { key: 'rejected', label: 'Rejected or ineligible', value: rejected, format: 'number', tone: 'danger' },
        { key: 'approvalRate', label: 'Approval rate', value: percentOf(approved, filtered.length), format: 'percent' },
      ]
    },
  }
}

/* -------------------------- 4. Verification report -------------------------- */

function buildVerificationReport(ctx: ReportBuildContext): BuiltReport {
  const dateFloor = new Date(ctx.now.getTime() - 0)
  const rows: ReportRow[] = ctx.verificationCases
    .map((item) => {
      const beneficiary = ctx.beneficiaryById.get(item.beneficiaryId)
      const campaign = ctx.campaignById.get(item.campaignId)
      const meta = VERIFICATION_CASE_STATUS_META[item.status]
      const submittedAt = item.report?.submittedAt ?? null
      const deadlineMs = item.deadline ? new Date(item.deadline).getTime() : null
      const finalised = item.status === 'VERIFIED' || item.status === 'REJECTED'
      const overdue = Boolean(deadlineMs !== null && !finalised && deadlineMs < dateFloor.getTime())

      return {
        id: item.id,
        href: `/verification/${item.id}`,
        date: verificationPrimaryDate(item),
        statusKey: item.status,
        statusTone: meta.tone,
        categoryKey: item.priority,
        cells: {
          case: item.code,
          beneficiary: beneficiary?.fullName ?? '—',
          campaign: campaign?.title ?? '—',
          status: meta.label,
          category: PRIORITY_META[item.priority].label,
          officer: item.assignedOfficerName ?? 'Unassigned',
          division: beneficiary?.location.division ?? '—',
          district: beneficiary?.location.district ?? '—',
          upazila: beneficiary?.location.upazila ?? '—',
          deadline: item.deadline,
          submittedAt,
          outcome: item.report ? (VERIFICATION_OUTCOME_LABELS[item.report.outcome] ?? item.report.outcome) : '—',
          timeliness: overdue ? 'Overdue' : finalised ? 'Completed' : 'On track',
        },
      }
    })
    .sort((a, b) => {
      if (!a.date && !b.date) return 0
      if (!a.date) return 1
      if (!b.date) return -1
      return new Date(b.date).getTime() - new Date(a.date).getTime()
    })

  const columns: ReportColumn[] = [
    { key: 'case', label: 'Verification case', type: 'text', primary: true, defaultVisible: true },
    { key: 'beneficiary', label: 'Beneficiary', type: 'text', defaultVisible: true },
    { key: 'campaign', label: 'Campaign', type: 'text', defaultVisible: true },
    { key: 'status', label: 'Status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Priority', type: 'category', defaultVisible: true },
    { key: 'officer', label: 'Field officer', type: 'text', defaultVisible: true },
    { key: 'division', label: 'Division', type: 'text', defaultVisible: true },
    { key: 'district', label: 'District', type: 'text', defaultVisible: true },
    { key: 'upazila', label: 'Upazila', type: 'text', defaultVisible: false },
    { key: 'deadline', label: 'Deadline', type: 'date', defaultVisible: true },
    { key: 'submittedAt', label: 'Report submitted', type: 'date', defaultVisible: false },
    { key: 'outcome', label: 'Report outcome', type: 'text', defaultVisible: false },
    { key: 'timeliness', label: 'Timeliness', type: 'text', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('verification-performance').label,
    description: getReportCatalogEntry('verification-performance').description,
    statusLabel: 'Case status',
    categoryLabel: 'Priority',
    dateLabel: 'Last case activity',
    columns,
    rows,
    statusOrder: VERIFICATION_CASE_STATUSES,
    categoryOrder: PRIORITIES,
    buildSummary: (filtered) => {
      const verified = countByStatus(filtered, 'VERIFIED')
      const inProgress = countByStatus(filtered, 'IN_PROGRESS')
      const awaitingReview = filtered.filter((row) => {
        const item = ctx.verificationCases.find((entry) => entry.id === row.id)
        return Boolean(item?.report && !item.review)
      }).length
      const overdue = filtered.filter((row) => row.cells.timeliness === 'Overdue').length
      return [
        { key: 'cases', label: 'Verification cases', value: filtered.length, format: 'number' },
        { key: 'verified', label: 'Verified', value: verified, format: 'number', tone: 'success' },
        { key: 'inProgress', label: 'In progress', value: inProgress, format: 'number', tone: 'info' },
        {
          key: 'completionRate',
          label: 'Completion rate',
          value: percentOf(verified, filtered.length),
          format: 'percent',
        },
        {
          key: 'awaitingReview',
          label: 'Reports awaiting review',
          value: awaitingReview,
          format: 'number',
          tone: 'warning',
        },
        { key: 'overdue', label: 'Overdue', value: overdue, format: 'number', tone: 'danger' },
      ]
    },
  }
}

/* --------------------------- 5. Eligibility report -------------------------- */

function buildEligibilityReport(ctx: ReportBuildContext): BuiltReport {
  const rows: ReportRow[] = ctx.assessments
    .map((assessment) => {
      const beneficiary = ctx.beneficiaryById.get(assessment.beneficiaryId)
      const campaign = ctx.campaignById.get(assessment.campaignId)
      const meta = ELIGIBILITY_RESULT_META[assessment.result]
      const passed = assessment.criteria.filter((criterion) => criterion.passed).length
      const total = assessment.criteria.length
      const disasterType = beneficiary?.disasterType ?? 'OTHER'

      return {
        id: assessment.id,
        href: `/eligibility/${assessment.id}`,
        date: assessment.assessedAt,
        statusKey: assessment.result,
        statusTone: meta.tone,
        categoryKey: disasterType,
        cells: {
          assessment: assessment.code,
          beneficiary: beneficiary?.fullName ?? '—',
          campaign: campaign?.title ?? '—',
          result: meta.label,
          category: DISASTER_TYPE_LABELS[disasterType],
          division: beneficiary?.location.division ?? '—',
          district: beneficiary?.location.district ?? '—',
          upazila: beneficiary?.location.upazila ?? '—',
          assessedAt: assessment.assessedAt,
          assessedBy: assessment.assessedByName,
          criteriaPassed: passed,
          criteriaTotal: total,
          criteriaScore: percentOf(passed, total),
          overridden: assessment.result !== assessment.automaticResult ? 'Yes' : 'No',
        },
      }
    })
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())

  const columns: ReportColumn[] = [
    { key: 'assessment', label: 'Assessment', type: 'text', primary: true, defaultVisible: true },
    { key: 'beneficiary', label: 'Beneficiary', type: 'text', defaultVisible: true },
    { key: 'campaign', label: 'Campaign', type: 'text', defaultVisible: true },
    { key: 'result', label: 'Result', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Disaster type', type: 'category', defaultVisible: true },
    { key: 'division', label: 'Division', type: 'text', defaultVisible: true },
    { key: 'district', label: 'District', type: 'text', defaultVisible: true },
    { key: 'upazila', label: 'Upazila', type: 'text', defaultVisible: false },
    { key: 'criteriaScore', label: 'Criteria passed (%)', type: 'percent', align: 'right', defaultVisible: true },
    { key: 'criteriaPassed', label: 'Criteria passed', type: 'number', align: 'right', defaultVisible: false },
    { key: 'criteriaTotal', label: 'Criteria evaluated', type: 'number', align: 'right', defaultVisible: false },
    { key: 'assessedAt', label: 'Assessed on', type: 'date', defaultVisible: true },
    { key: 'assessedBy', label: 'Assessed by', type: 'text', defaultVisible: false },
    { key: 'overridden', label: 'Overridden', type: 'text', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('eligibility-statistics').label,
    description: getReportCatalogEntry('eligibility-statistics').description,
    statusLabel: 'Eligibility result',
    categoryLabel: 'Disaster type',
    dateLabel: 'Assessment date',
    columns,
    rows,
    statusOrder: ELIGIBILITY_RESULT_ORDER,
    categoryOrder: DISASTER_TYPES,
    buildSummary: (filtered) => {
      const eligible = countByStatus(filtered, 'ELIGIBLE')
      const ineligible = countByStatus(filtered, 'INELIGIBLE')
      const requiresReview = countByStatus(filtered, 'REQUIRES_REVIEW')
      const overridden = filtered.filter((row) => row.cells.overridden === 'Yes').length
      return [
        { key: 'assessed', label: 'Assessments', value: filtered.length, format: 'number' },
        { key: 'eligible', label: 'Eligible', value: eligible, format: 'number', tone: 'success' },
        { key: 'ineligible', label: 'Ineligible', value: ineligible, format: 'number', tone: 'danger' },
        { key: 'requiresReview', label: 'Requires review', value: requiresReview, format: 'number', tone: 'info' },
        { key: 'overridden', label: 'Overridden', value: overridden, format: 'number', tone: 'warning' },
        {
          key: 'eligibilityRate',
          label: 'Eligibility rate',
          value: percentOf(eligible, filtered.length),
          format: 'percent',
        },
      ]
    },
  }
}

/* -------------------------- 6. Distribution report ------------------------- */

function buildDistributionReport(ctx: ReportBuildContext): BuiltReport {
  const rows: ReportRow[] = ctx.distributions
    .map((distribution) => {
      const beneficiary = ctx.beneficiaryById.get(distribution.beneficiaryId)
      const campaign = ctx.campaignById.get(distribution.campaignId)
      const meta = DISTRIBUTION_STATUS_META[distribution.status]
      const categoryKey = campaign?.category ?? 'UNKNOWN'

      return {
        id: distribution.id,
        href: `/distribution/${distribution.id}`,
        date: distributionPrimaryDate(distribution),
        statusKey: distribution.status,
        statusTone: meta.tone,
        categoryKey,
        cells: {
          distribution: distribution.code,
          beneficiary: beneficiary?.fullName ?? '—',
          beneficiaryId: distribution.beneficiaryId,
          campaign: campaign?.title ?? '—',
          package: distribution.packageName,
          packageCount: distribution.packageCount,
          status: meta.label,
          category: campaign ? CAMPAIGN_CATEGORY_LABELS[campaign.category] : '—',
          officer: distribution.officerName,
          division: distribution.location.division,
          district: distribution.location.district,
          distributionDate: distribution.distributionDate,
          completedAt: distribution.completedAt,
          totalQuantity: distribution.totalQuantity,
          valueBdt: distribution.estimatedValueBdt,
        },
      }
    })
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())

  const columns: ReportColumn[] = [
    { key: 'distribution', label: 'Distribution', type: 'text', primary: true, defaultVisible: true },
    { key: 'beneficiary', label: 'Beneficiary', type: 'text', defaultVisible: true },
    { key: 'campaign', label: 'Campaign', type: 'text', defaultVisible: true },
    { key: 'package', label: 'Package', type: 'text', defaultVisible: false },
    { key: 'packageCount', label: 'Packages', type: 'number', align: 'right', defaultVisible: true },
    { key: 'status', label: 'Status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Campaign category', type: 'category', defaultVisible: false },
    { key: 'officer', label: 'Field officer', type: 'text', defaultVisible: true },
    { key: 'division', label: 'Division', type: 'text', defaultVisible: true },
    { key: 'district', label: 'District', type: 'text', defaultVisible: false },
    { key: 'distributionDate', label: 'Distribution date', type: 'date', defaultVisible: true },
    { key: 'completedAt', label: 'Completed on', type: 'date', defaultVisible: false },
    { key: 'totalQuantity', label: 'Item quantity', type: 'number', align: 'right', defaultVisible: false },
    { key: 'valueBdt', label: 'Estimated value (BDT)', type: 'currency', align: 'right', defaultVisible: true },
  ]

  return {
    label: getReportCatalogEntry('relief-distribution').label,
    description: getReportCatalogEntry('relief-distribution').description,
    statusLabel: 'Distribution status',
    categoryLabel: 'Campaign category',
    dateLabel: 'Distribution or completion date',
    columns,
    rows,
    statusOrder: DISTRIBUTION_STATUSES,
    categoryOrder: CAMPAIGN_CATEGORIES,
    buildSummary: (filtered) => {
      const completed = filtered.filter((row) => row.statusKey === 'COMPLETED')
      const households = uniqueCount(completed, (row) => {
        const value = row.cells.beneficiaryId
        return typeof value === 'string' ? value : null
      })
      const packages = sumCell(filtered, 'packageCount', (row) => row.statusKey === 'COMPLETED')
      const valueBdt = sumCell(filtered, 'valueBdt', (row) => row.statusKey === 'COMPLETED')
      const open = filtered.filter(
        (row) => row.statusKey === 'PENDING' || row.statusKey === 'CONFIRMED',
      ).length
      return [
        { key: 'completed', label: 'Completed handovers', value: completed.length, format: 'number', tone: 'success' },
        { key: 'households', label: 'Households assisted', value: households, format: 'number' },
        { key: 'packages', label: 'Packages distributed', value: packages, format: 'number' },
        { key: 'value', label: 'Distribution value', value: valueBdt, format: 'currency' },
        { key: 'open', label: 'Pending or confirmed', value: open, format: 'number', tone: 'info' },
        {
          key: 'review',
          label: 'Requires review',
          value: countByStatus(filtered, 'REQUIRES_REVIEW'),
          format: 'number',
          tone: 'warning',
        },
      ]
    },
  }
}

/* ---------------------------- 7. Inventory report --------------------------- */

function buildInventoryReport(ctx: ReportBuildContext): BuiltReport {
  const ledgerByItem = new Map<UUID, number>()
  ctx.inventoryTransactions.forEach((transaction) => {
    if (transaction.type !== 'STOCK_DISTRIBUTED' || transaction.direction !== 'OUT') return
    ledgerByItem.set(
      transaction.itemId,
      (ledgerByItem.get(transaction.itemId) ?? 0) + Math.abs(transaction.quantity),
    )
  })

  const distributedByItem = new Map<UUID, number>()
  ctx.completedDistributions.forEach((distribution) => {
    distribution.items.forEach((line) => {
      distributedByItem.set(
        line.inventoryItemId,
        (distributedByItem.get(line.inventoryItemId) ?? 0) + line.quantity,
      )
    })
  })

  const rows: ReportRow[] = ctx.inventory
    .map((item) => {
      const stockState = calculateStockState(item, ctx.now)
      const stateMeta = INVENTORY_STOCK_STATE_META[stockState]
      const available = calculateAvailableQuantity(item)
      const issued = ledgerByItem.get(item.id) ?? 0
      const distributed = distributedByItem.get(item.id) ?? 0
      const stockValueBdt = item.quantityOnHand * item.unitCostBdt

      return {
        id: item.id,
        href: `/inventory/items/${item.id}`,
        date: item.updatedAt,
        statusKey: stockState,
        statusTone: stateMeta.tone,
        categoryKey: item.category,
        cells: {
          item: item.name,
          sku: item.sku,
          status: stateMeta.label,
          category: INVENTORY_CATEGORY_LABELS[item.category],
          warehouse: item.warehouse,
          unit: INVENTORY_UNIT_LABELS[item.unit],
          quantityOnHand: item.quantityOnHand,
          quantityReserved: item.quantityReserved,
          available,
          reorderLevel: item.reorderLevel,
          issuedInPeriod: issued,
          distributedInScope: distributed,
          stockValueBdt,
          unitCostBdt: item.unitCostBdt,
          utilization: percentOf(issued, issued + item.quantityOnHand),
          expiryDate: item.expiryDate,
          updatedAt: item.updatedAt,
        },
      }
    })
    .sort((a, b) => String(a.cells.item ?? '').localeCompare(String(b.cells.item ?? '')))

  const columns: ReportColumn[] = [
    { key: 'item', label: 'Inventory item', type: 'text', primary: true, defaultVisible: true },
    { key: 'sku', label: 'Item code', type: 'text', defaultVisible: false },
    { key: 'status', label: 'Stock status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Item category', type: 'category', defaultVisible: true },
    { key: 'warehouse', label: 'Warehouse', type: 'text', defaultVisible: false },
    { key: 'unit', label: 'Unit', type: 'text', defaultVisible: false },
    { key: 'quantityOnHand', label: 'On hand', type: 'number', align: 'right', defaultVisible: true },
    { key: 'quantityReserved', label: 'Reserved', type: 'number', align: 'right', defaultVisible: false },
    { key: 'available', label: 'Available', type: 'number', align: 'right', defaultVisible: true },
    { key: 'reorderLevel', label: 'Reorder level', type: 'number', align: 'right', defaultVisible: false },
    { key: 'issuedInPeriod', label: 'Issued to distributions', type: 'number', align: 'right', defaultVisible: true },
    { key: 'distributedInScope', label: 'Distributed in scope', type: 'number', align: 'right', defaultVisible: true },
    { key: 'stockValueBdt', label: 'Stock value (BDT)', type: 'currency', align: 'right', defaultVisible: true },
    { key: 'unitCostBdt', label: 'Unit cost (BDT)', type: 'currency', align: 'right', defaultVisible: false },
    { key: 'utilization', label: 'Utilisation (%)', type: 'percent', align: 'right', defaultVisible: true },
    { key: 'expiryDate', label: 'Expiry date', type: 'date', defaultVisible: false },
    { key: 'updatedAt', label: 'Last updated', type: 'date', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('inventory-consumption').label,
    description: getReportCatalogEntry('inventory-consumption').description,
    statusLabel: 'Stock status',
    categoryLabel: 'Item category',
    dateLabel: 'Last updated',
    columns,
    rows,
    statusOrder: INVENTORY_STOCK_STATES,
    categoryOrder: INVENTORY_CATEGORIES,
    buildSummary: (filtered) => {
      const onHand = sumCell(filtered, 'quantityOnHand')
      const issued = sumCell(filtered, 'issuedInPeriod')
      const lowStock = filtered.filter(
        (row) => row.statusKey === 'LOW_STOCK' || row.statusKey === 'OUT_OF_STOCK',
      ).length
      return [
        { key: 'stockValue', label: 'Stock value', value: sumCell(filtered, 'stockValueBdt'), format: 'currency' },
        { key: 'onHand', label: 'Units on hand', value: onHand, format: 'number' },
        { key: 'available', label: 'Units available', value: sumCell(filtered, 'available'), format: 'number' },
        {
          key: 'distributed',
          label: 'Distributed in scope',
          value: sumCell(filtered, 'distributedInScope'),
          format: 'number',
        },
        {
          key: 'utilization',
          label: 'Utilisation',
          value: percentOf(issued, issued + onHand),
          format: 'percent',
        },
        {
          key: 'lowStock',
          label: 'Low or out of stock',
          value: lowStock,
          format: 'number',
          tone: lowStock > 0 ? 'warning' : 'success',
        },
      ]
    },
  }
}

/* ----------------------- 8. Field officer performance ---------------------- */

function buildOfficerReport(ctx: ReportBuildContext): BuiltReport {
  const officerUsers = ctx.users
    .filter((user) => user.role === 'FIELD_OFFICER' && (!ctx.officerId || user.id === ctx.officerId))
    .sort((a, b) => a.name.localeCompare(b.name))

  const rows: ReportRow[] = officerUsers.map((officer) => {
    const assignedCampaigns = ctx.campaignsForReport.filter((campaign) =>
      isOfficerAssignedToCampaign(campaign, officer.id),
    )
    const primaryDivision = assignedCampaigns[0]?.location.division ?? 'Unassigned'
    const cases = ctx.verificationCases.filter((item) => item.assignedOfficerId === officer.id)
    const completedCases = cases.filter((item) => item.status === 'VERIFIED').length
    const officerDistributions = ctx.distributions.filter(
      (distribution) => distribution.officerId === officer.id,
    )
    const completedDistributions = officerDistributions.filter(
      (distribution) => distribution.status === 'COMPLETED' && distribution.completedAt,
    )
    const householdsServed = uniqueCount(completedDistributions, (item) => item.beneficiaryId)
    const openFraudAlerts = ctx.alerts.filter(
      (alert) =>
        alert.officerId === officer.id && FRAUD_ACTIVE_STATUSES.includes(alert.status),
    ).length
    const openComplaints = ctx.complaints.filter(
      (complaint) =>
        complaint.assignedTo === officer.id &&
        COMPLAINT_OPEN_STATUSES.includes(complaint.status),
    ).length

    const activityDates: string[] = []
    completedDistributions.forEach((distribution) => {
      if (distribution.completedAt) activityDates.push(distribution.completedAt)
    })
    cases.forEach((item) => activityDates.push(item.updatedAt))
    const lastActivity = activityDates.length > 0 ? activityDates.sort().at(-1) ?? null : null

    return {
      id: officer.id,
      date: lastActivity,
      statusKey: officer.isActive ? 'ACTIVE' : 'INACTIVE',
      statusTone: officer.isActive ? 'success' : 'neutral',
      categoryKey: primaryDivision,
      cells: {
        officer: officer.name,
        designation: officer.designation || '—',
        status: officer.isActive ? 'Active' : 'Inactive',
        category: primaryDivision,
        assignedCampaigns: assignedCampaigns.length,
        verificationsAssigned: cases.length,
        verificationsCompleted: completedCases,
        verificationCompletion: percentOf(completedCases, cases.length),
        distributionsCompleted: completedDistributions.length,
        householdsServed,
        packagesDistributed: sum(completedDistributions, (item) => item.packageCount),
        valueBdt: sum(completedDistributions, (item) => item.estimatedValueBdt),
        openFraudAlerts,
        openComplaints,
      },
    }
  })

  const columns: ReportColumn[] = [
    { key: 'officer', label: 'Field officer', type: 'text', primary: true, defaultVisible: true },
    { key: 'designation', label: 'Designation', type: 'text', defaultVisible: false },
    { key: 'status', label: 'Account status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Primary division', type: 'category', defaultVisible: true },
    { key: 'assignedCampaigns', label: 'Assigned campaigns', type: 'number', align: 'right', defaultVisible: true },
    { key: 'verificationsAssigned', label: 'Cases assigned', type: 'number', align: 'right', defaultVisible: false },
    { key: 'verificationsCompleted', label: 'Cases verified', type: 'number', align: 'right', defaultVisible: true },
    { key: 'verificationCompletion', label: 'Verification completion (%)', type: 'percent', align: 'right', defaultVisible: true },
    { key: 'distributionsCompleted', label: 'Completed distributions', type: 'number', align: 'right', defaultVisible: true },
    { key: 'householdsServed', label: 'Households served', type: 'number', align: 'right', defaultVisible: true },
    { key: 'packagesDistributed', label: 'Packages distributed', type: 'number', align: 'right', defaultVisible: false },
    { key: 'valueBdt', label: 'Distribution value (BDT)', type: 'currency', align: 'right', defaultVisible: true },
    { key: 'openFraudAlerts', label: 'Active fraud alerts', type: 'number', align: 'right', defaultVisible: false },
    { key: 'openComplaints', label: 'Open complaints', type: 'number', align: 'right', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('field-officer-performance').label,
    description: getReportCatalogEntry('field-officer-performance').description,
    statusLabel: 'Account status',
    categoryLabel: 'Primary division',
    dateLabel: 'Last recorded activity',
    columns,
    rows,
    statusOrder: OFFICER_STATUS_ORDER,
    buildSummary: (filtered) => {
      const active = filtered.filter((row) => row.statusKey === 'ACTIVE').length
      const avgCompletion =
        filtered.length === 0
          ? 0
          : round1(sumCell(filtered, 'verificationCompletion') / filtered.length)
      return [
        { key: 'officers', label: 'Field officers', value: filtered.length, format: 'number' },
        { key: 'active', label: 'Active accounts', value: active, format: 'number', tone: 'success' },
        {
          key: 'distributions',
          label: 'Completed distributions',
          value: sumCell(filtered, 'distributionsCompleted'),
          format: 'number',
        },
        { key: 'households', label: 'Households served', value: sumCell(filtered, 'householdsServed'), format: 'number' },
        { key: 'value', label: 'Distribution value', value: sumCell(filtered, 'valueBdt'), format: 'currency' },
        { key: 'completion', label: 'Avg. verification completion', value: avgCompletion, format: 'percent' },
      ]
    },
  }
}

/* -------------------------- 9. Fraud monitoring report --------------------- */

function buildFraudReport(ctx: ReportBuildContext): BuiltReport {
  const rows: ReportRow[] = ctx.alerts
    .map((alert) => {
      const beneficiary = alert.beneficiaryId ? ctx.beneficiaryById.get(alert.beneficiaryId) : null
      const campaign = alert.campaignId ? ctx.campaignById.get(alert.campaignId) : null
      const distribution = alert.distributionId ? ctx.distributionById.get(alert.distributionId) : null
      const meta = FRAUD_STATUS_META[alert.status]
      const officer = alert.officerId
        ? (ctx.users.find((user) => user.id === alert.officerId)?.name ?? '—')
        : '—'

      return {
        id: alert.id,
        date: alert.detectedAt,
        statusKey: alert.status,
        statusTone: meta.tone,
        categoryKey: alert.category,
        cells: {
          alert: alert.code,
          rule: alert.ruleName,
          category: FRAUD_CATEGORY_META[alert.category].shortLabel,
          status: meta.label,
          severity: SEVERITY_META[alert.severity].label,
          beneficiary: beneficiary?.fullName ?? '—',
          campaign: campaign?.title ?? '—',
          distribution: distribution?.code ?? '—',
          officer,
          assignedTo: alert.assignedToName ?? 'Unassigned',
          detectedAt: alert.detectedAt,
          resolvedAt: alert.resolvedAt,
          evidenceCount: alert.evidence.length,
        },
      }
    })
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())

  const columns: ReportColumn[] = [
    { key: 'alert', label: 'Alert', type: 'text', primary: true, defaultVisible: true },
    { key: 'rule', label: 'Rule', type: 'text', defaultVisible: true },
    { key: 'category', label: 'Fraud category', type: 'category', defaultVisible: true },
    { key: 'status', label: 'Status', type: 'status', defaultVisible: true },
    { key: 'severity', label: 'Severity', type: 'text', defaultVisible: true },
    { key: 'beneficiary', label: 'Beneficiary', type: 'text', defaultVisible: false },
    { key: 'campaign', label: 'Campaign', type: 'text', defaultVisible: true },
    { key: 'distribution', label: 'Distribution', type: 'text', defaultVisible: false },
    { key: 'officer', label: 'Field officer', type: 'text', defaultVisible: false },
    { key: 'assignedTo', label: 'Investigator', type: 'text', defaultVisible: true },
    { key: 'detectedAt', label: 'Detected on', type: 'date', defaultVisible: true },
    { key: 'resolvedAt', label: 'Resolved on', type: 'date', defaultVisible: false },
    { key: 'evidenceCount', label: 'Evidence items', type: 'number', align: 'right', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('fraud-monitoring').label,
    description: getReportCatalogEntry('fraud-monitoring').description,
    statusLabel: 'Alert status',
    categoryLabel: 'Fraud category',
    dateLabel: 'Detection date',
    columns,
    rows,
    statusOrder: FRAUD_ALERT_STATUSES,
    categoryOrder: FRAUD_CATEGORIES,
    buildSummary: (filtered) => {
      const resolved = countByStatus(filtered, 'RESOLVED')
      const open = countByStatus(filtered, 'OPEN')
      const investigating = countByStatus(filtered, 'UNDER_INVESTIGATION')
      const criticalActive = filtered.filter(
        (row) =>
          row.cells.severity === 'Critical' &&
          (row.statusKey === 'OPEN' || row.statusKey === 'UNDER_INVESTIGATION'),
      ).length
      return [
        { key: 'alerts', label: 'Fraud alerts', value: filtered.length, format: 'number' },
        { key: 'open', label: 'Open', value: open, format: 'number', tone: 'danger' },
        { key: 'investigating', label: 'Under investigation', value: investigating, format: 'number', tone: 'warning' },
        { key: 'resolved', label: 'Resolved', value: resolved, format: 'number', tone: 'success' },
        {
          key: 'resolutionRate',
          label: 'Resolution rate',
          value: percentOf(resolved, filtered.length),
          format: 'percent',
        },
        { key: 'critical', label: 'Critical active', value: criticalActive, format: 'number', tone: 'danger' },
      ]
    },
  }
}

/* ------------------------- 10. Complaint management ------------------------- */

function buildComplaintReport(ctx: ReportBuildContext): BuiltReport {
  const rows: ReportRow[] = ctx.complaints
    .map((complaint) => {
      const beneficiary = complaint.beneficiaryId
        ? ctx.beneficiaryById.get(complaint.beneficiaryId)
        : null
      const campaign = complaint.campaignId ? ctx.campaignById.get(complaint.campaignId) : null
      const meta = COMPLAINT_STATUS_META[complaint.status]
      const resolutionHours =
        complaint.resolvedAt !== null
          ? round1(
              (new Date(complaint.resolvedAt).getTime() - new Date(complaint.submittedAt).getTime()) /
                3_600_000,
            )
          : null

      return {
        id: complaint.id,
        href: `/complaints/${complaint.id}`,
        date: complaint.submittedAt,
        statusKey: complaint.status,
        statusTone: meta.tone,
        categoryKey: complaint.category,
        cells: {
          complaint: complaint.code,
          subject: complaint.subject,
          beneficiary: beneficiary?.fullName ?? '—',
          campaign: campaign?.title ?? '—',
          status: meta.label,
          category: COMPLAINT_CATEGORY_LABELS[complaint.category],
          priority: PRIORITY_META[complaint.priority].label,
          assignedTo: complaint.assignedToName ?? 'Unassigned',
          division: beneficiary?.location.division ?? '—',
          district: beneficiary?.location.district ?? '—',
          submittedAt: complaint.submittedAt,
          resolvedAt: complaint.resolvedAt,
          resolutionHours,
        },
      }
    })
    .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())

  const columns: ReportColumn[] = [
    { key: 'complaint', label: 'Complaint', type: 'text', primary: true, defaultVisible: true },
    { key: 'subject', label: 'Subject', type: 'text', defaultVisible: true },
    { key: 'beneficiary', label: 'Beneficiary', type: 'text', defaultVisible: false },
    { key: 'campaign', label: 'Campaign', type: 'text', defaultVisible: false },
    { key: 'status', label: 'Status', type: 'status', defaultVisible: true },
    { key: 'category', label: 'Category', type: 'category', defaultVisible: true },
    { key: 'priority', label: 'Priority', type: 'text', defaultVisible: true },
    { key: 'assignedTo', label: 'Assigned to', type: 'text', defaultVisible: true },
    { key: 'division', label: 'Division', type: 'text', defaultVisible: false },
    { key: 'district', label: 'District', type: 'text', defaultVisible: false },
    { key: 'submittedAt', label: 'Submitted on', type: 'date', defaultVisible: true },
    { key: 'resolvedAt', label: 'Resolved on', type: 'date', defaultVisible: false },
    { key: 'resolutionHours', label: 'Resolution time (hours)', type: 'number', align: 'right', defaultVisible: false },
  ]

  return {
    label: getReportCatalogEntry('complaint-management').label,
    description: getReportCatalogEntry('complaint-management').description,
    statusLabel: 'Complaint status',
    categoryLabel: 'Complaint category',
    dateLabel: 'Submission date',
    columns,
    rows,
    statusOrder: COMPLAINT_STATUSES,
    categoryOrder: COMPLAINT_CATEGORIES,
    buildSummary: (filtered) => {
      const open = filtered.filter((row) =>
        row.statusKey ? COMPLAINT_OPEN_STATUSES.includes(row.statusKey as ComplaintStatus) : false,
      ).length
      const resolved = countByStatus(filtered, 'RESOLVED')
      const resolutionTimes = filtered
        .map((row) => row.cells.resolutionHours)
        .filter((value): value is number => typeof value === 'number')
      const avgResolution =
        resolutionTimes.length > 0
          ? round1(sum(resolutionTimes, (value) => value) / resolutionTimes.length)
          : null
      return [
        { key: 'complaints', label: 'Complaints', value: filtered.length, format: 'number' },
        { key: 'open', label: 'Open', value: open, format: 'number', tone: 'warning' },
        { key: 'resolved', label: 'Resolved', value: resolved, format: 'number', tone: 'success' },
        {
          key: 'resolutionRate',
          label: 'Resolution rate',
          value: percentOf(resolved, filtered.length),
          format: 'percent',
        },
        {
          key: 'avgResolution',
          label: 'Avg. resolution time',
          value: avgResolution === null ? '—' : `${avgResolution} h`,
          format: 'text',
        },
      ]
    },
  }
}

function buildReport(id: ReportCategoryId, ctx: ReportBuildContext): BuiltReport {
  switch (id) {
    case 'campaign-performance':
      return buildCampaignReport(ctx)
    case 'beneficiary-registration':
      return buildBeneficiaryReport(ctx)
    case 'application-status':
      return buildApplicationReport(ctx)
    case 'verification-performance':
      return buildVerificationReport(ctx)
    case 'eligibility-statistics':
      return buildEligibilityReport(ctx)
    case 'relief-distribution':
      return buildDistributionReport(ctx)
    case 'inventory-consumption':
      return buildInventoryReport(ctx)
    case 'field-officer-performance':
      return buildOfficerReport(ctx)
    case 'fraud-monitoring':
      return buildFraudReport(ctx)
    case 'complaint-management':
      return buildComplaintReport(ctx)
  }
}

/* -------------------------------------------------------------------------- */
/*                                 Metrics                                    */
/* -------------------------------------------------------------------------- */

function metric(
  key: ReportMetricKey,
  label: string,
  format: ReportingMetric['format'],
  allowed: boolean,
  value: number,
  hint: string,
): ReportingMetric {
  if (!allowed) {
    return {
      key,
      label,
      format,
      value: null,
      hint: 'Restricted for your role',
      restricted: true,
    }
  }
  return { key, label, format, value, hint, restricted: false }
}

function canSee(actor: Actor, permission: Permission): boolean {
  return hasPermission(actor.role, permission)
}

/* -------------------------------------------------------------------------- */
/*                              Reporting service                             */
/* -------------------------------------------------------------------------- */

export const reportingService = {
  async getCenter(actor: Actor, query: ReportingQuery = {}): Promise<ReportingCenterData> {
    requirePermission(actor, 'reports.view', 'view reports and analytics')

    const accessibleCatalog = REPORT_CATEGORY_CATALOG.filter((entry) =>
      hasPermission(actor.role, entry.permission),
    )
    if (accessibleCatalog.length === 0) {
      throw new PermissionError('view reports and analytics')
    }

    const [
      allCampaigns,
      allBeneficiaries,
      allApplications,
      allVerificationCases,
      allAssessments,
      allDistributions,
      allInventory,
      allTransactions,
      allAlerts,
      allComplaints,
      allUsers,
    ] = await Promise.all([
      repositories.campaigns.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.applications.findAll(),
      repositories.verificationCases.findAll(),
      repositories.eligibilityAssessments.findAll(),
      repositories.distributions.findAll(),
      repositories.inventory.findAll(),
      repositories.inventoryTransactions.findAll(),
      repositories.fraudAlerts.findAll(),
      repositories.complaints.findAll(),
      repositories.users.findAll(),
    ])

    const now = new Date()
    const bounds = resolveBounds(query.from, query.to)
    const dateFiltered = hasBounds(bounds)
    const locationFilter = resolveLocationFilter(query)
    const officerFilterId = normalizeFilter(query.officerId)
    const campaignFilterId = normalizeFilter(query.campaignId)
    const statusFilter = normalizeFilter(query.status)
    const categoryFilter = normalizeFilter(query.category)

    if (actor.role === 'FIELD_OFFICER' && officerFilterId && officerFilterId !== actor.id) {
      throw new PermissionError('view reports for another field officer')
    }

    const selectedOfficer = officerFilterId
      ? (allUsers.find((user) => user.id === officerFilterId) ?? null)
      : null
    if (officerFilterId && !selectedOfficer) {
      throw new ServiceError(
        'The selected field officer could not be found. Refresh the reports and try again.',
      )
    }

    /* --------------------------- Campaign scope --------------------------- */

    const actorCampaigns =
      actor.role === 'FIELD_OFFICER'
        ? allCampaigns.filter((campaign) => isOfficerAssignedToCampaign(campaign, actor.id))
        : allCampaigns
    const actorCampaignIds = new Set(actorCampaigns.map((campaign) => campaign.id))

    let baseCampaigns = actorCampaigns
    if (officerFilterId) {
      baseCampaigns = baseCampaigns.filter((campaign) =>
        isOfficerAssignedToCampaign(campaign, officerFilterId),
      )
    }

    let selectedCampaign: Campaign | null = null
    if (campaignFilterId) {
      const match = baseCampaigns.find((campaign) => campaign.id === campaignFilterId)
      if (!match) {
        if (allCampaigns.some((campaign) => campaign.id === campaignFilterId)) {
          throw new PermissionError('view reports for this campaign')
        }
        throw new ServiceError(
          'The selected campaign could not be found. Refresh the reports and try again.',
        )
      }
      selectedCampaign = match
      baseCampaigns = [match]
    }

    const restrictByCampaigns =
      actor.role === 'FIELD_OFFICER' || officerFilterId !== null || campaignFilterId !== null
    const baseCampaignIdSet = new Set(baseCampaigns.map((campaign) => campaign.id))

    /* ------------------------ Record scopes & maps ------------------------ */

    const actorBeneficiaryUniverse =
      actor.role === 'FIELD_OFFICER'
        ? allBeneficiaries.filter(
            (beneficiary) =>
              beneficiary.verifiedBy === actor.id ||
              beneficiary.campaignIds.some((id) => actorCampaignIds.has(id)),
          )
        : allBeneficiaries

    const beneficiaryUniverse = restrictByCampaigns
      ? actorBeneficiaryUniverse.filter((beneficiary) => {
          if (beneficiary.campaignIds.some((id) => baseCampaignIdSet.has(id))) return true
          if (officerFilterId && beneficiary.verifiedBy === officerFilterId) return true
          if (actor.role === 'FIELD_OFFICER' && beneficiary.verifiedBy === actor.id) return true
          return false
        })
      : allBeneficiaries
    const beneficiaryUniverseIds = new Set(beneficiaryUniverse.map((item) => item.id))

    const campaignById = new Map<UUID, Campaign>(allCampaigns.map((item) => [item.id, item]))
    const beneficiaryById = new Map<UUID, Beneficiary>(allBeneficiaries.map((item) => [item.id, item]))
    const distributionById = new Map<UUID, Distribution>(
      allDistributions.map((item) => [item.id, item]),
    )

    const beneficiaries = beneficiaryUniverse.filter(
      (beneficiary) =>
        inBounds(beneficiary.registeredAt, bounds) && matchesLocation(beneficiary.location, locationFilter),
    )

    const applications = allApplications.filter((application) => {
      if (restrictByCampaigns && !baseCampaignIdSet.has(application.campaignId)) return false
      if (!inBounds(application.submittedAt, bounds)) return false
      return matchesLocation(application.address, locationFilter)
    })

    const verificationCases = allVerificationCases.filter((item) => {
      if (restrictByCampaigns && !baseCampaignIdSet.has(item.campaignId)) return false
      if (officerFilterId && item.assignedOfficerId !== officerFilterId) return false
      if (!officerFilterId && actor.role === 'FIELD_OFFICER' && item.assignedOfficerId !== actor.id) {
        return false
      }
      if (!inBounds(verificationPrimaryDate(item), bounds)) return false
      return matchesLocation(beneficiaryById.get(item.beneficiaryId)?.location, locationFilter)
    })

    const assessments = allAssessments.filter((assessment) => {
      if (restrictByCampaigns && !baseCampaignIdSet.has(assessment.campaignId)) return false
      if (!inBounds(assessment.assessedAt, bounds)) return false
      return matchesLocation(beneficiaryById.get(assessment.beneficiaryId)?.location, locationFilter)
    })

    const distributions = allDistributions.filter((distribution) => {
      if (restrictByCampaigns && !baseCampaignIdSet.has(distribution.campaignId)) return false
      if (officerFilterId && distribution.officerId !== officerFilterId) return false
      if (!inBounds(distributionPrimaryDate(distribution), bounds)) return false
      return matchesLocation(distribution.location, locationFilter)
    })
    const completedDistributions = distributions.filter(
      (distribution) => distribution.status === 'COMPLETED' && distribution.completedAt !== null,
    )

    const alertLocation = (alert: FraudAlert): LocationRef | null => {
      const beneficiary = alert.beneficiaryId ? beneficiaryById.get(alert.beneficiaryId) : null
      if (beneficiary) return beneficiary.location
      const distribution = alert.distributionId ? distributionById.get(alert.distributionId) : null
      if (distribution) return distribution.location
      const campaign = alert.campaignId ? campaignById.get(alert.campaignId) : null
      return campaign?.location ?? null
    }

    const alerts = allAlerts.filter((alert) => {
      if (restrictByCampaigns) {
        const inCampaign = alert.campaignId !== null && baseCampaignIdSet.has(alert.campaignId)
        const inBeneficiary =
          alert.beneficiaryId !== null && beneficiaryUniverseIds.has(alert.beneficiaryId)
        const byOfficer = officerFilterId !== null && alert.officerId === officerFilterId
        if (!inCampaign && !inBeneficiary && !byOfficer) return false
      }
      if (!inBounds(alert.detectedAt, bounds)) return false
      return matchesLocation(alertLocation(alert), locationFilter)
    })

    const complaints = allComplaints.filter((complaint) => {
      if (restrictByCampaigns) {
        const inCampaign =
          complaint.campaignId !== null && baseCampaignIdSet.has(complaint.campaignId)
        const inBeneficiary =
          complaint.beneficiaryId !== null && beneficiaryUniverseIds.has(complaint.beneficiaryId)
        const assigned = officerFilterId !== null && complaint.assignedTo === officerFilterId
        if (!inCampaign && !inBeneficiary && !assigned) return false
      }
      if (!inBounds(complaint.submittedAt, bounds)) return false
      const location =
        (complaint.beneficiaryId ? beneficiaryById.get(complaint.beneficiaryId)?.location : null) ??
        (complaint.campaignId ? campaignById.get(complaint.campaignId)?.location : null)
      return matchesLocation(location, locationFilter)
    })

    const inventoryTransactions = allTransactions.filter((transaction) =>
      inBounds(transaction.createdAt, bounds),
    )
    const inventory = allInventory
    const users = allUsers

    const campaignsForReport = baseCampaigns.filter(
      (campaign) =>
        matchesLocation(campaign.location, locationFilter) &&
        overlapsBounds(campaign.startDate, campaign.endDate, bounds),
    )

    /* ------------------------------- Metrics ------------------------------- */

    const completedHouseholds = uniqueCount(
      completedDistributions,
      (distribution) => distribution.beneficiaryId,
    )
    const packagesDistributed = sum(
      completedDistributions,
      (distribution) => distribution.packageCount,
    )
    const distributionValueBdt = sum(
      completedDistributions,
      (distribution) => distribution.estimatedValueBdt,
    )
    const activeCampaigns = campaignsForReport.filter(
      (campaign) => campaign.status === 'ACTIVE',
    ).length
    const pendingApplications = applications.filter((application) =>
      isApplicationPending(application.status),
    ).length
    const verifiedCases = verificationCases.filter((item) => item.status === 'VERIFIED').length
    const verificationCompletionRate = percentOf(verifiedCases, verificationCases.length)

    const distributedLedger = inventoryTransactions.filter(
      (transaction) => transaction.type === 'STOCK_DISTRIBUTED' && transaction.direction === 'OUT',
    )
    const issuedQuantity = sum(distributedLedger, (transaction) => Math.abs(transaction.quantity))
    const onHandQuantity = sum(inventory, (item) => item.quantityOnHand)
    const inventoryUtilization = percentOf(issuedQuantity, issuedQuantity + onHandQuantity)

    const resolvedAlerts = alerts.filter((alert) => alert.status === 'RESOLVED').length
    const fraudAlertResolutionRate = percentOf(resolvedAlerts, alerts.length)
    const resolvedComplaints = complaints.filter(
      (complaint) => complaint.status === 'RESOLVED',
    ).length
    const complaintResolutionRate = percentOf(resolvedComplaints, complaints.length)

    const metrics: ReportingMetric[] = [
      metric(
        'totalBeneficiaries',
        'Total beneficiaries',
        'number',
        canSee(actor, 'beneficiaries.view'),
        beneficiaries.length,
        dateFiltered
          ? 'Registered in the selected period'
          : beneficiaryUniverse.length === beneficiaries.length
            ? 'Registered households in scope'
            : 'Registered households matching filters',
      ),
      metric(
        'householdsAssisted',
        'Total households assisted',
        'number',
        canSee(actor, 'distribution.view'),
        completedHouseholds,
        `${completedDistributions.length} completed handovers`,
      ),
      metric(
        'packagesDistributed',
        'Total relief packages distributed',
        'number',
        canSee(actor, 'distribution.view'),
        packagesDistributed,
        'Packages handed over in completed distributions',
      ),
      metric(
        'distributionValueBdt',
        'Total distribution value (BDT)',
        'currency',
        canSee(actor, 'distribution.view'),
        distributionValueBdt,
        'Estimated value of completed handovers',
      ),
      metric(
        'activeCampaigns',
        'Active campaigns',
        'number',
        canSee(actor, 'campaigns.view'),
        activeCampaigns,
        `${campaignsForReport.length} campaigns in scope`,
      ),
      metric(
        'pendingApplications',
        'Pending applications',
        'number',
        canSee(actor, 'applications.view'),
        pendingApplications,
        `${applications.length} applications in scope`,
      ),
      metric(
        'verificationCompletionRate',
        'Verification completion rate',
        'percent',
        canSee(actor, 'verification.view'),
        verificationCompletionRate,
        `${verifiedCases} of ${verificationCases.length} cases verified`,
      ),
      metric(
        'inventoryUtilization',
        'Inventory utilization',
        'percent',
        canSee(actor, 'inventory.view'),
        inventoryUtilization,
        dateFiltered
          ? 'Stock distributed vs on hand in the selected period'
          : 'Stock distributed vs on hand',
      ),
      metric(
        'fraudAlertResolutionRate',
        'Fraud alert resolution rate',
        'percent',
        canSee(actor, 'fraud.view'),
        fraudAlertResolutionRate,
        `${resolvedAlerts} of ${alerts.length} alerts resolved`,
      ),
      metric(
        'complaintResolutionRate',
        'Complaint resolution rate',
        'percent',
        canSee(actor, 'complaints.view'),
        complaintResolutionRate,
        `${resolvedComplaints} of ${complaints.length} complaints resolved`,
      ),
    ]

    /* ------------------------------ Chart data ----------------------------- */

    const buckets = buildMonthBuckets(bounds)
    const trend: ReportingTrendPoint[] = buckets.map((bucket) => {
      const completedInBucket = completedDistributions.filter((distribution) =>
        inBucket(distribution.completedAt, bucket),
      )
      return {
        month: bucket.key,
        label: bucket.label,
        registrations: beneficiaries.filter((beneficiary) => inBucket(beneficiary.registeredAt, bucket))
          .length,
        applications: applications.filter((application) => inBucket(application.submittedAt, bucket))
          .length,
        distributions: completedInBucket.length,
        valueBdt: sum(completedInBucket, (distribution) => distribution.estimatedValueBdt),
      }
    })

    const distributionStatus: ReportingStatusSlice[] = DISTRIBUTION_STATUSES.map((status) => ({
      status,
      label: DISTRIBUTION_STATUS_META[status].label,
      count: distributions.filter((distribution) => distribution.status === status).length,
    })).filter((slice) => slice.count > 0)

    const divisionMap = new Map<
      string,
      { beneficiaries: number; households: Set<string>; valueBdt: number }
    >()
    beneficiaries.forEach((beneficiary) => {
      const division = beneficiary.location.division
      const entry = divisionMap.get(division) ?? {
        beneficiaries: 0,
        households: new Set<string>(),
        valueBdt: 0,
      }
      entry.beneficiaries += 1
      divisionMap.set(division, entry)
    })
    completedDistributions.forEach((distribution) => {
      const division = distribution.location.division
      const entry = divisionMap.get(division) ?? {
        beneficiaries: 0,
        households: new Set<string>(),
        valueBdt: 0,
      }
      entry.households.add(distribution.beneficiaryId)
      entry.valueBdt += distribution.estimatedValueBdt
      divisionMap.set(division, entry)
    })
    const divisions: ReportingDivisionPoint[] = Array.from(divisionMap.entries())
      .map(([division, entry]) => ({
        division,
        beneficiaries: entry.beneficiaries,
        householdsAssisted: entry.households.size,
        valueBdt: entry.valueBdt,
      }))
      .sort(
        (a, b) =>
          b.beneficiaries - a.beneficiaries || b.householdsAssisted - a.householdsAssisted,
      )

    const geoMap = new Map<string, ReportingGeographicRow>()
    const geoKey = (division: string, district: string) => `${division}||${district}`
    const ensureGeoRow = (division: string, district: string): ReportingGeographicRow => {
      const key = geoKey(division, district)
      const existing = geoMap.get(key)
      if (existing) return existing
      const row: ReportingGeographicRow = {
        division,
        district,
        beneficiaries: 0,
        verifiedBeneficiaries: 0,
        householdsAssisted: 0,
        distributions: 0,
        valueBdt: 0,
      }
      geoMap.set(key, row)
      return row
    }
    const geoHouseholds = new Map<string, Set<string>>()
    beneficiaries.forEach((beneficiary) => {
      const row = ensureGeoRow(beneficiary.location.division, beneficiary.location.district)
      row.beneficiaries += 1
      if (beneficiary.status === 'VERIFIED') row.verifiedBeneficiaries += 1
    })
    completedDistributions.forEach((distribution) => {
      const row = ensureGeoRow(distribution.location.division, distribution.location.district)
      row.distributions += 1
      row.valueBdt += distribution.estimatedValueBdt
      const key = geoKey(distribution.location.division, distribution.location.district)
      const households = geoHouseholds.get(key) ?? new Set<string>()
      households.add(distribution.beneficiaryId)
      geoHouseholds.set(key, households)
    })
    geoHouseholds.forEach((households, key) => {
      const row = geoMap.get(key)
      if (row) row.householdsAssisted = households.size
    })
    const geographic = Array.from(geoMap.values()).sort(
      (a, b) => a.division.localeCompare(b.division) || a.district.localeCompare(b.district),
    )

    /* ---------------------------- Active report ---------------------------- */

    const requestedReport = normalizeFilter(query.reportId)
    const activeEntry =
      accessibleCatalog.find((entry) => entry.id === requestedReport) ?? accessibleCatalog[0]

    const buildContext: ReportBuildContext = {
      actor,
      now,
      officerId: officerFilterId,
      campaignsForReport,
      beneficiaries,
      applications,
      verificationCases,
      assessments,
      distributions,
      completedDistributions,
      alerts,
      complaints,
      inventory,
      inventoryTransactions,
      users,
      beneficiaryById,
      campaignById,
      distributionById,
    }

    const built = buildReport(activeEntry.id, buildContext)
    const statusOptions = distinctOptions(built.rows, 'statusKey', 'status', built.statusOrder)
    const categoryOptions = distinctOptions(
      built.rows,
      'categoryKey',
      'category',
      built.categoryOrder,
    )
    const effectiveStatus = statusFilter
      ? (statusOptions.find((option) => option.value === statusFilter)?.value ?? null)
      : null
    const effectiveCategory = categoryFilter
      ? (categoryOptions.find((option) => option.value === categoryFilter)?.value ?? null)
      : null
    const reportRows = built.rows.filter(
      (row) =>
        (!effectiveStatus || row.statusKey === effectiveStatus) &&
        (!effectiveCategory || row.categoryKey === effectiveCategory),
    )
    const summary = built.buildSummary(reportRows)

    const activeReport: ReportCategoryView = {
      id: activeEntry.id,
      label: built.label,
      description: built.description,
      statusLabel: built.statusLabel,
      categoryLabel: built.categoryLabel,
      dateLabel: built.dateLabel,
      statusOptions,
      categoryOptions,
      summary,
      columns: built.columns,
      rows: reportRows,
    }

    /* -------------------------- Filter options ---------------------------- */

    const reports: ReportCategoryOption[] = accessibleCatalog.map((entry) => ({
      id: entry.id,
      label: entry.label,
      description: entry.description,
    }))

    const campaignOptions = [...actorCampaigns]
      .sort((a, b) => {
        const statusOrder = CAMPAIGN_STATUSES.indexOf(a.status) - CAMPAIGN_STATUSES.indexOf(b.status)
        return statusOrder !== 0 ? statusOrder : a.title.localeCompare(b.title)
      })
      .map((campaign) => ({ value: campaign.id, label: campaign.title, code: campaign.code }))

    const officers = allUsers
      .filter(
        (user) =>
          user.role === 'FIELD_OFFICER' &&
          user.isActive &&
          (actor.role !== 'FIELD_OFFICER' || user.id === actor.id),
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((user) => ({ value: user.id, label: user.name }))

    const locationUniverse: LocationRef[] = [
      ...actorBeneficiaryUniverse.map((beneficiary) => beneficiary.location),
      ...actorCampaigns.map((campaign) => campaign.location),
    ]
    const divisionValue = locationFilter.division
    const districtValue = locationFilter.district
    const upazilaValue = locationFilter.upazila
    const filters: ReportingFilterOptions = {
      campaigns: campaignOptions,
      divisions: sortUnique(locationUniverse.map((location) => location.division)),
      districts: sortUnique(
        locationUniverse
          .filter((location) => !divisionValue || location.division === divisionValue)
          .map((location) => location.district),
      ),
      upazilas: sortUnique(
        locationUniverse
          .filter(
            (location) =>
              (!divisionValue || location.division === divisionValue) &&
              (!districtValue || location.district === districtValue),
          )
          .map((location) => location.upazila),
      ),
      unions: sortUnique(
        locationUniverse
          .filter(
            (location) =>
              (!divisionValue || location.division === divisionValue) &&
              (!districtValue || location.district === districtValue) &&
              (!upazilaValue || location.upazila === upazilaValue),
          )
          .map((location) => location.union),
      ),
      officers,
    }

    /* ---------------------------- Active filters -------------------------- */

    const periodLabel = formatPeriodLabel(query)
    const activeFilters: ReportingActiveFilter[] = []
    if (dateFiltered) activeFilters.push({ key: 'period', label: 'Period', value: periodLabel })
    if (selectedCampaign) {
      activeFilters.push({
        key: 'campaignId',
        label: 'Campaign',
        value: selectedCampaign.title,
      })
    }
    if (locationFilter.division) {
      activeFilters.push({ key: 'division', label: 'Division', value: locationFilter.division })
    }
    if (locationFilter.district) {
      activeFilters.push({ key: 'district', label: 'District', value: locationFilter.district })
    }
    if (locationFilter.upazila) {
      activeFilters.push({ key: 'upazila', label: 'Upazila', value: locationFilter.upazila })
    }
    if (locationFilter.union) {
      activeFilters.push({ key: 'union', label: 'Union', value: locationFilter.union })
    }
    if (selectedOfficer) {
      activeFilters.push({ key: 'officerId', label: 'Field officer', value: selectedOfficer.name })
    }
    if (effectiveStatus) {
      const option = statusOptions.find((entry) => entry.value === effectiveStatus)
      activeFilters.push({
        key: 'status',
        label: built.statusLabel,
        value: option?.label ?? effectiveStatus,
      })
    }
    if (effectiveCategory) {
      const option = categoryOptions.find((entry) => entry.value === effectiveCategory)
      activeFilters.push({
        key: 'category',
        label: built.categoryLabel,
        value: option?.label ?? effectiveCategory,
      })
    }

    let scopeLabel = 'All campaigns'
    if (actor.role === 'FIELD_OFFICER') scopeLabel = 'My assigned campaigns'
    if (selectedCampaign) scopeLabel = selectedCampaign.title
    if (selectedOfficer) {
      scopeLabel = selectedCampaign
        ? `${selectedCampaign.title} · ${selectedOfficer.name}`
        : selectedOfficer.name
    }

    return {
      generatedAt: now.toISOString(),
      periodLabel,
      scopeLabel,
      isFiltered: activeFilters.length > 0,
      activeFilters,
      filters,
      metrics,
      chartData: {
        trend,
        distributionStatus,
        divisions,
        geographic,
      },
      reports,
      activeReport,
    }
  },
}

