import {
  isApplicationApproved,
  isApplicationPending,
} from '@/lib/constants/applications'
import { DEFAULT_CAMPAIGN_ELIGIBILITY_RULES } from '@/lib/constants/campaigns'
import { BENEFICIARY_STATUS_META, ELIGIBILITY_RESULT_META } from '@/lib/constants/labels'
import { ELIGIBILITY_OVERRIDE_REASON_MIN } from '@/lib/constants/verification'
import { repositories } from '@/lib/repositories'
import type {
  Application,
  ApplicationStatus,
  Beneficiary,
  CampaignEligibilityRules,
  EligibilityAssessment,
  EligibilityAssessmentEvent,
  EligibilityAssessmentQuery,
  EligibilityAssessmentRow,
  EligibilityCampaignCriteriaRow,
  EligibilityCheck,
  EligibilityDashboardData,
  EligibilityDetailData,
  EligibilityEvaluation,
  EligibilityHistoryItem,
  EligibilityOverviewStats,
  EligibilityOverrideRecord,
  EligibilityResult,
  EligibilityRuleOutcome,
  EligibilityStatus,
  FraudAlert,
  PaginatedResult,
  UUID,
} from '@/lib/types'
import { formatBdt, formatDate } from '@/lib/utils/format'
import { generateId } from '@/lib/utils/id'
import { auditService, type Actor } from './audit.service'
import { dispatchNotification } from './notification.service'
import { requirePermission } from './authorization'
import { evaluateEligibilityRules } from './eligibility-rules'
import { ServiceError } from './errors'

/**
 * Household eligibility rules shared by dashboards, the beneficiary portal and
 * campaign eligibility configuration. Eligibility is always derived from
 * repository records; a campaign can override the income ceiling, verification,
 * application, fraud and household-size criteria.
 */
export const ELIGIBILITY_INCOME_CEILING_BDT = DEFAULT_CAMPAIGN_ELIGIBILITY_RULES.maxMonthlyIncomeBdt

export function isBlockingFraudAlert(alert: FraudAlert): boolean {
  return (
    (alert.status === 'OPEN' || alert.status === 'UNDER_INVESTIGATION') &&
    (alert.severity === 'HIGH' || alert.severity === 'CRITICAL')
  )
}

