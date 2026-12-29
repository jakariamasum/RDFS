import type {
  Beneficiary,
  BeneficiaryQuery,
  BeneficiaryStatus,
  CreateBeneficiaryDto,
  PaginatedResult,
  UpdateBeneficiaryDto,
  UUID,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import type { BeneficiaryRepository } from '../interfaces'
import { readTable, writeTable } from './database'
import { NotFoundError, compareValues, nextCode, normalize, paginate, simulateLatency } from './helpers'

const COLLECTION = 'beneficiaries' as const

function load(): Beneficiary[] {
  return readTable<Beneficiary>(COLLECTION)
}

function save(rows: Beneficiary[]): void {
  writeTable(COLLECTION, rows)
}

export class MockBeneficiaryRepository implements BeneficiaryRepository {
  async findAll(): Promise<Beneficiary[]> {
    await simulateLatency()
    return load()
  }

  async findById(id: UUID): Promise<Beneficiary | null> {
    await simulateLatency()
    return load().find((beneficiary) => beneficiary.id === id) ?? null
  }

  async findByUserId(userId: UUID): Promise<Beneficiary | null> {
    await simulateLatency()
    return load().find((beneficiary) => beneficiary.userId === userId) ?? null
  }

  async findMany(query: BeneficiaryQuery): Promise<PaginatedResult<Beneficiary>> {
    await simulateLatency()
    const search = normalize(query.search)
    let rows = load()

    if (search) {
      rows = rows.filter((beneficiary) =>
        [
          beneficiary.fullName,
          beneficiary.fatherName,
          beneficiary.motherName,
          beneficiary.code,
          beneficiary.nid,
          beneficiary.birthRegistrationNumber,
          beneficiary.phone,
          beneficiary.location.district,
          beneficiary.location.upazila,
          beneficiary.location.union,
          beneficiary.location.village,
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((beneficiary) => beneficiary.status === query.status)
    }
    if (query.riskLevel && query.riskLevel !== 'ALL') {
      rows = rows.filter((beneficiary) => beneficiary.riskLevel === query.riskLevel)
    }
    if (query.division && query.division !== 'ALL') {
      rows = rows.filter((beneficiary) => beneficiary.location.division === query.division)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      rows = rows.filter((beneficiary) => beneficiary.campaignIds.includes(query.campaignId as string))
    }
    if (query.disasterType && query.disasterType !== 'ALL') {
      rows = rows.filter((beneficiary) => beneficiary.disasterType === query.disasterType)
    }
    if (query.housingCondition && query.housingCondition !== 'ALL') {
      rows = rows.filter((beneficiary) => beneficiary.housingCondition === query.housingCondition)
    }
    if (query.damageCategory && query.damageCategory !== 'ALL') {
      rows = rows.filter((beneficiary) => beneficiary.damageCategory === query.damageCategory)
    }
    if (query.campaignIds !== undefined || query.verifiedBy !== undefined) {
      rows = rows.filter((beneficiary) => {
        const inAssignedCampaign =
          query.campaignIds?.some((id) => beneficiary.campaignIds.includes(id)) ?? false
        const verifiedByOfficer = query.verifiedBy
          ? beneficiary.verifiedBy === query.verifiedBy
          : false
        return inAssignedCampaign || verifiedByOfficer
      })
    }

    const sortBy = query.sortBy ?? 'registeredAt'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows = [...rows].sort((a, b) => {
      const left = sortBy === 'fullName' ? a.fullName : a[sortBy]
      const right = sortBy === 'fullName' ? b.fullName : b[sortBy]
      return compareValues(left, right) * direction
    })

    return paginate(rows, query.page, query.pageSize)
  }

  async create(data: CreateBeneficiaryDto): Promise<Beneficiary> {
    await simulateLatency()
    const rows = load()
    const { campaignIds = [], ...fields } = data
    const beneficiary: Beneficiary = {
      ...fields,
      id: generateId(),
      code: nextCode(rows, 'BEN'),
      userId: null,
      status: 'PENDING',
      riskLevel: 'LOW',
      registeredAt: new Date().toISOString(),
      verifiedAt: null,
      verifiedBy: null,
      campaignIds,
    }
    save([beneficiary, ...rows])
    return beneficiary
  }

  async update(id: UUID, data: UpdateBeneficiaryDto): Promise<Beneficiary> {
    await simulateLatency()
    const rows = load()
    const existing = rows.find((beneficiary) => beneficiary.id === id)
    if (!existing) throw new NotFoundError('Beneficiary', id)
    const updated: Beneficiary = { ...existing, ...data }
    save(rows.map((beneficiary) => (beneficiary.id === id ? updated : beneficiary)))
    return updated
  }

  async updateStatus(
    id: UUID,
    status: BeneficiaryStatus,
    meta: { actorId: UUID; note?: string },
  ): Promise<Beneficiary> {
    await simulateLatency()
    const rows = load()
    const existing = rows.find((beneficiary) => beneficiary.id === id)
    if (!existing) throw new NotFoundError('Beneficiary', id)
    const now = new Date().toISOString()
    const note = meta.note?.trim()
    const updated: Beneficiary = {
      ...existing,
      status,
      verifiedAt: status === 'VERIFIED' ? (existing.verifiedAt ?? now) : existing.verifiedAt,
      verifiedBy: status === 'VERIFIED' ? (existing.verifiedBy ?? meta.actorId) : existing.verifiedBy,
      notes: note ? `${existing.notes ? `${existing.notes}\n` : ''}${note}` : existing.notes,
    }
    save(rows.map((beneficiary) => (beneficiary.id === id ? updated : beneficiary)))
    return updated
  }

  async delete(id: UUID): Promise<boolean> {
    await simulateLatency()
    const rows = load()
    const next = rows.filter((beneficiary) => beneficiary.id !== id)
    if (next.length === rows.length) return false
    save(next)
    return true
  }
}
