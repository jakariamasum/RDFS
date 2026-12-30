import { isApplicationApproved, isApplicationPending } from '@/lib/constants/applications'
import {
  APPLICATION_STATUS_META,
  BENEFICIARY_STATUS_META,
  DOCUMENT_CATEGORY_LABELS,
} from '@/lib/constants/labels'
import { repositories } from '@/lib/repositories'
import type {
  ActivityTone,
  ApplicationStatus,
  Beneficiary,
  BeneficiaryActivityEntry,
  BeneficiaryProfileData,
  BeneficiaryQuery,
  BeneficiaryStatus,
  PaginatedResult,
  UUID,
} from '@/lib/types'
import { toIsoDate } from '@/lib/utils/format'
import type { BeneficiaryFormValues } from '@/lib/validations/beneficiary'
import { auditService, type Actor } from './audit.service'
import { dispatchNotification } from './notification.service'
import {
  getAssignedCampaignIds,
  isBeneficiaryInOfficerScope,
  requirePermission,
} from './authorization'
import {
  buildDuplicateSubjectFromApplication,
  detectDuplicateSummary,
} from './duplicate-detection'
import { evaluateBeneficiaryEligibility } from './eligibility.service'
import { PermissionError, ServiceError } from './errors'

function toBeneficiaryDto(values: BeneficiaryFormValues) {
  return {
    fullName: values.fullName.trim(),
    fatherName: values.fatherName.trim(),
    motherName: values.motherName.trim(),
    nid: values.nid.trim(),
    birthRegistrationNumber: values.birthRegistrationNumber.trim(),
    phone: values.phone.trim(),
    gender: values.gender,
    dateOfBirth: toIsoDate(values.dateOfBirth),
    photographUrl: values.photographUrl?.trim() ? values.photographUrl.trim() : null,
    householdSize: values.householdSize,
    childrenCount: values.childrenCount,
    elderlyCount: values.elderlyCount,
    disabilityCount: values.disabilityCount,
    monthlyIncomeBdt: values.monthlyIncomeBdt,
    occupation: values.occupation.trim(),
    housingCondition: values.housingCondition,
    location: {
      division: values.location.division,
      district: values.location.district,
      upazila: values.location.upazila,
      union: values.location.union,
      ward: values.location.ward,
      village: values.location.village.trim(),
    },
    detailedAddress: values.detailedAddress.trim(),
    disasterType: values.disasterType,
    damageCategory: values.damageCategory,
    houseDamage: values.houseDamage,
    livelihoodDamage: values.livelihoodDamage,
    displacementStatus: values.displacementStatus,
    disasterDescription: values.disasterDescription.trim(),
    notes: values.notes?.trim() ?? '',
  }
}

/** Field officers only reach households linked to their assigned campaigns or verified by them. */
async function assertBeneficiaryAccess(
  actor: Actor,
  beneficiary: Beneficiary,
  action: string,
): Promise<void> {
  if (actor.role !== 'FIELD_OFFICER') return
  const assignedCampaignIds = await getAssignedCampaignIds(actor)
  if (!isBeneficiaryInOfficerScope(actor, assignedCampaignIds, beneficiary)) {
    throw new PermissionError(action)
  }
}

function applicationTone(status: ApplicationStatus): ActivityTone {
  if (status === 'ELIGIBLE') return 'success'
  if (status === 'INELIGIBLE' || status === 'REJECTED') return 'danger'
  if (status === 'VERIFIED') return 'navy'
  if (status === 'SUBMITTED') return 'info'
  if (status === 'UNDER_REVIEW' || status === 'PENDING_VERIFICATION') return 'warning'
  return 'neutral'
}

