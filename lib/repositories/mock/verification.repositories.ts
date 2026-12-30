import type { EligibilityAssessment, UUID, VerificationCase } from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import type {
  EligibilityAssessmentRepository,
  VerificationCaseRepository,
} from '../interfaces'
import { readTable, writeTable } from './database'
import { compareValues, nextCode, simulateLatency } from './helpers'

export class MockVerificationCaseRepository implements VerificationCaseRepository {
  async findAll(): Promise<VerificationCase[]> {
    await simulateLatency()
    return readTable<VerificationCase>('verificationCases')
  }

  async findById(id: UUID): Promise<VerificationCase | null> {
    await simulateLatency()
    return readTable<VerificationCase>('verificationCases').find((item) => item.id === id) ?? null
  }

  async findByApplicationId(applicationId: UUID): Promise<VerificationCase | null> {
    await simulateLatency()
    return (
      readTable<VerificationCase>('verificationCases').find(
        (item) => item.applicationId === applicationId,
      ) ?? null
    )
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<VerificationCase[]> {
    await simulateLatency()
    return readTable<VerificationCase>('verificationCases')
      .filter((item) => item.beneficiaryId === beneficiaryId)
      .sort((a, b) => compareValues(a.createdAt, b.createdAt) * -1)
  }

  async findByCampaignId(campaignId: UUID): Promise<VerificationCase[]> {
    await simulateLatency()
    return readTable<VerificationCase>('verificationCases').filter(
      (item) => item.campaignId === campaignId,
    )
  }

  async create(
    data: Omit<VerificationCase, 'id' | 'code' | 'createdAt' | 'updatedAt'>,
  ): Promise<VerificationCase> {
    await simulateLatency()
    const rows = readTable<VerificationCase>('verificationCases')
    const now = new Date().toISOString()
    const record: VerificationCase = {
      ...data,
      id: generateId(),
      code: nextCode(rows, 'VER'),
      createdAt: now,
      updatedAt: now,
    }
    writeTable('verificationCases', [record, ...rows])
    return record
  }

  async update(id: UUID, data: Partial<VerificationCase>): Promise<VerificationCase> {
    await simulateLatency()
    const rows = readTable<VerificationCase>('verificationCases')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Verification case not found')
    const updated: VerificationCase = { ...existing, ...data, updatedAt: new Date().toISOString() }
    writeTable(
      'verificationCases',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  }
}

export class MockEligibilityAssessmentRepository implements EligibilityAssessmentRepository {
  async findAll(): Promise<EligibilityAssessment[]> {
    await simulateLatency()
    return readTable<EligibilityAssessment>('eligibilityAssessments')
  }

  async findById(id: UUID): Promise<EligibilityAssessment | null> {
    await simulateLatency()
    return (
      readTable<EligibilityAssessment>('eligibilityAssessments').find((item) => item.id === id) ?? null
    )
  }

  async findByApplicationId(applicationId: UUID): Promise<EligibilityAssessment[]> {
    await simulateLatency()
    return readTable<EligibilityAssessment>('eligibilityAssessments')
      .filter((item) => item.applicationId === applicationId)
      .sort((a, b) => compareValues(a.assessedAt, b.assessedAt) * -1)
  }

  async findByBeneficiaryId(beneficiaryId: UUID): Promise<EligibilityAssessment[]> {
    await simulateLatency()
    return readTable<EligibilityAssessment>('eligibilityAssessments')
      .filter((item) => item.beneficiaryId === beneficiaryId)
      .sort((a, b) => compareValues(a.assessedAt, b.assessedAt) * -1)
  }

  async findByCampaignId(campaignId: UUID): Promise<EligibilityAssessment[]> {
    await simulateLatency()
    return readTable<EligibilityAssessment>('eligibilityAssessments')
      .filter((item) => item.campaignId === campaignId)
      .sort((a, b) => compareValues(a.assessedAt, b.assessedAt) * -1)
  }

  async create(
    data: Omit<EligibilityAssessment, 'id' | 'code' | 'updatedAt'>,
  ): Promise<EligibilityAssessment> {
    await simulateLatency()
    const rows = readTable<EligibilityAssessment>('eligibilityAssessments')
    const record: EligibilityAssessment = {
      ...data,
      id: generateId(),
      code: nextCode(rows, 'ELG'),
      updatedAt: data.assessedAt,
    }
    writeTable('eligibilityAssessments', [record, ...rows])
    return record
  }

  async update(
    id: UUID,
    data: Partial<
      Pick<
        EligibilityAssessment,
        | 'result'
        | 'explanation'
        | 'criteria'
        | 'reviewedById'
        | 'reviewedByName'
        | 'reviewedAt'
        | 'overrides'
        | 'history'
      >
    >,
  ): Promise<EligibilityAssessment> {
    await simulateLatency()
    const rows = readTable<EligibilityAssessment>('eligibilityAssessments')
    const existing = rows.find((item) => item.id === id)
    if (!existing) throw new Error('Eligibility assessment not found')
    const updated: EligibilityAssessment = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    }
    writeTable(
      'eligibilityAssessments',
      rows.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  }
}
