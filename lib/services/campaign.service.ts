import {
  isApplicationApproved,
  isApplicationPending,
  isApplicationRejected,
} from '@/lib/constants/applications'
import {
  CAMPAIGN_STATUS_TRANSITIONS,
  DEFAULT_CAMPAIGN_ELIGIBILITY_RULES,
  campaignAcceptsDistributions,
  isCampaignClosed,
  isOfficerAssignedToCampaign,
} from '@/lib/constants/campaigns'
import { AUDIT_ACTION_LABELS, CAMPAIGN_STATUS_META, ROLE_LABELS } from '@/lib/constants/labels'
import { repositories } from '@/lib/repositories'
import {
  CAMPAIGN_STATUSES,
  type ActivityTone,
  type Application,
  type AuditLog,
  type Campaign,
  type CampaignActivityEntry,
  type CampaignApplicationRow,
  type CampaignBeneficiaryRow,
  type CampaignBudgetSummary,
  type CampaignDetailData,
  type CampaignDetailStats,
  type CampaignDistributionRow,
  type CampaignEligibilityRules,
  type CampaignEligibilitySummary,
  type CampaignInventoryRow,
  type CampaignOfficerRow,
  type CampaignOverviewData,
  type CampaignOverviewDisasterRow,
  type CampaignOverviewRow,
  type CampaignQuery,
  type CampaignStatus,
  type CampaignStatusSlice,
  type CreateCampaignDto,
  type Distribution,
  type DisasterType,
  type FraudAlert,
  type InventoryItem,
  type Notification,
  type PaginatedResult,
  type UUID,
  type UpdateCampaignDto,
  type User,
  type Verification,
} from '@/lib/types'
import { formatBdt, toIsoDate } from '@/lib/utils/format'
import type { CampaignFormValues, EligibilityRulesFormValues } from '@/lib/validations/campaign'
import { auditService, type Actor } from './audit.service'
import { dispatchNotification } from './notification.service'
import { requirePermission } from './authorization'
import { distributionService } from './distribution.service'
import { evaluateBeneficiaryEligibility } from './eligibility.service'
import { PermissionError, ServiceError } from './errors'

const DAY = 86_400_000

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

function assertCampaignAccess(actor: Actor, campaign: Campaign, action: string): void {
  if (actor.role === 'FIELD_OFFICER' && !isOfficerAssignedToCampaign(campaign, actor.id)) {
    throw new PermissionError(action)
  }
}

function assertEditable(campaign: Campaign): void {
  if (isCampaignClosed(campaign.status)) {
    throw new ServiceError(
      `This campaign is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()} and locked to preserve historical records.`,
    )
  }
}

function validateEligibilityRules(rules: CampaignEligibilityRules): CampaignEligibilityRules {
  if (!Number.isFinite(rules.maxMonthlyIncomeBdt) || rules.maxMonthlyIncomeBdt < 1000) {
    throw new ServiceError('The monthly income ceiling must be at least Tk 1,000.')
  }
  if (
    !Number.isInteger(rules.minHouseholdSize) ||
    !Number.isInteger(rules.maxHouseholdSize) ||
    rules.minHouseholdSize < 1 ||
    rules.maxHouseholdSize < 1
  ) {
    throw new ServiceError('Household size limits must be whole numbers of at least 1.')
  }
  if (rules.minHouseholdSize > rules.maxHouseholdSize) {
    throw new ServiceError('Minimum household size cannot exceed the maximum household size.')
  }
  return {
    maxMonthlyIncomeBdt: Math.round(rules.maxMonthlyIncomeBdt),
    requireVerifiedHousehold: Boolean(rules.requireVerifiedHousehold),
    requireApprovedApplication: Boolean(rules.requireApprovedApplication),
    excludeOpenFraudAlerts: Boolean(rules.excludeOpenFraudAlerts),
    minHouseholdSize: rules.minHouseholdSize,
    maxHouseholdSize: rules.maxHouseholdSize,
    requireAffectedArea: Boolean(rules.requireAffectedArea),
    requireVerifiedApplication: Boolean(rules.requireVerifiedApplication),
    requireRequiredDocuments: Boolean(rules.requireRequiredDocuments),
    requireNoConfirmedDuplicate: Boolean(rules.requireNoConfirmedDuplicate),
  }
}

function toCampaignDto(values: CampaignFormValues, status: CampaignStatus): CreateCampaignDto {
  const affectedWards = Array.from(new Set(values.affectedWards))
  const affectedVillages = Array.from(
    new Set(values.affectedVillages.map((village) => village.trim()).filter(Boolean)),
  )

  if (values.endDate < values.startDate) {
    throw new ServiceError('End date cannot precede the start date.')
  }
  if (affectedWards.length === 0) {
    throw new ServiceError('Select at least one affected ward.')
  }
  if (affectedVillages.length === 0) {
    throw new ServiceError('Add at least one affected village.')
  }

  return {
    title: values.title.trim(),
    description: values.description.trim(),
    disasterType: values.disasterType,
    category: values.category,
    status,
    priority: values.priority,
    startDate: toIsoDate(values.startDate),
    endDate: toIsoDate(values.endDate),
    targetBeneficiaries: values.targetBeneficiaries,
    budgetBdt: values.budgetBdt,
    location: {
      division: values.location.division,
      district: values.location.district,
      upazila: values.location.upazila,
      union: values.location.union,
      ward: affectedWards[0],
      village: affectedVillages[0],
    },
    affectedWards,
    affectedVillages,
    coordinatorId: values.coordinatorId,
    assignedOfficerIds: Array.from(new Set(values.assignedOfficerIds)),
    eligibilityRules: validateEligibilityRules(values.eligibilityRules),
    cancelledAt: null,
    cancellationReason: null,
  }
}

