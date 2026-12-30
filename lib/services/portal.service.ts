import { isApplicationApproved, isApplicationRejected } from '@/lib/constants/applications'
import { COMPLAINT_OPEN_STATUSES } from '@/lib/constants/complaints'
import { VERIFICATION_METHOD_LABELS } from '@/lib/constants/labels'
import { repositories } from '@/lib/repositories'
import type {
  Application,
  ApplicationProgressStep,
  ApplicationTimeline,
  ApprovedReliefPackage,
  BeneficiaryPortalData,
  BeneficiaryPortalSummary,
  Campaign,
  Distribution,
  DistributionStatus,
  PortalCampaignOption,
  PortalPackageStatus,

  ReliefPackageItem,
  UUID,
  Verification,
} from '@/lib/types'
import { formatDate, formatDateTime } from '@/lib/utils/format'
import type { Actor } from './audit.service'
import { requirePermission } from './authorization'
import { toBeneficiaryComplaintView } from './complaint.service'
import { evaluateBeneficiaryEligibility } from './eligibility.service'
import { ServiceError } from './errors'

const DISTRIBUTION_STATUS_ORDER: Record<DistributionStatus, number> = {
  COMPLETED: 0,
  CONFIRMED: 1,
  PENDING: 2,
  REQUIRES_REVIEW: 3,
  CANCELLED: 4,
}