export const beneficiaryService = {
  async list(query: BeneficiaryQuery, actor: Actor): Promise<PaginatedResult<Beneficiary>> {
    requirePermission(actor, 'beneficiaries.view', 'view beneficiaries')
    if (actor.role !== 'FIELD_OFFICER') {
      return repositories.beneficiaries.findMany(query)
    }
    const assignedCampaignIds = await getAssignedCampaignIds(actor)
    return repositories.beneficiaries.findMany({
      ...query,
      campaignIds: assignedCampaignIds,
      verifiedBy: actor.id,
    })
  },

  async getById(id: UUID, actor: Actor): Promise<Beneficiary | null> {
    requirePermission(actor, 'beneficiaries.view', 'view beneficiaries')
    const beneficiary = await repositories.beneficiaries.findById(id)
    if (beneficiary) await assertBeneficiaryAccess(actor, beneficiary, 'view this beneficiary')
    return beneficiary
  },

  async getProfile(id: UUID, actor: Actor): Promise<BeneficiaryProfileData> {
    requirePermission(actor, 'beneficiaries.view', 'view beneficiaries')
    const beneficiary = await repositories.beneficiaries.findById(id)
    if (!beneficiary) throw new ServiceError('This beneficiary record no longer exists.')
    await assertBeneficiaryAccess(actor, beneficiary, 'view this beneficiary')

    const [allApplications, allBeneficiaries, campaigns, documents, fraudAlerts, reviews, auditLogs] =
      await Promise.all([
        repositories.applications.findAll(),
        repositories.beneficiaries.findAll(),
        repositories.campaigns.findAll(),
        repositories.documents.findByBeneficiaryId(beneficiary.id),
        repositories.fraudAlerts.findByBeneficiaryId(beneficiary.id),
        repositories.duplicateReviews.findAll(),
        repositories.auditLogs.recent(400),
      ])

    const applications = allApplications.filter(
      (application) => application.beneficiaryId === beneficiary.id,
    )
    const campaignById = new Map(campaigns.map((campaign) => [campaign.id, campaign]))

    const applicationSummaries = applications
      .map((application) => {
        const campaign = campaignById.get(application.campaignId)
        const duplicate = detectDuplicateSummary(buildDuplicateSubjectFromApplication(application), {
          beneficiaries: allBeneficiaries,
          applications: allApplications,
          campaigns,
          reviews,
        })
        return {
          application,
          campaignCode: campaign?.code ?? '—',
          campaignTitle: campaign?.title ?? 'Unknown campaign',
          campaignStatus: campaign?.status ?? null,
          duplicateRisk: duplicate.overallRisk,
        }
      })
      .sort((a, b) => (a.application.submittedAt < b.application.submittedAt ? 1 : -1))

    const activity: BeneficiaryActivityEntry[] = []

    auditLogs
      .filter(
        (entry) =>
          entry.entityId === beneficiary.id &&
          ['Beneficiary', 'Document', 'DuplicateReview'].includes(entry.entityType),
      )
      .forEach((entry) => {
        activity.push({
          id: `audit:${entry.id}`,
          kind: entry.action === 'CREATE' ? 'registered' : entry.action === 'UPDATE' ? 'updated' : 'verified',
          title: entry.summary,
          description: null,
          timestamp: entry.createdAt,
          actorName: entry.actorName,
          tone: entry.action === 'DELETE' ? 'danger' : entry.action === 'CREATE' ? 'info' : 'navy',
        })
      })

    applicationSummaries.forEach(({ application }) => {
      const applicationIdSet = new Set<string>([application.id])
      application.history.forEach((event, index) => {
        activity.push({
          id: `app:${application.id}:status:${index}`,
          kind: 'application',
          title: `${application.code} · ${APPLICATION_STATUS_META[event.status].label}`,
          description: event.note,
          timestamp: event.at,
          actorName: event.byName,
          tone: applicationTone(event.status),
        })
      })
      reviews
        .filter((review) => applicationIdSet.has(review.applicationId))
        .forEach((review) => {
          activity.push({
            id: `review:${review.id}`,
            kind: 'duplicate',
            title:
              review.status === 'CONFIRMED_DUPLICATE'
                ? `Duplicate match confirmed for ${application.code}`
                : `Duplicate match cleared for ${application.code}`,
            description: review.notes ?? review.reasonSummary,
            timestamp: review.reviewedAt ?? review.createdAt,
            actorName: review.reviewerName,
            tone: review.status === 'CONFIRMED_DUPLICATE' ? 'danger' : 'success',
          })
        })
    })

    documents.forEach((document) => {
      activity.push({
        id: `document:${document.id}:uploaded`,
        kind: 'document',
        title: `Document attached: ${DOCUMENT_CATEGORY_LABELS[document.category]}`,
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
              ? `Document verified: ${DOCUMENT_CATEGORY_LABELS[document.category]}`
              : `Document rejected: ${DOCUMENT_CATEGORY_LABELS[document.category]}`,
          description: document.notes,
          timestamp: document.reviewedAt,
          actorName: document.reviewedByName,
          tone: document.status === 'VERIFIED' ? 'success' : 'danger',
        })
      }
    })

    activity.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0))

    const eligibility = evaluateBeneficiaryEligibility({
      beneficiary,
      applications,
      fraudAlerts,
    })

    return {
      beneficiary,
      applications: applicationSummaries,
      documents,
      activity: activity.slice(0, 80),
      eligibility,
      stats: {
        applicationCount: applications.length,
        openApplicationCount: applications.filter(
          (application) => application.status === 'DRAFT' || isApplicationPending(application.status),
        ).length,
        eligibleApplicationCount: applications.filter((application) =>
          isApplicationApproved(application.status),
        ).length,
        documentCount: documents.length,
        verifiedDocumentCount: documents.filter((document) => document.status === 'VERIFIED').length,
        pendingDocumentCount: documents.filter((document) => document.status === 'PENDING').length,
      },
    }
  },

  async create(values: BeneficiaryFormValues, actor: Actor): Promise<Beneficiary> {
    requirePermission(actor, 'beneficiaries.manage', 'register beneficiaries')
    const existing = await repositories.beneficiaries.findAll()
    const nid = values.nid.trim()
    const birthRegistrationNumber = values.birthRegistrationNumber.trim()
    if (nid && existing.some((item) => item.nid === nid)) {
      throw new ServiceError('A beneficiary with this NID already exists. Search by NID before registering.')
    }
    if (
      birthRegistrationNumber &&
      existing.some((item) => item.birthRegistrationNumber === birthRegistrationNumber)
    ) {
      throw new ServiceError(
        'A beneficiary with this birth registration number already exists. Search the registry before registering.',
      )
    }
    const beneficiary = await repositories.beneficiaries.create(toBeneficiaryDto(values))
    await auditService.record(actor, {
      action: 'CREATE',
      entityType: 'Beneficiary',
      entityId: beneficiary.id,
      summary: `Registered beneficiary ${beneficiary.fullName} (${beneficiary.code})`,
    })
    return beneficiary
  },

  async update(id: UUID, values: BeneficiaryFormValues, actor: Actor): Promise<Beneficiary> {
    requirePermission(actor, 'beneficiaries.manage', 'edit beneficiary records')
    const existingBeneficiary = await repositories.beneficiaries.findById(id)
    if (!existingBeneficiary) throw new ServiceError('This beneficiary record no longer exists.')
    const all = await repositories.beneficiaries.findAll()
    const nid = values.nid.trim()
    const birthRegistrationNumber = values.birthRegistrationNumber.trim()
    if (nid && existingBeneficiary.nid !== nid) {
      if (all.some((item) => item.id !== id && item.nid === nid)) {
        throw new ServiceError('Another beneficiary is already registered with this NID.')
      }
    }
    if (
      birthRegistrationNumber &&
      existingBeneficiary.birthRegistrationNumber !== birthRegistrationNumber &&
      all.some((item) => item.id !== id && item.birthRegistrationNumber === birthRegistrationNumber)
    ) {
      throw new ServiceError(
        'Another beneficiary is already registered with this birth registration number.',
      )
    }
    const updated = await repositories.beneficiaries.update(id, toBeneficiaryDto(values))
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'Beneficiary',
      entityId: updated.id,
      summary: `Updated beneficiary ${updated.fullName} (${updated.code})`,
    })
    return updated
  },

  async changeStatus(
    id: UUID,
    status: BeneficiaryStatus,
    note: string | undefined,
    actor: Actor,
  ): Promise<Beneficiary> {
    requirePermission(actor, 'beneficiaries.verify', 'change beneficiary status')
    const existing = await repositories.beneficiaries.findById(id)
    if (!existing) throw new ServiceError('This beneficiary record no longer exists.')
    await assertBeneficiaryAccess(actor, existing, 'verify beneficiaries outside your assigned work')
    if (existing.status === status) return existing
    const updated = await repositories.beneficiaries.updateStatus(id, status, { actorId: actor.id, note })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'Beneficiary',
      entityId: updated.id,
      summary: `Changed ${updated.fullName} from ${BENEFICIARY_STATUS_META[existing.status].label} to ${BENEFICIARY_STATUS_META[status].label}`,
    })
    if (updated.userId) {
      const severity = status === 'VERIFIED' ? 'SUCCESS' : status === 'PENDING' ? 'INFO' : 'WARNING'
      await dispatchNotification({
        userId: updated.userId,
        category: 'VERIFICATION_UPDATE',
        title: `Beneficiary status: ${BENEFICIARY_STATUS_META[status].label}`,
        message:
          status === 'VERIFIED'
            ? 'Your household verification is complete. You are now eligible for relief distributions.'
            : status === 'SUSPENDED'
              ? 'Your household record is temporarily suspended. Contact your union digital centre.'
              : status === 'REJECTED'
                ? 'Your household record was rejected during review. You may appeal at the upazila relief office.'
                : 'Your household record is pending verification. A field officer will contact you.',
        severity,
        href: '/portal',
        related: {
          type: 'VERIFICATION',
          id: updated.id,
          label: updated.code,
          href: '/portal',
        },
        source: 'beneficiary:status',
      })
    }
    return updated
  },

  async remove(id: UUID, actor: Actor): Promise<void> {
    requirePermission(actor, 'beneficiaries.delete', 'delete beneficiary records')
    const existing = await repositories.beneficiaries.findById(id)
    if (!existing) throw new ServiceError('This beneficiary record no longer exists.')
    await assertBeneficiaryAccess(actor, existing, 'delete this beneficiary')
    await repositories.beneficiaries.delete(id)
    await auditService.record(actor, {
      action: 'DELETE',
      entityType: 'Beneficiary',
      entityId: id,
      summary: `Deleted beneficiary ${existing.fullName} (${existing.code})`,
    })
  },
}
