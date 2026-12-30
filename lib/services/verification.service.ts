import { ELIGIBILITY_RESULT_META, VERIFICATION_CASE_STATUS_META } from '@/lib/constants/labels'
import {
  OPEN_VERIFICATION_STATUSES,
  REPORT_OUTCOME_LABELS,
  evidenceTemplateForKind,
  isVerificationCaseDueSoon,
  isVerificationCaseOverdue,
} from '@/lib/constants/verification'
import { repositories } from '@/lib/repositories'
import type {
  Application,
  DamageLevel,
  EligibilityAssessment,
  PaginatedResult,
  User,
  UUID,
  VerificationCase,
  VerificationCaseDetailData,
  VerificationCaseEvent,
  VerificationCaseQuery,
  VerificationCaseRow,
  VerificationCaseStatus,
  VerificationDashboardData,
  VerificationDashboardStats,
  VerificationEvidence,
  VerificationEventRow,
  VerificationOfficerLoad,
  VerificationReport,
  VerificationReportOutcome,
} from '@/lib/types'
import { formatDate } from '@/lib/utils/format'
import { generateId } from '@/lib/utils/id'
import { auditService, type Actor } from './audit.service'
import { dispatchNotification } from './notification.service'
import { can, requirePermission } from './authorization'
import { runAutomaticEligibilityAssessment } from './eligibility.service'
import { PermissionError, ServiceError } from './errors'

/* -------------------------------------------------------------------------- */
/*                                   Inputs                                   */
/* -------------------------------------------------------------------------- */

export interface VerificationReportInput {
  outcome: VerificationReportOutcome
  /** Date input value (yyyy-MM-dd). */
  verificationDate: string
  identity: {
    nidSighted: boolean
    nameMatches: boolean
    photoMatches: boolean
    notes: string
  }
  household: {
    verifiedMemberCount: number
    childrenCount: number
    elderlyCount: number
    disabilityCount: number
    matchesDeclared: boolean
    notes: string
  }
  address: {
    matchesDeclared: boolean
    landmark: string
    latitude: string
    longitude: string
    notes: string
  }
  disaster: {
    houseDamage: DamageLevel
    matchesDeclared: boolean
    notes: string
  }
  income: {
    verifiedMonthlyIncomeBdt: number
    matchesDeclared: boolean
    notes: string
  }
  evidence: Array<{
    kind: VerificationEvidence['kind']
    label: string
    fileName?: string
    attachmentKey?: string
  }>
  remarks: string
}

export interface SubmitReportResult {
  verificationCase: VerificationCase
  assessment: EligibilityAssessment | null
}

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const HOUSE_DAMAGE_LEVELS: DamageLevel[] = ['NONE', 'PARTIAL', 'SEVERE', 'TOTAL']