function buildApplicationTimeline(
  application: Application,
  campaignTitle: string,
  verification: Verification | undefined,
  distributions: Distribution[],
): ApplicationProgressStep[] {
  const active = distributions.filter((distribution) => distribution.status !== 'CANCELLED')
  const delivered = distributions.filter(
    (distribution) => distribution.status === 'COMPLETED' && distribution.completedAt,
  )
  const confirmed = active.find((distribution) => distribution.status === 'CONFIRMED')
  const pending = active.find((distribution) => distribution.status === 'PENDING')
  const underReview = active.find((distribution) => distribution.status === 'REQUIRES_REVIEW')
  const upcoming = confirmed ?? pending ?? underReview
  const earliestScheduled =
    active.length > 0
      ? [...active].sort((a, b) => (a.distributionDate < b.distributionDate ? -1 : 1))[0]
          .distributionDate
      : null
  const latestDelivered =
    delivered.length > 0
      ? [...delivered].sort((a, b) =>
          (a.completedAt ?? '') < (b.completedAt ?? '') ? 1 : -1,
        )[0].completedAt
      : null

  const draft = application.status === 'DRAFT'
  const approved = isApplicationApproved(application.status)
  const rejected = isApplicationRejected(application.status)

  const submittedStep: ApplicationProgressStep = draft
    ? {
        key: 'submitted',
        title: 'Application submitted',
        description: `${application.code} is saved as a draft and has not been submitted yet.`,
        state: 'current',
        timestamp: null,
      }
    : {
        key: 'submitted',
        title: 'Application submitted',
        description: `${application.code} received for ${campaignTitle}.`,
        state: 'complete',
        timestamp: application.submittedAt,
      }

  let verificationStep: ApplicationProgressStep
  if (!verification) {
    const decided = approved || rejected
    const verifiedWithoutRecord = application.status === 'VERIFIED'
    verificationStep = {
      key: 'verification',
      title: 'Household verification',
      description: decided
        ? 'Household details were verified during the application review.'
        : verifiedWithoutRecord
          ? 'Household details were verified during the application review and await the eligibility decision.'
          : draft
            ? 'Verification starts after the application is submitted.'
            : application.status === 'PENDING_VERIFICATION'
              ? 'A field officer will schedule a visit to verify your household details.'
              : 'A field officer will schedule a visit to verify your household details.',
      state:
        decided || verifiedWithoutRecord
          ? 'complete'
          : application.status === 'PENDING_VERIFICATION'
            ? 'current'
            : 'upcoming',
      timestamp: decided || verifiedWithoutRecord ? application.reviewedAt : null,
    }
  } else if (verification.status === 'VERIFIED') {
    verificationStep = {
      key: 'verification',
      title: 'Household verification',
      description: `${VERIFICATION_METHOD_LABELS[verification.method]} completed${
        verification.score !== null ? ` with a score of ${verification.score}/100` : ''
      }.`,
      state: 'complete',
      timestamp: verification.completedAt ?? verification.scheduledAt,
    }
  } else if (verification.status === 'FLAGGED') {
    verificationStep = {
      key: 'verification',
      title: 'Household verification',
      description:
        verification.findings ?? 'The verification visit raised a concern that needs review.',
      state: 'blocked',
      timestamp: verification.completedAt ?? verification.scheduledAt,
    }
  } else if (verification.status === 'IN_PROGRESS') {
    verificationStep = {
      key: 'verification',
      title: 'Household verification',
      description: `A field officer is completing the ${VERIFICATION_METHOD_LABELS[verification.method].toLowerCase()}.`,
      state: 'current',
      timestamp: verification.scheduledAt,
    }
  } else {
    verificationStep = {
      key: 'verification',
      title: 'Household verification',
      description: `${VERIFICATION_METHOD_LABELS[verification.method]} scheduled for ${formatDateTime(verification.scheduledAt)}.`,
      state:
        application.status === 'SUBMITTED' ||
        application.status === 'UNDER_REVIEW' ||
        application.status === 'PENDING_VERIFICATION'
          ? 'current'
          : 'upcoming',
      timestamp: verification.scheduledAt,
    }
  }

  let decisionStep: ApplicationProgressStep
  if (approved) {
    decisionStep = {
      key: 'decision',
      title: 'Eligibility decision',
      description: application.decisionNotes ?? 'Application approved after eligibility review.',
      state: 'complete',
      timestamp: application.reviewedAt ?? application.submittedAt,
    }
  } else if (rejected) {
    decisionStep = {
      key: 'decision',
      title: 'Eligibility decision',
      description: application.decisionNotes ?? 'Application was rejected during the review.',
      state: 'blocked',
      timestamp: application.reviewedAt ?? application.submittedAt,
    }
  } else if (
    application.status === 'UNDER_REVIEW' ||
    application.status === 'PENDING_VERIFICATION' ||
    application.status === 'VERIFIED'
  ) {
    const verificationComplete =
      application.status === 'VERIFIED' || verification?.status === 'VERIFIED'
    decisionStep = {
      key: 'decision',
      title: 'Eligibility decision',
      description: verificationComplete
        ? 'A reviewer is finalising the eligibility decision.'
        : 'The decision is recorded once household verification is complete.',
      state: verificationComplete ? 'current' : 'upcoming',
      timestamp: null,
    }
  } else {
    decisionStep = {
      key: 'decision',
      title: 'Eligibility decision',
      description: 'The decision will be recorded after the verification visit.',
      state: 'upcoming',
      timestamp: null,
    }
  }

  const packageStep: ApplicationProgressStep = approved
    ? {
        key: 'package',
        title: 'Relief package approved',
        description: 'The household relief package has been approved for distribution.',
        state: 'complete',
        timestamp: application.reviewedAt ?? application.submittedAt,
      }
    : {
        key: 'package',
        title: 'Relief package approved',
        description: 'Available once the application is approved.',
        state: 'upcoming',
        timestamp: null,
      }

  let scheduledStep: ApplicationProgressStep
  let deliveredStep: ApplicationProgressStep
  if (!approved) {
    scheduledStep = {
      key: 'scheduled',
      title: 'Distribution scheduled',
      description: 'The distribution schedule is shared once the package is approved.',
      state: 'upcoming',
      timestamp: null,
    }
    deliveredStep = {
      key: 'delivered',
      title: 'Relief delivered',
      description: 'Relief items are handed over after the distribution is scheduled.',
      state: 'upcoming',
      timestamp: null,
    }
  } else if (active.length === 0) {
    scheduledStep = {
      key: 'scheduled',
      title: 'Distribution scheduled',
      description: 'Your relief items will be scheduled at your local distribution point.',
      state: 'current',
      timestamp: null,
    }
    deliveredStep = {
      key: 'delivered',
      title: 'Relief delivered',
      description: 'Delivery updates will appear here once the distribution is completed.',
      state: 'upcoming',
      timestamp: null,
    }
  } else {
    scheduledStep = {
      key: 'scheduled',
      title: 'Distribution scheduled',
      description: `${active.length} relief package${active.length === 1 ? '' : 's'} scheduled for distribution.`,
      state: 'complete',
      timestamp: earliestScheduled,
    }
    if (delivered.length === active.length) {
      deliveredStep = {
        key: 'delivered',
        title: 'Relief delivered',
        description: `All ${active.length} relief package${active.length === 1 ? ' was' : 's were'} delivered to your household.`,
        state: 'complete',
        timestamp: latestDelivered,
      }
    } else if (delivered.length > 0) {
      deliveredStep = {
        key: 'delivered',
        title: 'Relief delivered',
        description: `${delivered.length} of ${active.length} relief packages received${
          upcoming ? `; next handover scheduled for ${formatDate(upcoming.distributionDate)}` : ''
        }.`,
        state: 'current',
        timestamp: latestDelivered,
      }
    } else if (confirmed) {
      deliveredStep = {
        key: 'delivered',
        title: 'Relief delivered',
        description: `Your relief package is confirmed for handover at ${confirmed.locationLabel} on ${formatDateTime(confirmed.distributionDate)}.`,
        state: 'current',
        timestamp: confirmed.distributionDate,
      }
    } else if (pending) {
      deliveredStep = {
        key: 'delivered',
        title: 'Relief delivered',
        description: `Handover is scheduled for ${formatDateTime(pending.distributionDate)}.`,
        state: 'current',
        timestamp: pending.distributionDate,
      }
    } else if (underReview) {
      deliveredStep = {
        key: 'delivered',
        title: 'Relief delivered',
        description: 'Your distribution record is being reviewed by the relief desk.',
        state: 'current',
        timestamp: underReview.distributionDate,
      }
    } else {
      deliveredStep = {
        key: 'delivered',
        title: 'Relief delivered',
        description: 'Awaiting a delivery date.',
        state: 'upcoming',
        timestamp: null,
      }
    }
  }

  return [submittedStep, verificationStep, decisionStep, packageStep, scheduledStep, deliveredStep]
}