export function evaluateBeneficiaryEligibility(input: {
  beneficiary: Beneficiary
  applications: Application[]
  fraudAlerts: FraudAlert[]
  rules?: CampaignEligibilityRules
}): EligibilityEvaluation {
  const { beneficiary, applications, fraudAlerts } = input
  const rules = input.rules ?? DEFAULT_CAMPAIGN_ELIGIBILITY_RULES

  const blockingAlerts = fraudAlerts.filter(isBlockingFraudAlert)
  const submittedApplications = applications.filter((application) => application.status !== 'DRAFT')
  const hasApprovedApplication = submittedApplications.some((application) =>
    isApplicationApproved(application.status),
  )
  const hasPending = submittedApplications.some((application) =>
    isApplicationPending(application.status),
  )

  const verificationRequired = rules.requireVerifiedHousehold
  const approvalRequired = rules.requireApprovedApplication
  const fraudCheckRequired = rules.excludeOpenFraudAlerts

  const verificationPassed = !verificationRequired || beneficiary.status === 'VERIFIED'
  const incomePassed = beneficiary.monthlyIncomeBdt <= rules.maxMonthlyIncomeBdt
  const applicationPassed = !approvalRequired || hasApprovedApplication
  const fraudPassed = !fraudCheckRequired || blockingAlerts.length === 0
  const householdPassed =
    beneficiary.householdSize >= rules.minHouseholdSize &&
    beneficiary.householdSize <= rules.maxHouseholdSize
  const hasCustomHouseholdBounds = rules.minHouseholdSize > 1 || rules.maxHouseholdSize < 12

  const verificationDetail = !verificationRequired
    ? 'This campaign does not require household verification.'
    : verificationPassed
      ? `Household verified${beneficiary.verifiedAt ? ` on ${formatDate(beneficiary.verifiedAt)}` : ''}.`
      : beneficiary.status === 'PENDING'
        ? 'A field verification visit is still pending for this household.'
        : `Household record is marked ${BENEFICIARY_STATUS_META[beneficiary.status].label.toLowerCase()}.`

  const applicationDetail = !approvalRequired
    ? 'This campaign does not require an approved application.'
    : hasApprovedApplication
      ? 'At least one relief application has been approved.'
      : hasPending
        ? 'An application is submitted and awaiting a decision.'
        : 'No approved application is linked to this household yet.'

  const fraudDetail = !fraudCheckRequired
    ? 'This campaign does not exclude households for open fraud alerts.'
    : fraudPassed
      ? 'No high or critical fraud alert is open for this household.'
      : `${blockingAlerts.length} high-severity fraud ${blockingAlerts.length === 1 ? 'alert is' : 'alerts are'} open for this household.`

  const checks: EligibilityCheck[] = [
    {
      key: 'verification',
      label: 'Household verification',
      passed: verificationPassed,
      detail: verificationDetail,
    },
    {
      key: 'income',
      label: `Monthly income within ${formatBdt(rules.maxMonthlyIncomeBdt)} ceiling`,
      passed: incomePassed,
      detail: `Declared household income is ${formatBdt(beneficiary.monthlyIncomeBdt)} per month.`,
    },
    {
      key: 'application',
      label: 'Approved relief application',
      passed: applicationPassed,
      detail: applicationDetail,
    },
    {
      key: 'fraud',
      label: 'No active high-severity fraud alert',
      passed: fraudPassed,
      detail: fraudDetail,
    },
  ]

  if (hasCustomHouseholdBounds) {
    checks.push({
      key: 'household',
      label: `Household size between ${rules.minHouseholdSize} and ${rules.maxHouseholdSize} members`,
      passed: householdPassed,
      detail: `Household has ${beneficiary.householdSize} members.`,
    })
  }

  let status: EligibilityStatus
  let summary: string

  if (beneficiary.status === 'SUSPENDED' || beneficiary.status === 'REJECTED') {
    status = 'NOT_ELIGIBLE'
    summary = 'The household record is not in good standing, so relief eligibility is on hold.'
  } else if (!incomePassed) {
    status = 'NOT_ELIGIBLE'
    summary = `Declared household income exceeds the campaign ceiling of ${formatBdt(rules.maxMonthlyIncomeBdt)}.`
  } else if (!householdPassed) {
    status = 'NOT_ELIGIBLE'
    summary = `Household size falls outside the campaign range of ${rules.minHouseholdSize}–${rules.maxHouseholdSize} members.`
  } else if (!fraudPassed) {
    status = 'NOT_ELIGIBLE'
    summary = 'Relief is paused while a high-severity fraud alert is reviewed.'
  } else if (verificationRequired && beneficiary.status === 'PENDING') {
    status = 'PENDING'
    summary = 'Eligibility will be confirmed after the field verification visit.'
  } else if (!applicationPassed) {
    if (hasPending || submittedApplications.length === 0) {
      status = 'PENDING'
      summary = 'The household is verified; eligibility is awaiting an approved application.'
    } else {
      status = 'NOT_ELIGIBLE'
      summary = 'No application for this household has been approved as eligible.'
    }
  } else {
    status = 'ELIGIBLE'
    summary = 'The household meets the campaign eligibility criteria for relief.'
  }

  return { status, summary, checks, incomeCeilingBdt: rules.maxMonthlyIncomeBdt }
}

/* -------------------------------------------------------------------------- */
/*                Phase 07 — persisted eligibility assessments                */
/* -------------------------------------------------------------------------- */

const ASSESSMENT_ENGINE_NAME = 'Eligibility engine (automated)'

