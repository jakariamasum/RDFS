import {
  isApplicationApproved,
  isApplicationPending,
} from '@/lib/constants/applications'
import { DEFAULT_CAMPAIGN_ELIGIBILITY_RULES } from '@/lib/constants/campaigns'
import { BENEFICIARY_STATUS_META } from '@/lib/constants/labels'
import type {
  Application,
  Beneficiary,
  CampaignEligibilityRules,
  EligibilityCheck,
  EligibilityEvaluation,
  EligibilityStatus,
  FraudAlert,
} from '@/lib/types'
import { formatBdt, formatDate } from '@/lib/utils/format'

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
