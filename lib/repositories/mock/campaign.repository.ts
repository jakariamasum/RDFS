import { isOfficerAssignedToCampaign } from '@/lib/constants/campaigns'
import type {
  Campaign,
  CampaignQuery,
  CampaignStatus,
  CreateCampaignDto,
  PaginatedResult,
  UpdateCampaignDto,
  UUID,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import type { CampaignRepository } from '../interfaces'
import { readTable, writeTable } from './database'
import { NotFoundError, compareValues, nextCode, normalize, paginate, simulateLatency } from './helpers'

const COLLECTION = 'campaigns' as const

const STATUS_RANK: Record<CampaignStatus, number> = {
  ACTIVE: 0,
  PAUSED: 1,
  DRAFT: 2,
  COMPLETED: 3,
  CANCELLED: 4,
}

function load(): Campaign[] {
  return readTable<Campaign>(COLLECTION)
}

function save(rows: Campaign[]): void {
  writeTable(COLLECTION, rows)
}

function sortValue(campaign: Campaign, sortBy: NonNullable<CampaignQuery['sortBy']>): string | number {
  if (sortBy === 'status') return STATUS_RANK[campaign.status]
  return campaign[sortBy]
}

export class MockCampaignRepository implements CampaignRepository {
  async findAll(): Promise<Campaign[]> {
    await simulateLatency()
    return load()
  }

  async findById(id: UUID): Promise<Campaign | null> {
    await simulateLatency()
    return load().find((campaign) => campaign.id === id) ?? null
  }

  async findMany(query: CampaignQuery): Promise<PaginatedResult<Campaign>> {
    await simulateLatency()
    const search = normalize(query.search)
    let rows = load()

    if (search) {
      rows = rows.filter((campaign) =>
        [
          campaign.title,
          campaign.code,
          campaign.description,
          campaign.location.district,
          campaign.location.upazila,
          campaign.location.union,
          ...campaign.affectedWards,
          ...campaign.affectedVillages,
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((campaign) => campaign.status === query.status)
    }
    if (query.disasterType && query.disasterType !== 'ALL') {
      rows = rows.filter((campaign) => campaign.disasterType === query.disasterType)
    }
    if (query.category && query.category !== 'ALL') {
      rows = rows.filter((campaign) => campaign.category === query.category)
    }
    if (query.priority && query.priority !== 'ALL') {
      rows = rows.filter((campaign) => campaign.priority === query.priority)
    }
    if (query.division && query.division !== 'ALL') {
      rows = rows.filter((campaign) => campaign.location.division === query.division)
    }
    if (query.coordinatorId) {
      rows = rows.filter((campaign) => campaign.coordinatorId === query.coordinatorId)
    }
    if (query.assignedOfficerId) {
      const officerId = query.assignedOfficerId
      rows = rows.filter((campaign) => isOfficerAssignedToCampaign(campaign, officerId))
    }

    const sortBy = query.sortBy ?? 'startDate'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows = [...rows].sort((a, b) => compareValues(sortValue(a, sortBy), sortValue(b, sortBy)) * direction)

    return paginate(rows, query.page, query.pageSize)
  }

  async create(data: CreateCampaignDto): Promise<Campaign> {
    await simulateLatency()
    const rows = load()
    const now = new Date().toISOString()
    const campaign: Campaign = {
      ...data,
      id: generateId(),
      code: nextCode(rows, 'RD'),
      createdAt: now,
      updatedAt: now,
    }
    save([campaign, ...rows])
    return campaign
  }

  async update(id: UUID, data: UpdateCampaignDto): Promise<Campaign> {
    await simulateLatency()
    const rows = load()
    const existing = rows.find((campaign) => campaign.id === id)
    if (!existing) throw new NotFoundError('Campaign', id)
    const updated: Campaign = { ...existing, ...data, updatedAt: new Date().toISOString() }
    save(rows.map((campaign) => (campaign.id === id ? updated : campaign)))
    return updated
  }

  async delete(id: UUID): Promise<boolean> {
    await simulateLatency()
    const rows = load()
    const next = rows.filter((campaign) => campaign.id !== id)
    if (next.length === rows.length) return false
    save(next)
    return true
  }
}
