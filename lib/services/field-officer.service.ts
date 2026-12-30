import { getDistricts, getUpazilas } from '@/lib/constants/locations'
import { repositories } from '@/lib/repositories'
import {
  WORK_STATUSES,
  type AuditChange,
  type Campaign,
  type FieldOfficerCampaign,
  type FieldOfficerDistributionStats,
  type FieldOfficerListResult,
  type FieldOfficerQuery,
  type FieldOfficerRow,
  type FieldOfficerSummary,
  type FieldOfficerUpdateInput,
  type FieldOfficerVerificationStats,
  type User,
  type UUID,
  type WorkStatus,
} from '@/lib/types'
import { auditService, type Actor } from './audit.service'
import { requirePermission } from './authorization'
import { ServiceError } from './errors'

function normalize(value: string | null | undefined): string {
  return (value ?? '').trim()
}

function effectiveWorkStatus(user: User): WorkStatus {
  if (!user.isActive) return 'INACTIVE'
  return user.workStatus ?? 'ACTIVE'
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b)
}

function paginateRows<T>(rows: T[], page: number, pageSize: number) {
  const safePageSize = Math.max(1, pageSize)
  const totalPages = Math.max(1, Math.ceil(rows.length / safePageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * safePageSize
  return {
    items: rows.slice(start, start + safePageSize),
    total: rows.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
  }
}

interface OfficerSourceData {
  campaigns: Campaign[]
  verificationCases: Awaited<ReturnType<typeof repositories.verificationCases.findAll>>
  distributions: Awaited<ReturnType<typeof repositories.distributions.findAll>>
}

function buildVerificationStats(
  data: OfficerSourceData,
  officerId: UUID,
): FieldOfficerVerificationStats {
  const cases = data.verificationCases.filter((entry) => entry.assignedOfficerId === officerId)
  const approved = cases.filter((entry) => entry.status === 'VERIFIED').length
  const rejected = cases.filter((entry) => entry.status === 'REJECTED').length
  const investigation = cases.filter((entry) => entry.status === 'REQUIRES_INVESTIGATION').length
  const pending = cases.filter(
    (entry) => entry.status === 'PENDING' || entry.status === 'IN_PROGRESS',
  ).length
  const completed = approved + rejected
  return {
    assigned: cases.length,
    completed,
    approved,
    rejected,
    investigation,
    pending,
    completionRate: cases.length > 0 ? Math.round((completed / cases.length) * 100) : 0,
  }
}

function buildDistributionStats(
  data: OfficerSourceData,
  officerId: UUID,
): FieldOfficerDistributionStats {
  const rows = data.distributions.filter((entry) => entry.officerId === officerId)
  const completed = rows.filter((entry) => entry.status === 'COMPLETED')
  return {
    total: rows.length,
    completed: completed.length,
    pending: rows.filter((entry) => entry.status === 'PENDING' || entry.status === 'CONFIRMED').length,
    cancelled: rows.filter((entry) => entry.status === 'CANCELLED').length,
    households: new Set(completed.map((entry) => entry.beneficiaryId)).size,
    valueBdt: completed.reduce((sum, entry) => sum + entry.estimatedValueBdt, 0),
  }
}

function buildOfficerCampaigns(data: OfficerSourceData, officerId: UUID): FieldOfficerCampaign[] {
  return data.campaigns
    .filter(
      (campaign) =>
        campaign.coordinatorId === officerId || campaign.assignedOfficerIds.includes(officerId),
    )
    .map((campaign) => ({
      id: campaign.id,
      code: campaign.code,
      title: campaign.title,
      status: campaign.status,
      isCoordinator: campaign.coordinatorId === officerId,
    }))
}

function buildRow(user: User, data: OfficerSourceData): FieldOfficerRow {
  return {
    id: user.id,
    officerCode: user.officerCode ?? '—',
    name: user.name,
    email: user.email,
    phone: user.phone,
    designation: user.designation,
    organization: user.organization,
    division: user.assignedDivision ?? null,
    district: user.assignedDistrict ?? null,
    upazila: user.assignedUpazila ?? null,
    workStatus: effectiveWorkStatus(user),
    isActive: user.isActive,
    campaigns: buildOfficerCampaigns(data, user.id),
    verification: buildVerificationStats(data, user.id),
    distribution: buildDistributionStats(data, user.id),
  }
}

function summarize(rows: FieldOfficerRow[]): FieldOfficerSummary {
  const campaignIds = new Set<UUID>()
  rows.forEach((row) => row.campaigns.forEach((campaign) => campaignIds.add(campaign.id)))
  return {
    total: rows.length,
    active: rows.filter((row) => row.workStatus === 'ACTIVE').length,
    onLeave: rows.filter((row) => row.workStatus === 'ON_LEAVE').length,
    inactive: rows.filter((row) => row.workStatus === 'INACTIVE').length,
    campaignsCovered: campaignIds.size,
    verificationsCompleted: rows.reduce((sum, row) => sum + row.verification.completed, 0),
    distributionsCompleted: rows.reduce((sum, row) => sum + row.distribution.completed, 0),
    distributionValueBdt: rows.reduce((sum, row) => sum + row.distribution.valueBdt, 0),
  }
}

async function loadOfficerData(): Promise<{ officers: User[]; data: OfficerSourceData }> {
  const [users, campaigns, verificationCases, distributions] = await Promise.all([
    repositories.users.findAll(),
    repositories.campaigns.findAll(),
    repositories.verificationCases.findAll(),
    repositories.distributions.findAll(),
  ])
  return {
    officers: users.filter((user) => user.role === 'FIELD_OFFICER'),
    data: { campaigns, verificationCases, distributions },
  }
}

function change(field: string, before: unknown, after: unknown): AuditChange {
  const toText = (value: unknown): string | null => {
    if (value === null || value === undefined) return null
    if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : 'None'
    const text = String(value)
    return text.length > 0 ? text : null
  }
  return { field, before: toText(before), after: toText(after) }
}

function formatCoverage(division: string | null, district: string | null, upazila: string | null) {
  const parts = [division, district, upazila].filter(Boolean)
  return parts.length > 0 ? parts.join(' / ') : null
}

export const fieldOfficerService = {
  async listFieldOfficers(query: FieldOfficerQuery, actor: Actor): Promise<FieldOfficerListResult> {
    requirePermission(actor, 'fieldOfficers.view', 'view field officers')
    const { officers, data } = await loadOfficerData()
    const allRows = officers.map((officer) => buildRow(officer, data))
    const summary = summarize(allRows)
    const search = query.search?.trim().toLowerCase() ?? ''

    let rows = [...allRows]
    if (search) {
      rows = rows.filter((row) =>
        [row.officerCode, row.name, row.email, row.phone, row.designation, row.organization]
          .map((value) => value.toLowerCase())
          .some((value) => value.includes(search)),
      )
    }
    if (query.division && query.division !== 'ALL') {
      rows = rows.filter((row) => row.division === query.division)
    }
    if (query.district && query.district !== 'ALL') {
      rows = rows.filter((row) => row.district === query.district)
    }
    if (query.workStatus && query.workStatus !== 'ALL') {
      rows = rows.filter((row) => row.workStatus === query.workStatus)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      rows = rows.filter((row) => row.campaigns.some((campaign) => campaign.id === query.campaignId))
    }

    const sortBy = query.sortBy ?? 'name'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows.sort((a, b) => {
      if (sortBy === 'officerCode') return compareText(a.officerCode, b.officerCode) * direction
      if (sortBy === 'campaigns') return (a.campaigns.length - b.campaigns.length) * direction
      if (sortBy === 'verifications') {
        return (a.verification.completed - b.verification.completed) * direction
      }
      if (sortBy === 'distributions') {
        return (a.distribution.completed - b.distribution.completed) * direction
      }
      return compareText(a.name, b.name) * direction
    })

    const divisions = Array.from(
      new Set(allRows.map((row) => row.division).filter((value): value is string => Boolean(value))),
    ).sort(compareText)
    const districts = Array.from(
      new Set(
        allRows
          .filter((row) => !query.division || query.division === 'ALL' || row.division === query.division)
          .map((row) => row.district)
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort(compareText)
    const campaigns = [...data.campaigns]
      .sort((a, b) => compareText(a.title, b.title))
      .map((campaign) => ({ id: campaign.id, code: campaign.code, title: campaign.title }))

    return {
      ...paginateRows(rows, query.page, query.pageSize),
      summary,
      divisions,
      districts,
      campaigns,
    }
  },

  async updateFieldOfficer(
    id: UUID,
    input: FieldOfficerUpdateInput,
    actor: Actor,
  ): Promise<User> {
    requirePermission(actor, 'fieldOfficers.manage', 'manage field officer assignments')
    const user = await repositories.users.findById(id)
    if (!user || user.role !== 'FIELD_OFFICER') {
      throw new ServiceError('That field officer record no longer exists.')
    }
    if (!(WORK_STATUSES as readonly string[]).includes(input.workStatus)) {
      throw new ServiceError('Select a valid work status.')
    }

    const division = normalize(input.assignedDivision)
    const district = normalize(input.assignedDistrict)
    const upazila = normalize(input.assignedUpazila)
    if (!division || !district || !upazila) {
      throw new ServiceError('Select the officer’s assigned division, district and upazila.')
    }
    if (!getUpazilas(division, district).some((entry) => entry.name === upazila)) {
      const validDistrict = getDistricts(division).some((entry) => entry.name === district)
      throw new ServiceError(
        validDistrict
          ? 'Select an upazila within the assigned district.'
          : 'Select a district within the assigned division.',
      )
    }

    const campaigns = await repositories.campaigns.findAll()
    const campaignById = new Map(campaigns.map((campaign) => [campaign.id, campaign]))
    const requestedIds = new Set(
      input.assignedCampaignIds.filter((campaignId) => campaignById.has(campaignId)),
    )
    const currentlyAssigned = campaigns.filter((campaign) =>
      campaign.assignedOfficerIds.includes(id),
    )
    const coordinated = campaigns.filter((campaign) => campaign.coordinatorId === id)
    const nextIds = new Set<UUID>([...requestedIds, ...coordinated.map((campaign) => campaign.id)])

    const beforeCampaignLabels = [...new Set([...currentlyAssigned, ...coordinated])]
      .map((campaign) => `${campaign.code} — ${campaign.title}`)
      .sort(compareText)
    const afterCampaignLabels = campaigns
      .filter((campaign) => nextIds.has(campaign.id))
      .map((campaign) => `${campaign.code} — ${campaign.title}`)
      .sort(compareText)

    const updated = await repositories.users.update(id, {
      assignedDivision: division,
      assignedDistrict: district,
      assignedUpazila: upazila,
      workStatus: input.workStatus as WorkStatus,
      updatedAt: new Date().toISOString(),
    })

    for (const campaign of campaigns) {
      const has = campaign.assignedOfficerIds.includes(id)
      const shouldHave = nextIds.has(campaign.id)
      if (has === shouldHave) continue
      const nextOfficerIds = shouldHave
        ? [...campaign.assignedOfficerIds, id]
        : campaign.assignedOfficerIds.filter((officerId) => officerId !== id)
      await repositories.campaigns.update(campaign.id, { assignedOfficerIds: nextOfficerIds })
    }

    const changes: AuditChange[] = []
    const beforeCoverage = formatCoverage(
      user.assignedDivision ?? null,
      user.assignedDistrict ?? null,
      user.assignedUpazila ?? null,
    )
    const afterCoverage = formatCoverage(division, district, upazila)
    if (beforeCoverage !== afterCoverage) changes.push(change('assigned area', beforeCoverage, afterCoverage))
    const beforeStatus = effectiveWorkStatus(user)
    if (beforeStatus !== input.workStatus) {
      changes.push(change('work status', beforeStatus, input.workStatus))
    }
    if (beforeCampaignLabels.join('|') !== afterCampaignLabels.join('|')) {
      changes.push(change('assigned campaigns', beforeCampaignLabels, afterCampaignLabels))
    }

    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'FieldOfficer',
      entityId: updated.id,
      module: 'Field Officers',
      summary: `Updated field officer ${updated.name} (${updated.officerCode ?? 'no code'}) — coverage, work status and campaign assignments`,
      changes,
    })
    return updated
  },
}
