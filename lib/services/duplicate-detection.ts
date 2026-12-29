import { DUPLICATE_RISK_RANK, isApplicationRejected } from '@/lib/constants/applications'
import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import type {
  Application,
  ApplicationAddressInfo,
  ApplicationHouseholdInfo,
  ApplicationPersonalInfo,
  Beneficiary,
  Campaign,
  DuplicateCandidate,
  DuplicateReason,
  DuplicateReviewRecord,
  DuplicateSummary,
  RiskLevel,
  UUID,
} from '@/lib/types'

/**
 * Simulated duplicate detection.
 *
 * Compares one application snapshot against the household registry and other
 * applications, grouping overlapping signals into a single candidate per
 * matched record. Results are advisory only — nothing in this module changes an
 * application's status. Every match must be cleared or confirmed manually by an
 * authorised reviewer.
 */

export interface DuplicateCheckSubject {
  applicationId: UUID | null
  beneficiaryId: UUID | null
  campaignId: UUID | null
  personal: Pick<
    ApplicationPersonalInfo,
    'fullName' | 'nid' | 'birthRegistrationNumber' | 'phone' | 'dateOfBirth' | 'gender'
  >
  household: Pick<ApplicationHouseholdInfo, 'householdSize' | 'monthlyIncomeBdt'>
  address: Pick<ApplicationAddressInfo, 'division' | 'district' | 'upazila' | 'union' | 'ward' | 'village'>
}

export interface DuplicateDetectionContext {
  beneficiaries: Beneficiary[]
  applications: Application[]
  campaigns: Campaign[]
  reviews: DuplicateReviewRecord[]
}

function onlyDigits(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '')
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().replace(/[^a-z0-9\u0980-\u09FF\s]/g, ' ').replace(/\s+/g, ' ').trim()
}

function nameTokens(value: string): string[] {
  return normalizeText(value).split(' ').filter(Boolean)
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost)
    }
    previous = current
  }
  return previous[b.length]
}

function tokenSimilarity(a: string, b: string): number {
  const maxLength = Math.max(a.length, b.length)
  if (maxLength === 0) return 1
  return 1 - levenshtein(a, b) / maxLength
}

/** 0–1 score that tolerates extra middle names and small spelling differences. */
export function fullNameSimilarity(a: string, b: string): number {
  const tokensA = nameTokens(a)
  const tokensB = nameTokens(b)
  if (tokensA.length === 0 || tokensB.length === 0) return 0
  if (tokensA.join(' ') === tokensB.join(' ')) return 1

  const setB = new Set(tokensB)
  const exactOverlap = tokensA.filter((token) => setB.has(token)).length
  const containment = exactOverlap / Math.min(tokensA.length, tokensB.length)
  const union = new Set([...tokensA, ...tokensB]).size
  const jaccard = exactOverlap / union

  const usedB = new Set<number>()
  let fuzzyScore = 0
  tokensA.forEach((token) => {
    let best = 0
    let bestIndex = -1
    tokensB.forEach((candidate, index) => {
      if (usedB.has(index)) return
      const score = tokenSimilarity(token, candidate)
      if (score > best) {
        best = score
        bestIndex = index
      }
    })
    if (bestIndex >= 0 && best >= 0.8) {
      usedB.add(bestIndex)
      fuzzyScore += best
    }
  })
  const fuzzyContainment = fuzzyScore / Math.min(tokensA.length, tokensB.length)

  return Math.max(containment * 0.95, jaccard, fuzzyContainment * 0.92)
}

function sameLocation(
  address: DuplicateCheckSubject['address'],
  beneficiary: Beneficiary,
): boolean {
  const left = beneficiary.location
  return (
    normalizeText(address.village) === normalizeText(left.village) &&
    normalizeText(address.union) === normalizeText(left.union) &&
    normalizeText(address.upazila) === normalizeText(left.upazila)
  )
}

function incomeComparable(subjectIncome: number, otherIncome: number): boolean {
  const difference = Math.abs(subjectIncome - otherIncome)
  const allowance = Math.min(2000, Math.max(800, Math.max(subjectIncome, otherIncome) * 0.12))
  return difference <= allowance
}

function highestRisk(reasons: DuplicateReason[]): RiskLevel {
  return reasons.reduce<RiskLevel>(
    (current, reason) =>
      DUPLICATE_RISK_RANK[reason.risk] > DUPLICATE_RISK_RANK[current] ? reason.risk : current,
    'LOW',
  )
}

