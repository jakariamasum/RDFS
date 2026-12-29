import {
  addMonths,
  endOfDay,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  subMonths,
} from 'date-fns'

import { isApplicationApproved, isApplicationPending } from '@/lib/constants/applications'
import { isOfficerAssignedToCampaign } from '@/lib/constants/campaigns'
import {
  INVENTORY_UNIT_LABELS,
  VERIFICATION_METHOD_LABELS,
} from '@/lib/constants/labels'
import { formatLocationShort } from '@/lib/constants/locations'
import { repositories } from '@/lib/repositories'
import type {
  AdminDashboardData,
  AdminDashboardStats,
  Application,
  AuditLog,
  Beneficiary,
  Campaign,
  CampaignPerformanceRow,
  CampaignStatus,
  CampaignStatusSlice,
  CriticalAlertRow,
  DashboardCampaignOption,
  DashboardFilterState,
  DashboardQuery,
  Distribution,
  FieldOfficerDashboardData,
  FieldOfficerStats,
  FraudAlert,
  FraudTrendPoint,
  GeographicDistributionPoint,
  InventoryCategoryOverview,
  InventoryConsumptionPoint,
  InventoryItem,
  MonthlyDistributionPoint,
  OfficerActivity,
  OfficerAssignment,
  OfficerDistributionRow,
  OfficerVerificationRow,
  PendingApprovalRow,
  RecentDistributionRow,
  RegistrationTrendPoint,
  UUID,
  User,
  Verification,
} from '@/lib/types'
import { formatDate, formatNumber } from '@/lib/utils/format'
import { INVENTORY_CATEGORIES } from '@/lib/types'
import { requirePermission } from './authorization'
import type { Actor } from './audit.service'
import { evaluateBeneficiaryEligibility } from './eligibility.service'
import { PermissionError, ServiceError } from './errors'

const CAMPAIGN_STATUS_ORDER: Record<CampaignStatus, number> = {
  ACTIVE: 0,
  PAUSED: 1,
  DRAFT: 2,
  COMPLETED: 3,
  CANCELLED: 4,
}

const CAMPAIGN_STATUS_SEQUENCE: CampaignStatus[] = [
  'ACTIVE',
  'PAUSED',
  'DRAFT',
  'COMPLETED',
  'CANCELLED',
]

const MONTHLY_WINDOW = 6
const MAX_MONTHS = 12

interface DateRangeBounds {
  fromMs: number | null
  toMs: number | null
}

interface MonthBucket {
  key: string
  label: string
  startMs: number
  endMs: number
}

function toBoundary(value: string | undefined, boundary: 'start' | 'end'): number | null {
  if (!value) return null
  const parsed = parseISO(value)
  if (Number.isNaN(parsed.getTime())) return null
  return (boundary === 'start' ? startOfDay(parsed) : endOfDay(parsed)).getTime()
}

function resolveRange(query: DashboardQuery): DateRangeBounds {
  return {
    fromMs: toBoundary(query.from, 'start'),
    toMs: toBoundary(query.to, 'end'),
  }
}

function hasRange(range: DateRangeBounds): boolean {
  return range.fromMs !== null || range.toMs !== null
}

function inRange(value: string | null | undefined, range: DateRangeBounds): boolean {
  if (!value) return false
  if (!hasRange(range)) return true
  const time = new Date(value).getTime()
  if (range.fromMs !== null && time < range.fromMs) return false
  if (range.toMs !== null && time > range.toMs) return false
  return true
}

function inBucket(value: string | null | undefined, bucket: MonthBucket): boolean {
  if (!value) return false
  const time = new Date(value).getTime()
  return time >= bucket.startMs && time < bucket.endMs
}