async function validateStaffing(coordinatorId: UUID, assignedOfficerIds: UUID[]): Promise<User[]> {
  const users = await repositories.users.findAll()
  const coordinator = users.find(
    (user) => user.id === coordinatorId && user.isActive && user.role !== 'BENEFICIARY',
  )
  if (!coordinator) {
    throw new ServiceError('Select an active staff account as the campaign coordinator.')
  }
  const officerIds = Array.from(new Set(assignedOfficerIds))
  for (const officerId of officerIds) {
    const officer = users.find(
      (user) => user.id === officerId && user.isActive && user.role === 'FIELD_OFFICER',
    )
    if (!officer) {
      throw new ServiceError('Assigned field officers must be active field officer accounts.')
    }
  }
  return users
}

function inventoryValue(distribution: Distribution): number {
  return distribution.estimatedValueBdt
}

function budgetForCampaign(distributions: Distribution[]): { spentBdt: number; committedBdt: number } {
  let spentBdt = 0
  let committedBdt = 0
  distributions.forEach((distribution) => {
    const value = inventoryValue(distribution)
    if (distribution.status === 'COMPLETED') spentBdt += value
    else if (
      distribution.status === 'PENDING' ||
      distribution.status === 'CONFIRMED' ||
      distribution.status === 'REQUIRES_REVIEW'
    ) {
      committedBdt += value
    }
  })
  return { spentBdt, committedBdt }
}

function buildBudgetSummary(
  allocatedBdt: number,
  spentBdt: number,
  committedBdt: number,
): CampaignBudgetSummary {
  const remainingBdt = allocatedBdt - spentBdt - committedBdt
  return {
    allocatedBdt,
    spentBdt,
    committedBdt,
    remainingBdt,
    utilizationPercent: allocatedBdt > 0 ? Math.round((spentBdt / allocatedBdt) * 100) : 0,
    committedPercent: allocatedBdt > 0 ? Math.round((committedBdt / allocatedBdt) * 100) : 0,
    totalUtilizedPercent:
      allocatedBdt > 0 ? Math.round(((spentBdt + committedBdt) / allocatedBdt) * 100) : 0,
  }
}

function progressPercentFor(campaign: Campaign, approvedApplications: number): number {
  if (campaign.status === 'COMPLETED') return 100
  return Math.min(
    100,
    Math.round((approvedApplications / Math.max(1, campaign.targetBeneficiaries)) * 100),
  )
}

function auditTone(entry: AuditLog): ActivityTone {
  if (entry.action === 'CREATE') return 'success'
  if (entry.action === 'DELETE') return 'danger'
  if (entry.action === 'STATUS_CHANGE') {
    const summary = entry.summary.toLowerCase()
    if (summary.includes('cancel')) return 'danger'
    if (summary.includes('paused')) return 'warning'
    if (summary.includes('complet') || summary.includes('activ') || summary.includes('resum')) {
      return 'success'
    }
    return 'info'
  }
  return 'info'
}

function auditKind(entry: AuditLog): CampaignActivityEntry['kind'] {
  if (entry.action === 'CREATE') return 'create'
  if (entry.action === 'STATUS_CHANGE') return 'status'
  if (entry.summary.toLowerCase().includes('eligibility rules')) return 'eligibility'
  if (
    entry.summary.toLowerCase().includes('field officer') ||
    entry.summary.toLowerCase().includes('coordinator')
  ) {
    return 'assignment'
  }
  return 'update'
}

function auditToActivity(entry: AuditLog): CampaignActivityEntry {
  const roleLabel =
    entry.actorRole === 'SYSTEM' ? 'System' : ROLE_LABELS[entry.actorRole]
  return {
    id: `audit:${entry.id}`,
    kind: auditKind(entry),
    title: entry.summary,
    description: `${AUDIT_ACTION_LABELS[entry.action]} · ${roleLabel}`,
    timestamp: entry.createdAt,
    actorName: entry.actorName,
    tone: auditTone(entry),
  }
}

async function notifyCampaignTeam(
  campaign: Campaign,
  actor: Actor,
  title: string,
  message: string,
  type: Notification['severity'],
): Promise<void> {
  const recipientIds = new Set<UUID>([campaign.coordinatorId, ...campaign.assignedOfficerIds])
  recipientIds.delete(actor.id)
  if (recipientIds.size === 0) return
  const users = await repositories.users.findAll()
  const activeStaff = new Set(
    users.filter((user) => user.isActive && user.role !== 'BENEFICIARY').map((user) => user.id),
  )
  for (const userId of recipientIds) {
    if (!activeStaff.has(userId)) continue
    await dispatchNotification({
      userId,
      category: 'CAMPAIGN_ANNOUNCEMENT',
      title,
      message,
      severity: type,
      href: `/campaigns/${campaign.id}`,
      related: {
        type: 'CAMPAIGN',
        id: campaign.id,
        label: campaign.code,
        href: `/campaigns/${campaign.id}`,
      },
      source: 'campaign:announcement',
    })
  }
}