function summarize(matches: DuplicateCandidate[]): DuplicateSummary {
  const sorted = [...matches].sort(
    (a, b) =>
      DUPLICATE_RISK_RANK[b.riskLevel] - DUPLICATE_RISK_RANK[a.riskLevel] ||
      b.confidence - a.confidence ||
      (a.matchedBeneficiaryName ?? '').localeCompare(b.matchedBeneficiaryName ?? ''),
  )
  const highRiskCount = sorted.filter((match) => match.riskLevel === 'HIGH').length
  const mediumRiskCount = sorted.filter((match) => match.riskLevel === 'MEDIUM').length
  const lowRiskCount = sorted.filter((match) => match.riskLevel === 'LOW').length
  const pendingReviews = sorted.filter((match) => match.reviewStatus === 'PENDING_REVIEW').length
  const confirmedDuplicates = sorted.filter(
    (match) => match.reviewStatus === 'CONFIRMED_DUPLICATE',
  ).length
  const clearedMatches = sorted.filter((match) => match.reviewStatus === 'CLEARED').length
  const overallRisk: DuplicateSummary['overallRisk'] =
    highRiskCount > 0 ? 'HIGH' : mediumRiskCount > 0 ? 'MEDIUM' : lowRiskCount > 0 ? 'LOW' : 'NONE'

  return {
    matches: sorted,
    totalMatches: sorted.length,
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
    overallRisk,
    reviewStatus:
      sorted.length === 0 ? 'NO_MATCHES' : pendingReviews > 0 ? 'PENDING_REVIEW' : 'REVIEWED',
    pendingReviews,
    confirmedDuplicates,
    clearedMatches,
  }
}