function paginateAssessmentRows<T>(rows: T[], page: number, pageSize: number): PaginatedResult<T> {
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

async function computeRuleOutcome(application: Application): Promise<{
  beneficiary: Beneficiary
  campaign: NonNullable<Awaited<ReturnType<typeof repositories.campaigns.findById>>>
  verificationCase: Awaited<ReturnType<typeof repositories.verificationCases.findByApplicationId>>
  outcome: EligibilityRuleOutcome
} | null> {
  const [beneficiary, campaign, verificationCase, documents, fraudAlerts, reviews] = await Promise.all([
    repositories.beneficiaries.findById(application.beneficiaryId),
    repositories.campaigns.findById(application.campaignId),
    repositories.verificationCases.findByApplicationId(application.id),
    repositories.documents.findByBeneficiaryId(application.beneficiaryId),
    repositories.fraudAlerts.findByBeneficiaryId(application.beneficiaryId),
    repositories.duplicateReviews.findByApplication(application.id),
  ])
  if (!beneficiary || !campaign) return null
  const outcome = evaluateEligibilityRules({
    beneficiary,
    application,
    campaign,
    verificationCase,
    documents,
    fraudAlerts,
    duplicateConfirmed: reviews.some((review) => review.status === 'CONFIRMED_DUPLICATE'),
    rules: campaign.eligibilityRules,
  })
  return { beneficiary, campaign, verificationCase, outcome }
}

function baseExplanation(explanation: string): string {
  const marker = ' Administrative override by '
  const index = explanation.indexOf(marker)
  return index === -1 ? explanation : explanation.slice(0, index)
}

function summarizeCriteria(criteria: EligibilityAssessment['criteria']): {
  passed: number
  failed: number
  total: number
} {
  const required = criteria.filter((criterion) => criterion.required)
  const passed = required.filter((criterion) => criterion.passed).length
  return { passed, failed: required.length - passed, total: required.length }
}

async function loadAssessmentRows(): Promise<EligibilityAssessmentRow[]> {
  const [applications, assessments, beneficiaries, campaigns, reviews] = await Promise.all([
    repositories.applications.findAll(),
    repositories.eligibilityAssessments.findAll(),
    repositories.beneficiaries.findAll(),
    repositories.campaigns.findAll(),
    repositories.duplicateReviews.findAll(),
  ])
  const beneficiaryById = new Map(beneficiaries.map((item) => [item.id, item]))
  const campaignById = new Map(campaigns.map((item) => [item.id, item]))

  const latestByApplication = new Map<UUID, EligibilityAssessment>()
  ;[...assessments]
    .sort((a, b) => (a.assessedAt < b.assessedAt ? 1 : a.assessedAt > b.assessedAt ? -1 : 0))
    .forEach((assessment) => {
      if (!latestByApplication.has(assessment.applicationId)) {
        latestByApplication.set(assessment.applicationId, assessment)
      }
    })

  const assessable = applications.filter(
    (application) =>
      latestByApplication.has(application.id) ||
      ['VERIFIED', 'ELIGIBLE', 'INELIGIBLE'].includes(application.status),
  )

  return assessable
    .map<EligibilityAssessmentRow>((application) => {
      const assessment = latestByApplication.get(application.id) ?? null
      const beneficiary = beneficiaryById.get(application.beneficiaryId)
      const campaign = campaignById.get(application.campaignId)
      const counts = assessment
        ? summarizeCriteria(assessment.criteria)
        : { passed: 0, failed: 0, total: 0 }
      const duplicateConfirmed = reviews.some(
        (review) =>
          review.applicationId === application.id && review.status === 'CONFIRMED_DUPLICATE',
      )
      return {
        assessmentId: assessment?.id ?? null,
        applicationId: application.id,
        applicationCode: application.code,
        applicationStatus: application.status,
        beneficiaryId: application.beneficiaryId,
        beneficiaryName: beneficiary?.fullName ?? application.personal.fullName,
        beneficiaryCode: beneficiary?.code ?? '—',
        campaignId: application.campaignId,
        campaignCode: campaign?.code ?? '—',
        campaignTitle: campaign?.title ?? 'Unknown campaign',
        result: assessment?.result ?? null,
        automaticResult: assessment?.automaticResult ?? null,
        passedCriteria: counts.passed,
        failedCriteria: counts.failed,
        totalCriteria: counts.total,
        assessedAt: assessment?.assessedAt ?? null,
        reviewingOfficerName: assessment?.reviewedByName ?? null,
        overrideCount: assessment?.overrides.length ?? 0,
        hasConfirmedDuplicate: duplicateConfirmed,
        isOverridden: Boolean(assessment && assessment.overrides.length > 0),
      }
    })
    .sort((a, b) => {
      if (!a.assessedAt && !b.assessedAt) return a.beneficiaryName.localeCompare(b.beneficiaryName)
      if (!a.assessedAt) return -1
      if (!b.assessedAt) return 1
      return a.assessedAt < b.assessedAt ? 1 : -1
    })
}

function buildHistoryItems(
  assessments: EligibilityAssessment[],
  applicationById: Map<UUID, Application>,
  beneficiaryById: Map<UUID, Beneficiary>,
  campaignById: Map<UUID, { title: string }>,
): EligibilityHistoryItem[] {
  const items: EligibilityHistoryItem[] = []
  assessments.forEach((assessment) => {
    const application = applicationById.get(assessment.applicationId)
    assessment.history.forEach((event) => {
      items.push({
        id: `${assessment.id}:${event.id}`,
        assessmentId: assessment.id,
        assessmentCode: assessment.code,
        applicationId: assessment.applicationId,
        applicationCode: application?.code ?? '—',
        beneficiaryName:
          beneficiaryById.get(assessment.beneficiaryId)?.fullName ??
          application?.personal.fullName ??
          'Unknown household',
        campaignTitle: campaignById.get(assessment.campaignId)?.title ?? 'Unknown campaign',
        kind: event.kind,
        title: event.title,
        description: event.description,
        result: event.result,
        at: event.at,
        byName: event.byName,
      })
    })
  })
  return items.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
}

async function notifyEligibilityOutcome(
  application: Application,
  result: EligibilityResult,
  campaignTitle: string,
  assessmentCode: string,
): Promise<void> {
  if (result !== 'ELIGIBLE' && result !== 'INELIGIBLE') return
  const beneficiary = await repositories.beneficiaries.findById(application.beneficiaryId)
  if (!beneficiary?.userId) return
  await dispatchNotification({
    userId: beneficiary.userId,
    category: 'ELIGIBILITY_DECISION',
    title: result === 'ELIGIBLE' ? 'You are eligible for relief' : 'Eligibility decision recorded',
    message:
      result === 'ELIGIBLE'
        ? `Your household is eligible for ${campaignTitle} (${application.code}). Distribution scheduling will follow.`
        : `Your household was assessed as not eligible for ${campaignTitle} (${application.code}). Contact your union parishad to review the decision.`,
    severity: result === 'ELIGIBLE' ? 'SUCCESS' : 'WARNING',
    href: '/portal',
    related: {
      type: 'ELIGIBILITY',
      id: application.id,
      label: assessmentCode,
      href: '/portal',
    },
    source: 'eligibility:outcome',
  })
}

async function applyResultToApplication(params: {
  application: Application
  result: EligibilityResult
  note: string
  actorId: UUID | null
  byId: UUID | null
  byName: string
}): Promise<Application> {
  const { application, result } = params
  let target: ApplicationStatus | null = null
  if (result === 'ELIGIBLE') target = 'ELIGIBLE'
  else if (result === 'INELIGIBLE') target = 'INELIGIBLE'
  else if (application.status === 'ELIGIBLE' || application.status === 'INELIGIBLE') target = 'VERIFIED'
  if (!target || target === application.status) return application

  const now = new Date().toISOString()
  const reverting = target === 'VERIFIED'
  return repositories.applications.update(application.id, {
    status: target,
    reviewedAt: reverting ? null : now,
    reviewedBy: reverting ? null : (params.byId ?? application.reviewedBy),
    decisionNotes: reverting ? null : params.note,
    lastUpdatedBy: params.actorId,
    history: [
      ...application.history,
      { status: target, at: now, byId: params.byId, byName: params.byName, note: params.note },
    ],
  })
}

async function runAutomaticAssessment(
  application: Application,
  actor: Actor,
): Promise<EligibilityAssessment> {
  const computed = await computeRuleOutcome(application)
  if (!computed) throw new ServiceError('The application, household or campaign record no longer exists.')
  const { beneficiary, campaign, outcome } = computed
  const now = new Date().toISOString()
  const automaticResult = outcome.result

  const history: EligibilityAssessmentEvent[] = [
    {
      id: generateId(),
      kind: 'assessed',
      title: 'Automatic assessment completed',
      description: outcome.explanation,
      at: now,
      byId: null,
      byName: ASSESSMENT_ENGINE_NAME,
      result: automaticResult,
    },
  ]

  const assessment = await repositories.eligibilityAssessments.create({
    applicationId: application.id,
    beneficiaryId: application.beneficiaryId,
    campaignId: application.campaignId,
    result: automaticResult,
    automaticResult,
    explanation: outcome.explanation,
    criteria: outcome.criteria,
    assessedAt: now,
    assessedById: null,
    assessedByName: ASSESSMENT_ENGINE_NAME,
    reviewedById: null,
    reviewedByName: null,
    reviewedAt: null,
    rulesSnapshot: { ...campaign.eligibilityRules },
    overrides: [],
    history,
  })

  const updatedApplication = await applyResultToApplication({
    application,
    result: automaticResult,
    note: outcome.explanation,
    actorId: actor.id,
    byId: null,
    byName: ASSESSMENT_ENGINE_NAME,
  })

  await auditService.record(actor, {
    action: 'CREATE',
    entityType: 'EligibilityAssessment',
    entityId: assessment.id,
    summary: `Eligibility assessment ${assessment.code} for ${application.code} (${beneficiary.fullName}): ${ELIGIBILITY_RESULT_META[automaticResult].label} — ${campaign.title}`,
  })
  if (updatedApplication.status !== application.status) {
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'Application',
      entityId: application.id,
      summary: `Application ${application.code}: ${application.status} → ${updatedApplication.status} from eligibility assessment ${assessment.code}`,
    })
  }
  await notifyEligibilityOutcome(application, automaticResult, campaign.title, assessment.code)
  return assessment
}

