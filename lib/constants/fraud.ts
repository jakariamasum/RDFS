import type {
  FraudAlertType,
  FraudCategory,
  FraudRuleCondition,
  Severity,
} from '@/lib/types'

import type { Tone } from './labels'

export const FRAUD_ALERT_CODE_PREFIX = 'FRD'
export const FRAUD_INVESTIGATION_NOTE_MIN = 3
export const FRAUD_INVESTIGATION_NOTE_MAX = 2000
export const FRAUD_RESOLUTION_MIN = 10
export const FRAUD_RESOLUTION_MAX = 2000
export const FRAUD_EVIDENCE_LABEL_MAX = 120
export const FRAUD_EVIDENCE_REFERENCE_MAX = 80
export const FRAUD_EVIDENCE_NOTES_MAX = 500
export const FRAUD_EVIDENCE_TYPES = [
  'Document copy',
  'Field photograph',
  'Signed statement',
  'System export',
  'Correspondence',
  'Other metadata',
] as const

export const FRAUD_INTERPRETATION_NOTICE =
  'An alert is a risk indicator produced by a rule — it is not proof of fraud and must never be treated on its own as a finding against a person.'

export const FRAUD_METADATA_NOTICE =
  'Evidence uploads in this demonstration store metadata only. No file is uploaded, transmitted or read.'

export interface FraudCategoryMeta {
  label: string
  shortLabel: string
  description: string
  tone: Tone
}

export const FRAUD_CATEGORY_META: Record<FraudCategory, FraudCategoryMeta> = {
  DUPLICATE_APPLICATION: {
    label: 'Duplicate application detection',
    shortLabel: 'Duplicate application',
    description: 'Exact identity matches, repeated application attempts and similar beneficiary details.',
    tone: 'danger',
  },
  DUPLICATE_DISTRIBUTION: {
    label: 'Duplicate distribution prevention',
    shortLabel: 'Duplicate distribution',
    description: 'Repeated distribution attempts, existing campaign entitlements and conflicting records.',
    tone: 'warning',
  },
  UNUSUAL_DISTRIBUTION: {
    label: 'Unusual distribution activity',
    shortLabel: 'Unusual distribution',
    description: 'High volume, unusual frequency, geographic inconsistencies and activity outside assigned areas.',
    tone: 'warning',
  },
  INVENTORY_IRREGULARITY: {
    label: 'Inventory irregularities',
    shortLabel: 'Inventory irregularity',
    description: 'Unusual stock adjustments, unauthorised changes, unexpected reductions and ledger inconsistencies.',
    tone: 'info',
  },
  UNAUTHORIZED_ACTIVITY: {
    label: 'Unauthorized activities',
    shortLabel: 'Unauthorized activity',
    description: 'Unauthorised distribution attempts, campaign changes, inventory operations and administrative actions.',
    tone: 'navy',
  },
  INCONSISTENT_RECORDS: {
    label: 'Incomplete or inconsistent records',
    shortLabel: 'Inconsistent record',
    description: 'Missing confirmations, quantity mismatches, incomplete verification and missing supporting evidence.',
    tone: 'neutral',
  },
}

export const FRAUD_CATEGORY_ORDER: FraudCategory[] = [
  'DUPLICATE_APPLICATION',
  'DUPLICATE_DISTRIBUTION',
  'UNUSUAL_DISTRIBUTION',
  'INVENTORY_IRREGULARITY',
  'UNAUTHORIZED_ACTIVITY',
  'INCONSISTENT_RECORDS',
]

export interface FraudRuleDefinition {
  code: string
  name: string
  description: string
  category: FraudCategory
  severity: Severity
  type: FraudAlertType
  threshold: number
  minThreshold: number
  maxThreshold: number
  thresholdUnit: string
  thresholdLabel: string
  conditionSummary: string
  conditions: FraudRuleCondition[]
}

const condition = (
  field: string,
  operator: FraudRuleCondition['operator'],
  value: string | number,
  description: string,
): FraudRuleCondition => ({ field, operator, value, description })