export function detectDuplicateSummary(
  subject: DuplicateCheckSubject,
  context: DuplicateDetectionContext,
): DuplicateSummary {
  const { beneficiaries, applications, campaigns, reviews } = context
  const campaignById = new Map(campaigns.map((campaign) => [campaign.id, campaign]))
  const beneficiaryById = new Map(beneficiaries.map((beneficiary) => [beneficiary.id, beneficiary]))
  const applicationsByBeneficiary = new Map<UUID, Application[]>()
  applications.forEach((application) => {
    const list = applicationsByBeneficiary.get(application.beneficiaryId) ?? []
    list.push(application)
    applicationsByBeneficiary.set(application.beneficiaryId, list)
  })
  const reviewByKey = new Map(
    reviews
      .filter((review) => subject.applicationId && review.applicationId === subject.applicationId)
      .map((review) => [review.matchKey, review]),
  )
  const subjectCampaign = subject.campaignId ? campaignById.get(subject.campaignId) : undefined
  const subjectNid = onlyDigits(subject.personal.nid)
  const subjectBirthRegistration = onlyDigits(subject.personal.birthRegistrationNumber)
  const subjectPhone = onlyDigits(subject.personal.phone)

  const candidates = new Map<string, DuplicateCandidate>()

  function finalize(
    key: string,
    base: Omit<
      DuplicateCandidate,
      'key' | 'reasons' | 'confidence' | 'riskLevel' | 'reviewStatus' | 'review'
    >,
    reasons: DuplicateReason[],
  ): void {
    if (reasons.length === 0) return
    const confidence = Math.max(...reasons.map((reason) => reason.confidence))
    const riskLevel = highestRisk(reasons)
    const review = reviewByKey.get(key) ?? null
    const existing = candidates.get(key)
    if (existing) {
      const mergedReasons = [...existing.reasons]
      reasons.forEach((reason) => {
        if (!mergedReasons.some((item) => item.type === reason.type)) mergedReasons.push(reason)
      })
      const mergedConfidence = Math.max(existing.confidence, confidence)
      const mergedRisk = highestRisk(mergedReasons)
      candidates.set(key, {
        ...existing,
        ...base,
        reasons: mergedReasons,
        confidence: mergedConfidence,
        riskLevel: mergedRisk,
        reviewStatus: review?.status ?? 'PENDING_REVIEW',
        review,
      })
      return
    }
    candidates.set(key, {
      key,
      ...base,
      reasons,
      confidence,
      riskLevel,
      reviewStatus: review?.status ?? 'PENDING_REVIEW',
      review,
    })
  }

  /* ----------------------- Compare against the registry ------------------- */
  beneficiaries.forEach((beneficiary) => {
    if (subject.beneficiaryId && beneficiary.id === subject.beneficiaryId) return
    const reasons: DuplicateReason[] = []

    if (subjectNid && onlyDigits(beneficiary.nid) === subjectNid) {
      reasons.push({
        type: 'NID',
        label: 'Exact NID match',
        detail: `National ID matches ${beneficiary.fullName} (${beneficiary.code}).`,
        risk: 'HIGH',
        confidence: 100,
      })
    }
    if (subjectBirthRegistration && onlyDigits(beneficiary.birthRegistrationNumber) === subjectBirthRegistration) {
      reasons.push({
        type: 'BIRTH_REGISTRATION',
        label: 'Exact birth registration match',
        detail: `Birth registration number matches ${beneficiary.fullName} (${beneficiary.code}).`,
        risk: 'HIGH',
        confidence: 100,
      })
    }
    if (subjectPhone && onlyDigits(beneficiary.phone) === subjectPhone) {
      reasons.push({
        type: 'MOBILE',
        label: 'Matching mobile number',
        detail: `Mobile number is also registered to ${beneficiary.fullName} (${beneficiary.code}).`,
        risk: 'MEDIUM',
        confidence: 78,
      })
    }

    const similarity = fullNameSimilarity(subject.personal.fullName, beneficiary.fullName)
    if (similarity >= 0.85) {
      const percent = Math.min(99, Math.round(similarity * 100))
      reasons.push({
        type: 'SIMILAR_NAME',
        label: 'Similar full name',
        detail: `Name is ${percent}% similar to ${beneficiary.fullName} (${beneficiary.code}).`,
        risk: similarity >= 0.95 ? 'MEDIUM' : 'LOW',
        confidence: percent,
      })
    }

    const sameWard = normalizeText(subject.address.ward) === normalizeText(beneficiary.location.ward)
    if (
      sameLocation(subject.address, beneficiary) &&
      sameWard &&
      subject.household.householdSize === beneficiary.householdSize &&
      incomeComparable(subject.household.monthlyIncomeBdt, beneficiary.monthlyIncomeBdt)
    ) {
      reasons.push({
        type: 'SIMILAR_HOUSEHOLD',
        label: 'Similar household record',
        detail: `Same village and ward (${beneficiary.location.village}, Ward ${beneficiary.location.ward}) with a matching ${beneficiary.householdSize}-member household and comparable income.`,
        risk: 'MEDIUM',
        confidence: 64,
      })
    }

    const matchingCampaignApplications = (applicationsByBeneficiary.get(beneficiary.id) ?? []).filter(
      (application) =>
        application.id !== subject.applicationId &&
        application.campaignId === subject.campaignId &&
        application.status !== 'DRAFT',
    )
    const existingApplication = matchingCampaignApplications.sort((a, b) =>
      a.submittedAt < b.submittedAt ? 1 : -1,
    )[0]
    // Same-campaign activity only strengthens an existing identity or household signal —
    // sharing a campaign on its own is not a duplicate indication.
    if (existingApplication && reasons.length > 0) {
      reasons.push({
        type: 'SAME_CAMPAIGN_APPLICATION',
        label: 'Existing application in the same campaign',
        detail: `${beneficiary.fullName} already has application ${existingApplication.code} (${APPLICATION_STATUS_META[existingApplication.status].label}) in ${subjectCampaign?.title ?? 'this campaign'}.`,
        risk: 'MEDIUM',
        confidence: 72,
      })
    }

    if (reasons.length === 0) return
    finalize(
      `beneficiary:${beneficiary.id}`,
      {
        matchedBeneficiaryId: beneficiary.id,
        matchedBeneficiaryCode: beneficiary.code,
        matchedBeneficiaryName: beneficiary.fullName,
        matchedBeneficiaryStatus: beneficiary.status,
        matchedApplicationId: existingApplication?.id ?? null,
        matchedApplicationCode: existingApplication?.code ?? null,
        matchedApplicationStatus: existingApplication?.status ?? null,
        matchedCampaignTitle: existingApplication
          ? (subjectCampaign?.title ?? null)
          : null,
      },
      reasons,
    )
  })

  /* ------------- Existing applications in the same campaign (self) --------- */
  if (subject.beneficiaryId && subject.campaignId) {
    const ownBeneficiary = beneficiaryById.get(subject.beneficiaryId) ?? null
    const ownApplications = (applicationsByBeneficiary.get(subject.beneficiaryId) ?? []).filter(
      (application) =>
        application.id !== subject.applicationId &&
        application.campaignId === subject.campaignId &&
        application.status !== 'DRAFT',
    )
    ownApplications.forEach((application) => {
        finalize(
          `application:${application.id}`,
          {
            matchedBeneficiaryId: subject.beneficiaryId,
            matchedBeneficiaryCode: ownBeneficiary?.code ?? null,
            matchedBeneficiaryName: ownBeneficiary?.fullName ?? subject.personal.fullName,
            matchedBeneficiaryStatus: ownBeneficiary?.status ?? null,
            matchedApplicationId: application.id,
            matchedApplicationCode: application.code,
            matchedApplicationStatus: application.status,
            matchedCampaignTitle: subjectCampaign?.title ?? null,
          },
          [
            {
              type: 'SAME_CAMPAIGN_APPLICATION',
              label: 'Existing application in the same campaign',
              detail: `Application ${application.code} for this household is already ${APPLICATION_STATUS_META[application.status].label.toLowerCase()} in ${subjectCampaign?.title ?? 'this campaign'}.`,
              risk: isApplicationRejected(application.status) ? 'LOW' : 'MEDIUM',
              confidence: 72,
            },
          ],
        )
      })
  }

  return summarize(Array.from(candidates.values()))
}

export function buildDuplicateSubjectFromApplication(
  application: Pick<Application, 'id' | 'beneficiaryId' | 'campaignId' | 'personal' | 'household' | 'address'>,
): DuplicateCheckSubject {
  return {
    applicationId: application.id,
    beneficiaryId: application.beneficiaryId,
    campaignId: application.campaignId,
    personal: application.personal,
    household: application.household,
    address: application.address,
  }
}