function paginateCases<T>(rows: T[], page: number, pageSize: number): PaginatedResult<T> {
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

function isFinalStatus(status: VerificationCaseStatus): boolean {
  return status === 'VERIFIED' || status === 'REJECTED'
}

async function loadContext() {
  const [cases, applications, beneficiaries, campaigns, users, assessments] = await Promise.all([
    repositories.verificationCases.findAll(),
    repositories.applications.findAll(),
    repositories.beneficiaries.findAll(),
    repositories.campaigns.findAll(),
    repositories.users.findAll(),
    repositories.eligibilityAssessments.findAll(),
  ])
  return {
    cases,
    applications,
    beneficiaries,
    campaigns,
    users,
    assessments,
    applicationById: new Map(applications.map((item) => [item.id, item])),
    beneficiaryById: new Map(beneficiaries.map((item) => [item.id, item])),
    campaignById: new Map(campaigns.map((item) => [item.id, item])),
    userById: new Map(users.map((item) => [item.id, item])),
    assessedApplicationIds: new Set(assessments.map((item) => item.applicationId)),
  }
}

type VerificationContext = Awaited<ReturnType<typeof loadContext>>

function scopedCases(actor: Actor, context: VerificationContext): VerificationCase[] {
  if (actor.role === 'FIELD_OFFICER') {
    return context.cases.filter((item) => item.assignedOfficerId === actor.id)
  }
  return context.cases
}

function toCaseRow(verificationCase: VerificationCase, context: VerificationContext): VerificationCaseRow {
  const application = context.applicationById.get(verificationCase.applicationId)
  const beneficiary = context.beneficiaryById.get(verificationCase.beneficiaryId)
  const campaign = context.campaignById.get(verificationCase.campaignId)
  return {
    caseId: verificationCase.id,
    code: verificationCase.code,
    status: verificationCase.status,
    priority: verificationCase.priority,
    applicationId: verificationCase.applicationId,
    applicationCode: application?.code ?? '—',
    applicationStatus: application?.status ?? 'SUBMITTED',
    beneficiaryId: verificationCase.beneficiaryId,
    beneficiaryName: beneficiary?.fullName ?? application?.personal.fullName ?? 'Unknown household',
    beneficiaryCode: beneficiary?.code ?? '—',
    campaignId: verificationCase.campaignId,
    campaignCode: campaign?.code ?? '—',
    campaignTitle: campaign?.title ?? 'Unknown campaign',
    assignedOfficerId: verificationCase.assignedOfficerId,
    assignedOfficerName: verificationCase.assignedOfficerName,
    deadline: verificationCase.deadline,
    assignedAt: verificationCase.assignedAt,
    completedAt: verificationCase.report?.submittedAt ?? null,
    isOverdue: isVerificationCaseOverdue(verificationCase),
    reportOutcome: verificationCase.report?.outcome ?? null,
    reviewDecision: verificationCase.review?.decision ?? null,
    district: beneficiary?.location.district ?? campaign?.location.district ?? '—',
    upazila: beneficiary?.location.upazila ?? campaign?.location.upazila ?? '—',
    union: beneficiary?.location.union ?? campaign?.location.union ?? '—',
    village: beneficiary?.location.village ?? '—',
    hasAssessment: context.assessedApplicationIds.has(verificationCase.applicationId),
  }
}

async function findCaseOrThrow(id: UUID): Promise<VerificationCase> {
  const verificationCase = await repositories.verificationCases.findById(id)
  if (!verificationCase) throw new ServiceError('This verification case no longer exists.')
  return verificationCase
}

async function resolveFieldOfficer(officerId: UUID): Promise<User> {
  const officer = await repositories.users.findById(officerId)
  if (!officer || !officer.isActive || officer.role !== 'FIELD_OFFICER') {
    throw new ServiceError('Select an active field officer account for this assignment.')
  }
  return officer
}

function normalizeDeadline(value: string | null | undefined): Date {
  if (!value) throw new ServiceError('Set a verification deadline for this case.')
  const parsed = new Date(value.length === 10 ? `${value}T23:59:59` : value)
  if (Number.isNaN(parsed.getTime())) throw new ServiceError('Enter a valid verification deadline.')
  return parsed
}

async function syncLegacyVerification(params: {
  application: Application
  officerId: UUID
  scheduledAt: string
  status?: 'SCHEDULED' | 'IN_PROGRESS' | 'VERIFIED' | 'FLAGGED'
  score?: number | null
  completedAt?: string | null
  findings?: string | null
  method?: 'FIELD_VISIT' | 'DOCUMENT_REVIEW' | 'PHONE_INTERVIEW' | 'BIOMETRIC'
}): Promise<void> {
  const { application } = params
  const existing = await repositories.verifications.findByApplicationId(application.id)
  if (existing) {
    await repositories.verifications.update(existing.id, {
      officerId: params.officerId,
      scheduledAt: params.scheduledAt,
      ...(params.status !== undefined ? { status: params.status } : {}),
      ...(params.score !== undefined ? { score: params.score } : {}),
      ...(params.completedAt !== undefined ? { completedAt: params.completedAt } : {}),
      ...(params.findings !== undefined ? { findings: params.findings } : {}),
      ...(params.method !== undefined ? { method: params.method } : {}),
    })
    return
  }
  await repositories.verifications.create({
    applicationId: application.id,
    beneficiaryId: application.beneficiaryId,
    officerId: params.officerId,
    method: params.method ?? 'FIELD_VISIT',
    status: params.status ?? 'SCHEDULED',
    score: params.score ?? null,
    scheduledAt: params.scheduledAt,
    completedAt: params.completedAt ?? null,
    findings: params.findings ?? null,
  })
}

function reportScore(report: Omit<VerificationReport, 'id' | 'submittedAt' | 'submittedById' | 'submittedByName'>): number {
  const identity =
    (report.identity.nidSighted ? 7 : 0) +
    (report.identity.nameMatches ? 7 : 0) +
    (report.identity.photoMatches ? 6 : 0)
  return (
    identity +
    (report.household.matchesDeclared ? 20 : 0) +
    (report.address.matchesDeclared ? 20 : 0) +
    (report.disaster.matchesDeclared ? 20 : 0) +
    (report.income.matchesDeclared ? 20 : 0)
  )
}

async function notifyUser(
  userId: UUID | null | undefined,
  input: { title: string; message: string; type: 'INFO' | 'SUCCESS' | 'WARNING'; href: string },
): Promise<void> {
  if (!userId) return
  await dispatchNotification({
    userId,
    category: 'VERIFICATION_UPDATE',
    title: input.title,
    message: input.message,
    severity: input.type,
    href: input.href,
    related: { type: 'VERIFICATION', id: null, label: 'Verification update', href: input.href },
    source: 'verification:update',
  })
}

/* -------------------------------------------------------------------------- */
/*                     Application → verification case bridge                 */
/* -------------------------------------------------------------------------- */

/**
 * Opens a verification case the first time an application is sent for field
 * verification. Idempotent — repeated calls return the existing case.
 */
export async function ensureVerificationCaseForApplication(
  application: Application,
  actor: Actor,
): Promise<VerificationCase> {
  const existing = await repositories.verificationCases.findByApplicationId(application.id)
  if (existing) return existing
  const campaign = await repositories.campaigns.findById(application.campaignId)
  const now = new Date().toISOString()
  const created = await repositories.verificationCases.create({
    applicationId: application.id,
    beneficiaryId: application.beneficiaryId,
    campaignId: application.campaignId,
    status: 'PENDING',
    priority: campaign?.priority ?? 'MEDIUM',
    assignedOfficerId: null,
    assignedOfficerName: null,
    assignedById: null,
    assignedByName: null,
    assignedAt: null,
    deadline: null,
    report: null,
    review: null,
    history: [
      {
        id: generateId(),
        kind: 'created',
        title: 'Verification case opened',
        description: `Application ${application.code} was sent for field verification.`,
        at: now,
        byId: actor.id,
        byName: actor.name,
      },
    ],
  })
  await auditService.record(actor, {
    action: 'CREATE',
    entityType: 'VerificationCase',
    entityId: created.id,
    summary: `Opened verification case ${created.code} for application ${application.code}`,
  })
  return created
}

/* -------------------------------------------------------------------------- */
/*                                  Service                                   */
/* -------------------------------------------------------------------------- */

export const verificationService = {
  async list(
    query: VerificationCaseQuery,
    actor: Actor,
  ): Promise<PaginatedResult<VerificationCaseRow>> {
    requirePermission(actor, 'verification.view', 'view field verification cases')
    const context = await loadContext()
    const rows = scopedCases(actor, context).map((item) => toCaseRow(item, context))
    const search = (query.search ?? '').trim().toLowerCase()

    let filtered = rows
    if (search) {
      filtered = filtered.filter((row) =>
        [
          row.code,
          row.applicationCode,
          row.beneficiaryName,
          row.beneficiaryCode,
          row.campaignTitle,
          row.assignedOfficerName ?? 'unassigned',
          row.district,
          row.upazila,
          row.village,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search),
      )
    }
    if (query.status && query.status !== 'ALL') {
      filtered = filtered.filter((row) => row.status === query.status)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      filtered = filtered.filter((row) => row.campaignId === query.campaignId)
    }
    if (query.officerId && query.officerId !== 'ALL') {
      filtered =
        query.officerId === 'UNASSIGNED'
          ? filtered.filter((row) => row.assignedOfficerId === null)
          : filtered.filter((row) => row.assignedOfficerId === query.officerId)
    }
    if (query.overdueOnly) {
      filtered = filtered.filter((row) => row.isOverdue)
    }
    if (query.awaitingReview) {
      filtered = filtered.filter((row) => row.reportOutcome !== null && row.reviewDecision === null)
    }

    const sortBy = query.sortBy ?? 'deadline'
    const direction = query.sortDirection === 'desc' ? -1 : 1
    const statusRank: VerificationCaseStatus[] = [
      'PENDING',
      'IN_PROGRESS',
      'REQUIRES_INVESTIGATION',
      'VERIFIED',
      'REJECTED',
    ]
    filtered = [...filtered].sort((a, b) => {
      if (sortBy === 'status') {
        return (statusRank.indexOf(a.status) - statusRank.indexOf(b.status)) * direction
      }
      if (sortBy === 'deadline') {
        // Open cases always come before completed ones so the queue stays actionable.
        const aOpen = !isFinalStatus(a.status)
        const bOpen = !isFinalStatus(b.status)
        if (aOpen !== bOpen) return aOpen ? -1 : 1
        if (!a.deadline && !b.deadline) return a.code.localeCompare(b.code)
        if (!a.deadline) return 1
        if (!b.deadline) return -1
        return (a.deadline < b.deadline ? -1 : a.deadline > b.deadline ? 1 : 0) * direction
      }
      return a.code.localeCompare(b.code) * direction
    })

    return paginateCases(filtered, query.page, query.pageSize)
  },

  async getDashboard(actor: Actor): Promise<VerificationDashboardData> {
    requirePermission(actor, 'verification.view', 'view the verification dashboard')
    const context = await loadContext()
    const cases = scopedCases(actor, context)
    const rows = cases.map((item) => toCaseRow(item, context))

    const stats: VerificationDashboardStats = {
      total: rows.length,
      pending: rows.filter((row) => row.status === 'PENDING').length,
      inProgress: rows.filter((row) => row.status === 'IN_PROGRESS').length,
      verified: rows.filter((row) => row.status === 'VERIFIED').length,
      rejected: rows.filter((row) => row.status === 'REJECTED').length,
      requiresInvestigation: rows.filter((row) => row.status === 'REQUIRES_INVESTIGATION').length,
      unassigned: rows.filter((row) => row.assignedOfficerId === null && !isFinalStatus(row.status)).length,
      overdue: rows.filter((row) => row.isOverdue).length,
      dueSoon: rows.filter(
        (row) =>
          !row.isOverdue &&
          isVerificationCaseDueSoon({ deadline: row.deadline, status: row.status }),
      ).length,
      reportsAwaitingReview: rows.filter(
        (row) => row.reportOutcome !== null && row.reviewDecision === null,
      ).length,
      awaitingEligibility: rows.filter((row) => row.status === 'VERIFIED' && !row.hasAssessment).length,
      completionRate:
        rows.length === 0
          ? 0
          : Math.round((rows.filter((row) => row.status === 'VERIFIED').length / rows.length) * 100),
    }

    const showAllOfficers = actor.role === 'ADMIN'
    const officerUsers = context.users.filter(
      (user) => user.isActive && user.role === 'FIELD_OFFICER' && (showAllOfficers || user.id === actor.id),
    )
    const officerLoads: VerificationOfficerLoad[] = officerUsers.map((officer) => {
      const own = rows.filter((row) => row.assignedOfficerId === officer.id)
      return {
        officerId: officer.id,
        officerName: officer.name,
        designation: officer.designation,
        organization: officer.organization,
        assigned: own.length,
        pending: own.filter((row) => row.status === 'PENDING').length,
        inProgress: own.filter((row) => row.status === 'IN_PROGRESS').length,
        completed: own.filter((row) => row.status === 'VERIFIED' || row.status === 'REJECTED').length,
        overdue: own.filter((row) => row.isOverdue).length,
        awaitingReview: own.filter((row) => row.reportOutcome !== null && row.reviewDecision === null)
          .length,
      }
    })

    const upcomingDeadlines = rows
      .filter(
        (row) =>
          row.deadline !== null &&
          OPEN_VERIFICATION_STATUSES.includes(row.status) &&
          row.status !== 'PENDING',
      )
      .concat(
        rows.filter((row) => row.deadline !== null && row.status === 'PENDING' && row.assignedOfficerId !== null),
      )
      .sort((a, b) => (a.deadline! < b.deadline! ? -1 : a.deadline! > b.deadline! ? 1 : 0))
      .slice(0, 5)

    const reviewQueue = rows
      .filter((row) => row.reportOutcome !== null && row.reviewDecision === null)
      .sort((a, b) => {
        const left = a.completedAt ?? ''
        const right = b.completedAt ?? ''
        return left < right ? 1 : left > right ? -1 : 0
      })
      .slice(0, 5)

    const recentActivity: VerificationEventRow[] = []
    cases.forEach((item) => {
      const row = toCaseRow(item, context)
      item.history.forEach((event) => {
        recentActivity.push({
          id: `${item.id}:${event.id}`,
          caseId: item.id,
          caseCode: item.code,
          beneficiaryName: row.beneficiaryName,
          campaignTitle: row.campaignTitle,
          kind: event.kind,
          title: event.title,
          description: event.description,
          at: event.at,
          byName: event.byName,
        })
      })
    })
    recentActivity.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))

    return {
      stats,
      officerLoads,
      upcomingDeadlines,
      reviewQueue,
      recentActivity: recentActivity.slice(0, 8),
    }
  },

  async listFieldOfficers(actor: Actor): Promise<User[]> {
    requirePermission(actor, 'verification.manage', 'manage verification assignments')
    const users = await repositories.users.findAll()
    return users.filter((user) => user.isActive && user.role === 'FIELD_OFFICER')
  },

  async getDetail(id: UUID, actor: Actor): Promise<VerificationCaseDetailData> {
    requirePermission(actor, 'verification.view', 'view field verification cases')
    const verificationCase = await findCaseOrThrow(id)
    if (actor.role === 'FIELD_OFFICER' && verificationCase.assignedOfficerId !== actor.id) {
      throw new PermissionError('view this verification case')
    }
    const [application, beneficiary, campaign, documents, assessments, officer] = await Promise.all([
      repositories.applications.findById(verificationCase.applicationId),
      repositories.beneficiaries.findById(verificationCase.beneficiaryId),
      repositories.campaigns.findById(verificationCase.campaignId),
      repositories.documents.findByBeneficiaryId(verificationCase.beneficiaryId),
      repositories.eligibilityAssessments.findByApplicationId(verificationCase.applicationId),
      verificationCase.assignedOfficerId
        ? repositories.users.findById(verificationCase.assignedOfficerId)
        : Promise.resolve(null),
    ])
    if (!application) throw new ServiceError('The application linked to this verification case no longer exists.')

    const canManage = can(actor, 'verification.manage')
    const isAssignedOfficer = verificationCase.assignedOfficerId === actor.id
    const canSubmitReport =
      can(actor, 'verification.submit') &&
      isAssignedOfficer &&
      ['PENDING', 'IN_PROGRESS', 'REQUIRES_INVESTIGATION'].includes(verificationCase.status)
    const canStart =
      can(actor, 'verification.submit') && isAssignedOfficer && verificationCase.status === 'PENDING'
    const canReviewReport =
      canManage && verificationCase.report !== null && verificationCase.review === null

    return {
      verificationCase,
      application,
      beneficiary,
      campaign,
      documents,
      eligibility: assessments[0] ?? null,
      officer,
      canManage,
      canSubmitReport,
      canStart,
      canReviewReport,
      canResumeReport: canSubmitReport && verificationCase.status !== 'PENDING',
    }
  },

  async assign(
    id: UUID,
    input: { officerId: UUID; deadline: string },
    actor: Actor,
  ): Promise<VerificationCase> {
    requirePermission(actor, 'verification.manage', 'assign verification cases')
    const verificationCase = await findCaseOrThrow(id)
    if (isFinalStatus(verificationCase.status)) {
      throw new ServiceError('Completed verification cases cannot be reassigned.')
    }
    const officer = await resolveFieldOfficer(input.officerId)
    const deadline = normalizeDeadline(input.deadline)
    if (deadline.getTime() < Date.now() - 86_400_000) {
      throw new ServiceError('Choose a deadline of today or later.')
    }
    const deadlineIso = deadline.toISOString()
    const now = new Date().toISOString()
    const previousOfficerId = verificationCase.assignedOfficerId
    const previousOfficerName = verificationCase.assignedOfficerName
    const officerChanged = previousOfficerId !== officer.id
    const deadlineChanged = verificationCase.deadline !== deadlineIso

    let event: VerificationCaseEvent
    if (!previousOfficerId) {
      event = {
        id: generateId(),
        kind: 'assigned',
        title: `Assigned to ${officer.name}`,
        description: `Field visit deadline set to ${formatDate(deadlineIso)}.`,
        at: now,
        byId: actor.id,
        byName: actor.name,
      }
    } else if (officerChanged) {
      event = {
        id: generateId(),
        kind: 'reassigned',
        title: `Reassigned from ${previousOfficerName ?? 'the previous officer'} to ${officer.name}`,
        description: `Field visit deadline set to ${formatDate(deadlineIso)}.`,
        at: now,
        byId: actor.id,
        byName: actor.name,
      }
    } else if (deadlineChanged) {
      event = {
        id: generateId(),
        kind: 'deadline',
        title: 'Deadline updated',
        description: `Field visit deadline set to ${formatDate(deadlineIso)}.`,
        at: now,
        byId: actor.id,
        byName: actor.name,
      }
    } else {
      return verificationCase
    }

    const updated = await repositories.verificationCases.update(verificationCase.id, {
      assignedOfficerId: officer.id,
      assignedOfficerName: officer.name,
      assignedById: actor.id,
      assignedByName: actor.name,
      assignedAt: officerChanged ? now : (verificationCase.assignedAt ?? now),
      deadline: deadlineIso,
      history: [...verificationCase.history, event],
    })

    const application = await repositories.applications.findById(verificationCase.applicationId)
    if (application) {
      await syncLegacyVerification({
        application,
        officerId: officer.id,
        scheduledAt: deadlineIso,
        status: verificationCase.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'SCHEDULED',
      })
    }
    if (officerChanged) {
      await notifyUser(officer.id, {
        title: 'New verification assignment',
        message: `You have been assigned ${verificationCase.code} (application ${application?.code ?? '—'}) with a deadline of ${formatDate(deadlineIso)}.`,
        type: 'INFO',
        href: `/verification/${verificationCase.id}`,
      })
    }
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'VerificationCase',
      entityId: updated.id,
      summary: officerChanged
        ? `${verificationCase.code}: assigned to ${officer.name}${previousOfficerName ? ` (was ${previousOfficerName})` : ''}, deadline ${formatDate(deadlineIso)}`
        : `${verificationCase.code}: deadline updated to ${formatDate(deadlineIso)}`,
    })
    return updated
  },

  async setDeadline(id: UUID, deadlineInput: string, actor: Actor): Promise<VerificationCase> {
    requirePermission(actor, 'verification.manage', 'set verification deadlines')
    const verificationCase = await findCaseOrThrow(id)
    if (isFinalStatus(verificationCase.status)) {
      throw new ServiceError('Completed verification cases no longer need a deadline.')
    }
    const deadline = normalizeDeadline(deadlineInput)
    if (deadline.getTime() < Date.now() - 86_400_000) {
      throw new ServiceError('Choose a deadline of today or later.')
    }
    const deadlineIso = deadline.toISOString()
    const now = new Date().toISOString()
    const updated = await repositories.verificationCases.update(verificationCase.id, {
      deadline: deadlineIso,
      history: [
        ...verificationCase.history,
        {
          id: generateId(),
          kind: 'deadline',
          title: 'Deadline updated',
          description: `Field visit deadline set to ${formatDate(deadlineIso)}.`,
          at: now,
          byId: actor.id,
          byName: actor.name,
        },
      ],
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'VerificationCase',
      entityId: updated.id,
      summary: `${verificationCase.code}: deadline updated to ${formatDate(deadlineIso)}`,
    })
    return updated
  },

  async start(id: UUID, actor: Actor): Promise<VerificationCase> {
    requirePermission(actor, 'verification.submit', 'start field verification visits')
    const verificationCase = await findCaseOrThrow(id)
    if (verificationCase.assignedOfficerId !== actor.id) {
      throw new PermissionError('start a verification case assigned to another officer')
    }
    if (verificationCase.status === 'IN_PROGRESS') return verificationCase
    if (verificationCase.status !== 'PENDING') {
      throw new ServiceError('This verification case is no longer awaiting a field visit.')
    }
    const now = new Date().toISOString()
    const updated = await repositories.verificationCases.update(verificationCase.id, {
      status: 'IN_PROGRESS',
      history: [
        ...verificationCase.history,
        {
          id: generateId(),
          kind: 'started',
          title: 'Field verification started',
          description: 'The assigned officer began the household verification visit.',
          at: now,
          byId: actor.id,
          byName: actor.name,
        },
      ],
    })
    const application = await repositories.applications.findById(verificationCase.applicationId)
    if (application) {
      await syncLegacyVerification({
        application,
        officerId: actor.id,
        scheduledAt: verificationCase.deadline ?? now,
        status: 'IN_PROGRESS',
      })
    }
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'VerificationCase',
      entityId: updated.id,
      summary: `${verificationCase.code}: field verification started by ${actor.name}`,
    })
    return updated
  },

  async addNote(id: UUID, noteInput: string, actor: Actor): Promise<VerificationCase> {
    requirePermission(actor, 'verification.submit', 'record field notes')
    const verificationCase = await findCaseOrThrow(id)
    if (verificationCase.assignedOfficerId !== actor.id) {
      throw new PermissionError('add field notes to a case assigned to another officer')
    }
    const note = noteInput.trim()
    if (note.length < 4) {
      throw new ServiceError('Write a short field note before saving.')
    }
    const now = new Date().toISOString()
    return repositories.verificationCases.update(verificationCase.id, {
      history: [
        ...verificationCase.history,
        {
          id: generateId(),
          kind: 'note',
          title: 'Field note added',
          description: note,
          at: now,
          byId: actor.id,
          byName: actor.name,
        },
      ],
    })
  },

  async submitReport(id: UUID, input: VerificationReportInput, actor: Actor): Promise<SubmitReportResult> {
    requirePermission(actor, 'verification.submit', 'submit verification reports')
    const verificationCase = await findCaseOrThrow(id)
    if (verificationCase.assignedOfficerId !== actor.id) {
      throw new ServiceError('Only the assigned field officer can submit this verification report.')
    }
    if (!['PENDING', 'IN_PROGRESS', 'REQUIRES_INVESTIGATION'].includes(verificationCase.status)) {
      throw new ServiceError(
        `This case is already marked ${VERIFICATION_CASE_STATUS_META[verificationCase.status].label.toLowerCase()} and cannot accept a new report.`,
      )
    }

    /* --------------------------- Input validation -------------------------- */
    if (!['VERIFIED', 'REJECTED', 'REQUIRES_INVESTIGATION'].includes(input.outcome)) {
      throw new ServiceError('Choose a verification outcome for this report.')
    }
    const verificationDate = new Date(`${input.verificationDate}T12:00:00`)
    if (!input.verificationDate || Number.isNaN(verificationDate.getTime())) {
      throw new ServiceError('Enter the date the verification visit took place.')
    }
    const endOfToday = new Date()
    endOfToday.setHours(23, 59, 59, 999)
    if (verificationDate.getTime() > endOfToday.getTime()) {
      throw new ServiceError('The verification date cannot be in the future.')
    }

    const remarks = input.remarks.trim()
    if (remarks.length < 10) {
      throw new ServiceError('Add officer remarks of at least 10 characters describing the visit.')
    }
    if (input.outcome !== 'VERIFIED' && remarks.length < 15) {
      throw new ServiceError(
        'Explain the reason for this outcome in officer remarks (at least 15 characters).',
      )
    }

    if (!input.evidence || input.evidence.length === 0) {
      throw new ServiceError('Add at least one piece of supporting evidence before submitting the report.')
    }
    for (const item of input.evidence) {
      if (!item.label.trim()) {
        throw new ServiceError('Every piece of evidence needs a short label.')
      }
    }

    if (!Number.isInteger(input.household.verifiedMemberCount) || input.household.verifiedMemberCount < 1) {
      throw new ServiceError('Verified household member count must be at least 1.')
    }
    for (const value of [
      input.household.childrenCount,
      input.household.elderlyCount,
      input.household.disabilityCount,
    ]) {
      if (!Number.isInteger(value) || value < 0) {
        throw new ServiceError('Household member counts must be whole numbers of zero or more.')
      }
    }
    if (!Number.isFinite(input.income.verifiedMonthlyIncomeBdt) || input.income.verifiedMonthlyIncomeBdt < 0) {
      throw new ServiceError('Enter the verified monthly household income.')
    }
    if (!HOUSE_DAMAGE_LEVELS.includes(input.disaster.houseDamage)) {
      throw new ServiceError('Select the observed house damage level.')
    }

    const latitude = input.address.latitude.trim()
    const longitude = input.address.longitude.trim()
    if ((latitude && !longitude) || (!latitude && longitude)) {
      throw new ServiceError('Enter both latitude and longitude, or leave both empty.')
    }
    if (latitude && longitude) {
      const lat = Number(latitude)
      const lon = Number(longitude)
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        throw new ServiceError('Latitude must be a number between -90 and 90.')
      }
      if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
        throw new ServiceError('Longitude must be a number between -180 and 180.')
      }
    }

    if (input.outcome === 'VERIFIED') {
      const confirmed =
        input.identity.nidSighted &&
        input.identity.nameMatches &&
        input.household.matchesDeclared &&
        input.address.matchesDeclared &&
        input.disaster.matchesDeclared &&
        input.income.matchesDeclared
      if (!confirmed) {
        throw new ServiceError(
          'A verified outcome requires identity, household, address, disaster damage and income to all be confirmed. Choose requires investigation or rejected if a check failed.',
        )
      }
    }

    /* ----------------------------- Build report ---------------------------- */
    const now = new Date().toISOString()
    const evidence: VerificationEvidence[] = input.evidence.map((item) => {
      const template = evidenceTemplateForKind(item.kind)
      return {
        id: generateId(),
        kind: item.kind,
        label: item.label.trim(),
        fileName: item.fileName?.trim() || template.fileName,
        attachmentKey: item.attachmentKey || template.attachmentKey,
        capturedAt: now,
      }
    })

    const reportBody = {
      applicationId: verificationCase.applicationId,
      outcome: input.outcome,
      verificationDate: verificationDate.toISOString(),
      identity: { ...input.identity, notes: input.identity.notes.trim() },
      household: {
        ...input.household,
        notes: input.household.notes.trim(),
      },
      address: {
        matchesDeclared: input.address.matchesDeclared,
        landmark: input.address.landmark.trim(),
        latitude,
        longitude,
        notes: input.address.notes.trim(),
      },
      disaster: { ...input.disaster, notes: input.disaster.notes.trim() },
      income: {
        verifiedMonthlyIncomeBdt: Math.round(input.income.verifiedMonthlyIncomeBdt),
        matchesDeclared: input.income.matchesDeclared,
        notes: input.income.notes.trim(),
      },
      evidence,
      remarks,
    }

    const report: VerificationReport = {
      ...reportBody,
      id: generateId(),
      submittedAt: now,
      submittedById: actor.id,
      submittedByName: actor.name,
    }
    const score = reportScore(reportBody)

    const updatedCase = await repositories.verificationCases.update(verificationCase.id, {
      status: input.outcome,
      report,
      review: null,
      history: [
        ...verificationCase.history,
        {
          id: generateId(),
          kind: 'report',
          title: `Verification report submitted — ${REPORT_OUTCOME_LABELS[input.outcome]}`,
          description: remarks,
          at: now,
          byId: actor.id,
          byName: actor.name,
        },
      ],
    })

    const application = await repositories.applications.findById(verificationCase.applicationId)
    if (!application) throw new ServiceError('The application linked to this verification case no longer exists.')
    const beneficiary = await repositories.beneficiaries.findById(verificationCase.beneficiaryId)
    const campaign = await repositories.campaigns.findById(verificationCase.campaignId)

    await syncLegacyVerification({
      application,
      officerId: actor.id,
      scheduledAt: verificationCase.deadline ?? now,
      status: input.outcome === 'VERIFIED' ? 'VERIFIED' : 'FLAGGED',
      score,
      completedAt: input.outcome === 'VERIFIED' ? now : null,
      findings: remarks,
      method: 'FIELD_VISIT',
    })

    let assessment: EligibilityAssessment | null = null

    if (input.outcome === 'VERIFIED') {
      const updatedApplication = await repositories.applications.update(application.id, {
        status: 'VERIFIED',
        reviewedAt: now,
        reviewedBy: actor.id,
        decisionNotes: remarks,
        lastUpdatedBy: actor.id,
        history: [
          ...application.history,
          {
            status: 'VERIFIED',
            at: now,
            byId: actor.id,
            byName: actor.name,
            note: `Field verification report ${updatedCase.code} confirmed: ${remarks}`,
          },
        ],
      })
      if (beneficiary && beneficiary.status === 'PENDING') {
        await repositories.beneficiaries.updateStatus(beneficiary.id, 'VERIFIED', {
          actorId: actor.id,
          note: `Household verified through field verification case ${updatedCase.code}.`,
        })
        await auditService.record(actor, {
          action: 'STATUS_CHANGE',
          entityType: 'Beneficiary',
          entityId: beneficiary.id,
          summary: `Marked ${beneficiary.fullName} (${beneficiary.code}) verified from verification case ${updatedCase.code}`,
        })
      }
      await notifyUser(beneficiary?.userId, {
        title: 'Household verification complete',
        message: `A field officer verified your household for application ${application.code}. An eligibility assessment starts automatically.`,
        type: 'SUCCESS',
        href: '/portal',
      })
      await auditService.record(actor, {
        action: 'STATUS_CHANGE',
        entityType: 'Application',
        entityId: application.id,
        summary: `Application ${application.code}: ${application.status} → VERIFIED from field verification ${updatedCase.code}`,
      })
      assessment = await runAutomaticEligibilityAssessment(updatedApplication.id, actor)
    } else if (input.outcome === 'REJECTED') {
      await repositories.applications.update(application.id, {
        status: 'REJECTED',
        reviewedAt: now,
        reviewedBy: actor.id,
        decisionNotes: remarks,
        lastUpdatedBy: actor.id,
        history: [
          ...application.history,
          {
            status: 'REJECTED',
            at: now,
            byId: actor.id,
            byName: actor.name,
            note: `Field verification report ${updatedCase.code} rejected the application: ${remarks}`,
          },
        ],
      })
      await notifyUser(beneficiary?.userId, {
        title: 'Verification could not be completed',
        message: `Your application ${application.code} was rejected after the field verification visit. Contact your upazila relief office for guidance.`,
        type: 'WARNING',
        href: '/portal',
      })
      await auditService.record(actor, {
        action: 'STATUS_CHANGE',
        entityType: 'Application',
        entityId: application.id,
        summary: `Application ${application.code}: ${application.status} → REJECTED from field verification ${updatedCase.code}`,
      })
    } else {
      await repositories.applications.update(application.id, {
        lastUpdatedBy: actor.id,
        history: [
          ...application.history,
          {
            status: application.status,
            at: now,
            byId: actor.id,
            byName: actor.name,
            note: `Field verification report ${updatedCase.code} requires further investigation: ${remarks}`,
          },
        ],
      })
      await notifyUser(beneficiary?.userId, {
        title: 'Further verification visit required',
        message: `The field visit for application ${application.code} found details that need a follow-up check. Your application remains open.`,
        type: 'INFO',
        href: '/portal',
      })
    }

    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'VerificationCase',
      entityId: updatedCase.id,
      summary: `Verification report ${updatedCase.code} submitted — ${REPORT_OUTCOME_LABELS[input.outcome]} for application ${application.code}${campaign ? ` (${campaign.title})` : ''}`,
    })

    return { verificationCase: updatedCase, assessment }
  },

  async reviewReport(
    id: UUID,
    input: { decision: 'ACCEPTED' | 'RETURNED'; note: string },
    actor: Actor,
  ): Promise<VerificationCase> {
    requirePermission(actor, 'verification.manage', 'review verification reports')
    const verificationCase = await findCaseOrThrow(id)
    if (!verificationCase.report) {
      throw new ServiceError('This verification case has no submitted report to review.')
    }
    if (verificationCase.review) {
      throw new ServiceError(
        verificationCase.review.decision === 'ACCEPTED'
          ? 'This verification report has already been accepted.'
          : 'This report was returned for re-verification. Wait for the officer to submit an updated report.',
      )
    }
    const note = input.note.trim()
    if (input.decision === 'RETURNED' && note.length < 10) {
      throw new ServiceError(
        'Explain what needs to be re-verified in at least 10 characters before returning the report.',
      )
    }

    const now = new Date().toISOString()
    const application = await repositories.applications.findById(verificationCase.applicationId)
    const beneficiary = await repositories.beneficiaries.findById(verificationCase.beneficiaryId)

    if (input.decision === 'ACCEPTED') {
      const updated = await repositories.verificationCases.update(verificationCase.id, {
        review: {
          decision: 'ACCEPTED',
          note: note || 'Report accepted.',
          reviewedAt: now,
          reviewedById: actor.id,
          reviewedByName: actor.name,
        },
        history: [
          ...verificationCase.history,
          {
            id: generateId(),
            kind: 'review',
            title: 'Report accepted by administrator',
            description: note || 'Report accepted.',
            at: now,
            byId: actor.id,
            byName: actor.name,
          },
        ],
      })
      await notifyUser(verificationCase.assignedOfficerId, {
        title: 'Verification report accepted',
        message: `${verificationCase.code}${application ? ` for application ${application.code}` : ''} was accepted by ${actor.name}.`,
        type: 'SUCCESS',
        href: `/verification/${verificationCase.id}`,
      })
      await auditService.record(actor, {
        action: 'UPDATE',
        entityType: 'VerificationCase',
        entityId: updated.id,
        summary: `Accepted verification report ${verificationCase.code}${application ? ` for application ${application.code}` : ''}${note ? ` — ${note}` : ''}`,
      })
      return updated
    }

    /* ------------------------- Return for re-verification ------------------ */
    const updated = await repositories.verificationCases.update(verificationCase.id, {
      status: 'IN_PROGRESS',
      review: {
        decision: 'RETURNED',
        note,
        reviewedAt: now,
        reviewedById: actor.id,
        reviewedByName: actor.name,
      },
      history: [
        ...verificationCase.history,
        {
          id: generateId(),
          kind: 'review',
          title: 'Report returned for re-verification',
          description: note,
          at: now,
          byId: actor.id,
          byName: actor.name,
        },
      ],
    })

    if (application) {
      const assessments = await repositories.eligibilityAssessments.findByApplicationId(application.id)
      const latest = assessments[0] ?? null
      const needsReopen =
        application.status === 'VERIFIED' ||
        application.status === 'ELIGIBLE' ||
        application.status === 'INELIGIBLE'
      if (needsReopen) {
        await repositories.applications.update(application.id, {
          status: 'PENDING_VERIFICATION',
          reviewedAt: null,
          reviewedBy: null,
          decisionNotes: null,
          lastUpdatedBy: actor.id,
          history: [
            ...application.history,
            {
              status: 'PENDING_VERIFICATION',
              at: now,
              byId: actor.id,
              byName: actor.name,
              note: `Verification report ${verificationCase.code} returned for re-verification: ${note}`,
            },
          ],
        })
        await auditService.record(actor, {
          action: 'STATUS_CHANGE',
          entityType: 'Application',
          entityId: application.id,
          summary: `Application ${application.code}: ${application.status} → PENDING_VERIFICATION after ${verificationCase.code} was returned for re-verification`,
        })
      }
      if (latest && latest.result !== 'PENDING') {
        await repositories.eligibilityAssessments.update(latest.id, {
          result: 'PENDING',
          explanation: `Assessment suspended: verification report ${verificationCase.code} was returned for re-verification by ${actor.name} — ${note}`,
          reviewedById: null,
          reviewedByName: null,
          reviewedAt: null,
          history: [
            ...latest.history,
            {
              id: generateId(),
              kind: 'returned',
              title: `Assessment suspended — ${ELIGIBILITY_RESULT_META[latest.result].label} result withdrawn`,
              description: `Verification report ${verificationCase.code} returned for re-verification: ${note}`,
              at: now,
              byId: actor.id,
              byName: actor.name,
              result: 'PENDING',
            },
          ],
        })
      }
      await syncLegacyVerification({
        application,
        officerId: verificationCase.assignedOfficerId ?? actor.id,
        scheduledAt: verificationCase.deadline ?? now,
        status: 'IN_PROGRESS',
        score: null,
        completedAt: null,
        findings: `Returned for re-verification by ${actor.name}: ${note}`,
      })
      await notifyUser(beneficiary?.userId, {
        title: 'Follow-up verification visit required',
        message: `More checks are needed before a final decision on application ${application.code}. A field officer will revisit your household.`,
        type: 'INFO',
        href: '/portal',
      })
    }

    await notifyUser(verificationCase.assignedOfficerId, {
      title: 'Verification report returned',
      message: `${verificationCase.code} was returned for re-verification by ${actor.name}: ${note}`,
      type: 'WARNING',
      href: `/verification/${verificationCase.id}`,
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'VerificationCase',
      entityId: updated.id,
      summary: `Returned verification report ${verificationCase.code} for re-verification — ${note}`,
    })
    return updated
  },
}

