import {
  APPLICATION_STATUS_ORDER,
  APPLICATION_STATUS_TRANSITIONS,
  applicationTransitionRequiresNote,
  getPermittedApplicationTransitions,
  hasIdentityDocument,
  hasPhotographDocument,
} from '@/lib/constants/applications'
import {
  isCampaignClosed,
  isOfficerAssignedToCampaign as isOfficerOnCampaign,
} from '@/lib/constants/campaigns'
import {
  APPLICATION_STATUS_META,
  CAMPAIGN_STATUS_META,
  DOCUMENT_CATEGORY_LABELS,
  DUPLICATE_REVIEW_STATUS_META,
  VERIFICATION_METHOD_LABELS,
  VERIFICATION_STATUS_META,
} from '@/lib/constants/labels'
import { repositories } from '@/lib/repositories'
import type {
  ActivityTone,
  Application,
  ApplicationActivityEntry,
  ApplicationDetailData,
  ApplicationEditData,
  ApplicationListRow,
  ApplicationOverviewStats,
  ApplicationQuery,
  ApplicationStatus,
  ApplicationStatusEvent,
  Beneficiary,
  BeneficiaryDocument,
  CreateApplicationDto,
  CreateBeneficiaryDto,
  CreateDocumentDto,
  DuplicateReviewStatus,
  DuplicateSummary,
  PaginatedResult,
  UUID,
} from '@/lib/types'
import { formatDateTime, toIsoDate } from '@/lib/utils/format'
import {
  applicationFormSchema,
  type ApplicationFormValues,
} from '@/lib/validations/application'
import { auditService, type Actor } from './audit.service'
import { fraudService } from './fraud.service'
import { dispatchNotification } from './notification.service'
import {
  getAssignedCampaignIds,
  requirePermission,
} from './authorization'
import {
  buildDuplicateSubjectFromApplication,
  detectDuplicateSummary,
  type DuplicateCheckSubject,
  type DuplicateDetectionContext,
} from './duplicate-detection'
import { evaluateBeneficiaryEligibility } from './eligibility.service'
import { PermissionError, ServiceError } from './errors'
import { ensureVerificationCaseForApplication } from './verification.service'

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const DUPLICATE_REVIEW_LABELS: Record<DuplicateReviewStatus, string> = {
  PENDING_REVIEW: 'Pending review',
  CLEARED: 'Cleared',
  CONFIRMED_DUPLICATE: 'Confirmed duplicate',
}

function applicationTone(status: ApplicationStatus): ActivityTone {
  if (status === 'ELIGIBLE') return 'success'
  if (status === 'INELIGIBLE' || status === 'REJECTED') return 'danger'
  if (status === 'VERIFIED') return 'navy'
  if (status === 'SUBMITTED') return 'info'
  if (status === 'UNDER_REVIEW' || status === 'PENDING_VERIFICATION') return 'warning'
  return 'neutral'
}

function applicationTitle(status: ApplicationStatus): string {
  if (status === 'DRAFT') return 'Draft saved'
  if (status === 'SUBMITTED') return 'Application submitted'
  return `Status: ${APPLICATION_STATUS_META[status].label}`
}