function statusChangeAuditSummary(
  existing: Campaign,
  next: CampaignStatus,
  reason?: string,
): string {
  const title = `"${existing.title}" (${existing.code})`
  if (next === 'CANCELLED') {
    return `Cancelled campaign ${title}${reason ? ` — ${reason.trim()}` : ''}`
  }
  if (next === 'ACTIVE') {
    return existing.status === 'PAUSED'
      ? `Resumed campaign ${title}`
      : `Activated campaign ${title}`
  }
  if (next === 'PAUSED') return `Paused campaign ${title}`
  if (next === 'COMPLETED') return `Marked campaign ${title} as completed`
  return `Moved campaign ${title} to ${CAMPAIGN_STATUS_META[next].label.toLowerCase()}`
}

/* -------------------------------------------------------------------------- */
/*                                   Service                                  */
/* -------------------------------------------------------------------------- */

export const campaignService = {
  async list(query: CampaignQuery, actor: Actor): Promise<PaginatedResult<Campaign>> {
    requirePermission(actor, 'campaigns.view', 'view campaigns')
    const scopedQuery: CampaignQuery =
      actor.role === 'FIELD_OFFICER' ? { ...query, assignedOfficerId: actor.id } : query
    return repositories.campaigns.findMany(scopedQuery)
  },

  async listAll(actor: Actor): Promise<Campaign[]> {
    requirePermission(actor, 'campaigns.view', 'view campaigns')
    const campaigns = await repositories.campaigns.findAll()
    return actor.role === 'FIELD_OFFICER'
      ? campaigns.filter((campaign) => isOfficerAssignedToCampaign(campaign, actor.id))
      : campaigns
  },

  async getById(id: UUID, actor: Actor): Promise<Campaign | null> {
    requirePermission(actor, 'campaigns.view', 'view campaigns')
    const campaign = await repositories.campaigns.findById(id)
    if (campaign) assertCampaignAccess(actor, campaign, 'view this campaign')
    return campaign
  },

  async getOverview(actor: Actor): Promise<CampaignOverviewData> {
    requirePermission(actor, 'campaigns.view', 'view campaigns')
    const [allCampaigns, beneficiaries, applications, distributions, inventory, users, recentAudit] =
      await Promise.all([
        repositories.campaigns.findAll(),
        repositories.beneficiaries.findAll(),
        repositories.applications.findAll(),
        repositories.distributions.findAll(),
        repositories.inventory.findAll(),
        repositories.users.findAll(),
        repositories.auditLogs.recent(200),
      ])

    const campaigns =
      actor.role === 'FIELD_OFFICER'
        ? allCampaigns.filter((campaign) => isOfficerAssignedToCampaign(campaign, actor.id))
        : allCampaigns
    const campaignIds = new Set(campaigns.map((campaign) => campaign.id))
    const inventoryById = new Map(inventory.map((item) => [item.id, item]))
    const userById = new Map(users.map((user) => [user.id, user]))
    const beneficiaryById = new Map(beneficiaries.map((beneficiary) => [beneficiary.id, beneficiary]))

    const scopedBeneficiaries = beneficiaries.filter((beneficiary) =>
      beneficiary.campaignIds.some((id) => campaignIds.has(id)),
    )
    const scopedApplications = applications.filter((application) =>
      campaignIds.has(application.campaignId),
    )
    const scopedDistributions = distributions.filter((distribution) =>
      campaignIds.has(distribution.campaignId),
    )

    const statusCounts = new Map<CampaignStatus, number>()
    campaigns.forEach((campaign) => {
      statusCounts.set(campaign.status, (statusCounts.get(campaign.status) ?? 0) + 1)
    })

    let totalBudgetBdt = 0
    let totalSpentBdt = 0
    let totalCommittedBdt = 0
    let targetHouseholds = 0

    const rows: CampaignOverviewRow[] = campaigns.map((campaign) => {
      const campaignBeneficiaries = scopedBeneficiaries.filter((beneficiary) =>
        beneficiary.campaignIds.includes(campaign.id),
      )
      const campaignApplications = scopedApplications.filter(
        (application) => application.campaignId === campaign.id,
      )
      const approvedApplications = campaignApplications.filter((application) =>
        isApplicationApproved(application.status),
      ).length
      const campaignDistributions = scopedDistributions.filter(
        (distribution) => distribution.campaignId === campaign.id,
      )
      const deliveredDistributions = campaignDistributions.filter(
        (distribution) => distribution.status === 'COMPLETED',
      )
      const deliveredHouseholds = new Set(
        deliveredDistributions.map((distribution) => distribution.beneficiaryId),
      ).size
      const { spentBdt, committedBdt } = budgetForCampaign(campaignDistributions)

      totalBudgetBdt += campaign.budgetBdt
      totalSpentBdt += spentBdt
      totalCommittedBdt += committedBdt
      targetHouseholds += campaign.targetBeneficiaries

      return {
        campaign,
        coordinatorName: userById.get(campaign.coordinatorId)?.name ?? 'Unassigned',
        registeredHouseholds: campaignBeneficiaries.length,
        approvedApplications,
        deliveredHouseholds,
        progressPercent: progressPercentFor(campaign, approvedApplications),
        budgetSpentBdt: spentBdt,
        budgetUtilizationPercent:
          campaign.budgetBdt > 0 ? Math.round((spentBdt / campaign.budgetBdt) * 100) : 0,
      }
    })

    const statusSlices: CampaignStatusSlice[] = CAMPAIGN_STATUSES.map((status) => ({
      status,
      count: statusCounts.get(status) ?? 0,
    }))

    const disasterMap = new Map<
      DisasterType,
      { campaigns: number; budgetBdt: number; targetHouseholds: number }
    >()
    campaigns.forEach((campaign) => {
      const current = disasterMap.get(campaign.disasterType) ?? {
        campaigns: 0,
        budgetBdt: 0,
        targetHouseholds: 0,
      }
      current.campaigns += 1
      current.budgetBdt += campaign.budgetBdt
      current.targetHouseholds += campaign.targetBeneficiaries
      disasterMap.set(campaign.disasterType, current)
    })
    const disasterBreakdown: CampaignOverviewDisasterRow[] = Array.from(disasterMap.entries())
      .map(([disasterType, entry]) => ({ disasterType, ...entry }))
      .sort((a, b) => b.campaigns - a.campaigns || b.budgetBdt - a.budgetBdt)

    const featured = [...rows]
      .filter(
        (row) => row.campaign.status === 'ACTIVE' || row.campaign.status === 'PAUSED',
      )
      .sort((a, b) => {
        const rank = (status: CampaignStatus) => (status === 'ACTIVE' ? 0 : 1)
        return (
          rank(a.campaign.status) - rank(b.campaign.status) ||
          (a.campaign.endDate < b.campaign.endDate ? -1 : a.campaign.endDate > b.campaign.endDate ? 1 : 0)
        )
      })
      .slice(0, 6)

    const recentActivity = recentAudit
      .filter(
        (entry) =>
          entry.entityType === 'Campaign' && entry.entityId !== null && campaignIds.has(entry.entityId),
      )
      .slice(0, 8)
      .map(auditToActivity)

    const deliveredHouseholds = new Set(
      scopedDistributions
        .filter((distribution) => distribution.status === 'COMPLETED')
        .map((distribution) => distribution.beneficiaryId),
    ).size

    return {
      totalCampaigns: campaigns.length,
      activeCampaigns: statusCounts.get('ACTIVE') ?? 0,
      pausedCampaigns: statusCounts.get('PAUSED') ?? 0,
      draftCampaigns: statusCounts.get('DRAFT') ?? 0,
      completedCampaigns: statusCounts.get('COMPLETED') ?? 0,
      cancelledCampaigns: statusCounts.get('CANCELLED') ?? 0,
      totalBudgetBdt,
      spentBdt: totalSpentBdt,
      committedBdt: totalCommittedBdt,
      remainingBdt: totalBudgetBdt - totalSpentBdt - totalCommittedBdt,
      budgetUtilizationPercent:
        totalBudgetBdt > 0 ? Math.round((totalSpentBdt / totalBudgetBdt) * 100) : 0,
      targetHouseholds,
      registeredHouseholds: scopedBeneficiaries.length,
      approvedApplications: scopedApplications.filter((application) =>
        isApplicationApproved(application.status),
      ).length,
      deliveredHouseholds,
      assignedOfficers: new Set(campaigns.flatMap((campaign) => campaign.assignedOfficerIds)).size,
      statusSlices,
      disasterBreakdown,
      featured,
      recentActivity,
    }
  },

  async getDetail(id: UUID, actor: Actor): Promise<CampaignDetailData> {
    requirePermission(actor, 'campaigns.view', 'view campaigns')

    const [
      campaign,
      allCampaigns,
      allUsers,
      allBeneficiaries,
      allApplications,
      allVerifications,
      allDistributions,
      allInventory,
      allFraudAlerts,
      campaignLogs,
    ] = await Promise.all([
      repositories.campaigns.findById(id),
      repositories.campaigns.findAll(),
      repositories.users.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.applications.findAll(),
      repositories.verifications.findAll(),
      repositories.distributions.findAll(),
      repositories.inventory.findAll(),
      repositories.fraudAlerts.findAll(),
      repositories.auditLogs.findMany({ page: 1, pageSize: 500, entityType: 'Campaign' }),
    ])

    if (!campaign) throw new ServiceError('This campaign no longer exists.')
    assertCampaignAccess(actor, campaign, 'view this campaign')

    const userById = new Map(allUsers.map((user) => [user.id, user]))
    const beneficiaryById = new Map(allBeneficiaries.map((beneficiary) => [beneficiary.id, beneficiary]))
    const inventoryById = new Map(allInventory.map((item) => [item.id, item]))

    const campaignBeneficiaries = allBeneficiaries
      .filter((beneficiary) => beneficiary.campaignIds.includes(campaign.id))
      .sort((a, b) => a.fullName.localeCompare(b.fullName))

    const campaignApplications = allApplications
      .filter((application) => application.campaignId === campaign.id)
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))

    const campaignDistributions = allDistributions
      .filter((distribution) => distribution.campaignId === campaign.id)
      .sort((a, b) => {
        const left = a.completedAt ?? a.distributionDate
        const right = b.completedAt ?? b.distributionDate
        return left < right ? 1 : left > right ? -1 : 0
      })

    const campaignApplicationIds = new Set(campaignApplications.map((application) => application.id))
    const campaignVerifications: Verification[] = allVerifications.filter((verification) =>
      campaignApplicationIds.has(verification.applicationId),
    )

    const applicationsByBeneficiary = new Map<UUID, Application[]>()
    campaignApplications.forEach((application) => {
      const list = applicationsByBeneficiary.get(application.beneficiaryId)
      if (list) list.push(application)
      else applicationsByBeneficiary.set(application.beneficiaryId, [application])
    })

    const alertsByBeneficiary = new Map<UUID, FraudAlert[]>()
    allFraudAlerts.forEach((alert) => {
      if (!alert.beneficiaryId) return
      const list = alertsByBeneficiary.get(alert.beneficiaryId)
      if (list) list.push(alert)
      else alertsByBeneficiary.set(alert.beneficiaryId, [alert])
    })

    const deliveredByBeneficiary = new Map<UUID, number>()
    campaignDistributions.forEach((distribution) => {
      if (distribution.status !== 'COMPLETED') return
      deliveredByBeneficiary.set(
        distribution.beneficiaryId,
        (deliveredByBeneficiary.get(distribution.beneficiaryId) ?? 0) + 1,
      )
    })

    const beneficiaryRows: CampaignBeneficiaryRow[] = campaignBeneficiaries.map((beneficiary) => {
      const applications = applicationsByBeneficiary.get(beneficiary.id) ?? []
      const latest = applications[0] ?? null
      const evaluation = evaluateBeneficiaryEligibility({
        beneficiary,
        applications,
        fraudAlerts: alertsByBeneficiary.get(beneficiary.id) ?? [],
        rules: campaign.eligibilityRules,
      })
      return {
        beneficiary,
        applicationId: latest?.id ?? null,
        applicationCode: latest?.code ?? null,
        applicationStatus: latest?.status ?? null,
        eligibilityStatus: evaluation.status,
        eligibilitySummary: evaluation.summary,
        deliveredPackages: deliveredByBeneficiary.get(beneficiary.id) ?? 0,
      }
    })

    const eligibilitySummary: CampaignEligibilitySummary = {
      total: beneficiaryRows.length,
      eligible: beneficiaryRows.filter((row) => row.eligibilityStatus === 'ELIGIBLE').length,
      pending: beneficiaryRows.filter((row) => row.eligibilityStatus === 'PENDING').length,
      notEligible: beneficiaryRows.filter((row) => row.eligibilityStatus === 'NOT_ELIGIBLE').length,
    }

    const applicationRows: CampaignApplicationRow[] = campaignApplications.map((application) => {
      const beneficiary = beneficiaryById.get(application.beneficiaryId)
      return {
        id: application.id,
        code: application.code,
        beneficiaryId: application.beneficiaryId,
        beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
        beneficiaryCode: beneficiary?.code ?? '—',
        householdSize: application.householdSize,
        status: application.status,
        submittedAt: application.submittedAt,
        reviewedAt: application.reviewedAt,
        decisionNotes: application.decisionNotes,
        reviewedByName: application.reviewedBy
          ? (userById.get(application.reviewedBy)?.name ?? null)
          : null,
      }
    })

    const distributionRows: CampaignDistributionRow[] = campaignDistributions.map((distribution) => {
      const beneficiary = beneficiaryById.get(distribution.beneficiaryId)
      return {
        id: distribution.id,
        code: distribution.code,
        beneficiaryId: distribution.beneficiaryId,
        beneficiaryName: beneficiary?.fullName ?? 'Unknown household',
        beneficiaryCode: beneficiary?.code ?? '—',
        packageCode: distribution.packageCode,
        packageName: distribution.packageName,
        itemCount: distribution.items.length,
        totalQuantity: distribution.totalQuantity,
        valueBdt: inventoryValue(distribution),
        status: distribution.status,
        scheduledAt: distribution.distributionDate,
        deliveredAt: distribution.completedAt,
        officerId: distribution.officerId,
        officerName: userById.get(distribution.officerId)?.name ?? distribution.officerName,
      }
    })

    const budgetSpend = budgetForCampaign(campaignDistributions)
    const budget = buildBudgetSummary(campaign.budgetBdt, budgetSpend.spentBdt, budgetSpend.committedBdt)

    const inventoryGroups = new Map<
      UUID,
      { item: InventoryItem; delivered: number; planned: number; households: Set<UUID> }
    >()
    campaignDistributions.forEach((distribution) => {
      if (distribution.status === 'CANCELLED') return
      distribution.items.forEach((line) => {
        const item = inventoryById.get(line.inventoryItemId)
        if (!item) return
        let entry = inventoryGroups.get(item.id)
        if (!entry) {
          entry = { item, delivered: 0, planned: 0, households: new Set<UUID>() }
          inventoryGroups.set(item.id, entry)
        }
        if (distribution.status === 'COMPLETED') entry.delivered += line.quantity
        else entry.planned += line.quantity
        entry.households.add(distribution.beneficiaryId)
      })
    })

    const inventoryRows: CampaignInventoryRow[] = Array.from(inventoryGroups.values())
      .map(({ item, delivered, planned, households }) => {
        const totalQuantity = delivered + planned
        return {
          inventoryItemId: item.id,
          sku: item.sku,
          name: item.name,
          category: item.category,
          unit: item.unit,
          deliveredQuantity: delivered,
          plannedQuantity: planned,
          totalQuantity,
          valueBdt: totalQuantity * item.unitCostBdt,
          householdCount: households.size,
          quantityOnHand: item.quantityOnHand,
          quantityReserved: item.quantityReserved,
          reorderLevel: item.reorderLevel,
          warehouse: item.warehouse,
          unitCostBdt: item.unitCostBdt,
        }
      })
      .sort((a, b) => b.valueBdt - a.valueBdt || a.name.localeCompare(b.name))

    const coordinator = userById.get(campaign.coordinatorId) ?? null
    const assignedOfficers = campaign.assignedOfficerIds
      .map((officerId) => userById.get(officerId))
      .filter((user): user is User => Boolean(user))

    const officerMap = new Map<UUID, User>()
    if (coordinator) officerMap.set(coordinator.id, coordinator)
    assignedOfficers.forEach((officer) => officerMap.set(officer.id, officer))

    const officerRows: CampaignOfficerRow[] = Array.from(officerMap.values())
      .map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        designation: user.designation,
        organization: user.organization,
        phone: user.phone,
        isCoordinator: user.id === campaign.coordinatorId,
        portfolioAssignments: allCampaigns.filter((item) =>
          isOfficerAssignedToCampaign(item, user.id),
        ).length,
        completedVerifications: campaignVerifications.filter(
          (verification) => verification.officerId === user.id && verification.status === 'VERIFIED',
        ).length,
        pendingVerifications: campaignVerifications.filter(
          (verification) =>
            verification.officerId === user.id &&
            (verification.status === 'SCHEDULED' || verification.status === 'IN_PROGRESS'),
        ).length,
        deliveredDistributions: campaignDistributions.filter(
          (distribution) => distribution.officerId === user.id && distribution.status === 'COMPLETED',
        ).length,
      }))
      .sort((a, b) => Number(b.isCoordinator) - Number(a.isCoordinator) || a.name.localeCompare(b.name))

    /* ------------------------------ Activity feed --------------------------- */
    const activity: CampaignActivityEntry[] = campaignLogs.items
      .filter(
        (entry) =>
          entry.entityId === campaign.id ||
          entry.summary.includes(campaign.code) ||
          entry.summary.includes(campaign.title),
      )
      .map(auditToActivity)

    campaignApplications.forEach((application) => {
      const beneficiary = beneficiaryById.get(application.beneficiaryId)
      const name = beneficiary?.fullName ?? 'Household'
      activity.push({
        id: `application:${application.id}:submitted`,
        kind: 'application',
        title: `Application ${application.code} submitted`,
        description: `${name} applied with a ${application.householdSize}-member household.`,
        timestamp: application.submittedAt,
        actorName: null,
        tone: 'info',
      })
      const decisionOutcomes = ['ELIGIBLE', 'INELIGIBLE', 'REJECTED', 'VERIFIED'] as const
      if (
        application.reviewedAt &&
        (decisionOutcomes as readonly string[]).includes(application.status)
      ) {
        const reviewer = application.reviewedBy
          ? (userById.get(application.reviewedBy)?.name ?? null)
          : null
        const decisionTitle = isApplicationApproved(application.status)
          ? 'approved as eligible'
          : application.status === 'VERIFIED'
            ? 'household verified'
            : isApplicationRejected(application.status)
              ? 'marked ineligible or rejected'
              : 'reviewed'
        const decisionTone: ActivityTone = isApplicationApproved(application.status)
          ? 'success'
          : application.status === 'VERIFIED'
            ? 'navy'
            : isApplicationRejected(application.status)
              ? 'danger'
              : 'info'
        activity.push({
          id: `application:${application.id}:decision`,
          kind: 'application',
          title: `Application ${application.code} ${decisionTitle}`,
          description: `${name} · decision recorded${reviewer ? ` by ${reviewer}` : ''}.`,
          timestamp: application.reviewedAt,
          actorName: reviewer,
          tone: decisionTone,
        })
      }
    })

    campaignDistributions
      .filter((distribution) => distribution.status === 'COMPLETED' && distribution.completedAt)
      .forEach((distribution) => {
        const beneficiary = beneficiaryById.get(distribution.beneficiaryId)
        const officerName = userById.get(distribution.officerId)?.name ?? distribution.officerName
        activity.push({
          id: `delivery:${distribution.id}`,
          kind: 'distribution',
          title: 'Relief package delivered',
          description: `${beneficiary?.fullName ?? 'Household'} received ${distribution.packageName} (${distribution.items.length} item line${distribution.items.length === 1 ? '' : 's'}) worth ${formatBdt(distribution.estimatedValueBdt)}.`,
          timestamp: distribution.completedAt as string,
          actorName: officerName,
          tone: 'success',
        })
      })

    campaignDistributions
      .filter((distribution) =>
        ['PENDING', 'CONFIRMED', 'REQUIRES_REVIEW'].includes(distribution.status),
      )
      .forEach((distribution) => {
        const beneficiary = beneficiaryById.get(distribution.beneficiaryId)
        const officerName = userById.get(distribution.officerId)?.name ?? distribution.officerName
        const title =
          distribution.status === 'REQUIRES_REVIEW'
            ? 'Distribution flagged for review'
            : distribution.status === 'CONFIRMED'
              ? 'Distribution confirmed and stock reserved'
              : 'Distribution pending confirmation'
        activity.push({
          id: `scheduled:${distribution.id}`,
          kind: 'distribution',
          title,
          description: `${beneficiary?.fullName ?? 'Household'} · ${distribution.packageName} (${distribution.items.length} item line${distribution.items.length === 1 ? '' : 's'}) for ${distribution.distributionDate.slice(0, 10)}.`,
          timestamp: distribution.distributionDate,
          actorName: officerName,
          tone: distribution.status === 'REQUIRES_REVIEW' ? 'warning' : 'info',
        })
      })

    activity.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0))
    const activityFeed = activity.slice(0, 60)

    const deliveredDistributions = campaignDistributions.filter(
      (distribution) => distribution.status === 'COMPLETED',
    )
    const deliveredHouseholds = new Set(
      deliveredDistributions.map((distribution) => distribution.beneficiaryId),
    ).size
    const pendingDistributions = campaignDistributions.filter(
      (distribution) =>
        distribution.status === 'PENDING' ||
        distribution.status === 'CONFIRMED' ||
        distribution.status === 'REQUIRES_REVIEW',
    ).length
    const approvedApplications = campaignApplications.filter((application) =>
      isApplicationApproved(application.status),
    ).length
    const pendingApplications = campaignApplications.filter((application) =>
      isApplicationPending(application.status),
    ).length
    const rejectedApplications = campaignApplications.filter((application) =>
      isApplicationRejected(application.status),
    ).length

    const stats: CampaignDetailStats = {
      targetHouseholds: campaign.targetBeneficiaries,
      registeredHouseholds: campaignBeneficiaries.length,
      verifiedHouseholds: campaignBeneficiaries.filter(
        (beneficiary) => beneficiary.status === 'VERIFIED',
      ).length,
      eligibleHouseholds: eligibilitySummary.eligible,
      pendingEligibility: eligibilitySummary.pending,
      approvedApplications,
      pendingApplications,
      rejectedApplications,
      deliveredHouseholds,
      deliveredPackages: deliveredDistributions.length,
      pendingDistributions,
      progressPercent: progressPercentFor(campaign, approvedApplications),
      coveragePercent: Math.min(
        100,
        Math.round((deliveredHouseholds / Math.max(1, campaign.targetBeneficiaries)) * 100),
      ),
      openFraudAlerts: allFraudAlerts.filter(
        (alert) => alert.campaignId === campaign.id && alert.status === 'OPEN',
      ).length,
      assignedOfficers: campaign.assignedOfficerIds.length,
      affectedWards: campaign.affectedWards.length,
      affectedVillages: campaign.affectedVillages.length,
      daysRemaining: Math.ceil((new Date(campaign.endDate).getTime() - Date.now()) / DAY),
    }

    return {
      campaign,
      coordinator,
      assignedOfficers,
      coordinatorName: coordinator?.name ?? 'Unassigned',
      beneficiaries: beneficiaryRows,
      applications: applicationRows,
      distributions: distributionRows,
      inventory: inventoryRows,
      officers: officerRows,
      activity: activityFeed,
      budget,
      stats,
      eligibilitySummary,
      canReceiveDistributions: campaignAcceptsDistributions(campaign.status),
    }
  },

  async create(values: CampaignFormValues, actor: Actor): Promise<Campaign> {
    requirePermission(actor, 'campaigns.manage', 'create campaigns')
    await validateStaffing(values.coordinatorId, values.assignedOfficerIds)
    const campaign = await repositories.campaigns.create(toCampaignDto(values, 'DRAFT'))
    await auditService.record(actor, {
      action: 'CREATE',
      entityType: 'Campaign',
      entityId: campaign.id,
      summary: `Created campaign "${campaign.title}" (${campaign.code})`,
    })
    return campaign
  },

  async update(id: UUID, values: CampaignFormValues, actor: Actor): Promise<Campaign> {
    requirePermission(actor, 'campaigns.manage', 'edit campaigns')
    const existing = await repositories.campaigns.findById(id)
    if (!existing) throw new ServiceError('This campaign no longer exists.')
    assertCampaignAccess(actor, existing, 'edit this campaign')
    assertEditable(existing)
    await validateStaffing(values.coordinatorId, values.assignedOfficerIds)
    const { status: _status, ...changes } = toCampaignDto(values, existing.status)
    const updated = await repositories.campaigns.update(id, changes)
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Campaign',
      entityId: updated.id,
      summary: `Updated campaign "${updated.title}" (${updated.code})`,
    })
    return updated
  },

  async changeStatus(
    id: UUID,
    status: CampaignStatus,
    actor: Actor,
    options?: { reason?: string },
  ): Promise<Campaign> {
    const isCancel = status === 'CANCELLED'
    requirePermission(
      actor,
      isCancel ? 'campaigns.cancel' : 'campaigns.changeStatus',
      isCancel ? 'cancel campaigns' : 'change campaign status',
    )
    const existing = await repositories.campaigns.findById(id)
    if (!existing) throw new ServiceError('This campaign no longer exists.')
    assertCampaignAccess(actor, existing, 'change the status of this campaign')
    if (existing.status === status) return existing

    if (!CAMPAIGN_STATUS_TRANSITIONS[existing.status].includes(status)) {
      if (isCampaignClosed(existing.status)) {
        throw new ServiceError(
          `This campaign is ${CAMPAIGN_STATUS_META[existing.status].label.toLowerCase()} and its record is locked for audit.`,
        )
      }
      throw new ServiceError(
        `A ${CAMPAIGN_STATUS_META[existing.status].label.toLowerCase()} campaign cannot be moved to ${CAMPAIGN_STATUS_META[status].label.toLowerCase()}.`,
      )
    }

    const reason = options?.reason?.trim()
    if (isCancel && (!reason || reason.length < 5)) {
      throw new ServiceError('Provide a reason of at least 5 characters to cancel this campaign.')
    }

    const patch: UpdateCampaignDto = { status }
    if (isCancel) {
      patch.cancelledAt = new Date().toISOString()
      patch.cancellationReason = reason ?? null
    }

    let cancelledDistributions = 0
    if (isCancel) {
      const cancelled = await distributionService.cancelOpenForCampaign(
        id,
        actor,
        reason ?? 'Campaign cancelled',
      )
      cancelledDistributions = cancelled.length
    }

    const updated = await repositories.campaigns.update(id, patch)
    const summary = `${statusChangeAuditSummary(existing, status, reason)}${
      cancelledDistributions > 0
        ? `; ${cancelledDistributions} pending distribution${cancelledDistributions === 1 ? '' : 's'} cancelled`
        : ''
    }`

    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'Campaign',
      entityId: updated.id,
      summary,
    })

    const title = `Campaign ${CAMPAIGN_STATUS_META[status].label.toLowerCase()}: ${updated.code}`
    if (status === 'CANCELLED') {
      await notifyCampaignTeam(
        updated,
        actor,
        title,
        `"${updated.title}" was cancelled by ${actor.name}. Reason: ${reason}`,
        'WARNING',
      )
    } else if (status === 'PAUSED') {
      await notifyCampaignTeam(
        updated,
        actor,
        title,
        `"${updated.title}" was paused by ${actor.name}. Field activities are on hold.`,
        'WARNING',
      )
    } else if (status === 'COMPLETED') {
      await notifyCampaignTeam(
        updated,
        actor,
        title,
        `"${updated.title}" was marked completed by ${actor.name}. New distributions are now blocked.`,
        'SUCCESS',
      )
    } else {
      await notifyCampaignTeam(
        updated,
        actor,
        title,
        `"${updated.title}" is now active. Review the distribution plan before dispatch.`,
        'INFO',
      )
    }

    return updated
  },

  async activate(id: UUID, actor: Actor): Promise<Campaign> {
    return this.changeStatus(id, 'ACTIVE', actor)
  },

  async pause(id: UUID, actor: Actor): Promise<Campaign> {
    return this.changeStatus(id, 'PAUSED', actor)
  },

  async complete(id: UUID, actor: Actor): Promise<Campaign> {
    return this.changeStatus(id, 'COMPLETED', actor)
  },

  async cancel(id: UUID, reason: string, actor: Actor): Promise<Campaign> {
    return this.changeStatus(id, 'CANCELLED', actor, { reason })
  },

  async assignOfficers(
    id: UUID,
    input: { coordinatorId: UUID; assignedOfficerIds: UUID[] },
    actor: Actor,
  ): Promise<Campaign> {
    requirePermission(actor, 'campaigns.manage', 'assign campaign officers')
    const existing = await repositories.campaigns.findById(id)
    if (!existing) throw new ServiceError('This campaign no longer exists.')
    assertCampaignAccess(actor, existing, 'assign officers to this campaign')
    assertEditable(existing)

    const users = await validateStaffing(input.coordinatorId, input.assignedOfficerIds)
    const coordinator = users.find((user) => user.id === input.coordinatorId)
    const assignedOfficerIds = Array.from(new Set(input.assignedOfficerIds))
    const updated = await repositories.campaigns.update(id, {
      coordinatorId: input.coordinatorId,
      assignedOfficerIds,
    })

    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Campaign',
      entityId: updated.id,
      summary: `Updated campaign staffing for "${updated.title}" — coordinator ${coordinator?.name ?? 'Unassigned'}; ${assignedOfficerIds.length} field officer${assignedOfficerIds.length === 1 ? '' : 's'} assigned`,
    })
    return updated
  },

  async updateEligibilityRules(
    id: UUID,
    rules: EligibilityRulesFormValues,
    actor: Actor,
  ): Promise<Campaign> {
    requirePermission(actor, 'campaigns.manage', 'configure campaign eligibility rules')
    const existing = await repositories.campaigns.findById(id)
    if (!existing) throw new ServiceError('This campaign no longer exists.')
    assertCampaignAccess(actor, existing, 'configure this campaign')
    assertEditable(existing)

    const normalized = validateEligibilityRules({
      ...DEFAULT_CAMPAIGN_ELIGIBILITY_RULES,
      ...rules,
    })
    const updated = await repositories.campaigns.update(id, { eligibilityRules: normalized })

    const flags = [
      normalized.requireVerifiedHousehold ? 'verification required' : 'verification optional',
      normalized.requireApprovedApplication ? 'approved application required' : 'application optional',
      normalized.excludeOpenFraudAlerts ? 'fraud alerts block eligibility' : 'fraud alerts do not block',
      normalized.requireAffectedArea ? 'affected-area residence required' : 'affected-area check optional',
      normalized.requireVerifiedApplication ? 'verified application required' : 'application verification optional',
      normalized.requireRequiredDocuments ? 'required documents enforced' : 'documents optional',
      normalized.requireNoConfirmedDuplicate ? 'confirmed duplicates restricted' : 'duplicates do not restrict',
    ].join(', ')
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Campaign',
      entityId: updated.id,
      summary: `Updated eligibility rules for "${updated.title}" — income ceiling ${formatBdt(normalized.maxMonthlyIncomeBdt)}, household size ${normalized.minHouseholdSize}–${normalized.maxHouseholdSize} (${flags})`,
    })
    return updated
  },

  /**
   * Shared guard for the distribution layer: completed and cancelled campaigns
   * preserve their historical record and cannot receive new dispatches.
   */
  async assertCampaignAcceptsDistributions(id: UUID, actor: Actor): Promise<Campaign> {
    requirePermission(actor, 'campaigns.view', 'view campaigns')
    const campaign = await repositories.campaigns.findById(id)
    if (!campaign) throw new ServiceError('This campaign no longer exists.')
    assertCampaignAccess(actor, campaign, 'access this campaign')
    if (!campaignAcceptsDistributions(campaign.status)) {
      throw new ServiceError(
        `"${campaign.title}" is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()}. Completed and cancelled campaigns cannot receive new distributions.`,
      )
    }
    return campaign
  },
}
