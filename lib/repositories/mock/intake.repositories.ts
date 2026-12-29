import type {
  Application,
  ApplicationQuery,
  BeneficiaryDocument,
  CreateApplicationDto,
  CreateDocumentDto,
  DocumentQuery,
  DuplicateReviewRecord,
  PaginatedResult,
  UpdateApplicationDto,
  UpdateDocumentDto,
  UUID,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import type {
  ApplicationRepository,
  DocumentRepository,
  DuplicateReviewRepository,
} from '../interfaces'
import { readTable, writeTable } from './database'
import { NotFoundError, compareValues, nextCode, normalize, paginate, simulateLatency } from './helpers'

export class MockApplicationRepository implements ApplicationRepository {
  async findAll(): Promise<Application[]> {
    await simulateLatency()
    return readTable<Application>('applications')
  }

  async findById(id: UUID): Promise<Application | null> {
    await simulateLatency()
    return readTable<Application>('applications').find((item) => item.id === id) ?? null
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<Application[]> {
    await simulateLatency()
    return readTable<Application>('applications')
      .filter((item) => item.beneficiaryId === beneficiaryId)
      .sort((a, b) => compareValues(a.submittedAt, b.submittedAt) * -1)
  }

  async findByCampaignId(campaignId: UUID): Promise<Application[]> {
    await simulateLatency()
    return readTable<Application>('applications').filter((item) => item.campaignId === campaignId)
  }

  async findMany(query: ApplicationQuery): Promise<PaginatedResult<Application>> {
    await simulateLatency()
    const search = normalize(query.search)
    let rows = [...readTable<Application>('applications')]

    if (search) {
      rows = rows.filter((application) =>
        [
          application.code,
          application.personal.fullName,
          application.personal.nid,
          application.personal.phone,
          application.personal.birthRegistrationNumber,
          application.disaster.disasterType,
        ]
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((application) => application.status === query.status)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      rows = rows.filter((application) => application.campaignId === query.campaignId)
    }
    if (query.disasterType && query.disasterType !== 'ALL') {
      rows = rows.filter((application) => application.disaster.disasterType === query.disasterType)
    }
    if (query.assignedCampaignIds) {
      const scope = new Set(query.assignedCampaignIds)
      rows = rows.filter((application) => scope.has(application.campaignId))
    }

    const sortBy = query.sortBy ?? 'submittedAt'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows.sort((a, b) => {
      const left = sortBy === 'status' ? a.status : sortBy === 'code' ? a.code : a[sortBy]
      const right = sortBy === 'status' ? b.status : sortBy === 'code' ? b.code : b[sortBy]
      return compareValues(left, right) * direction
    })

    return paginate(rows, query.page, query.pageSize)
  }

  async create(data: CreateApplicationDto): Promise<Application> {
    await simulateLatency()
    const rows = readTable<Application>('applications')
    const now = new Date().toISOString()
    const application: Application = {
      ...data,
      id: generateId(),
      code: nextCode(rows, 'APP'),
      createdAt: now,
      updatedAt: now,
    }
    writeTable('applications', [application, ...rows])
    return application
  }

  async update(id: UUID, data: UpdateApplicationDto): Promise<Application> {
    await simulateLatency()
    const rows = readTable<Application>('applications')
    const existing = rows.find((application) => application.id === id)
    if (!existing) throw new NotFoundError('Application', id)
    const updated: Application = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    }
    writeTable(
      'applications',
      rows.map((application) => (application.id === id ? updated : application)),
    )
    return updated
  }

  async delete(id: UUID): Promise<boolean> {
    await simulateLatency()
    const rows = readTable<Application>('applications')
    const next = rows.filter((application) => application.id !== id)
    if (next.length === rows.length) return false
    writeTable('applications', next)
    return true
  }
}

export class MockDocumentRepository implements DocumentRepository {
  async findAll(): Promise<BeneficiaryDocument[]> {
    await simulateLatency()
    return readTable<BeneficiaryDocument>('documents')
  }

  async findById(id: UUID): Promise<BeneficiaryDocument | null> {
    await simulateLatency()
    return readTable<BeneficiaryDocument>('documents').find((item) => item.id === id) ?? null
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<BeneficiaryDocument[]> {
    await simulateLatency()
    return readTable<BeneficiaryDocument>('documents')
      .filter((item) => item.beneficiaryId === beneficiaryId)
      .sort((a, b) => compareValues(a.uploadedAt, b.uploadedAt) * -1)
  }

  async findByApplicationId(applicationId: UUID): Promise<BeneficiaryDocument[]> {
    await simulateLatency()
    return readTable<BeneficiaryDocument>('documents')
      .filter((item) => item.applicationId === applicationId)
      .sort((a, b) => compareValues(a.uploadedAt, b.uploadedAt) * -1)
  }

  async findMany(query: DocumentQuery): Promise<PaginatedResult<BeneficiaryDocument>> {
    await simulateLatency()
    const search = normalize(query.search)
    let rows = [...readTable<BeneficiaryDocument>('documents')]

    if (search) {
      rows = rows.filter((document) =>
        [document.code, document.fileName, document.category, document.notes ?? '']
          .map(normalize)
          .some((value) => value.includes(search)),
      )
    }
    if (query.category && query.category !== 'ALL') {
      rows = rows.filter((document) => document.category === query.category)
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((document) => document.status === query.status)
    }
    if (query.beneficiaryId) {
      rows = rows.filter((document) => document.beneficiaryId === query.beneficiaryId)
    }
    if (query.applicationId) {
      rows = rows.filter((document) => document.applicationId === query.applicationId)
    }

    const sortBy = query.sortBy ?? 'uploadedAt'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows.sort((a, b) => compareValues(a[sortBy], b[sortBy]) * direction)

    return paginate(rows, query.page, query.pageSize)
  }

  async create(data: CreateDocumentDto): Promise<BeneficiaryDocument> {
    await simulateLatency()
    const rows = readTable<BeneficiaryDocument>('documents')
    const document: BeneficiaryDocument = {
      ...data,
      id: generateId(),
      code: nextCode(rows, 'DOC'),
      uploadedAt: new Date().toISOString(),
      reviewedAt: null,
      reviewedBy: null,
      reviewedByName: null,
    }
    writeTable('documents', [document, ...rows])
    return document
  }

  async createMany(data: CreateDocumentDto[]): Promise<BeneficiaryDocument[]> {
    await simulateLatency()
    const existing = readTable<BeneficiaryDocument>('documents')
    const created: BeneficiaryDocument[] = []
    const now = new Date().toISOString()
    let sequence = existing.length
    data.forEach((item) => {
      sequence += 1
      const document: BeneficiaryDocument = {
        ...item,
        id: generateId(),
        code: nextCode(existing.slice(0, sequence), 'DOC'),
        uploadedAt: now,
        reviewedAt: null,
        reviewedBy: null,
        reviewedByName: null,
      }
      created.push(document)
    })
    writeTable('documents', [...created, ...existing])
    return created
  }

  async update(id: UUID, data: UpdateDocumentDto): Promise<BeneficiaryDocument> {
    await simulateLatency()
    const rows = readTable<BeneficiaryDocument>('documents')
    const existing = rows.find((document) => document.id === id)
    if (!existing) throw new NotFoundError('Document', id)
    const updated: BeneficiaryDocument = { ...existing, ...data }
    writeTable(
      'documents',
      rows.map((document) => (document.id === id ? updated : document)),
    )
    return updated
  }

  async delete(id: UUID): Promise<boolean> {
    await simulateLatency()
    const rows = readTable<BeneficiaryDocument>('documents')
    const next = rows.filter((document) => document.id !== id)
    if (next.length === rows.length) return false
    writeTable('documents', next)
    return true
  }
}

export class MockDuplicateReviewRepository implements DuplicateReviewRepository {
  async findAll(): Promise<DuplicateReviewRecord[]> {
    await simulateLatency()
    return readTable<DuplicateReviewRecord>('duplicateReviews')
  }

  async findByApplication(applicationId: UUID): Promise<DuplicateReviewRecord[]> {
    await simulateLatency()
    return readTable<DuplicateReviewRecord>('duplicateReviews').filter(
      (record) => record.applicationId === applicationId,
    )
  }

  async upsert(
    data: Omit<DuplicateReviewRecord, 'id' | 'createdAt'>,
  ): Promise<DuplicateReviewRecord> {
    await simulateLatency()
    const rows = readTable<DuplicateReviewRecord>('duplicateReviews')
    const existing = rows.find(
      (record) =>
        record.applicationId === data.applicationId && record.matchKey === data.matchKey,
    )
    const record: DuplicateReviewRecord = existing
      ? { ...existing, ...data }
      : { ...data, id: generateId(), createdAt: new Date().toISOString() }
    writeTable(
      'duplicateReviews',
      existing
        ? rows.map((row) => (row.id === existing.id ? record : row))
        : [record, ...rows],
    )
    return record
  }

  async deleteByApplication(applicationId: UUID): Promise<void> {
    await simulateLatency()
    const rows = readTable<DuplicateReviewRecord>('duplicateReviews')
    writeTable(
      'duplicateReviews',
      rows.filter((record) => record.applicationId !== applicationId),
    )
  }
}