/**
 * The reusable rule catalogue. Each definition seeds a configurable rule row;
 * the evaluation engine reads the persisted threshold and enabled flag on
 * every run. Rule codes are stable and used to match the evaluator.
 */
export const FRAUD_RULE_DEFINITIONS: FraudRuleDefinition[] = [
  {
    code: 'FR-001',
    name: 'Exact identity match across household profiles',
    description:
      'Detects the same national ID number recorded against more than one beneficiary profile, which can indicate a duplicate application or an identity-data error.',
    category: 'DUPLICATE_APPLICATION',
    severity: 'HIGH',
    type: 'DUPLICATE_IDENTITY',
    threshold: 2,
    minThreshold: 2,
    maxThreshold: 10,
    thresholdUnit: 'profiles sharing one NID',
    thresholdLabel: 'Minimum profiles sharing one NID',
    conditionSummary:
      'Normalises every beneficiary NID and raises an alert when one number appears on at least the configured number of distinct profiles.',
    conditions: [
      condition('beneficiary.nid', 'gte', 2, 'Distinct beneficiary profiles sharing one normalised NID'),
      condition('beneficiary.status', 'neq', 'REJECTED', 'Ignore profiles already rejected during intake'),
    ],
  },
  {
    code: 'FR-002',
    name: 'Shared contact or household similarity',
    description:
      'Groups profiles that share a mobile number, or the same full name and date of birth, to surface similar beneficiary information for review.',
    category: 'DUPLICATE_APPLICATION',
    severity: 'MEDIUM',
    type: 'DUPLICATE_IDENTITY',
    threshold: 2,
    minThreshold: 2,
    maxThreshold: 10,
    thresholdUnit: 'profiles sharing a contact or name/DOB pair',
    thresholdLabel: 'Minimum profiles sharing a mobile number or name + date of birth',
    conditionSummary:
      'Raises an alert when a phone number or a full-name + date-of-birth combination appears on at least the configured number of profiles.',
    conditions: [
      condition('beneficiary.phone', 'gte', 2, 'Distinct profiles sharing one normalised mobile number'),
      condition('beneficiary.fullName + dateOfBirth', 'gte', 2, 'Distinct profiles sharing a name and date of birth'),
    ],
  },
  {
    code: 'FR-003',
    name: 'Repeated application attempts for one household',
    description:
      'Detects the same household submitting multiple applications in the same campaign instead of keeping one active application.',
    category: 'DUPLICATE_APPLICATION',
    severity: 'HIGH',
    type: 'REPEATED_CLAIM',
    threshold: 2,
    minThreshold: 2,
    maxThreshold: 10,
    thresholdUnit: 'applications per household per campaign',
    thresholdLabel: 'Minimum applications from one household in a campaign',
    conditionSummary:
      'Counts non-draft applications per beneficiary and campaign and raises an alert at or above the configured number of attempts.',
    conditions: [
      condition('application.status', 'neq', 'DRAFT', 'Draft applications are excluded from the count'),
      condition('applications per beneficiary + campaign', 'gte', 2, 'Applications recorded for the same household and campaign'),
    ],
  },
  {
    code: 'FR-004',
    name: 'Multiple applications in one campaign sharing a contact',
    description:
      'Flags a campaign where several applications are submitted with the same mobile number by different applicants.',
    category: 'DUPLICATE_APPLICATION',
    severity: 'MEDIUM',
    type: 'REPEATED_CLAIM',
    threshold: 3,
    minThreshold: 2,
    maxThreshold: 20,
    thresholdUnit: 'applications sharing one phone in a campaign',
    thresholdLabel: 'Minimum applications sharing one phone in a campaign',
    conditionSummary:
      'Groups non-draft applications in a campaign by phone number and raises an alert at or above the configured number of applications.',
    conditions: [
      condition('application.personal.phone', 'gte', 3, 'Applications in one campaign sharing a normalised phone number'),
      condition('application.status', 'neq', 'DRAFT', 'Draft applications are excluded'),
    ],
  },
  {
    code: 'FR-005',
    name: 'Duplicate distribution for one entitlement',
    description:
      'Detects more than one non-cancelled distribution record for the same campaign entitlement key.',
    category: 'DUPLICATE_DISTRIBUTION',
    severity: 'HIGH',
    type: 'REPEATED_CLAIM',
    threshold: 2,
    minThreshold: 2,
    maxThreshold: 10,
    thresholdUnit: 'active distributions per entitlement',
    thresholdLabel: 'Minimum non-cancelled distributions for one entitlement',
    conditionSummary:
      'Groups distributions by entitlement key, excluding cancelled records, and raises an alert when the count reaches the configured threshold.',
    conditions: [
      condition('distribution.status', 'neq', 'CANCELLED', 'Cancelled records are excluded'),
      condition('distributions per entitlementKey', 'gte', 2, 'Non-cancelled distributions sharing one campaign + household key'),
    ],
  },
  {
    code: 'FR-006',
    name: 'Conflicting entitlement records',
    description:
      'Compares distribution records with the household entitlement to find contradictory statuses or duplicate entitlement rows.',
    category: 'DUPLICATE_DISTRIBUTION',
    severity: 'MEDIUM',
    type: 'REPEATED_CLAIM',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 10,
    thresholdUnit: 'conflicting entitlement records',
    thresholdLabel: 'Minimum entitlement conflicts to raise an alert',
    conditionSummary:
      'Raises an alert for duplicate entitlement keys, completed distributions whose entitlement is not consumed, or active distributions whose entitlement points to a different record.',
    conditions: [
      condition('entitlement.key', 'gte', 2, 'More than one entitlement record exists for the same campaign + household'),
      condition('distribution.status', 'eq', 'COMPLETED', 'A completed distribution requires entitlement status CONSUMED'),
      condition('entitlement.distributionId', 'neq', 'distribution.id', 'An active entitlement must reference its active distribution'),
    ],
  },
  {
    code: 'FR-007',
    name: 'High distribution volume per officer',
    description:
      'Flags an officer recording an unusually high number of distributions on one calendar day.',
    category: 'UNUSUAL_DISTRIBUTION',
    severity: 'HIGH',
    type: 'OFFICER_ANOMALY',
    threshold: 5,
    minThreshold: 2,
    maxThreshold: 50,
    thresholdUnit: 'distributions per officer per day',
    thresholdLabel: 'Minimum distributions by one officer in a single day',
    conditionSummary:
      'Groups non-cancelled distributions by officer and distribution date and raises an alert when a day reaches the configured volume.',
    conditions: [
      condition('distributions per officer per day', 'gte', 5, 'Non-cancelled distributions recorded by one officer on one date'),
      condition('distribution.status', 'neq', 'CANCELLED', 'Cancelled records are excluded'),
    ],
  },
  {
    code: 'FR-008',
    name: 'Unusual distribution frequency',
    description:
      'Detects many distributions confirmed or completed by one officer inside a short 60-minute window.',
    category: 'UNUSUAL_DISTRIBUTION',
    severity: 'HIGH',
    type: 'OFFICER_ANOMALY',
    threshold: 3,
    minThreshold: 2,
    maxThreshold: 20,
    thresholdUnit: 'distributions within 60 minutes',
    thresholdLabel: 'Minimum distributions by one officer within a 60-minute window',
    conditionSummary:
      'Builds a rolling 60-minute window over each officer’s distribution timestamps and raises an alert when the configured number falls inside the window.',
    conditions: [
      condition('distribution.confirmedAt | completedAt | createdAt', 'within', '60 minutes', 'Timestamp used for the rolling window'),
      condition('distributions within window', 'gte', 3, 'Records by the same officer inside the window'),
    ],
  },
  {
    code: 'FR-009',
    name: 'Geographic inconsistency between household and campaign',
    description:
      'Finds households whose recorded district or upazila does not match the campaign they are enrolled in or received relief under.',
    category: 'UNUSUAL_DISTRIBUTION',
    severity: 'MEDIUM',
    type: 'LOCATION_MISMATCH',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 20,
    thresholdUnit: 'mismatched records per campaign',
    thresholdLabel: 'Minimum location mismatches per campaign to raise an alert',
    conditionSummary:
      'Compares each distribution household location with the campaign district and upazila and raises one alert per campaign at or above the configured mismatch count.',
    conditions: [
      condition('beneficiary.location.district', 'eq', 'campaign.location.district', 'District must match the campaign area'),
      condition('beneficiary.location.upazila', 'eq', 'campaign.location.upazila', 'Upazila must match the campaign area'),
    ],
  },
  {
    code: 'FR-010',
    name: 'Distribution outside an officer’s assigned area',
    description:
      'Detects distributions recorded by an officer for a campaign they are not assigned to.',
    category: 'UNUSUAL_DISTRIBUTION',
    severity: 'HIGH',
    type: 'OFFICER_ANOMALY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 10,
    thresholdUnit: 'out-of-scope distributions per officer',
    thresholdLabel: 'Minimum out-of-scope distributions by one officer',
    conditionSummary:
      'Checks each non-cancelled distribution officer against the campaign’s assigned officer list and raises one alert per officer at or above the configured count.',
    conditions: [
      condition('campaign.assignedOfficerIds', 'outside', 'officerId', 'Officer must be assigned to the campaign'),
      condition('distribution.status', 'neq', 'CANCELLED', 'Cancelled records are excluded'),
    ],
  },
  {
    code: 'FR-011',
    name: 'Unusual stock adjustment',
    description:
      'Flags manual stock adjustments that change a large share of the stock available immediately before the movement.',
    category: 'INVENTORY_IRREGULARITY',
    severity: 'HIGH',
    type: 'INVENTORY_ANOMALY',
    threshold: 10,
    minThreshold: 1,
    maxThreshold: 100,
    thresholdUnit: '% of stock before movement',
    thresholdLabel: 'Minimum adjustment size as a share of stock before the movement (%)',
    conditionSummary:
      'For every STOCK_ADJUSTMENT ledger entry compares the absolute quantity with the previous available quantity and raises an alert at or above the configured percentage.',
    conditions: [
      condition('inventoryTransaction.type', 'eq', 'STOCK_ADJUSTMENT', 'Only manual stock adjustments are evaluated'),
      condition('abs(quantity) / max(previousQuantity, 1) × 100', 'gte', 10, 'Adjustment size as a percentage of stock before the movement'),
    ],
  },
  {
    code: 'FR-012',
    name: 'Unauthorized inventory operation',
    description:
      'Detects stock adjustments, receipts or transfers recorded by a user whose role lacks the matching inventory permission.',
    category: 'INVENTORY_IRREGULARITY',
    severity: 'HIGH',
    type: 'UNAUTHORIZED_ACTIVITY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 20,
    thresholdUnit: 'unauthorised stock operations',
    thresholdLabel: 'Minimum stock operations by a user without inventory permission',
    conditionSummary:
      'Maps each ledger actor to their role and counts STOCK_ADJUSTMENT, STOCK_RECEIVED and STOCK_TRANSFER entries made without inventory.adjust or inventory.transfer.',
    conditions: [
      condition('inventoryTransaction.responsibleUserId', 'outside', 'inventory.adjust', 'Actor role must hold the stock permission for the operation'),
      condition('inventoryTransaction.type', 'eq', 'STOCK_ADJUSTMENT | STOCK_RECEIVED | STOCK_TRANSFER', 'Operation type requiring an inventory permission'),
    ],
  },
  {
    code: 'FR-013',
    name: 'Unexpected stock reduction',
    description:
      'Flags a single stock write-off (OUT adjustment) above the configured quantity without a matching distribution.',
    category: 'INVENTORY_IRREGULARITY',
    severity: 'MEDIUM',
    type: 'INVENTORY_ANOMALY',
    threshold: 100,
    minThreshold: 1,
    maxThreshold: 10000,
    thresholdUnit: 'units in one OUT adjustment',
    thresholdLabel: 'Minimum single stock write-off quantity (units)',
    conditionSummary:
      'Evaluates every OUT STOCK_ADJUSTMENT ledger entry and raises an alert when the written-off quantity is at or above the configured number of units.',
    conditions: [
      condition('inventoryTransaction.type', 'eq', 'STOCK_ADJUSTMENT', 'Only manual write-offs are evaluated'),
      condition('inventoryTransaction.direction', 'eq', 'OUT', 'Only reductions are evaluated'),
      condition('inventoryTransaction.quantity', 'gte', 100, 'Quantity written off in one movement'),
    ],
  },
  {
    code: 'FR-014',
    name: 'Inventory ledger inconsistency',
    description:
      'Checks that each stock ledger entry reconciles arithmetically: previous quantity plus or minus the movement equals the new quantity.',
    category: 'INVENTORY_IRREGULARITY',
    severity: 'HIGH',
    type: 'RECORD_INCONSISTENCY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 20,
    thresholdUnit: 'inconsistent ledger entries',
    thresholdLabel: 'Minimum ledger entries that fail the quantity check',
    conditionSummary:
      'Raises an alert for negative quantities or entries where the recorded new quantity does not equal the previous quantity adjusted by the movement.',
    conditions: [
      condition('previousQuantity ± quantity', 'eq', 'newQuantity', 'IN adds and OUT subtracts the movement quantity'),
      condition('newQuantity', 'gte', 0, 'Available stock can never be negative'),
    ],
  },
  {
    code: 'FR-015',
    name: 'Unauthorized distribution attempt',
    description:
      'Detects active distributions attached to a campaign that is cancelled or still in draft and does not accept distributions.',
    category: 'UNAUTHORIZED_ACTIVITY',
    severity: 'HIGH',
    type: 'UNAUTHORIZED_ACTIVITY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 10,
    thresholdUnit: 'out-of-policy distributions per campaign',
    thresholdLabel: 'Minimum active distributions in a non-distributing campaign',
    conditionSummary:
      'Checks every non-cancelled distribution against the campaign status and raises one alert per campaign at or above the configured count.',
    conditions: [
      condition('campaign.status', 'eq', 'ACTIVE | PAUSED | COMPLETED', 'Draft and cancelled campaigns cannot record active distributions'),
      condition('distribution.status', 'neq', 'CANCELLED', 'Cancelled records are excluded'),
    ],
  },
  {
    code: 'FR-016',
    name: 'Unauthorized campaign change',
    description:
      'Detects campaign audit events — cancellation, deletion or rule changes — recorded by a role that lacks the matching campaign permission.',
    category: 'UNAUTHORIZED_ACTIVITY',
    severity: 'HIGH',
    type: 'UNAUTHORIZED_ACTIVITY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 20,
    thresholdUnit: 'unauthorised campaign audit events',
    thresholdLabel: 'Minimum campaign changes by a role without permission',
    conditionSummary:
      'Reads campaign audit entries and counts changes whose actor role lacks campaigns.cancel, campaigns.manage or campaigns.changeStatus for the action described.',
    conditions: [
      condition('audit.actorRole', 'outside', 'campaigns.manage | campaigns.cancel', 'Actor role must hold the permission for the change'),
      condition('audit.entityType', 'eq', 'Campaign', 'Only campaign audit events are evaluated'),
    ],
  },
  {
    code: 'FR-017',
    name: 'Suspicious administrative action',
    description:
      'Groups high-impact administrative audit actions per actor and flags an unusual burst within 24 hours.',
    category: 'UNAUTHORIZED_ACTIVITY',
    severity: 'MEDIUM',
    type: 'OFFICER_ANOMALY',
    threshold: 5,
    minThreshold: 2,
    maxThreshold: 50,
    thresholdUnit: 'privileged actions per actor per 24 hours',
    thresholdLabel: 'Minimum high-impact actions by one actor in 24 hours',
    conditionSummary:
      'Counts DELETE, RESET_DATA and STATUS_CHANGE audit entries on campaigns, inventory and beneficiaries inside rolling 24-hour windows and raises an alert at or above the configured number.',
    conditions: [
      condition('audit.action', 'eq', 'DELETE | RESET_DATA | STATUS_CHANGE', 'High-impact administrative actions'),
      condition('audit.entityType', 'eq', 'Campaign | InventoryItem | Beneficiary', 'Entities where bulk or destructive changes matter'),
      condition('actions per actor per 24 hours', 'gte', 5, 'Actions inside a rolling 24-hour window'),
    ],
  },
  {
    code: 'FR-018',
    name: 'Missing distribution confirmation',
    description:
      'Flags completed distributions that lack a handover confirmation timestamp, confirmation reference or completed history event.',
    category: 'INCONSISTENT_RECORDS',
    severity: 'MEDIUM',
    type: 'RECORD_INCONSISTENCY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 20,
    thresholdUnit: 'incomplete records per campaign',
    thresholdLabel: 'Minimum incomplete completed distributions per campaign',
    conditionSummary:
      'For each completed distribution checks completedAt, confirmedAt, confirmationReference and a COMPLETED history event, raising one alert per campaign at or above the configured count.',
    conditions: [
      condition('distribution.status', 'eq', 'COMPLETED', 'Only completed handovers are checked'),
      condition('distribution.confirmedAt + completedAt + confirmationReference', 'neq', 'NULL', 'Confirmation details must be recorded'),
      condition('distribution.history', 'within', 'COMPLETED', 'A completed event must exist in the record history'),
    ],
  },
  {
    code: 'FR-019',
    name: 'Inconsistent package quantities',
    description:
      'Reconciles each distribution’s line quantities with the package count, the recorded total quantity and the line value.',
    category: 'INCONSISTENT_RECORDS',
    severity: 'HIGH',
    type: 'RECORD_INCONSISTENCY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 10,
    thresholdUnit: 'quantity variances per distribution',
    thresholdLabel: 'Minimum quantity mismatches in one distribution',
    conditionSummary:
      'Checks that each line equals quantityPerPackage × packageCount, the lines sum to totalQuantity and each line value equals quantity × unit cost.',
    conditions: [
      condition('item.quantity', 'eq', 'item.quantityPerPackage × distribution.packageCount', 'Line quantity must match the package count'),
      condition('sum(item.quantity)', 'eq', 'distribution.totalQuantity', 'Line quantities must sum to the recorded total'),
      condition('item.lineValueBdt', 'eq', 'item.quantity × item.unitCostBdt', 'Line value must reconcile with unit cost'),
    ],
  },
  {
    code: 'FR-020',
    name: 'Incomplete verification record',
    description:
      'Finds verification cases that were marked verified or rejected without a submitted field report, or verified applications with no case at all.',
    category: 'INCONSISTENT_RECORDS',
    severity: 'MEDIUM',
    type: 'RECORD_INCONSISTENCY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 20,
    thresholdUnit: 'incomplete verification cases per campaign',
    thresholdLabel: 'Minimum incomplete verification records per campaign',
    conditionSummary:
      'Checks completed verification cases for a report and verified applications for a linked case, raising one alert per campaign at or above the configured count.',
    conditions: [
      condition('verificationCase.status', 'eq', 'VERIFIED | REJECTED | REQUIRES_INVESTIGATION', 'Only closed field cases require a report'),
      condition('verificationCase.report', 'neq', 'NULL', 'A submitted field report must exist'),
      condition('application.status', 'within', 'VERIFIED | ELIGIBLE | INELIGIBLE', 'Applications past verification must have a verification case'),
    ],
  },
  {
    code: 'FR-021',
    name: 'Missing supporting evidence',
    description:
      'Flags verified households that do not have enough accepted identity documents on file.',
    category: 'INCONSISTENT_RECORDS',
    severity: 'MEDIUM',
    type: 'RECORD_INCONSISTENCY',
    threshold: 2,
    minThreshold: 1,
    maxThreshold: 4,
    thresholdUnit: 'accepted identity documents',
    thresholdLabel: 'Minimum accepted NID/photo documents for a verified household',
    conditionSummary:
      'Counts accepted NID_FRONT, NID_BACK and PHOTOGRAPH documents for each verified beneficiary and raises an alert when the total is below the configured number.',
    conditions: [
      condition('beneficiary.status', 'eq', 'VERIFIED', 'Only verified households are checked'),
      condition('accepted identity documents', 'gte', 2, 'Accepted NID front, NID back or photograph documents'),
      condition('document.status', 'eq', 'VERIFIED', 'Rejected and pending documents do not count'),
    ],
  },
  {
    code: 'FR-022',
    name: 'Income declaration discrepancy',
    description:
      'Compares the monthly income declared on an application with the income recorded on the household profile.',
    category: 'INCONSISTENT_RECORDS',
    severity: 'HIGH',
    type: 'INCOME_DISCREPANCY',
    threshold: 25,
    minThreshold: 5,
    maxThreshold: 100,
    thresholdUnit: '% difference',
    thresholdLabel: 'Minimum gap between declared and registered income (%)',
    conditionSummary:
      'For each non-draft application calculates the percentage difference between declared and registered monthly income and raises an alert at or above the configured gap.',
    conditions: [
      condition('application.household.monthlyIncomeBdt', 'neq', 'beneficiary.monthlyIncomeBdt', 'Declared income must match the household record'),
      condition('abs(declared − registered) / max(registered, 1) × 100', 'gte', 25, 'Percentage gap between the two income values'),
    ],
  },
  {
    code: 'FR-023',
    name: 'Supporting document authenticity exception',
    description:
      'Flags a household with multiple identity documents rejected during verification for authenticity or clarity concerns.',
    category: 'INCONSISTENT_RECORDS',
    severity: 'HIGH',
    type: 'DOCUMENT_TAMPERING',
    threshold: 2,
    minThreshold: 1,
    maxThreshold: 5,
    thresholdUnit: 'rejected identity documents per household',
    thresholdLabel: 'Minimum rejected NID/photo documents for one household',
    conditionSummary:
      'Counts rejected NID_FRONT, NID_BACK and PHOTOGRAPH documents per beneficiary and raises an alert at or above the configured number.',
    conditions: [
      condition('document.category', 'within', 'NID_FRONT | NID_BACK | PHOTOGRAPH', 'Identity and photograph documents are evaluated'),
      condition('document.status', 'eq', 'REJECTED', 'Rejected documents are counted'),
      condition('rejected documents per beneficiary', 'gte', 2, 'Rejected identity documents for one household'),
    ],
  },
  {
    code: 'FR-024',
    name: 'Off-hours field activity',
    description:
      'Detects distributions confirmed or completed, or field verification reports submitted, outside the standard 06:00–21:00 operating window.',
    category: 'UNAUTHORIZED_ACTIVITY',
    severity: 'MEDIUM',
    type: 'OFFICER_ANOMALY',
    threshold: 1,
    minThreshold: 1,
    maxThreshold: 20,
    thresholdUnit: 'after-hours field activities per officer',
    thresholdLabel: 'Minimum after-hours field activities recorded by one officer',
    conditionSummary:
      'Checks the local hour of each non-cancelled distribution confirmation or completion and each submitted field verification report, raising one alert per officer at or above the configured count.',
    conditions: [
      condition(
        'hour(confirmedAt | completedAt | verification.report.submittedAt)',
        'outside',
        '06:00–21:00',
        'Field activity outside the standard operating window',
      ),
      condition('after-hours field activities per officer', 'gte', 1, 'Out-of-window records by one officer'),
    ],
  },
]

export const FRAUD_RULE_BY_CODE: Record<string, FraudRuleDefinition> = Object.fromEntries(
  FRAUD_RULE_DEFINITIONS.map((definition) => [definition.code, definition]),
)

export function getFraudRuleDefinition(code: string): FraudRuleDefinition | null {
  return FRAUD_RULE_BY_CODE[code] ?? null
}