/** Used by the field verification workflow after a report is accepted as verified. */
export async function runAutomaticEligibilityAssessment(
  applicationId: UUID,
  actor: Actor,
): Promise<EligibilityAssessment> {
  const application = await repositories.applications.findById(applicationId)
  if (!application) throw new ServiceError('This application no longer exists.')
  return runAutomaticAssessment(application, actor)
}

export const eligibilityService = {
  async list(
    query: EligibilityAssessmentQuery,
    actor: Actor,
  ): Promise<PaginatedResult<EligibilityAssessmentRow>> {
    requirePermission(actor, 'eligibility.view', 'view eligibility assessments')
    const rows = await loadAssessmentRows()
    const search = (query.search ?? '').trim().toLowerCase()

    let filtered = rows
    if (search) {
      filtered = filtered.filter((row) =>
        [
          row.applicationCode,
          row.beneficiaryName,
          row.beneficiaryCode,
          row.campaignCode,
          row.campaignTitle,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search),
      )
    }
    if (query.result && query.result !== 'ALL') {
      filtered =
        query.result === 'NOT_ASSESSED'
          ? filtered.filter((row) => row.result === null)
          : filtered.filter((row) => row.result === query.result)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      filtered = filtered.filter((row) => row.campaignId === query.campaignId)
    }
    if (query.overriddenOnly) {
      filtered = filtered.filter((row) => row.isOverridden)
    }

    const sortBy = query.sortBy ?? 'assessedAt'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    filtered = [...filtered].sort((a, b) => {
      if (sortBy === 'beneficiaryName') {
        return a.beneficiaryName.localeCompare(b.beneficiaryName) * direction
      }
      if (sortBy === 'result') {
        const order: Array<EligibilityResult | null> = [
          'REQUIRES_REVIEW',
          'PENDING',
          'ELIGIBLE',
          'INELIGIBLE',
          null,
        ]
        return (order.indexOf(a.result) - order.indexOf(b.result)) * direction
      }
      if (!a.assessedAt && !b.assessedAt) return 0
      if (!a.assessedAt) return 1
      if (!b.assessedAt) return -1
      return (a.assessedAt < b.assessedAt ? -1 : a.assessedAt > b.assessedAt ? 1 : 0) * direction
    })

    return paginateAssessmentRows(filtered, query.page, query.pageSize)
  },

  async getDashboard(actor: Actor): Promise<EligibilityDashboardData> {
    requirePermission(actor, 'eligibility.view', 'view eligibility assessments')
    const [rows, campaigns, assessments, applications, beneficiaries] = await Promise.all([
      loadAssessmentRows(),
      repositories.campaigns.findAll(),
      repositories.eligibilityAssessments.findAll(),
      repositories.applications.findAll(),
      repositories.beneficiaries.findAll(),
    ])

    const assessedRows = rows.filter((row) => row.result !== null)
    const stats: EligibilityOverviewStats = {
      assessed: assessedRows.length,
      eligible: assessedRows.filter((row) => row.result === 'ELIGIBLE').length,
      ineligible: assessedRows.filter((row) => row.result === 'INELIGIBLE').length,
      requiresReview: assessedRows.filter((row) => row.result === 'REQUIRES_REVIEW').length,
      pending: assessedRows.filter((row) => row.result === 'PENDING').length,
      overridden: assessedRows.filter((row) => row.isOverridden).length,
      awaitingAssessment: rows.filter((row) => row.result === null).length,
      passedCriteriaTotal: assessedRows.reduce((total, row) => total + row.passedCriteria, 0),
      failedCriteriaTotal: assessedRows.reduce((total, row) => total + row.failedCriteria, 0),
    }

    const campaignCriteria: EligibilityCampaignCriteriaRow[] = [...campaigns]
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((campaign) => {
        const campaignRows = assessedRows.filter((row) => row.campaignId === campaign.id)
        return {
          campaignId: campaign.id,
          code: campaign.code,
          title: campaign.title,
          status: campaign.status,
          rules: campaign.eligibilityRules,
          assessed: campaignRows.length,
          eligible: campaignRows.filter((row) => row.result === 'ELIGIBLE').length,
          ineligible: campaignRows.filter((row) => row.result === 'INELIGIBLE').length,
          requiresReview: campaignRows.filter((row) => row.result === 'REQUIRES_REVIEW').length,
          pending: campaignRows.filter((row) => row.result === 'PENDING').length,
        }
      })

    const recentHistory = buildHistoryItems(
      assessments,
      new Map(applications.map((item) => [item.id, item])),
      new Map(beneficiaries.map((item) => [item.id, item])),
      new Map(campaigns.map((item) => [item.id, { title: item.title }])),
    ).slice(0, 8)

    return { stats, campaignCriteria, recentHistory }
  },

  async getDetail(id: UUID, actor: Actor): Promise<EligibilityDetailData> {
    requirePermission(actor, 'eligibility.view', 'view eligibility assessments')
    const assessment = await repositories.eligibilityAssessments.findById(id)
    if (!assessment) throw new ServiceError('This eligibility assessment no longer exists.')
    const application = await repositories.applications.findById(assessment.applicationId)
    if (!application) throw new ServiceError('The application linked to this assessment no longer exists.')
    const [beneficiary, campaign, verificationCase, computed] = await Promise.all([
      repositories.beneficiaries.findById(assessment.beneficiaryId),
      repositories.campaigns.findById(assessment.campaignId),
      repositories.verificationCases.findByApplicationId(assessment.applicationId),
      computeRuleOutcome(application),
    ])
    const current: EligibilityRuleOutcome = computed?.outcome ?? {
      result: assessment.result,
      criteria: assessment.criteria,
      explanation: assessment.explanation,
    }
    const rulesChanged = Boolean(
      campaign && JSON.stringify(campaign.eligibilityRules) !== JSON.stringify(assessment.rulesSnapshot),
    )
    return {
      assessment,
      application,
      beneficiary,
      campaign,
      verificationCase,
      current,
      rulesChanged,
    }
  },

  async assess(applicationId: UUID, actor: Actor): Promise<EligibilityAssessment> {
    requirePermission(actor, 'eligibility.assess', 'run eligibility assessments')
    const application = await repositories.applications.findById(applicationId)
    if (!application) throw new ServiceError('This application no longer exists.')
    if (application.status === 'PENDING_VERIFICATION' || application.status === 'UNDER_REVIEW' || application.status === 'SUBMITTED') {
      throw new ServiceError(
        'Field verification must be completed before an eligibility assessment can be run.',
      )
    }
    if (!['VERIFIED', 'ELIGIBLE', 'INELIGIBLE'].includes(application.status)) {
      throw new ServiceError(
        'Eligibility can only be assessed for verified, eligible or ineligible applications.',
      )
    }
    return runAutomaticAssessment(application, actor)
  },

  async override(
    assessmentId: UUID,
    input: { result: EligibilityResult; reason: string },
    actor: Actor,
  ): Promise<EligibilityAssessment> {
    requirePermission(actor, 'eligibility.override', 'override eligibility assessments')
    const assessment = await repositories.eligibilityAssessments.findById(assessmentId)
    if (!assessment) throw new ServiceError('This eligibility assessment no longer exists.')
    const application = await repositories.applications.findById(assessment.applicationId)
    if (!application) throw new ServiceError('The application linked to this assessment no longer exists.')
    const reason = input.reason.trim()
    if (reason.length < ELIGIBILITY_OVERRIDE_REASON_MIN) {
      throw new ServiceError(
        `Add a reason of at least ${ELIGIBILITY_OVERRIDE_REASON_MIN} characters for this administrative override.`,
      )
    }
    if (input.result === assessment.result) {
      throw new ServiceError(
        'Choose an outcome different from the current result — an override must change the recorded outcome.',
      )
    }
    const now = new Date().toISOString()
    const previousResult = assessment.result
    const record: EligibilityOverrideRecord = {
      id: generateId(),
      previousResult,
      newResult: input.result,
      reason,
      at: now,
      byId: actor.id,
      byName: actor.name,
    }
    const explanation = `${baseExplanation(assessment.explanation)} Administrative override by ${actor.name}: ${reason}`
    const updated = await repositories.eligibilityAssessments.update(assessment.id, {
      result: input.result,
      explanation,
      reviewedById: actor.id,
      reviewedByName: actor.name,
      reviewedAt: now,
      overrides: [...assessment.overrides, record],
      history: [
        ...assessment.history,
        {
          id: generateId(),
          kind: 'override',
          title: `Administrative override — ${ELIGIBILITY_RESULT_META[previousResult].label} → ${ELIGIBILITY_RESULT_META[input.result].label}`,
          description: reason,
          at: now,
          byId: actor.id,
          byName: actor.name,
          result: input.result,
        },
      ],
    })

    const note = `Eligibility override (${ELIGIBILITY_RESULT_META[previousResult].label} → ${ELIGIBILITY_RESULT_META[input.result].label}) on ${assessment.code}: ${reason}`
    const updatedApplication = await applyResultToApplication({
      application,
      result: input.result,
      note,
      actorId: actor.id,
      byId: actor.id,
      byName: actor.name,
    })

    const campaign = await repositories.campaigns.findById(assessment.campaignId)
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'EligibilityAssessment',
      entityId: assessment.id,
      summary: `Overrode eligibility assessment ${assessment.code} (${application.code}) from ${ELIGIBILITY_RESULT_META[previousResult].label} to ${ELIGIBILITY_RESULT_META[input.result].label} — ${reason}`,
    })
    if (updatedApplication.status !== application.status) {
      await auditService.record(actor, {
        action: 'STATUS_CHANGE',
        entityType: 'Application',
        entityId: application.id,
        summary: `Application ${application.code}: ${application.status} → ${updatedApplication.status} from eligibility override ${assessment.code}`,
      })
    }
    await notifyEligibilityOutcome(
      application,
      input.result,
      campaign?.title ?? 'the relief campaign',
      assessment.code,
    )
    return updated
  },

  async listHistory(actor: Actor): Promise<EligibilityHistoryItem[]> {
    requirePermission(actor, 'eligibility.view', 'view eligibility assessment history')
    const [assessments, applications, beneficiaries, campaigns] = await Promise.all([
      repositories.eligibilityAssessments.findAll(),
      repositories.applications.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.campaigns.findAll(),
    ])
    return buildHistoryItems(
      assessments,
      new Map(applications.map((item) => [item.id, item])),
      new Map(beneficiaries.map((item) => [item.id, item])),
      new Map(campaigns.map((item) => [item.id, { title: item.title }])),
    )
  },
}
