import { hasIdentityDocument, hasPhotographDocument } from '@/lib/constants/applications'
import { DEFAULT_CAMPAIGN_ELIGIBILITY_RULES } from '@/lib/constants/campaigns'
import { BENEFICIARY_STATUS_META } from '@/lib/constants/labels'
import type {
  Application,
  Beneficiary,
  BeneficiaryDocument,
  Campaign,
  CampaignEligibilityRules,
  EligibilityCriterionResult,
  EligibilityResult,
  EligibilityRuleOutcome,
  FraudAlert,
  VerificationCase,
} from '@/lib/types'
import { formatBdt, formatDate } from '@/lib/utils/format'

/**
 * Field verification & eligibility rules engine.
 *
 * Pure functions only — no repository access — so the same evaluation is used
 * by the persisted assessment workflow, the demo seed and the legacy household
 * dashboards. Every automatic result carries the criteria it was derived from
 * and a human-readable explanation; nothing is decided without a reason.
 */

export function isBlockingFraudAlert(alert: FraudAlert): boolean {
  return (
    (alert.status === 'OPEN' || alert.status === 'UNDER_INVESTIGATION') &&
    (alert.severity === 'HIGH' || alert.severity === 'CRITICAL')
  )
}

export function isBeneficiaryInAffectedArea(beneficiary: Beneficiary, campaign: Campaign): boolean {
  const loc = beneficiary.location
  const camp = campaign.location
  if (loc.division !== camp.division || loc.district !== camp.district || loc.upazila !== camp.upazila) {
    return false
  }
  const normalize = (value: string) => value.trim().toLowerCase()
  const wardMatch = campaign.affectedWards.some((ward) => normalize(ward) === normalize(loc.ward))
  const villageMatch = campaign.affectedVillages.some(
    (village) => normalize(village) === normalize(loc.village),
  )
  if (wardMatch || villageMatch) return true
  return normalize(loc.union) === normalize(camp.union)
}

export interface EligibilityRuleInput {
  beneficiary: Beneficiary
  application: Application
  campaign: Campaign
  verificationCase: VerificationCase | null
  documents: BeneficiaryDocument[]
  fraudAlerts: FraudAlert[]
  /** Whether any duplicate match for this application was confirmed by a reviewer. */
  duplicateConfirmed: boolean
  rules?: CampaignEligibilityRules
}