function packageStatusFromItems(items: ReliefPackageItem[]): PortalPackageStatus {
  if (items.length === 0) return 'AWAITING'
  const active = items.filter((item) => item.status !== 'CANCELLED')
  if (active.length === 0) return 'CANCELLED'
  if (active.every((item) => item.status === 'COMPLETED')) return 'COMPLETED'
  if (active.some((item) => item.status === 'CONFIRMED')) return 'CONFIRMED'
  if (active.some((item) => item.status === 'PENDING')) return 'PENDING'
  return 'REQUIRES_REVIEW'
}

export const portalService = {
  async getData(actor: Actor): Promise<BeneficiaryPortalData> {
    requirePermission(actor, 'portal.view', 'open the beneficiary portal')
    const beneficiary = await repositories.beneficiaries.findByUserId(actor.id)
    if (!beneficiary) {
      throw new ServiceError('No beneficiary profile is linked to this account. Contact your union digital centre.')
    }

    const [applications, distributions, notifications, complaints, campaigns, verifications, fraudAlerts] =
      await Promise.all([
        repositories.applications.findByBeneficiaryId(beneficiary.id),
        repositories.distributions.findByBeneficiaryId(beneficiary.id),
        repositories.notifications.findByUser(actor.id),
        repositories.complaints.findByBeneficiaryId(beneficiary.id),
        repositories.campaigns.findAll(),
        repositories.verifications.findByBeneficiaryId(beneficiary.id),
        repositories.fraudAlerts.findByBeneficiaryId(beneficiary.id),
      ])

    const campaignTitles = new Map(campaigns.map((campaign) => [campaign.id, campaign.title]))
    const applicationById = new Map(applications.map((application) => [application.id, application]))

    const sortedApplications = [...applications].sort((a, b) =>
      a.submittedAt < b.submittedAt ? 1 : -1,
    )
    const applicationsWithCampaign = sortedApplications.map((application) => ({
      application,
      campaignTitle: campaignTitles.get(application.campaignId) ?? 'Unknown campaign',
    }))

    const sortedVerifications = [...verifications].sort((a, b) => {
      const left = a.completedAt ?? a.scheduledAt
      const right = b.completedAt ?? b.scheduledAt
      return left < right ? 1 : left > right ? -1 : 0
    })

    const eligibility = evaluateBeneficiaryEligibility({
      beneficiary,
      applications,
      fraudAlerts,
    })

    /* --------------------------- Approved relief package -------------------- */
    const approvedApplications = sortedApplications
      .filter((application) => isApplicationApproved(application.status))
      .sort((a, b) => {
        const left = a.reviewedAt ?? a.submittedAt
        const right = b.reviewedAt ?? b.submittedAt
        return left < right ? 1 : -1
      })
    const latestApproved = approvedApplications[0] ?? null
    let approvedPackage: ApprovedReliefPackage | null = null

    if (latestApproved) {
      const packageItems: ReliefPackageItem[] = distributions
        .filter((distribution) => distribution.campaignId === latestApproved.campaignId)
        .flatMap((distribution) =>
          distribution.items.map((line) => ({
            distributionId: distribution.id,
            inventoryItemId: line.inventoryItemId,
            name: line.name,
            unit: line.unit,
            quantity: line.quantity,
            valueBdt: line.lineValueBdt,
            status: distribution.status,
            scheduledAt: distribution.distributionDate,
            deliveredAt: distribution.completedAt,
            packageName: distribution.packageName,
          })),
        )
        .sort(
          (a, b) =>
            DISTRIBUTION_STATUS_ORDER[a.status] - DISTRIBUTION_STATUS_ORDER[b.status] ||
            (a.scheduledAt < b.scheduledAt ? 1 : -1),
        )

      approvedPackage = {
        applicationId: latestApproved.id,
        applicationCode: latestApproved.code,
        campaignId: latestApproved.campaignId,
        campaignTitle: campaignTitles.get(latestApproved.campaignId) ?? 'Unknown campaign',
        approvedAt: latestApproved.reviewedAt,
        status: packageStatusFromItems(packageItems),
        items: packageItems,
        totalValueBdt: packageItems
          .filter((item) => item.status !== 'CANCELLED')
          .reduce((total, item) => total + item.valueBdt, 0),
      }
    }

    /* ------------------------------ Progress timelines ---------------------- */
    const applicationTimelines: ApplicationTimeline[] = sortedApplications.map((application) => ({
      applicationId: application.id,
      applicationCode: application.code,
      campaignTitle: campaignTitles.get(application.campaignId) ?? 'Unknown campaign',
      status: application.status,
      steps: buildApplicationTimeline(
        application,
        campaignTitles.get(application.campaignId) ?? 'Unknown campaign',
        verifications.find((verification) => verification.applicationId === application.id),
        distributions.filter(
          (distribution) => distribution.campaignId === application.campaignId,
        ),
      ),
    }))

    /* --------------------------------- Summary ------------------------------ */
    const deliveredDistributions = distributions.filter(
      (distribution) => distribution.status === 'COMPLETED',
    )
    const openComplaints = complaints.filter((complaint) =>
      COMPLAINT_OPEN_STATUSES.includes(complaint.status),
    ).length
    const summary: BeneficiaryPortalSummary = {
      applicationCount: applications.length,
      approvedApplications: approvedApplications.length,
      deliveredPackages: deliveredDistributions.length,
      upcomingDeliveries: distributions.filter((distribution) =>
        ['PENDING', 'CONFIRMED', 'REQUIRES_REVIEW'].includes(distribution.status),
      ).length,
      receivedValueBdt: deliveredDistributions.reduce(
        (total, distribution) => total + distribution.estimatedValueBdt,
        0,
      ),
      unreadNotifications: notifications.filter((notification) => !notification.read).length,
      totalNotifications: notifications.length,
      openComplaints,
      totalComplaints: complaints.length,
    }

    const enrolledCampaigns: PortalCampaignOption[] = beneficiary.campaignIds
      .map((campaignId) => campaigns.find((campaign) => campaign.id === campaignId))
      .filter((campaign): campaign is Campaign => Boolean(campaign))
      .map((campaign) => ({
        id: campaign.id,
        code: campaign.code,
        title: campaign.title,
        status: campaign.status,
      }))

    return {
      beneficiary,
      campaigns: enrolledCampaigns,
      applications: applicationsWithCampaign,
      distributions: distributions.map((distribution) => ({
        distribution,
        campaignTitle: campaignTitles.get(distribution.campaignId) ?? 'Unknown campaign',
        packageName: distribution.packageName,
        itemCount: distribution.items.length,
      })),
      notifications,
      complaints: [...complaints]
        .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))
        .map((complaint) =>
          toBeneficiaryComplaintView(
            complaint,
            complaint.campaignId
              ? (campaignTitles.get(complaint.campaignId) ?? 'Relief campaign')
              : 'General grievance',
          ),
        ),
      openComplaints,
      verification: sortedVerifications[0] ?? null,
      verifications: sortedVerifications.map((verification) => {
        const application = applicationById.get(verification.applicationId)
        return {
          verification,
          campaignTitle: application
            ? (campaignTitles.get(application.campaignId) ?? 'Unknown campaign')
            : 'Unknown campaign',
        }
      }),
      eligibility,
      approvedPackage,
      applicationTimelines,
      summary,
    }
  },

  async markNotificationRead(actor: Actor, notificationId: UUID): Promise<void> {
    requirePermission(actor, 'portal.view', 'manage portal notices')
    const notifications = await repositories.notifications.findByUser(actor.id)
    if (!notifications.some((item) => item.id === notificationId)) {
      throw new ServiceError('That notification could not be found.')
    }
    await repositories.notifications.markRead(notificationId, true)
  },

  async markAllRead(actor: Actor): Promise<void> {
    requirePermission(actor, 'portal.view', 'manage portal notices')
    await repositories.notifications.markAllRead(actor.id)
  },
}