function paginateRows<T>(rows: T[], page: number, pageSize: number): PaginatedResult<T> {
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

function formValuesToSnapshots(values: ApplicationFormValues) {
  return {
    personal: {
      fullName: values.personal.fullName.trim(),
      fatherName: values.personal.fatherName.trim(),
      motherName: values.personal.motherName.trim(),
      dateOfBirth: toIsoDate(values.personal.dateOfBirth),
      gender: values.personal.gender,
      phone: values.personal.phone.trim(),
      nid: values.personal.nid.trim(),
      birthRegistrationNumber: values.personal.birthRegistrationNumber.trim(),
      photographUrl: values.personal.photographUrl?.trim() ? values.personal.photographUrl.trim() : null,
    },
    household: {
      householdSize: values.household.householdSize,
      childrenCount: values.household.childrenCount,
      elderlyCount: values.household.elderlyCount,
      disabilityCount: values.household.disabilityCount,
      occupation: values.household.occupation.trim(),
      monthlyIncomeBdt: values.household.monthlyIncomeBdt,
      housingCondition: values.household.housingCondition,
    },
    address: {
      division: values.address.division,
      district: values.address.district,
      upazila: values.address.upazila,
      union: values.address.union,
      ward: values.address.ward,
      village: values.address.village.trim(),
      detailedAddress: values.address.detailedAddress.trim(),
    },
    disaster: {
      disasterType: values.disaster.disasterType,
      damageCategory: values.disaster.damageCategory,
      houseDamage: values.disaster.houseDamage,
      livelihoodDamage: values.disaster.livelihoodDamage,
      displacementStatus: values.disaster.displacementStatus,
      description: values.disaster.description.trim(),
    },
  }
}

function subjectFromValues(
  values: ApplicationFormValues,
  applicationId: UUID | null,
  beneficiaryId: UUID | null,
): DuplicateCheckSubject {
  const snapshots = formValuesToSnapshots(values)
  return {
    applicationId,
    beneficiaryId,
    campaignId: values.disaster.campaignId || null,
    personal: snapshots.personal,
    household: snapshots.household,
    address: snapshots.address,
  }
}

function beneficiaryDtoFromValues(
  values: ApplicationFormValues,
  campaignId: UUID,
): CreateBeneficiaryDto {
  const snapshots = formValuesToSnapshots(values)
  return {
    fullName: snapshots.personal.fullName,
    fatherName: snapshots.personal.fatherName,
    motherName: snapshots.personal.motherName,
    nid: snapshots.personal.nid,
    birthRegistrationNumber: snapshots.personal.birthRegistrationNumber,
    phone: snapshots.personal.phone,
    gender: snapshots.personal.gender,
    dateOfBirth: snapshots.personal.dateOfBirth,
    photographUrl: snapshots.personal.photographUrl,
    householdSize: snapshots.household.householdSize,
    childrenCount: snapshots.household.childrenCount,
    elderlyCount: snapshots.household.elderlyCount,
    disabilityCount: snapshots.household.disabilityCount,
    monthlyIncomeBdt: snapshots.household.monthlyIncomeBdt,
    occupation: snapshots.household.occupation,
    housingCondition: snapshots.household.housingCondition,
    location: {
      division: snapshots.address.division,
      district: snapshots.address.district,
      upazila: snapshots.address.upazila,
      union: snapshots.address.union,
      ward: snapshots.address.ward,
      village: snapshots.address.village,
    },
    detailedAddress: snapshots.address.detailedAddress,
    disasterType: snapshots.disaster.disasterType,
    damageCategory: snapshots.disaster.damageCategory,
    houseDamage: snapshots.disaster.houseDamage,
    livelihoodDamage: snapshots.disaster.livelihoodDamage,
    displacementStatus: snapshots.disaster.displacementStatus,
    disasterDescription: snapshots.disaster.description,
    notes: 'Registered from relief application intake.',
    campaignIds: [campaignId],
  }
}

async function assertApplicationAccess(
  actor: Actor,
  application: Application,
  action: string,
): Promise<void> {
  if (actor.role !== 'FIELD_OFFICER') return
  const campaign = await repositories.campaigns.findById(application.campaignId)
  if (!campaign || !isOfficerOnCampaign(campaign, actor.id)) {
    throw new PermissionError(action)
  }
}

async function campaignForIntake(campaignId: UUID, actor: Actor) {
  const campaign = await repositories.campaigns.findById(campaignId)
  if (!campaign) throw new ServiceError('The selected relief campaign no longer exists.')
  if (actor.role === 'FIELD_OFFICER' && !isOfficerOnCampaign(campaign, actor.id)) {
    throw new PermissionError('create applications for this campaign')
  }
  if (campaign.status === 'DRAFT') {
    throw new ServiceError(
      `"${campaign.title}" is still a draft and is not accepting applications yet.`,
    )
  }
  if (isCampaignClosed(campaign.status)) {
    throw new ServiceError(
      `"${campaign.title}" is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()} and is not accepting new applications.`,
    )
  }
  return campaign
}

async function linkBeneficiaryToCampaign(
  beneficiary: Beneficiary,
  campaignId: UUID,
): Promise<Beneficiary> {
  if (beneficiary.campaignIds.includes(campaignId)) return beneficiary
  return repositories.beneficiaries.update(beneficiary.id, {
    campaignIds: Array.from(new Set([...beneficiary.campaignIds, campaignId])),
  })
}

async function duplicateContext(): Promise<DuplicateDetectionContext> {
  const [beneficiaries, applications, campaigns, reviews] = await Promise.all([
    repositories.beneficiaries.findAll(),
    repositories.applications.findAll(),
    repositories.campaigns.findAll(),
    repositories.duplicateReviews.findAll(),
  ])
  return { beneficiaries, applications, campaigns, reviews }
}

function buildDocumentCreates(
  application: Application,
  actor: Actor,
  drafts: ApplicationFormValues['documents'],
): CreateDocumentDto[] {
  return drafts.map((draft) => ({
    beneficiaryId: application.beneficiaryId,
    applicationId: application.id,
    category: draft.category,
    fileName: draft.fileName,
    mimeType: draft.mimeType,
    sizeBytes: draft.sizeBytes,
    source: draft.source,
    attachmentKey: draft.attachmentKey,
    status: 'PENDING',
    notes: draft.notes?.trim() || null,
    uploadedBy: actor.id,
    uploadedByName: actor.name,
  }))
}

async function applicationStatusNotification(
  application: Application,
  status: ApplicationStatus,
  campaignTitle: string,
): Promise<void> {
  const beneficiary = await repositories.beneficiaries.findById(application.beneficiaryId)
  if (!beneficiary?.userId) return
  const messages: Record<ApplicationStatus, { title: string; message: string; type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' }> = {
    DRAFT: {
      title: 'Application draft saved',
      message: `Your application ${application.code} for ${campaignTitle} is saved as a draft.`,
      type: 'INFO',
    },
    SUBMITTED: {
      title: 'Application submitted',
      message: `Your application ${application.code} for ${campaignTitle} was submitted and is awaiting review.`,
      type: 'INFO',
    },
    UNDER_REVIEW: {
      title: 'Application under review',
      message: `Your application ${application.code} for ${campaignTitle} is being reviewed by the relief desk.`,
      type: 'INFO',
    },
    PENDING_VERIFICATION: {
      title: 'Field verification scheduled',
      message: `A field officer will verify your household for application ${application.code}.`,
      type: 'INFO',
    },
    VERIFIED: {
      title: 'Household verification complete',
      message: `Your household verification for application ${application.code} is complete. An eligibility decision comes next.`,
      type: 'SUCCESS',
    },
    ELIGIBLE: {
      title: 'Application approved — eligible',
      message: `You are eligible for relief under ${campaignTitle} (${application.code}). Distribution scheduling will follow.`,
      type: 'SUCCESS',
    },
    INELIGIBLE: {
      title: 'Application marked ineligible',
      message: `Application ${application.code} did not meet the ${campaignTitle} eligibility criteria. Contact your union parishad to appeal.`,
      type: 'WARNING',
    },
    REJECTED: {
      title: 'Application rejected',
      message: `Application ${application.code} was rejected during review. Contact your upazila relief office for further guidance.`,
      type: 'WARNING',
    },
  }
  const content = messages[status]
  const category =
    status === 'VERIFIED'
      ? 'VERIFICATION_UPDATE'
      : status === 'ELIGIBLE' || status === 'INELIGIBLE' || status === 'REJECTED'
        ? 'ELIGIBILITY_DECISION'
        : 'APPLICATION_UPDATE'
  await dispatchNotification({
    userId: beneficiary.userId,
    category,
    title: content.title,
    message: content.message,
    severity: content.type,
    href: '/portal',
    related: {
      type: category === 'VERIFICATION_UPDATE' ? 'VERIFICATION' : category === 'ELIGIBILITY_DECISION' ? 'ELIGIBILITY' : 'APPLICATION',
      id: application.id,
      label: application.code,
      href: '/portal',
    },
    source: `application:${status.toLowerCase()}`,
  })
}

async function loadApplicationRows(actor: Actor): Promise<ApplicationListRow[]> {
  const [applications, beneficiaries, campaigns, reviews] = await Promise.all([
    repositories.applications.findAll(),
    repositories.beneficiaries.findAll(),
    repositories.campaigns.findAll(),
    repositories.duplicateReviews.findAll(),
  ])
  const assignedCampaignIds =
    actor.role === 'FIELD_OFFICER' ? new Set(await getAssignedCampaignIds(actor)) : null
  const scopedApplications = assignedCampaignIds
    ? applications.filter((application) => assignedCampaignIds.has(application.campaignId))
    : applications
  const beneficiaryById = new Map(beneficiaries.map((beneficiary) => [beneficiary.id, beneficiary]))
  const campaignById = new Map(campaigns.map((campaign) => [campaign.id, campaign]))
  const context: DuplicateDetectionContext = { beneficiaries, applications, campaigns, reviews }

  return scopedApplications.map((application) => {
    const beneficiary = beneficiaryById.get(application.beneficiaryId) ?? null
    const campaign = campaignById.get(application.campaignId) ?? null
    const duplicate = detectDuplicateSummary(buildDuplicateSubjectFromApplication(application), context)
    return {
      application,
      beneficiaryName: beneficiary?.fullName ?? application.personal.fullName,
      beneficiaryCode: beneficiary?.code ?? '—',
      campaignCode: campaign?.code ?? '—',
      campaignTitle: campaign?.title ?? 'Unknown campaign',
      campaignStatus: campaign?.status ?? null,
      duplicateRisk: duplicate.overallRisk,
      duplicateMatches: duplicate.totalMatches,
      duplicatePending: duplicate.pendingReviews,
      duplicateConfirmed: duplicate.confirmedDuplicates,
      duplicateReviewStatus: duplicate.reviewStatus,
    }
  })
}

/* -------------------------------------------------------------------------- */
/*                                  Service                                   */
/* -------------------------------------------------------------------------- */

export const applicationService = {
  async list(query: ApplicationQuery, actor: Actor): Promise<PaginatedResult<ApplicationListRow>> {
    requirePermission(actor, 'applications.view', 'view applications')
    const rows = await loadApplicationRows(actor)
    const search = (query.search ?? '').trim().toLowerCase()

    let filtered = rows
    if (search) {
      filtered = filtered.filter((row) =>
        [
          row.application.code,
          row.beneficiaryName,
          row.beneficiaryCode,
          row.application.personal.fullName,
          row.application.personal.nid,
          row.application.personal.phone,
          row.campaignCode,
          row.campaignTitle,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search),
      )
    }
    if (query.status && query.status !== 'ALL') {
      filtered = filtered.filter((row) => row.application.status === query.status)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      filtered = filtered.filter((row) => row.application.campaignId === query.campaignId)
    }
    if (query.disasterType && query.disasterType !== 'ALL') {
      filtered = filtered.filter(
        (row) => row.application.disaster.disasterType === query.disasterType,
      )
    }
    if (query.duplicateRisk && query.duplicateRisk !== 'ALL') {
      filtered = filtered.filter((row) => row.duplicateRisk === query.duplicateRisk)
    }
    if (query.duplicateReview && query.duplicateReview !== 'ALL') {
      filtered = filtered.filter((row) =>
        query.duplicateReview === 'PENDING_REVIEW'
          ? row.duplicatePending > 0
          : row.duplicateReviewStatus === 'REVIEWED',
      )
    }

    const sortBy = query.sortBy ?? 'submittedAt'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    filtered = [...filtered].sort((a, b) => {
      if (sortBy === 'status') {
        return (
          (APPLICATION_STATUS_ORDER.indexOf(a.application.status) -
            APPLICATION_STATUS_ORDER.indexOf(b.application.status)) *
          direction
        )
      }
      if (sortBy === 'code') {
        return a.application.code.localeCompare(b.application.code) * direction
      }
      const left = a.application[sortBy]
      const right = b.application[sortBy]
      return (left < right ? -1 : left > right ? 1 : 0) * direction
    })

    return paginateRows(filtered, query.page, query.pageSize)
  },

  async getOverview(actor: Actor): Promise<ApplicationOverviewStats> {
    requirePermission(actor, 'applications.view', 'view applications')
    const rows = await loadApplicationRows(actor)
    const nonDraft = rows.filter((row) => row.application.status !== 'DRAFT')
    return {
      total: rows.length,
      drafts: rows.filter((row) => row.application.status === 'DRAFT').length,
      submitted: rows.filter((row) => row.application.status === 'SUBMITTED').length,
      pendingReview: rows.filter((row) => row.application.status === 'UNDER_REVIEW').length,
      pendingVerification: rows.filter(
        (row) => row.application.status === 'PENDING_VERIFICATION',
      ).length,
      verified: rows.filter((row) => row.application.status === 'VERIFIED').length,
      eligible: rows.filter((row) => row.application.status === 'ELIGIBLE').length,
      ineligibleOrRejected: rows.filter((row) =>
        ['INELIGIBLE', 'REJECTED'].includes(row.application.status),
      ).length,
      highRiskDuplicates: nonDraft.filter((row) => row.duplicateRisk === 'HIGH').length,
      pendingDuplicateReview: nonDraft.filter((row) => row.duplicatePending > 0).length,
    }
  },

  async previewDuplicates(
    values: ApplicationFormValues,
    actor: Actor,
    applicationId: UUID | null = null,
  ): Promise<DuplicateSummary> {
    requirePermission(actor, 'applications.manage', 'run duplicate checks')
    const parsed = applicationFormSchema.safeParse(values)
    if (!parsed.success) {
      throw new ServiceError(parsed.error.issues[0]?.message ?? 'Application details are invalid.')
    }
    const clean = parsed.data
    const context = await duplicateContext()
    const subject = subjectFromValues(
      clean,
      applicationId,
      clean.beneficiaryMode === 'existing' ? clean.beneficiaryId || null : null,
    )
    return detectDuplicateSummary(subject, context)
  },

  async getEditable(id: UUID, actor: Actor): Promise<ApplicationEditData> {
    requirePermission(actor, 'applications.manage', 'edit draft applications')
    const application = await repositories.applications.findById(id)
    if (!application) throw new ServiceError('This application no longer exists.')
    if (application.status !== 'DRAFT') {
      throw new ServiceError('Only draft applications can be edited. Submitted applications are locked for review.')
    }
    await assertApplicationAccess(actor, application, 'edit this application')
    const documents = await repositories.documents.findByApplicationId(application.id)
    return { application, documents }
  },

  async saveApplication(
    input: {
      applicationId?: UUID
      values: ApplicationFormValues
      mode: 'draft' | 'submit'
    },
    actor: Actor,
  ): Promise<Application> {
    requirePermission(actor, 'applications.manage', 'save applications')
    const parsed = applicationFormSchema.safeParse(input.values)
    if (!parsed.success) {
      throw new ServiceError(parsed.error.issues[0]?.message ?? 'Application details are invalid.')
    }
    const values = parsed.data
    const mode = input.mode
    const targetStatus: ApplicationStatus = mode === 'submit' ? 'SUBMITTED' : 'DRAFT'

    if (mode === 'submit') {
      const categories = values.documents.map((document) => document.category)
      if (!hasIdentityDocument(categories)) {
        throw new ServiceError(
          'Attach a national ID or birth registration certificate before submitting.',
        )
      }
      if (!hasPhotographDocument(categories)) {
        throw new ServiceError('Attach a passport photograph before submitting.')
      }
    }

    const campaign = await campaignForIntake(values.disaster.campaignId, actor)
    const snapshots = formValuesToSnapshots(values)
    const now = new Date().toISOString()

    let existing: Application | null = null
    if (input.applicationId) {
      existing = await repositories.applications.findById(input.applicationId)
      if (!existing) throw new ServiceError('This application no longer exists.')
      if (existing.status !== 'DRAFT') {
        throw new ServiceError(
          'Only draft applications can be edited. Submitted applications are locked for review.',
        )
      }
      await assertApplicationAccess(actor, existing, 'edit this application')
    }

    /* ---------------------------- Resolve applicant ------------------------ */
    let beneficiary: Beneficiary
    if (existing) {
      const linked = await repositories.beneficiaries.findById(existing.beneficiaryId)
      if (!linked) throw new ServiceError('The applicant record linked to this draft no longer exists.')
      beneficiary = await linkBeneficiaryToCampaign(linked, campaign.id)
    } else if (values.beneficiaryMode === 'existing') {
      const linked = await repositories.beneficiaries.findById(values.beneficiaryId || '')
      if (!linked) throw new ServiceError('The selected beneficiary record no longer exists.')
      beneficiary = await linkBeneficiaryToCampaign(linked, campaign.id)
    } else {
      beneficiary = await repositories.beneficiaries.create(
        beneficiaryDtoFromValues(values, campaign.id),
      )
      await auditService.record(actor, {
        action: 'CREATE',
        entityType: 'Beneficiary',
        entityId: beneficiary.id,
        summary: `Registered beneficiary ${beneficiary.fullName} (${beneficiary.code}) from application intake`,
      })
    }

    /* ------------------------------ History -------------------------------- */
    const history: ApplicationStatusEvent[] = existing
      ? [...existing.history]
      : [
          {
            status: 'DRAFT',
            at: now,
            byId: actor.id,
            byName: actor.name,
            note: mode === 'draft' ? 'Draft saved.' : 'Application started.',
          },
        ]
    if (mode === 'submit' && (!existing || existing.status === 'DRAFT')) {
      history.push({
        status: 'SUBMITTED',
        at: now,
        byId: actor.id,
        byName: actor.name,
        note: 'Application submitted for review.',
      })
    }

    const submittedAt = existing
      ? mode === 'submit' && existing.status === 'DRAFT'
        ? now
        : existing.submittedAt
      : now

    const shared: CreateApplicationDto = {
      campaignId: campaign.id,
      beneficiaryId: beneficiary.id,
      status: targetStatus,
      householdSize: snapshots.household.householdSize,
      submittedAt,
      reviewedAt: null,
      reviewedBy: null,
      decisionNotes: null,
      ...snapshots,
      submittedBy: targetStatus === 'SUBMITTED' ? actor.id : null,
      lastUpdatedBy: actor.id,
      history,
    }

    const saved = existing
      ? await repositories.applications.update(existing.id, shared)
      : await repositories.applications.create(shared)

    /* ----------------------------- Documents ------------------------------- */
    const existingDocuments = existing
      ? await repositories.documents.findByApplicationId(saved.id)
      : []
    const keptExistingIds = new Set(
      values.documents
        .filter((document) => document.tempId.startsWith('existing:'))
        .map((document) => document.tempId.slice('existing:'.length)),
    )
    for (const document of existingDocuments) {
      if (!keptExistingIds.has(document.id)) {
        await repositories.documents.delete(document.id)
      }
    }
    const newDrafts = values.documents.filter(
      (document) => !document.tempId.startsWith('existing:'),
    )
    const createdDocuments: BeneficiaryDocument[] = []
    for (const payload of buildDocumentCreates(saved, actor, newDrafts)) {
      createdDocuments.push(await repositories.documents.create(payload))
    }
    for (const document of createdDocuments) {
      await auditService.record(actor, {
        action: 'CREATE',
        entityType: 'Document',
        entityId: document.id,
        summary: `Attached ${DOCUMENT_CATEGORY_LABELS[document.category]} (${document.code}) to ${saved.code}`,
      })
    }

    /* ------------------------------- Audit --------------------------------- */
    await auditService.record(actor, {
      action: existing ? 'UPDATE' : 'CREATE',
      entityType: 'Application',
      entityId: saved.id,
      summary:
        mode === 'submit'
          ? `${existing ? 'Submitted draft' : 'Submitted relief'} application ${saved.code} for ${snapshots.personal.fullName} (${campaign.code})`
          : `${existing ? 'Updated' : 'Saved'} draft application ${saved.code} for ${snapshots.personal.fullName} (${campaign.code})`,
    })

    if (mode === 'submit') {
      await applicationStatusNotification(saved, 'SUBMITTED', campaign.title)
      await fraudService.evaluateBusinessEvent()
    }

    return saved
  },

  async submitApplication(id: UUID, actor: Actor): Promise<Application> {
    requirePermission(actor, 'applications.manage', 'submit applications')
    const application = await repositories.applications.findById(id)
    if (!application) throw new ServiceError('This application no longer exists.')
    if (application.status !== 'DRAFT') {
      throw new ServiceError('This application has already been submitted.')
    }
    await assertApplicationAccess(actor, application, 'submit this application')
    const campaign = await campaignForIntake(application.campaignId, actor)

    const documents = await repositories.documents.findByApplicationId(application.id)
    const categories = documents.map((document) => document.category)
    if (!hasIdentityDocument(categories)) {
      throw new ServiceError(
        'Attach a national ID or birth registration certificate before submitting.',
      )
    }
    if (!hasPhotographDocument(categories)) {
      throw new ServiceError('Attach a passport photograph before submitting.')
    }

    const now = new Date().toISOString()
    const updated = await repositories.applications.update(application.id, {
      status: 'SUBMITTED',
      submittedAt: now,
      submittedBy: actor.id,
      lastUpdatedBy: actor.id,
      history: [
        ...application.history,
        {
          status: 'SUBMITTED',
          at: now,
          byId: actor.id,
          byName: actor.name,
          note: 'Application submitted for review.',
        },
      ],
    })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'Application',
      entityId: updated.id,
      summary: `Submitted application ${updated.code} for ${updated.personal.fullName} (${campaign.code})`,
    })
    await applicationStatusNotification(updated, 'SUBMITTED', campaign.title)
    await fraudService.evaluateBusinessEvent()
    return updated
  },

  async changeStatus(
    id: UUID,
    to: ApplicationStatus,
    note: string | undefined,
    actor: Actor,
  ): Promise<Application> {
    requirePermission(actor, 'applications.review', 'review applications')
    const application = await repositories.applications.findById(id)
    if (!application) throw new ServiceError('This application no longer exists.')
    const allowed = APPLICATION_STATUS_TRANSITIONS[application.status]
    if (!allowed.includes(to)) {
      throw new ServiceError(
        `An application that is ${APPLICATION_STATUS_META[application.status].label.toLowerCase()} cannot be moved to ${APPLICATION_STATUS_META[to].label.toLowerCase()}.`,
      )
    }
    const cleanNote = note?.trim() ?? ''
    if (applicationTransitionRequiresNote(to) && cleanNote.length < 4) {
      throw new ServiceError(
        `Add a short reason before marking this application ${APPLICATION_STATUS_META[to].label.toLowerCase()}.`,
      )
    }
    const now = new Date().toISOString()
    const decisionStatuses: ApplicationStatus[] = ['VERIFIED', 'ELIGIBLE', 'INELIGIBLE', 'REJECTED']
    const isDecision = decisionStatuses.includes(to)

    const updated = await repositories.applications.update(application.id, {
      status: to,
      reviewedAt: isDecision ? now : application.reviewedAt,
      reviewedBy: isDecision ? actor.id : application.reviewedBy,
      decisionNotes: isDecision ? cleanNote || application.decisionNotes : application.decisionNotes,
      lastUpdatedBy: actor.id,
      history: [
        ...application.history,
        {
          status: to,
          at: now,
          byId: actor.id,
          byName: actor.name,
          note: cleanNote || null,
        },
      ],
    })

    if (to === 'VERIFIED' && application.beneficiaryId) {
      const beneficiary = await repositories.beneficiaries.findById(application.beneficiaryId)
      if (beneficiary && beneficiary.status === 'PENDING') {
        await repositories.beneficiaries.updateStatus(beneficiary.id, 'VERIFIED', {
          actorId: actor.id,
          note: `Household verified during application review ${application.code}.`,
        })
        await auditService.record(actor, {
          action: 'STATUS_CHANGE',
          entityType: 'Beneficiary',
          entityId: beneficiary.id,
          summary: `Marked ${beneficiary.fullName} (${beneficiary.code}) verified from application ${application.code}`,
        })
      }
    }

    if (to === 'PENDING_VERIFICATION' && application.status !== 'PENDING_VERIFICATION') {
      await ensureVerificationCaseForApplication(updated, actor)
    }

    const campaign = await repositories.campaigns.findById(application.campaignId)
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'Application',
      entityId: updated.id,
      summary: `Application ${updated.code}: ${APPLICATION_STATUS_META[application.status].label} → ${APPLICATION_STATUS_META[to].label}${cleanNote ? ` — ${cleanNote}` : ''}`,
    })
    await applicationStatusNotification(updated, to, campaign?.title ?? 'the relief campaign')
    await fraudService.evaluateBusinessEvent()
    return updated
  },

  async deleteDraft(id: UUID, actor: Actor): Promise<void> {
    requirePermission(actor, 'applications.manage', 'delete draft applications')
    const application = await repositories.applications.findById(id)
    if (!application) throw new ServiceError('This application no longer exists.')
    if (application.status !== 'DRAFT') {
      throw new ServiceError('Only draft applications can be deleted. Submitted records are kept for audit.')
    }
    await assertApplicationAccess(actor, application, 'delete this draft')
    const documents = await repositories.documents.findByApplicationId(id)
    for (const document of documents) {
      await repositories.documents.delete(document.id)
    }
    await repositories.applications.delete(id)
    await auditService.record(actor, {
      action: 'DELETE',
      entityType: 'Application',
      entityId: id,
      summary: `Deleted draft application ${application.code} for ${application.personal.fullName}`,
    })
  },

  async getDetail(id: UUID, actor: Actor): Promise<ApplicationDetailData> {
    requirePermission(actor, 'applications.view', 'view applications')
    const application = await repositories.applications.findById(id)
    if (!application) throw new ServiceError('This application no longer exists.')
    await assertApplicationAccess(actor, application, 'view this application')

    const [
      beneficiary,
      campaign,
      allBeneficiaries,
      allApplications,
      campaigns,
      reviews,
      appDocuments,
      beneficiaryDocuments,
      fraudAlerts,
      verifications,
      verificationCase,
      eligibilityAssessments,
      auditPage,
    ] = await Promise.all([
      repositories.beneficiaries.findById(application.beneficiaryId),
      repositories.campaigns.findById(application.campaignId),
      repositories.beneficiaries.findAll(),
      repositories.applications.findAll(),
      repositories.campaigns.findAll(),
      repositories.duplicateReviews.findAll(),
      repositories.documents.findByApplicationId(application.id),
      repositories.documents.findByBeneficiaryId(application.beneficiaryId),
      repositories.fraudAlerts.findByBeneficiaryId(application.beneficiaryId),
      repositories.verifications.findAll(),
      repositories.verificationCases.findByApplicationId(application.id),
      repositories.eligibilityAssessments.findByApplicationId(application.id),
      repositories.auditLogs.findMany({ page: 1, pageSize: 500, entityType: 'Application' }),
    ])
    const eligibilityAssessment = eligibilityAssessments[0] ?? null

    const documents = appDocuments.length > 0 ? appDocuments : beneficiaryDocuments
    const duplicate = detectDuplicateSummary(buildDuplicateSubjectFromApplication(application), {
      beneficiaries: allBeneficiaries,
      applications: allApplications,
      campaigns,
      reviews,
    })
    const beneficiaryApplications = allApplications.filter(
      (item) => item.beneficiaryId === application.beneficiaryId,
    )
    const eligibility = beneficiary
      ? evaluateBeneficiaryEligibility({
          beneficiary,
          applications: beneficiaryApplications,
          fraudAlerts,
          rules: campaign?.eligibilityRules,
        })
      : null

    const activity: ApplicationActivityEntry[] = []
    application.history.forEach((event, index) => {
      activity.push({
        id: `history:${index}`,
        kind:
          event.status === 'DRAFT'
            ? 'created'
            : event.status === 'SUBMITTED'
              ? 'submitted'
              : 'status',
        title: applicationTitle(event.status),
        description: event.note,
        timestamp: event.at,
        actorName: event.byName,
        tone: applicationTone(event.status),
      })
    })

    documents.forEach((document) => {
      activity.push({
        id: `document:${document.id}:uploaded`,
        kind: 'document',
        title: `Document attached — ${DOCUMENT_CATEGORY_LABELS[document.category]}`,
        description: `${document.code} · ${document.fileName}`,
        timestamp: document.uploadedAt,
        actorName: document.uploadedByName,
        tone: 'info',
      })
      if (document.reviewedAt) {
        activity.push({
          id: `document:${document.id}:reviewed`,
          kind: 'document',
          title:
            document.status === 'VERIFIED'
              ? `Document verified — ${DOCUMENT_CATEGORY_LABELS[document.category]}`
              : `Document rejected — ${DOCUMENT_CATEGORY_LABELS[document.category]}`,
          description: document.notes,
          timestamp: document.reviewedAt,
          actorName: document.reviewedByName,
          tone: document.status === 'VERIFIED' ? 'success' : 'danger',
        })
      }
    })

    reviews
      .filter((review) => review.applicationId === application.id)
      .forEach((review) => {
        activity.push({
          id: `review:${review.id}`,
          kind: 'duplicate',
          title: `Duplicate check — ${DUPLICATE_REVIEW_LABELS[review.status]}`,
          description: review.notes ?? review.reasonSummary,
          timestamp: review.reviewedAt ?? review.createdAt,
          actorName: review.reviewerName,
          tone: review.status === 'CONFIRMED_DUPLICATE' ? 'danger' : 'success',
        })
      })

    const verification = verifications.find(
      (item) => item.applicationId === application.id,
    )
    if (verification) {
      activity.push({
        id: `verification:${verification.id}`,
        kind: 'verification',
        title: `Field verification — ${VERIFICATION_STATUS_META[verification.status].label}`,
        description:
          verification.findings ??
          `${VERIFICATION_METHOD_LABELS[verification.method]} scheduled for ${formatDateTime(verification.scheduledAt)}.`,
        timestamp: verification.completedAt ?? verification.scheduledAt,
        actorName: null,
        tone:
          verification.status === 'VERIFIED'
            ? 'success'
            : verification.status === 'FLAGGED'
              ? 'danger'
              : verification.status === 'IN_PROGRESS'
                ? 'info'
                : 'neutral',
      })
    }

    auditPage.items
      .filter(
        (entry) =>
          entry.entityId === application.id &&
          entry.action !== 'STATUS_CHANGE' &&
          !entry.summary.startsWith('Duplicate review:'),
      )
      .forEach((entry) => {
        activity.push({
          id: `audit:${entry.id}`,
          kind: 'status',
          title: entry.summary,
          description: null,
          timestamp: entry.createdAt,
          actorName: entry.actorName,
          tone: 'neutral',
        })
      })

    activity.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0))

    return {
      application,
      beneficiary,
      campaign,
      documents,
      duplicate,
      eligibility,
      activity: activity.slice(0, 100),
      allowedTransitions: getPermittedApplicationTransitions(actor.role, application.status),
      verificationCase,
      eligibilityAssessment,
    }
  },

  async reviewDuplicate(
    applicationId: UUID,
    matchKey: string,
    decision: DuplicateReviewStatus,
    notes: string,
    actor: Actor,
  ): Promise<DuplicateSummary> {
    requirePermission(actor, 'duplicates.review', 'review duplicate matches')
    const application = await repositories.applications.findById(applicationId)
    if (!application) throw new ServiceError('This application no longer exists.')
    const context = await duplicateContext()
    const summary = detectDuplicateSummary(
      buildDuplicateSubjectFromApplication(application),
      context,
    )
    const candidate = summary.matches.find((match) => match.key === matchKey)
    if (!candidate) {
      throw new ServiceError('That potential match is no longer detected for this application.')
    }
    const cleanNotes = notes.trim()
    if (decision === 'CONFIRMED_DUPLICATE' && cleanNotes.length < 4) {
      throw new ServiceError('Add a short note explaining why this match is confirmed.')
    }

    await repositories.duplicateReviews.upsert({
      applicationId,
      matchKey,
      status: decision,
      riskLevel: candidate.riskLevel,
      reasonSummary: candidate.reasons.map((reason) => reason.label).join(', '),
      reviewerId: actor.id,
      reviewerName: actor.name,
      notes: cleanNotes || null,
      reviewedAt: new Date().toISOString(),
    })

    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Application',
      entityId: applicationId,
      summary: `Duplicate review: ${DUPLICATE_REVIEW_LABELS[decision]} for ${application.code} — ${candidate.matchedBeneficiaryName ?? candidate.matchedBeneficiaryCode ?? 'matched record'}`,
    })

    const refreshed = await duplicateContext()
    return detectDuplicateSummary(buildDuplicateSubjectFromApplication(application), refreshed)
  },
}