export function evaluateEligibilityRules(input: EligibilityRuleInput): EligibilityRuleOutcome {
  const { beneficiary, application, campaign, verificationCase, documents, fraudAlerts } = input
  const rules = input.rules ?? campaign.eligibilityRules ?? DEFAULT_CAMPAIGN_ELIGIBILITY_RULES
  const report = verificationCase?.report ?? null

  /* ---------------------------- Affected area ---------------------------- */
  const inArea = isBeneficiaryInAffectedArea(beneficiary, campaign)
  const areaCriterion: EligibilityCriterionResult = {
    key: 'affected_area',
    label: 'Resides in an affected area',
    required: rules.requireAffectedArea,
    severity: 'HARD',
    passed: !rules.requireAffectedArea || inArea,
    detail: !rules.requireAffectedArea
      ? 'This campaign does not restrict eligibility to the declared affected area.'
      : inArea
        ? `${beneficiary.location.village}, ward ${beneficiary.location.ward} falls within the campaign's affected area in ${campaign.location.upazila}, ${campaign.location.district}.`
        : `${beneficiary.location.village}, ward ${beneficiary.location.ward} (${beneficiary.location.upazila}, ${beneficiary.location.district}) is outside the wards and villages covered by this campaign.`,
  }

  /* ---------------------------- Verification ----------------------------- */
  const verifiedApplication =
    verificationCase?.status === 'VERIFIED' ||
    application.status === 'VERIFIED' ||
    application.status === 'ELIGIBLE'
  const verificationCriterion: EligibilityCriterionResult = {
    key: 'verification',
    label: 'Application verified in the field',
    required: rules.requireVerifiedApplication,
    severity: 'HARD',
    passed: !rules.requireVerifiedApplication || verifiedApplication,
    detail: !rules.requireVerifiedApplication
      ? 'This campaign does not require a completed field verification.'
      : verifiedApplication
        ? verificationCase?.report
          ? `Field verification was completed on ${formatDate(verificationCase.report.verificationDate)} by ${verificationCase.report.submittedByName}.`
          : `Application ${application.code} is marked verified.`
        : verificationCase?.status === 'REJECTED'
          ? 'The field verification report rejected this application.'
          : verificationCase?.status === 'REQUIRES_INVESTIGATION'
            ? 'The field verification report requires further investigation before eligibility can be decided.'
            : 'Field verification has not been completed for this application yet.',
  }

  /* ------------------------------ Household ------------------------------ */
  const size = beneficiary.householdSize
  const boundsOk = size >= rules.minHouseholdSize && size <= rules.maxHouseholdSize
  const householdVerified =
    !rules.requireVerifiedHousehold ||
    beneficiary.status === 'VERIFIED' ||
    verificationCase?.status === 'VERIFIED'
  const compositionOk = !report || report.household.matchesDeclared
  const householdPassed = boundsOk && householdVerified && compositionOk
  const householdCriterion: EligibilityCriterionResult = {
    key: 'household',
    label: `Household meets campaign requirements (${rules.minHouseholdSize}–${rules.maxHouseholdSize} members)`,
    required: true,
    severity: 'HARD',
    passed: householdPassed,
    detail: !boundsOk
      ? `Household has ${size} members, outside the campaign range of ${rules.minHouseholdSize}–${rules.maxHouseholdSize} members.`
      : !householdVerified
        ? `Household record is marked ${BENEFICIARY_STATUS_META[beneficiary.status].label.toLowerCase()}; verification is required for this campaign.`
        : !compositionOk
          ? `The field visit counted ${report?.household.verifiedMemberCount ?? 0} members against ${application.household.householdSize} declared.`
          : `Household of ${size} members is within the ${rules.minHouseholdSize}–${rules.maxHouseholdSize} range${householdVerified ? ' and its composition was confirmed on the field visit' : ''}.`,
  }

  /* -------------------------------- Income ------------------------------- */
  const verifiedIncome = report?.income.verifiedMonthlyIncomeBdt ?? null
  const incomePassed =
    beneficiary.monthlyIncomeBdt <= rules.maxMonthlyIncomeBdt &&
    (verifiedIncome === null || verifiedIncome <= rules.maxMonthlyIncomeBdt)
  const incomeCriterion: EligibilityCriterionResult = {
    key: 'income',
    label: `Monthly income within ${formatBdt(rules.maxMonthlyIncomeBdt)} ceiling`,
    required: true,
    severity: 'HARD',
    passed: incomePassed,
    detail: `Declared income is ${formatBdt(beneficiary.monthlyIncomeBdt)} per month${
      verifiedIncome !== null
        ? `; the field officer verified ${formatBdt(verifiedIncome)} per month`
        : '; it has not yet been checked on a field visit'
    } against a ceiling of ${formatBdt(rules.maxMonthlyIncomeBdt)}.`,
  }

  /* ------------------------------ Documents ------------------------------ */
  const validDocuments = documents.filter((document) => document.status !== 'REJECTED')
  const categories = validDocuments.map((document) => document.category)
  const identityOk = hasIdentityDocument(categories)
  const photographOk = hasPhotographDocument(categories)
  const missingDocuments = [
    ...(identityOk ? [] : ['national ID or birth registration certificate']),
    ...(photographOk ? [] : ['passport photograph']),
  ]
  const documentsCriterion: EligibilityCriterionResult = {
    key: 'documents',
    label: 'Required documents are available',
    required: rules.requireRequiredDocuments,
    severity: 'REVIEW',
    passed: !rules.requireRequiredDocuments || (identityOk && photographOk),
    detail: !rules.requireRequiredDocuments
      ? 'This campaign does not enforce the required-documents criterion.'
      : identityOk && photographOk
        ? `A national ID (or birth certificate) and a photograph are on file, with ${validDocuments.length} valid document${validDocuments.length === 1 ? '' : 's'} in total.`
        : `Missing or rejected required document: ${missingDocuments.join(' and ')}.`,
  }

  /* ------------------------- Distribution restriction -------------------- */
  const duplicateCriterion: EligibilityCriterionResult = {
    key: 'duplicate',
    label: 'No confirmed duplicate distribution restriction',
    required: rules.requireNoConfirmedDuplicate,
    severity: 'REVIEW',
    passed: !rules.requireNoConfirmedDuplicate || !input.duplicateConfirmed,
    detail: !rules.requireNoConfirmedDuplicate
      ? 'This campaign does not restrict applications with confirmed duplicate matches.'
      : input.duplicateConfirmed
        ? 'A reviewer confirmed a duplicate match for this application. Distribution is restricted until an administrator clears the match or decides ineligibility.'
        : 'No confirmed duplicate match restricts this application.',
  }

  /* -------------------------------- Fraud -------------------------------- */
  const blockingAlerts = fraudAlerts.filter(isBlockingFraudAlert)
  const fraudCriterion: EligibilityCriterionResult = {
    key: 'fraud',
    label: 'No active high-severity fraud alert',
    required: rules.excludeOpenFraudAlerts,
    severity: 'REVIEW',
    passed: !rules.excludeOpenFraudAlerts || blockingAlerts.length === 0,
    detail: !rules.excludeOpenFraudAlerts
      ? 'This campaign does not pause eligibility for open fraud alerts.'
      : blockingAlerts.length === 0
        ? 'No high or critical fraud alert is open for this household.'
        : `${blockingAlerts.length} high-severity fraud ${blockingAlerts.length === 1 ? 'alert is' : 'alerts are'} open for this household.`,
  }

  const criteria: EligibilityCriterionResult[] = [
    areaCriterion,
    verificationCriterion,
    householdCriterion,
    incomeCriterion,
    documentsCriterion,
    duplicateCriterion,
    fraudCriterion,
  ]

  const requiredCriteria = criteria.filter((criterion) => criterion.required)
  const passedCount = requiredCriteria.filter((criterion) => criterion.passed).length
  const hardFailures = requiredCriteria.filter(
    (criterion) => !criterion.passed && criterion.severity === 'HARD',
  )
  const reviewFailures = requiredCriteria.filter(
    (criterion) => !criterion.passed && criterion.severity === 'REVIEW',
  )
  const verificationPending = verificationCriterion.required && !verificationCriterion.passed

  let result: EligibilityResult
  let explanation: string

  if (verificationPending) {
    result = 'PENDING'
    explanation = `Automatic outcome: PENDING. Passed ${passedCount} of ${requiredCriteria.length} required criteria. ${verificationCriterion.detail} Eligibility cannot be decided until field verification is complete.`
  } else if (hardFailures.length > 0) {
    result = 'INELIGIBLE'
    explanation = `Automatic outcome: INELIGIBLE. Passed ${passedCount} of ${requiredCriteria.length} required criteria. Failed: ${hardFailures
      .map((criterion) => criterion.label)
      .join('; ')}. ${hardFailures[0].detail} This outcome was derived from the campaign rules and can be overridden by an administrator with a recorded reason.`
  } else if (reviewFailures.length > 0) {
    result = 'REQUIRES_REVIEW'
    explanation = `Automatic outcome: REQUIRES REVIEW. Passed ${passedCount} of ${requiredCriteria.length} required criteria. ${reviewFailures
      .map((criterion) => `${criterion.label}: ${criterion.detail}`)
      .join(' ')} An administrator must record a decision before relief can be released.`
  } else {
    result = 'ELIGIBLE'
    explanation = `Automatic outcome: ELIGIBLE. Passed all ${requiredCriteria.length} required criteria. The household meets every campaign criterion for relief under this campaign.`
  }

  return { result, criteria, explanation }
}

/** Default income ceiling shown on dashboards when a campaign has no override. */
export const ELIGIBILITY_INCOME_CEILING_BDT = DEFAULT_CAMPAIGN_ELIGIBILITY_RULES.maxMonthlyIncomeBdt