function buildMonthBuckets(range: DateRangeBounds): MonthBucket[] {
  const endRef = range.toMs !== null ? new Date(range.toMs) : new Date()
  const endMonth = startOfMonth(endRef)
  let startMonth =
    range.fromMs !== null ? startOfMonth(new Date(range.fromMs)) : subMonths(endMonth, MONTHLY_WINDOW - 1)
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

function formatPeriodLabel(query: DashboardQuery): string {
  if (query.from && query.to) {
    return `${formatDate(query.from, 'd MMM yyyy')} – ${formatDate(query.to, 'd MMM yyyy')}`
  }
  if (query.from) return `From ${formatDate(query.from)}`
  if (query.to) return `Until ${formatDate(query.to)}`
  return 'All time'
}

function buildFilterState(
  query: DashboardQuery,
  selectedCampaign: Campaign | null,
  campaignLabel: string,
): DashboardFilterState {
  return {
    from: query.from ?? null,
    to: query.to ?? null,
    campaignId: selectedCampaign?.id ?? null,
    campaignLabel,
    periodLabel: formatPeriodLabel(query),
    isFiltered: Boolean(query.from || query.to || selectedCampaign),
  }
}

function toCampaignOption(campaign: Campaign): DashboardCampaignOption {
  return { id: campaign.id, code: campaign.code, title: campaign.title, status: campaign.status }
}

function sortCampaigns(campaigns: Campaign[]): Campaign[] {
  return [...campaigns].sort(
    (a, b) =>
      CAMPAIGN_STATUS_ORDER[a.status] - CAMPAIGN_STATUS_ORDER[b.status] ||
      (a.startDate < b.startDate ? 1 : -1),
  )
}

function sumBy<T>(items: T[], pick: (item: T) => number): number {
  return items.reduce((total, item) => total + pick(item), 0)
}

function groupBy<T>(items: T[], keyOf: (item: T) => UUID): Map<UUID, T[]> {
  const map = new Map<UUID, T[]>()
  items.forEach((item) => {
    const key = keyOf(item)
    const list = map.get(key)
    if (list) list.push(item)
    else map.set(key, [item])
  })
  return map
}

function deliveryDate(distribution: Distribution): string | null {
  return distribution.deliveredAt ?? distribution.scheduledAt
}

/** Delivered records first (newest first), then upcoming deliveries (soonest first). */
function compareDistributionActivity(a: Distribution, b: Distribution): number {
  const rank = (distribution: Distribution) =>
    distribution.status === 'DELIVERED' ? 0 : distribution.status === 'CANCELLED' ? 2 : 1
  const rankDelta = rank(a) - rank(b)
  if (rankDelta !== 0) return rankDelta
  if (rank(a) === 0) {
    const left = a.deliveredAt ?? ''
    const right = b.deliveredAt ?? ''
    return left < right ? 1 : left > right ? -1 : 0
  }
  return a.scheduledAt < b.scheduledAt ? -1 : a.scheduledAt > b.scheduledAt ? 1 : 0
}

function isLowStock(item: InventoryItem): boolean {
  return item.quantityOnHand - item.quantityReserved <= item.reorderLevel
}

/* -------------------------------------------------------------------------- */
/*                           Administrator dashboard                          */
/* -------------------------------------------------------------------------- */

export const dashboardService = {
  async getAdminDashboard(actor: Actor, query: DashboardQuery = {}): Promise<AdminDashboardData> {
    requirePermission(actor, 'dashboard.view', 'view the dashboard')
    if (actor.role !== 'ADMIN') {
      throw new PermissionError('view the administrator dashboard')
    }

    const range = resolveRange(query)
    const [
      allCampaigns,
      allBeneficiaries,
      allApplications,
      allInventory,
      allDistributions,
      allFraudAlerts,
      allComplaints,
      users,
      recentAudit,
    ] = await Promise.all([
      repositories.campaigns.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.applications.findAll(),
      repositories.inventory.findAll(),
      repositories.distributions.findAll(),
      repositories.fraudAlerts.findAll(),
      repositories.complaints.findAll(),
      repositories.users.findAll(),
      repositories.auditLogs.recent(180),
    ])

    const requestedId =
      query.campaignId && query.campaignId !== 'ALL' ? query.campaignId : null
    const selectedCampaign = requestedId
      ? (allCampaigns.find((campaign) => campaign.id === requestedId) ?? null)
      : null
    if (requestedId && !selectedCampaign) {
      throw new ServiceError('The selected campaign could not be found. Refresh the dashboard and try again.')
    }

    const campaignFiltered = selectedCampaign !== null
    const campaigns = campaignFiltered ? [selectedCampaign] : allCampaigns
    const campaignIdSet = new Set<UUID>(campaigns.map((campaign) => campaign.id))

    const beneficiaries: Beneficiary[] = campaignFiltered
      ? allBeneficiaries.filter((beneficiary) =>
          beneficiary.campaignIds.some((id) => campaignIdSet.has(id)),
        )
      : allBeneficiaries
    const beneficiaryIdSet = new Set<UUID>(beneficiaries.map((beneficiary) => beneficiary.id))

    const applications: Application[] = campaignFiltered
      ? allApplications.filter((application) => campaignIdSet.has(application.campaignId))
      : allApplications
    const distributions: Distribution[] = campaignFiltered
      ? allDistributions.filter((distribution) => campaignIdSet.has(distribution.campaignId))
      : allDistributions
    const fraudAlerts: FraudAlert[] = campaignFiltered
      ? allFraudAlerts.filter(
          (alert) =>
            (alert.campaignId !== null && campaignIdSet.has(alert.campaignId)) ||
            (alert.campaignId === null &&
              alert.beneficiaryId !== null &&
              beneficiaryIdSet.has(alert.beneficiaryId)),
        )
      : allFraudAlerts
    const complaints = campaignFiltered
      ? allComplaints.filter(
          (complaint) =>
            (complaint.campaignId !== null && campaignIdSet.has(complaint.campaignId)) ||
            (complaint.campaignId === null &&
              complaint.beneficiaryId !== null &&
              beneficiaryIdSet.has(complaint.beneficiaryId)),
        )
      : allComplaints

    const campaignById = new Map<UUID, Campaign>(allCampaigns.map((campaign) => [campaign.id, campaign]))
    const beneficiaryById = new Map<UUID, Beneficiary>(
      allBeneficiaries.map((beneficiary) => [beneficiary.id, beneficiary]),
    )
    const inventoryById = new Map<UUID, InventoryItem>(allInventory.map((item) => [item.id, item]))
    const userById = new Map<UUID, User>(users.map((user) => [user.id, user]))

    /* ------------------------------ Eligibility ----------------------------- */
    const applicationsByBeneficiary = groupBy(applications, (application) => application.beneficiaryId)
    const alertsByBeneficiary = new Map<UUID, FraudAlert[]>()
    fraudAlerts.forEach((alert) => {
      if (!alert.beneficiaryId) return
      const list = alertsByBeneficiary.get(alert.beneficiaryId)
      if (list) list.push(alert)
      else alertsByBeneficiary.set(alert.beneficiaryId, [alert])
    })
    let eligibleBeneficiaries = 0
    let pendingEligibility = 0
    beneficiaries.forEach((beneficiary) => {
      const evaluation = evaluateBeneficiaryEligibility({
        beneficiary,
        applications: applicationsByBeneficiary.get(beneficiary.id) ?? [],
        fraudAlerts: alertsByBeneficiary.get(beneficiary.id) ?? [],
      })
      if (evaluation.status === 'ELIGIBLE') eligibleBeneficiaries += 1
      if (evaluation.status === 'PENDING') pendingEligibility += 1
    })

    /* ------------------------------ Distribution ---------------------------- */
    const delivered = distributions.filter(
      (distribution) => distribution.status === 'DELIVERED' && distribution.deliveredAt,
    )
    const deliveredInPeriod = delivered.filter((distribution) =>
      inRange(distribution.deliveredAt, range),
    )
    const distributionValue = (distribution: Distribution) =>
      distribution.quantity * (inventoryById.get(distribution.inventoryItemId)?.unitCostBdt ?? 0)
    const distributionValueBdt = sumBy(deliveredInPeriod, distributionValue)
    const deliveredHouseholds = new Set(deliveredInPeriod.map((item) => item.beneficiaryId)).size

    /* ------------------------------- Applications --------------------------- */
    const pendingApplications = applications.filter((application) =>
      isApplicationPending(application.status),
    )
    const pendingApplicationsInPeriod = pendingApplications.filter((application) =>
      inRange(application.submittedAt, range),
    )

    /* -------------------------------- Inventory ----------------------------- */
    const inventoryValueBdt = sumBy(allInventory, (item) => item.quantityOnHand * item.unitCostBdt)
    const lowStockItems = allInventory.filter(isLowStock).length

    const inventoryOverview: InventoryCategoryOverview[] = INVENTORY_CATEGORIES.map((category) => {
      const items = allInventory.filter((item) => item.category === category)
      return {
        category,
        itemCount: items.length,
        quantityOnHand: sumBy(items, (item) => item.quantityOnHand),
        quantityReserved: sumBy(items, (item) => item.quantityReserved),
        valueBdt: sumBy(items, (item) => item.quantityOnHand * item.unitCostBdt),
        lowStockItems: items.filter(isLowStock).length,
      }
    })
      .filter((entry) => entry.itemCount > 0)
      .sort((a, b) => b.valueBdt - a.valueBdt)

    /* --------------------------------- Alerts ------------------------------- */
    const openFraudAlerts = fraudAlerts.filter((alert) => alert.status === 'OPEN')
    const criticalAlertRows = fraudAlerts
      .filter(
        (alert) =>
          alert.severity === 'CRITICAL' &&
          (alert.status === 'OPEN' || alert.status === 'UNDER_INVESTIGATION'),
      )
      .sort((a, b) => (a.detectedAt < b.detectedAt ? 1 : -1))
    const pendingComplaints = complaints.filter((complaint) =>
      ['OPEN', 'IN_REVIEW', 'ESCALATED'].includes(complaint.status),
    )

    /* --------------------------------- Charts ------------------------------- */
    const buckets = buildMonthBuckets(range)

    const distributionTrend: MonthlyDistributionPoint[] = buckets.map((bucket) => {
      const deliveredInBucket = delivered.filter(
        (distribution) =>
          inRange(distribution.deliveredAt, range) && inBucket(distribution.deliveredAt, bucket),
      )
      const scheduledInBucket = distributions.filter(
        (distribution) =>
          distribution.status !== 'CANCELLED' &&
          inRange(distribution.scheduledAt, range) &&
          inBucket(distribution.scheduledAt, bucket),
      )
      return {
        month: bucket.key,
        label: bucket.label,
        delivered: deliveredInBucket.length,
        scheduled: scheduledInBucket.length,
        valueBdt: sumBy(deliveredInBucket, distributionValue),
      }
    })

    const registrationTrend: RegistrationTrendPoint[] = buckets.map((bucket) => ({
      month: bucket.key,
      label: bucket.label,
      registered: beneficiaries.filter(
        (beneficiary) =>
          inRange(beneficiary.registeredAt, range) && inBucket(beneficiary.registeredAt, bucket),
      ).length,
      verified: beneficiaries.filter(
        (beneficiary) =>
          beneficiary.status === 'VERIFIED' &&
          inRange(beneficiary.verifiedAt, range) &&
          inBucket(beneficiary.verifiedAt, bucket),
      ).length,
    }))

    const fraudAlertTrend: FraudTrendPoint[] = buckets.map((bucket) => {
      const detected = fraudAlerts.filter(
        (alert) => inRange(alert.detectedAt, range) && inBucket(alert.detectedAt, bucket),
      )
      return {
        month: bucket.key,
        label: bucket.label,
        detected: detected.length,
        critical: detected.filter((alert) => alert.severity === 'CRITICAL').length,
      }
    })

    const campaignStatusDistribution: CampaignStatusSlice[] = CAMPAIGN_STATUS_SEQUENCE.map(
      (status) => ({
        status,
        count: campaigns.filter((campaign) => campaign.status === status).length,
      }),
    ).filter((slice) => slice.count > 0)

    const divisionCounts = new Map<string, { count: number; verified: number }>()
    beneficiaries.forEach((beneficiary) => {
      const division = beneficiary.location.division
      const current = divisionCounts.get(division) ?? { count: 0, verified: 0 }
      current.count += 1
      if (beneficiary.status === 'VERIFIED') current.verified += 1
      divisionCounts.set(division, current)
    })
    const geographicDistribution: GeographicDistributionPoint[] = Array.from(divisionCounts.entries())
      .map(([division, counts]) => ({ division, count: counts.count, verified: counts.verified }))
      .sort((a, b) => b.count - a.count)

    const consumption = new Map<UUID, { deliveries: number; valueBdt: number }>()
    deliveredInPeriod.forEach((distribution) => {
      const item = inventoryById.get(distribution.inventoryItemId)
      if (!item) return
      const current = consumption.get(item.category) ?? { deliveries: 0, valueBdt: 0 }
      current.deliveries += 1
      current.valueBdt += distributionValue(distribution)
      consumption.set(item.category, current)
    })
    const inventoryConsumption: InventoryConsumptionPoint[] = INVENTORY_CATEGORIES.map((category) => {
      const entry = consumption.get(category)
      return { category, deliveries: entry?.deliveries ?? 0, valueBdt: entry?.valueBdt ?? 0 }
    })
      .filter((entry) => entry.deliveries > 0)
      .sort((a, b) => b.valueBdt - a.valueBdt)

    /* ------------------------------ Operational rows ------------------------ */
    const recentDistributions: RecentDistributionRow[] = [...distributions]
      .filter((distribution) => inRange(deliveryDate(distribution), range))
      .sort(compareDistributionActivity)
      .slice(0, 6)
      .map((distribution) => {
        const beneficiary = beneficiaryById.get(distribution.beneficiaryId)
        const item = inventoryById.get(distribution.inventoryItemId)
        return {
          id: distribution.id,
          code: distribution.code,
          campaignId: distribution.campaignId,
          campaignTitle: campaignById.get(distribution.campaignId)?.title ?? 'Unknown campaign',
          beneficiaryId: distribution.beneficiaryId,
          beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
          beneficiaryCode: beneficiary?.code ?? '—',
          itemName: item?.name ?? 'Relief item',
          unit: distribution.unit,
          quantity: distribution.quantity,
          valueBdt: distributionValue(distribution),
          status: distribution.status,
          scheduledAt: distribution.scheduledAt,
          deliveredAt: distribution.deliveredAt,
          officerName: userById.get(distribution.officerId)?.name ?? 'Field officer',
        }
      })

    const pendingApprovals: PendingApprovalRow[] = [...pendingApplications]
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))
      .slice(0, 6)
      .map((application) => {
        const beneficiary = beneficiaryById.get(application.beneficiaryId)
        return {
          id: application.id,
          code: application.code,
          campaignId: application.campaignId,
          campaignTitle: campaignById.get(application.campaignId)?.title ?? 'Unknown campaign',
          beneficiaryId: application.beneficiaryId,
          beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
          beneficiaryCode: beneficiary?.code ?? '—',
          householdSize: application.householdSize,
          status: application.status,
          submittedAt: application.submittedAt,
        }
      })

    const criticalAlerts: CriticalAlertRow[] = criticalAlertRows.slice(0, 5).map((alert) => ({
      id: alert.id,
      code: alert.code,
      type: alert.type,
      severity: alert.severity,
      status: alert.status,
      summary: alert.summary,
      detectedAt: alert.detectedAt,
      beneficiaryName: alert.beneficiaryId
        ? (beneficiaryById.get(alert.beneficiaryId)?.fullName ?? null)
        : null,
      campaignTitle: alert.campaignId
        ? (campaignById.get(alert.campaignId)?.title ?? null)
        : null,
    }))

    const campaignPerformance: CampaignPerformanceRow[] = sortCampaigns(campaigns).map(
      (campaign) => {
        const campaignApplications = applications.filter(
          (application) => application.campaignId === campaign.id,
        )
        const approved = campaignApplications.filter((application) =>
          isApplicationApproved(application.status),
        ).length
        const campaignDelivered = deliveredInPeriod.filter(
          (distribution) => distribution.campaignId === campaign.id,
        )
        const budgetUtilizedBdt = sumBy(campaignDelivered, distributionValue)
        const progressPercent =
          campaign.status === 'COMPLETED'
            ? 100
            : Math.min(
                100,
                Math.round((approved / Math.max(1, campaign.targetBeneficiaries)) * 100),
              )
        return {
          campaignId: campaign.id,
          code: campaign.code,
          title: campaign.title,
          status: campaign.status,
          priority: campaign.priority,
          managerName: userById.get(campaign.coordinatorId)?.name ?? 'Unassigned',
          district: campaign.location.district,
          upazila: campaign.location.upazila,
          target: campaign.targetBeneficiaries,
          approved,
          progressPercent,
          packagesDelivered: campaignDelivered.length,
          householdsDelivered: new Set(campaignDelivered.map((item) => item.beneficiaryId)).size,
          budgetBdt: campaign.budgetBdt,
          budgetUtilizedBdt,
          budgetUtilizationPercent:
            campaign.budgetBdt > 0
              ? Math.min(100, Math.round((budgetUtilizedBdt / campaign.budgetBdt) * 100))
              : 0,
          openFraudAlerts: fraudAlerts.filter(
            (alert) => alert.status === 'OPEN' && alert.campaignId === campaign.id,
          ).length,
        }
      },
    )

    /* ------------------------------ Recent activity ------------------------- */
    let auditEntries: AuditLog[] = recentAudit
    if (hasRange(range)) {
      auditEntries = auditEntries.filter((entry) => inRange(entry.createdAt, range))
    }
    if (campaignFiltered) {
      const allowedEntityIds = new Set<string>([
        ...campaigns.map((campaign) => campaign.id),
        ...beneficiaries.map((beneficiary) => beneficiary.id),
        ...applications.map((application) => application.id),
        ...distributions.map((distribution) => distribution.id),
        ...fraudAlerts.map((alert) => alert.id),
        ...complaints.map((complaint) => complaint.id),
      ])
      auditEntries = auditEntries.filter(
        (entry) =>
          (entry.entityId !== null && allowedEntityIds.has(entry.entityId)) ||
          campaigns.some(
            (campaign) =>
              entry.summary.includes(campaign.title) || entry.summary.includes(campaign.code),
          ),
      )
    }

    const verifiedBeneficiaries = beneficiaries.filter(
      (beneficiary) => beneficiary.status === 'VERIFIED',
    ).length

    const stats: AdminDashboardStats = {
      totalCampaigns: campaigns.length,
      activeCampaigns: campaigns.filter((campaign) => campaign.status === 'ACTIVE').length,
      registeredBeneficiaries: beneficiaries.length,
      registeredInPeriod: beneficiaries.filter((beneficiary) =>
        inRange(beneficiary.registeredAt, range),
      ).length,
      pendingApplications: pendingApplications.length,
      pendingApplicationsInPeriod: pendingApplicationsInPeriod.length,
      verifiedBeneficiaries,
      verifiedInPeriod: beneficiaries.filter(
        (beneficiary) =>
          beneficiary.status === 'VERIFIED' && inRange(beneficiary.verifiedAt, range),
      ).length,
      eligibleBeneficiaries,
      pendingEligibility,
      distributedPackages: deliveredInPeriod.length,
      deliveredHouseholds,
      distributionValueBdt,
      inventorySkus: allInventory.length,
      inventoryValueBdt,
      lowStockItems,
      openFraudAlerts: openFraudAlerts.length,
      criticalAlerts: criticalAlertRows.length,
      pendingComplaints: pendingComplaints.length,
    }

    return {
      role: 'ADMIN',
      generatedAt: new Date().toISOString(),
      filter: buildFilterState(query, selectedCampaign, selectedCampaign?.title ?? 'All campaigns'),
      campaignOptions: sortCampaigns(allCampaigns).map(toCampaignOption),
      stats,
      distributionTrend,
      registrationTrend,
      campaignStatusDistribution,
      geographicDistribution,
      inventoryConsumption,
      inventoryOverview,
      fraudAlertTrend,
      recentActivity: auditEntries.slice(0, 8),
      recentDistributions,
      pendingApprovals,
      criticalAlerts,
      campaignPerformance,
    }
  },

  /* ------------------------------------------------------------------------ */
  /*                            Field officer dashboard                       */
  /* ------------------------------------------------------------------------ */

  async getFieldOfficerDashboard(
    actor: Actor,
    query: DashboardQuery = {},
  ): Promise<FieldOfficerDashboardData> {
    requirePermission(actor, 'dashboard.view', 'view the dashboard')
    if (actor.role !== 'FIELD_OFFICER') {
      throw new PermissionError('view the field officer dashboard')
    }

    const range = resolveRange(query)
    const [
      allCampaigns,
      allBeneficiaries,
      allApplications,
      allVerifications,
      allDistributions,
      allFraudAlerts,
      allInventory,
    ] = await Promise.all([
      repositories.campaigns.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.applications.findAll(),
      repositories.verifications.findAll(),
      repositories.distributions.findAll(),
      repositories.fraudAlerts.findAll(),
      repositories.inventory.findAll(),
    ])

    const beneficiaryById = new Map<UUID, Beneficiary>(
      allBeneficiaries.map((beneficiary) => [beneficiary.id, beneficiary]),
    )
    const campaignById = new Map<UUID, Campaign>(allCampaigns.map((campaign) => [campaign.id, campaign]))
    const inventoryById = new Map<UUID, InventoryItem>(allInventory.map((item) => [item.id, item]))

    const assignedCampaignsAll = allCampaigns.filter((campaign) =>
      isOfficerAssignedToCampaign(campaign, actor.id),
    )
    const assignedCampaignIds = new Set<UUID>(assignedCampaignsAll.map((campaign) => campaign.id))

    const requestedId =
      query.campaignId && query.campaignId !== 'ALL' ? query.campaignId : null
    let selectedCampaign: Campaign | null = null
    if (requestedId) {
      selectedCampaign = assignedCampaignsAll.find((campaign) => campaign.id === requestedId) ?? null
      if (!selectedCampaign) {
        throw new PermissionError('view this campaign dashboard')
      }
    }

    const campaigns = selectedCampaign ? [selectedCampaign] : assignedCampaignsAll
    const campaignIdSet = new Set<UUID>(campaigns.map((campaign) => campaign.id))
    const campaignFiltered = selectedCampaign !== null

    /* -------------------------- Assignment-scoped data ---------------------- */
    const beneficiaries = allBeneficiaries.filter((beneficiary) => {
      const inAssignedCampaign = beneficiary.campaignIds.some((id) => campaignIdSet.has(id))
      if (campaignFiltered) return inAssignedCampaign
      return inAssignedCampaign || beneficiary.verifiedBy === actor.id
    })
    const beneficiaryIdSet = new Set<UUID>(beneficiaries.map((beneficiary) => beneficiary.id))

    const applications = allApplications.filter((application) => {
      if (campaignFiltered) return campaignIdSet.has(application.campaignId)
      return (
        assignedCampaignIds.has(application.campaignId) ||
        beneficiaryIdSet.has(application.beneficiaryId)
      )
    })
    const applicationById = new Map<UUID, Application>(
      applications.map((application) => [application.id, application]),
    )

    const verifications = allVerifications.filter((verification) => {
      if (campaignFiltered) return applicationById.has(verification.applicationId)
      return (
        beneficiaryIdSet.has(verification.beneficiaryId) ||
        applicationById.has(verification.applicationId)
      )
    })

    const distributions = allDistributions.filter((distribution) => {
      if (campaignFiltered) return campaignIdSet.has(distribution.campaignId)
      return (
        assignedCampaignIds.has(distribution.campaignId) ||
        beneficiaryIdSet.has(distribution.beneficiaryId)
      )
    })

    const fraudAlerts = allFraudAlerts.filter(
      (alert) =>
        (alert.campaignId !== null && campaignIdSet.has(alert.campaignId)) ||
        (alert.beneficiaryId !== null && beneficiaryIdSet.has(alert.beneficiaryId)),
    )

    /* ------------------------------- Eligibility ---------------------------- */
    const applicationsByBeneficiary = groupBy(applications, (application) => application.beneficiaryId)
    const alertsByBeneficiary = new Map<UUID, FraudAlert[]>()
    fraudAlerts.forEach((alert) => {
      if (!alert.beneficiaryId) return
      const list = alertsByBeneficiary.get(alert.beneficiaryId)
      if (list) list.push(alert)
      else alertsByBeneficiary.set(alert.beneficiaryId, [alert])
    })
    let eligibleBeneficiaries = 0
    beneficiaries.forEach((beneficiary) => {
      const evaluation = evaluateBeneficiaryEligibility({
        beneficiary,
        applications: applicationsByBeneficiary.get(beneficiary.id) ?? [],
        fraudAlerts: alertsByBeneficiary.get(beneficiary.id) ?? [],
      })
      if (evaluation.status === 'ELIGIBLE') eligibleBeneficiaries += 1
    })

    /* -------------------------------- Metrics ------------------------------- */
    const completedVerifications = verifications.filter(
      (verification) => verification.completedAt && inRange(verification.completedAt, range),
    )
    const scheduledVerifications = verifications.filter((verification) =>
      ['SCHEDULED', 'IN_PROGRESS'].includes(verification.status),
    )
    const delivered = distributions.filter(
      (distribution) => distribution.status === 'DELIVERED' && distribution.deliveredAt,
    )
    const deliveredInPeriod = delivered.filter((distribution) =>
      inRange(distribution.deliveredAt, range),
    )
    const aidValueInPeriodBdt = sumBy(
      deliveredInPeriod,
      (distribution) =>
        distribution.quantity * (inventoryById.get(distribution.inventoryItemId)?.unitCostBdt ?? 0),
    )
    const pendingDistributions = distributions.filter((distribution) =>
      ['PLANNED', 'IN_TRANSIT'].includes(distribution.status),
    )

    const stats: FieldOfficerStats = {
      assignedCampaigns: campaigns.length,
      activeCampaigns: campaigns.filter((campaign) => campaign.status === 'ACTIVE').length,
      assignedBeneficiaries: beneficiaries.length,
      pendingVerification: beneficiaries.filter((beneficiary) => beneficiary.status === 'PENDING')
        .length,
      completedVerifications: completedVerifications.length,
      scheduledVerifications: scheduledVerifications.length,
      eligibleBeneficiaries,
      pendingDistributions: pendingDistributions.length,
      deliveredInPeriod: deliveredInPeriod.length,
      aidValueInPeriodBdt,
    }

    /* ------------------------------- Assignments ---------------------------- */
    const assignments: OfficerAssignment[] = sortCampaigns(campaigns).map((campaign) => {
      const campaignBeneficiaries = beneficiaries.filter((beneficiary) =>
        beneficiary.campaignIds.includes(campaign.id),
      )
      const campaignApplications = applications.filter(
        (application) => application.campaignId === campaign.id,
      )
      const approved = campaignApplications.filter((application) =>
        isApplicationApproved(application.status),
      ).length
      const campaignAppsByBeneficiary = groupBy(
        campaignApplications,
        (application) => application.beneficiaryId,
      )
      const eligibleHouseholds = campaignBeneficiaries.filter((beneficiary) => {
        const evaluation = evaluateBeneficiaryEligibility({
          beneficiary,
          applications: campaignAppsByBeneficiary.get(beneficiary.id) ?? [],
          fraudAlerts: alertsByBeneficiary.get(beneficiary.id) ?? [],
        })
        return evaluation.status === 'ELIGIBLE'
      }).length
      const campaignDelivered = deliveredInPeriod.filter(
        (distribution) => distribution.campaignId === campaign.id,
      )
      const progressPercent =
        campaign.status === 'COMPLETED'
          ? 100
          : Math.min(
              100,
              Math.round((approved / Math.max(1, campaign.targetBeneficiaries)) * 100),
            )
      return {
        campaignId: campaign.id,
        code: campaign.code,
        title: campaign.title,
        status: campaign.status,
        priority: campaign.priority,
        category: campaign.category,
        district: campaign.location.district,
        upazila: campaign.location.upazila,
        union: campaign.location.union,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
        target: campaign.targetBeneficiaries,
        approved,
        progressPercent,
        eligibleHouseholds,
        pendingVerifications: campaignBeneficiaries.filter(
          (beneficiary) => beneficiary.status === 'PENDING',
        ).length,
        deliveredHouseholds: new Set(campaignDelivered.map((item) => item.beneficiaryId)).size,
        upcomingDistributions: pendingDistributions.filter(
          (distribution) => distribution.campaignId === campaign.id,
        ).length,
      }
    })

    /* ---------------------------- Upcoming activities ----------------------- */
    const dayStart = startOfDay(new Date()).getTime()
    const verificationActivities: OfficerActivity[] = verifications
      .filter(
        (verification) =>
          ['SCHEDULED', 'IN_PROGRESS'].includes(verification.status) &&
          (verification.status === 'IN_PROGRESS' ||
            new Date(verification.scheduledAt).getTime() >= dayStart),
      )
      .map((verification) => {
        const beneficiary = beneficiaryById.get(verification.beneficiaryId)
        const application = applicationById.get(verification.applicationId)
        const campaign = application ? campaignById.get(application.campaignId) : undefined
        return {
          id: `verification:${verification.id}`,
          kind: 'VERIFICATION' as const,
          title:
            verification.status === 'IN_PROGRESS'
              ? 'Field verification in progress'
              : 'Scheduled field verification',
          subject: beneficiary?.fullName ?? 'Household',
          campaignTitle: campaign?.title ?? 'Unknown campaign',
          location: beneficiary ? formatLocationShort(beneficiary.location) : '—',
          scheduledAt: verification.scheduledAt,
          status: verification.status,
          meta: VERIFICATION_METHOD_LABELS[verification.method],
        }
      })

    const distributionActivitiesUpcoming: OfficerActivity[] = distributions
      .filter(
        (distribution) =>
          ['PLANNED', 'IN_TRANSIT'].includes(distribution.status) &&
          new Date(distribution.scheduledAt).getTime() >= dayStart,
      )
      .map((distribution) => {
        const beneficiary = beneficiaryById.get(distribution.beneficiaryId)
        const item = inventoryById.get(distribution.inventoryItemId)
        return {
          id: `distribution:${distribution.id}`,
          kind: 'DISTRIBUTION' as const,
          title:
            distribution.status === 'IN_TRANSIT'
              ? 'Relief delivery in transit'
              : 'Scheduled relief delivery',
          subject: beneficiary?.fullName ?? 'Household',
          campaignTitle: campaignById.get(distribution.campaignId)?.title ?? 'Unknown campaign',
          location: beneficiary ? formatLocationShort(beneficiary.location) : '—',
          scheduledAt: distribution.scheduledAt,
          status: distribution.status,
          meta: `${item?.name ?? 'Relief item'} · ${formatNumber(distribution.quantity)} ${INVENTORY_UNIT_LABELS[distribution.unit]}`,
        }
      })

    const nextVerificationVisits = [...verificationActivities]
      .sort((a, b) => (a.scheduledAt > b.scheduledAt ? 1 : -1))
      .slice(0, 5)
    const nextReliefDeliveries = [...distributionActivitiesUpcoming]
      .sort((a, b) => (a.scheduledAt > b.scheduledAt ? 1 : -1))
      .slice(0, 5)
    const upcomingActivities = [...nextVerificationVisits, ...nextReliefDeliveries]
      .sort((a, b) => (a.scheduledAt > b.scheduledAt ? 1 : -1))
      .slice(0, 8)

    /* ------------------------- Recent verification records ------------------ */
    const verificationRecords: OfficerVerificationRow[] = [...verifications]
      .filter(
        (verification) =>
          verification.completedAt !== null && inRange(verification.completedAt, range),
      )
      .sort((a, b) => {
        const left = a.completedAt ?? ''
        const right = b.completedAt ?? ''
        return left < right ? 1 : left > right ? -1 : 0
      })
      .slice(0, 6)
      .map((verification) => {
        const beneficiary = beneficiaryById.get(verification.beneficiaryId)
        const application = applicationById.get(verification.applicationId)
        return {
          id: verification.id,
          applicationCode: application?.code ?? '—',
          beneficiaryId: verification.beneficiaryId,
          beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
          beneficiaryCode: beneficiary?.code ?? '—',
          campaignTitle: application
            ? (campaignById.get(application.campaignId)?.title ?? 'Unknown campaign')
            : 'Unknown campaign',
          method: verification.method,
          status: verification.status,
          score: verification.score,
          scheduledAt: verification.scheduledAt,
          completedAt: verification.completedAt,
          findings: verification.findings,
        }
      })

    /* ------------------------ Recent distribution activities ---------------- */
    const distributionRows: OfficerDistributionRow[] = [...distributions]
      .filter((distribution) => inRange(deliveryDate(distribution), range))
      .sort(compareDistributionActivity)
      .slice(0, 6)
      .map((distribution) => {
        const beneficiary = beneficiaryById.get(distribution.beneficiaryId)
        const item = inventoryById.get(distribution.inventoryItemId)
        return {
          id: distribution.id,
          code: distribution.code,
          beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
          beneficiaryCode: beneficiary?.code ?? '—',
          campaignTitle: campaignById.get(distribution.campaignId)?.title ?? 'Unknown campaign',
          itemName: item?.name ?? 'Relief item',
          unit: distribution.unit,
          quantity: distribution.quantity,
          status: distribution.status,
          scheduledAt: distribution.scheduledAt,
          deliveredAt: distribution.deliveredAt,
        }
      })

    return {
      role: 'FIELD_OFFICER',
      generatedAt: new Date().toISOString(),
      filter: buildFilterState(
        query,
        selectedCampaign,
        selectedCampaign?.title ?? 'All assigned campaigns',
      ),
      campaignOptions: sortCampaigns(assignedCampaignsAll).map(toCampaignOption),
      stats,
      assignments,
      upcomingActivities,
      verificationRecords,
      distributionActivities: distributionRows,
    }
  },
}
