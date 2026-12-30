import { hasPermission, type Permission } from '@/lib/constants/permissions'
import type {
  Application,
  AuditLog,
  Beneficiary,
  BeneficiaryDocument,
  Campaign,
  Distribution,
  DistributionEntitlement,
  FraudEvidence,
  FraudRule,
  InventoryItem,
  InventoryTransaction,
  ISODate,
  User,
  VerificationCase,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'

/**
 * Business-event snapshot evaluated by the fraud rule engine. The engine is a
 * pure function of this snapshot and the persisted rule configuration, so the
 * same rule can be evaluated against the demo data or any future dataset.
 */
export interface FraudDataset {
  now: ISODate
  users: User[]
  campaigns: Campaign[]
  beneficiaries: Beneficiary[]
  applications: Application[]
  documents: BeneficiaryDocument[]
  verificationCases: VerificationCase[]
  inventory: InventoryItem[]
  inventoryTransactions: InventoryTransaction[]
  distributions: Distribution[]
  entitlements: DistributionEntitlement[]
  auditLogs: AuditLog[]
}

export interface FraudFinding {
  subjectKey: string
  summary: string
  detectionReason: string
  evidence: FraudEvidence[]
  beneficiaryId: string | null
  campaignId: string | null
  applicationId: string | null
  distributionId: string | null
  officerId: string | null
  inventoryTransactionId: string | null
}

export interface FraudRuleEvaluation {
  findings: FraudFinding[]
  evaluatedEvents: number
}

const HOUR_MS = 60 * 60 * 1000
const IDENTITY_DOCUMENT_CATEGORIES = new Set(['NID_FRONT', 'NID_BACK', 'PHOTOGRAPH'])
const INVENTORY_PERMISSION_BY_TYPE: Partial<Record<InventoryTransaction['type'], Permission>> = {
  STOCK_ADJUSTMENT: 'inventory.adjust',
  STOCK_RECEIVED: 'inventory.adjust',
  STOCK_TRANSFER: 'inventory.transfer',
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function digitsOnly(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '')
}

function dayKey(value: ISODate): string {
  return value.slice(0, 10)
}

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    const bucket = groups.get(key)
    if (bucket) bucket.push(item)
    else groups.set(key, [item])
  }
  return groups
}

function makeEvidence(
  at: ISODate,
  input: Omit<FraudEvidence, 'id' | 'kind' | 'recordedAt' | 'recordedByName'>,
): FraudEvidence {
  return {
    ...input,
    id: generateId(),
    kind: 'DETECTION',
    recordedAt: at,
    recordedByName: 'Rule engine',
  }
}

function emptyFinding(subjectKey: string, summary: string, detectionReason: string): FraudFinding {
  return {
    subjectKey,
    summary,
    detectionReason,
    evidence: [],
    beneficiaryId: null,
    campaignId: null,
    applicationId: null,
    distributionId: null,
    officerId: null,
    inventoryTransactionId: null,
  }
}

/**
 * Evaluates one persisted rule against the dataset. Every evaluation reads the
 * rule's current threshold and returns both the findings and the number of
 * business events inspected, which feeds rule-performance reporting.
 */
export function evaluateFraudRule(rule: FraudRule, dataset: FraudDataset): FraudRuleEvaluation {
  const threshold = rule.threshold
  const now = dataset.now

  switch (rule.code) {
    case 'FR-001': {
      const excluded = new Set(
        dataset.beneficiaries.filter((item) => item.status === 'REJECTED').map((item) => item.id),
      )
      const groups = groupBy(
        dataset.beneficiaries.filter((item) => !excluded.has(item.id)),
        (item) => digitsOnly(item.nid),
      )
      const findings: FraudFinding[] = []
      for (const [nid, members] of groups) {
        if (nid.length < 6 || members.length < Math.max(2, threshold)) continue
        const primary = members[0]
        const application = dataset.applications.find((item) => item.beneficiaryId === primary.id) ?? null
        const campaign = application
          ? (dataset.campaigns.find((item) => item.id === application.campaignId) ?? null)
          : null
        const names = members.map((item) => `${item.fullName} (${item.code})`).join(', ')
        const finding = emptyFinding(
          `nid:${nid}`,
          `NID ending ${nid.slice(-4)} recorded on ${members.length} household profiles`,
          `${members.length} distinct beneficiary profiles share the normalised National ID ending ${nid.slice(-4)}: ${names}. Identity records and possible duplicate enrolment should be verified before any further relief is approved.`,
        )
        finding.beneficiaryId = primary.id
        finding.campaignId = campaign?.id ?? null
        finding.applicationId = application?.id ?? null
        for (const member of members) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Household profile',
              value: `${member.fullName} · ${member.code} · NID ending ${digitsOnly(member.nid).slice(-4)} · ${member.location.upazila}, ${member.location.district} · ${member.status.replaceAll('_', ' ')}`,
              source: 'Beneficiary registry',
              entityType: 'Beneficiary',
              entityId: member.id,
              href: `/beneficiaries/${member.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: dataset.beneficiaries.length }
    }

    case 'FR-002': {
      const findings: FraudFinding[] = []
      const phoneGroups = groupBy(
        dataset.beneficiaries.filter((item) => digitsOnly(item.phone).length >= 10),
        (item) => digitsOnly(item.phone),
      )
      for (const [phone, members] of phoneGroups) {
        if (members.length < Math.max(2, threshold)) continue
        const primary = members[0]
        const finding = emptyFinding(
          `phone:${phone}`,
          `Mobile number ending ${phone.slice(-4)} shared by ${members.length} household profiles`,
          `${members.length} beneficiary profiles list the same mobile number (ending ${phone.slice(-4)}): ${members.map((item) => `${item.fullName} (${item.code})`).join(', ')}. Confirm whether this is a shared community phone or a coordinated application before proceeding.`,
        )
        finding.beneficiaryId = primary.id
        finding.campaignId = primary.campaignIds[0] ?? null
        for (const member of members) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Shared mobile number',
              value: `${member.fullName} · ${member.code} · phone ending ${digitsOnly(member.phone).slice(-4)} · ${member.location.upazila}, ${member.location.district}`,
              source: 'Beneficiary registry',
              entityType: 'Beneficiary',
              entityId: member.id,
              href: `/beneficiaries/${member.id}`,
            }),
          )
        }
        findings.push(finding)
      }

      const nameDobGroups = groupBy(
        dataset.beneficiaries.filter((item) => normalizeText(item.fullName).length > 0),
        (item) => `${normalizeText(item.fullName)}|${dayKey(item.dateOfBirth)}`,
      )
      for (const [key, members] of nameDobGroups) {
        if (members.length < Math.max(2, threshold)) continue
        const nids = new Set(members.map((item) => digitsOnly(item.nid)))
        if (nids.size === 1 && members.length > 1 && nids.values().next().value) {
          // Already captured by the exact NID rule.
          continue
        }
        const primary = members[0]
        const finding = emptyFinding(
          `name-dob:${key}`,
          `Same name and date of birth appears on ${members.length} household profiles`,
          `${members.length} profiles share the name "${primary.fullName}" and date of birth ${dayKey(primary.dateOfBirth)} but do not share a single NID: ${members.map((item) => item.code).join(', ')}. Review whether these are distinct people or a similar-identity application.`,
        )
        finding.beneficiaryId = primary.id
        finding.campaignId = primary.campaignIds[0] ?? null
        for (const member of members) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Name + date of birth match',
              value: `${member.fullName} · ${member.code} · born ${dayKey(member.dateOfBirth)} · NID ending ${digitsOnly(member.nid).slice(-4)}`,
              source: 'Beneficiary registry',
              entityType: 'Beneficiary',
              entityId: member.id,
              href: `/beneficiaries/${member.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: dataset.beneficiaries.length }
    }

    case 'FR-003': {
      const applications = dataset.applications.filter((item) => item.status !== 'DRAFT')
      const groups = groupBy(
        applications,
        (item) => `${item.beneficiaryId}:${item.campaignId}`,
      )
      const findings: FraudFinding[] = []
      for (const [key, items] of groups) {
        if (items.length < Math.max(2, threshold)) continue
        const latest = [...items].sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1))[0]
        const campaign = dataset.campaigns.find((item) => item.id === latest.campaignId) ?? null
        const beneficiary = dataset.beneficiaries.find((item) => item.id === latest.beneficiaryId) ?? null
        const finding = emptyFinding(
          `application-repeat:${key}`,
          `${items.length} submitted applications from one household for the same campaign`,
          `Household ${beneficiary ? `${beneficiary.fullName} (${beneficiary.code})` : latest.beneficiaryId} has ${items.length} non-draft applications in ${campaign ? `${campaign.title} (${campaign.code})` : 'one campaign'}: ${items.map((item) => `${item.code} (${item.status.replaceAll('_', ' ')})`).join(', ')}. Confirm which application is the active claim.`,
        )
        finding.beneficiaryId = latest.beneficiaryId
        finding.campaignId = latest.campaignId
        finding.applicationId = latest.id
        for (const item of items) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Application attempt',
              value: `${item.code} · ${item.status.replaceAll('_', ' ')} · submitted ${dayKey(item.submittedAt)} · household size ${item.householdSize}`,
              source: 'Application register',
              entityType: 'Application',
              entityId: item.id,
              href: `/applications/${item.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: applications.length }
    }

    case 'FR-004': {
      const applications = dataset.applications.filter(
        (item) => item.status !== 'DRAFT' && digitsOnly(item.personal.phone).length >= 10,
      )
      const groups = groupBy(
        applications,
        (item) => `${item.campaignId}:${digitsOnly(item.personal.phone)}`,
      )
      const findings: FraudFinding[] = []
      for (const [key, items] of groups) {
        if (items.length < Math.max(2, threshold)) continue
        const first = items[0]
        const campaign = dataset.campaigns.find((item) => item.id === first.campaignId) ?? null
        const phone = digitsOnly(first.personal.phone)
        const finding = emptyFinding(
          `campaign-phone:${key}`,
          `${items.length} applications in one campaign share a mobile number`,
          `${items.length} applications in ${campaign ? campaign.title : 'the same campaign'} list the same phone number ending ${phone.slice(-4)}: ${items.map((item) => `${item.code} — ${item.personal.fullName}`).join(', ')}. Confirm whether the applicants are distinct households before assessment continues.`,
        )
        finding.beneficiaryId = first.beneficiaryId
        finding.campaignId = first.campaignId
        finding.applicationId = first.id
        for (const item of items) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Application sharing phone',
              value: `${item.code} · ${item.personal.fullName} · phone ending ${phone.slice(-4)} · status ${item.status.replaceAll('_', ' ')}`,
              source: 'Application register',
              entityType: 'Application',
              entityId: item.id,
              href: `/applications/${item.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: applications.length }
    }

    case 'FR-005': {
      const active = dataset.distributions.filter((item) => item.status !== 'CANCELLED')
      const groups = groupBy(active, (item) => item.entitlementKey)
      const findings: FraudFinding[] = []
      for (const [key, items] of groups) {
        if (items.length < Math.max(2, threshold)) continue
        const first = items[0]
        const campaign = dataset.campaigns.find((item) => item.id === first.campaignId) ?? null
        const beneficiary = dataset.beneficiaries.find((item) => item.id === first.beneficiaryId) ?? null
        const finding = emptyFinding(
          `distribution-duplicate:${key}`,
          `${items.length} active distributions recorded for one campaign entitlement`,
          `Entitlement key ${key} is referenced by ${items.length} non-cancelled distributions: ${items.map((item) => `${item.code} (${item.status.replaceAll('_', ' ')})`).join(', ')}. Only one distribution may consume a household’s campaign entitlement — confirm which record is valid and cancel any duplicate.`,
        )
        finding.beneficiaryId = first.beneficiaryId
        finding.campaignId = first.campaignId
        finding.distributionId = first.id
        finding.officerId = first.officerId
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Entitlement record',
            value: `${key} · ${campaign ? `${campaign.code} ${campaign.title}` : 'campaign'} · ${beneficiary ? `${beneficiary.fullName} (${beneficiary.code})` : 'household'}`,
            source: 'Distribution entitlements',
            entityType: 'Entitlement',
            entityId: null,
            href: '/distribution/history',
          }),
        )
        for (const item of items) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Distribution record',
              value: `${item.code} · ${item.status.replaceAll('_', ' ')} · ${item.packageName} × ${item.packageCount} · ${dayKey(item.distributionDate)} · ${item.officerName}`,
              source: 'Distribution register',
              entityType: 'Distribution',
              entityId: item.id,
              href: `/distribution/${item.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: active.length }
    }

    case 'FR-006': {
      const active = dataset.distributions.filter((item) => item.status !== 'CANCELLED')
      const entitlementGroups = groupBy(dataset.entitlements, (item) => item.key)
      const conflicts = new Map<string, { descriptions: string[]; evidence: FraudEvidence[]; distributionId: string | null; beneficiaryId: string | null; campaignId: string | null }>()
      let evaluatedEvents = dataset.entitlements.length + active.length

      const addConflict = (
        key: string,
        description: string,
        evidence: FraudEvidence,
        meta: { distributionId?: string | null; beneficiaryId?: string | null; campaignId?: string | null },
      ) => {
        const existing = conflicts.get(key) ?? {
          descriptions: [],
          evidence: [],
          distributionId: null,
          beneficiaryId: null,
          campaignId: null,
        }
        existing.descriptions.push(description)
        existing.evidence.push(evidence)
        if (meta.distributionId && !existing.distributionId) existing.distributionId = meta.distributionId
        if (meta.beneficiaryId && !existing.beneficiaryId) existing.beneficiaryId = meta.beneficiaryId
        if (meta.campaignId && !existing.campaignId) existing.campaignId = meta.campaignId
        conflicts.set(key, existing)
      }

      for (const [key, items] of entitlementGroups) {
        if (items.length <= 1) continue
        const first = items[0]
        addConflict(
          key,
          `${items.length} entitlement rows exist for key ${key}`,
          makeEvidence(now, {
            label: 'Duplicate entitlement rows',
            value: items.map((item) => `${item.code} (${item.status})`).join(', '),
            source: 'Distribution entitlements',
            entityType: 'Entitlement',
            entityId: first.id,
            href: '/distribution/history',
          }),
          { distributionId: first.distributionId, beneficiaryId: first.beneficiaryId, campaignId: first.campaignId },
        )
      }

      for (const distribution of active) {
        const entitlements = entitlementGroups.get(distribution.entitlementKey) ?? []
        const entitlement = entitlements[0] ?? null
        const expectedStatus = distribution.status === 'COMPLETED' ? 'CONSUMED' : 'RESERVED'
        if (!entitlement) {
          addConflict(
            distribution.entitlementKey,
            `${distribution.code} has no matching entitlement record`,
            makeEvidence(now, {
              label: 'Missing entitlement',
              value: `${distribution.code} (${distribution.status.replaceAll('_', ' ')}) has no row for entitlement key ${distribution.entitlementKey}`,
              source: 'Distribution register',
              entityType: 'Distribution',
              entityId: distribution.id,
              href: `/distribution/${distribution.id}`,
            }),
            { distributionId: distribution.id, beneficiaryId: distribution.beneficiaryId, campaignId: distribution.campaignId },
          )
        } else if (entitlement.status !== expectedStatus) {
          addConflict(
            distribution.entitlementKey,
            `${distribution.code} is ${distribution.status.replaceAll('_', ' ')} but its entitlement is ${entitlement.status} instead of ${expectedStatus}`,
            makeEvidence(now, {
              label: 'Status conflict',
              value: `${distribution.code}: distribution ${distribution.status.replaceAll('_', ' ')} vs entitlement ${entitlement.code} ${entitlement.status}`,
              source: 'Distribution register + entitlements',
              entityType: 'Distribution',
              entityId: distribution.id,
              href: `/distribution/${distribution.id}`,
            }),
            { distributionId: distribution.id, beneficiaryId: distribution.beneficiaryId, campaignId: distribution.campaignId },
          )
        } else if (entitlement.distributionId && entitlement.distributionId !== distribution.id) {
          addConflict(
            distribution.entitlementKey,
            `${entitlement.code} points to a different distribution than ${distribution.code}`,
            makeEvidence(now, {
              label: 'Entitlement pointer conflict',
              value: `Entitlement ${entitlement.code} references ${entitlement.distributionCode ?? entitlement.distributionId}, distribution record is ${distribution.code}`,
              source: 'Distribution register + entitlements',
              entityType: 'Distribution',
              entityId: distribution.id,
              href: `/distribution/${distribution.id}`,
            }),
            { distributionId: distribution.id, beneficiaryId: distribution.beneficiaryId, campaignId: distribution.campaignId },
          )
        }
      }

      const findings: FraudFinding[] = []
      for (const [key, conflict] of conflicts) {
        if (conflict.descriptions.length < Math.max(1, threshold)) continue
        const finding = emptyFinding(
          `entitlement-conflict:${key}`,
          `Entitlement ${key} conflicts with its distribution records`,
          `${conflict.descriptions.join('; ')}. Reconcile the entitlement and distribution records before further relief is issued.`,
        )
        finding.evidence.push(...conflict.evidence)
        finding.distributionId = conflict.distributionId
        finding.beneficiaryId = conflict.beneficiaryId
        finding.campaignId = conflict.campaignId
        findings.push(finding)
      }
      evaluatedEvents += conflicts.size
      return { findings, evaluatedEvents }
    }

    case 'FR-007': {
      const active = dataset.distributions.filter(
        (item) => item.status !== 'CANCELLED' && item.officerId,
      )
      const groups = groupBy(active, (item) => `${item.officerId}:${dayKey(item.distributionDate)}`)
      const findings: FraudFinding[] = []
      for (const [key, items] of groups) {
        if (items.length < Math.max(2, threshold)) continue
        const first = items[0]
        const [officerId, date] = key.split(':')
        const campaigns = new Set(items.map((item) => item.campaignId))
        const finding = emptyFinding(
          `officer-volume:${key}`,
          `${first.officerName} recorded ${items.length} distributions on ${date}`,
          `${first.officerName} recorded ${items.length} non-cancelled distributions on ${date} across ${campaigns.size} campaign${campaigns.size === 1 ? '' : 's'} — at or above the configured daily volume of ${threshold}. Review distribution points, confirmation references and whether every household attended.`,
        )
        finding.officerId = officerId
        finding.campaignId = campaigns.size === 1 ? first.campaignId : null
        finding.beneficiaryId = first.beneficiaryId
        finding.distributionId = first.id
        for (const item of items) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Distribution volume',
              value: `${item.code} · ${item.beneficiaryId ? (dataset.beneficiaries.find((b) => b.id === item.beneficiaryId)?.fullName ?? 'household') : 'household'} · ${item.status.replaceAll('_', ' ')} · ${item.locationLabel}`,
              source: 'Distribution register',
              entityType: 'Distribution',
              entityId: item.id,
              href: `/distribution/${item.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: active.length }
    }

    case 'FR-008': {
      const active = dataset.distributions.filter((item) => item.status !== 'CANCELLED' && item.officerId)
      const byOfficer = groupBy(active, (item) => item.officerId)
      const findings: FraudFinding[] = []
      let evaluatedEvents = 0
      for (const [officerId, items] of byOfficer) {
        const withTimes = items
          .map((item) => ({
            distribution: item,
            at: item.completedAt ?? item.confirmedAt ?? item.createdAt,
          }))
          .filter((entry) => Boolean(entry.at))
          .sort((a, b) => (a.at < b.at ? -1 : 1))
        evaluatedEvents += withTimes.length
        const minimum = Math.max(2, threshold)
        let start = 0
        let end = 0
        while (start < withTimes.length) {
          const windowStart = new Date(withTimes[start].at).getTime()
          end = start
          while (
            end + 1 < withTimes.length &&
            new Date(withTimes[end + 1].at).getTime() - windowStart <= HOUR_MS
          ) {
            end += 1
          }
          const count = end - start + 1
          if (count >= minimum) {
            const cluster = withTimes.slice(start, end + 1)
            const first = cluster[0]
            const finding = emptyFinding(
              `officer-frequency:${officerId}:${first.at}`,
              `${first.distribution.officerName} recorded ${count} distributions within 60 minutes`,
              `${first.distribution.officerName} confirmed or completed ${count} distributions between ${first.at.slice(11, 16)} and ${cluster[cluster.length - 1].at.slice(11, 16)} on ${dayKey(first.at)} — at or above the configured frequency of ${minimum} per 60 minutes. Review confirmation references and beneficiary presence at the distribution point.`,
            )
            finding.officerId = officerId
            finding.beneficiaryId = first.distribution.beneficiaryId
            finding.campaignId = first.distribution.campaignId
            finding.distributionId = first.distribution.id
            for (const entry of cluster) {
              finding.evidence.push(
                makeEvidence(now, {
                  label: 'Within 60-minute window',
                  value: `${entry.distribution.code} · ${entry.at.replace('T', ' ').slice(0, 16)} · ${entry.distribution.status.replaceAll('_', ' ')} · ${entry.distribution.locationLabel}`,
                  source: 'Distribution register',
                  entityType: 'Distribution',
                  entityId: entry.distribution.id,
                  href: `/distribution/${entry.distribution.id}`,
                }),
              )
            }
            findings.push(finding)
            start = end + 1
          } else {
            start += 1
          }
        }
      }
      return { findings, evaluatedEvents }
    }

    case 'FR-009': {
      const active = dataset.distributions.filter((item) => item.status !== 'CANCELLED')
      const mismatches = new Map<
        string,
        { campaign: Campaign; rows: Array<{ distribution: Distribution; beneficiary: Beneficiary }> }
      >()
      for (const distribution of active) {
        const campaign = dataset.campaigns.find((item) => item.id === distribution.campaignId)
        const beneficiary = dataset.beneficiaries.find((item) => item.id === distribution.beneficiaryId)
        if (!campaign || !beneficiary) continue
        const districtMismatch = normalizeText(beneficiary.location.district) !== normalizeText(campaign.location.district)
        const upazilaMismatch = normalizeText(beneficiary.location.upazila) !== normalizeText(campaign.location.upazila)
        if (!districtMismatch && !upazilaMismatch) continue
        const bucket = mismatches.get(campaign.id) ?? { campaign, rows: [] }
        bucket.rows.push({ distribution, beneficiary })
        mismatches.set(campaign.id, bucket)
      }
      const findings: FraudFinding[] = []
      for (const [campaignId, bucket] of mismatches) {
        if (bucket.rows.length < Math.max(1, threshold)) continue
        const first = bucket.rows[0]
        const finding = emptyFinding(
          `geo:${campaignId}`,
          `${bucket.rows.length} household${bucket.rows.length === 1 ? '' : 's'} outside the campaign area`,
          `${bucket.rows.length} distribution${bucket.rows.length === 1 ? '' : 's'} in ${bucket.campaign.title} involve households whose recorded upazila or district (${first.beneficiary.location.upazila}, ${first.beneficiary.location.district}) differs from the campaign area (${bucket.campaign.location.upazila}, ${bucket.campaign.location.district}). Confirm enrolment and whether the household was served at the correct distribution point.`,
        )
        finding.campaignId = campaignId
        finding.beneficiaryId = first.beneficiary.id
        finding.distributionId = first.distribution.id
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Campaign area',
            value: `${bucket.campaign.code} · ${bucket.campaign.title} · ${bucket.campaign.location.upazila}, ${bucket.campaign.location.district}`,
            source: 'Campaign register',
            entityType: 'Campaign',
            entityId: campaignId,
            href: `/campaigns/${campaignId}`,
          }),
        )
        for (const row of bucket.rows) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Household location mismatch',
              value: `${row.distribution.code} · ${row.beneficiary.fullName} (${row.beneficiary.code}) · ${row.beneficiary.location.upazila}, ${row.beneficiary.location.district} · served at ${row.distribution.locationLabel}`,
              source: 'Distribution register + beneficiary registry',
              entityType: 'Distribution',
              entityId: row.distribution.id,
              href: `/distribution/${row.distribution.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: active.length }
    }

    case 'FR-010': {
      const active = dataset.distributions.filter(
        (item) => item.status !== 'CANCELLED' && item.officerId,
      )
      const outOfScope = new Map<string, Distribution[]>()
      for (const distribution of active) {
        const campaign = dataset.campaigns.find((item) => item.id === distribution.campaignId)
        if (!campaign) continue
        if (campaign.assignedOfficerIds.includes(distribution.officerId)) continue
        const list = outOfScope.get(distribution.officerId) ?? []
        list.push(distribution)
        outOfScope.set(distribution.officerId, list)
      }
      const findings: FraudFinding[] = []
      for (const [officerId, items] of outOfScope) {
        if (items.length < Math.max(1, threshold)) continue
        const first = items[0]
        const finding = emptyFinding(
          `officer-scope:${officerId}`,
          `${first.officerName} recorded ${items.length} distribution${items.length === 1 ? '' : 's'} outside assigned campaigns`,
          `${first.officerName} is not listed as an assigned officer for ${items.length} campaign${items.length === 1 ? '' : 's'} where they recorded distributions: ${items.map((item) => item.code).join(', ')}. Confirm whether the assignment list is out of date or the activity was unauthorised.`,
        )
        finding.officerId = officerId
        finding.beneficiaryId = first.beneficiaryId
        finding.campaignId = first.campaignId
        finding.distributionId = first.id
        for (const item of items) {
          const campaign = dataset.campaigns.find((entry) => entry.id === item.campaignId)
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Distribution outside assignment',
              value: `${item.code} · ${campaign?.code ?? 'campaign'} ${campaign?.title ?? ''} · ${item.status.replaceAll('_', ' ')} · ${dayKey(item.distributionDate)}`,
              source: 'Distribution register',
              entityType: 'Distribution',
              entityId: item.id,
              href: `/distribution/${item.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: active.length }
    }

    case 'FR-011': {
      const adjustments = dataset.inventoryTransactions.filter((item) => item.type === 'STOCK_ADJUSTMENT')
      const findings: FraudFinding[] = []
      for (const transaction of adjustments) {
        const percent = (Math.abs(transaction.quantity) / Math.max(transaction.previousQuantity, 1)) * 100
        if (percent < threshold) continue
        const item = dataset.inventory.find((entry) => entry.id === transaction.itemId) ?? null
        const finding = emptyFinding(
          `stock-adjust:${transaction.id}`,
          `Stock adjustment ${transaction.code} changed ${percent.toFixed(1)}% of available stock`,
          `${transaction.code} recorded a ${transaction.direction} adjustment of ${transaction.quantity.toLocaleString('en-IN')} ${item?.unit ?? 'units'} for ${transaction.itemName} (${transaction.itemCode}) — ${percent.toFixed(1)}% of the ${transaction.previousQuantity.toLocaleString('en-IN')} available immediately before the movement, above the configured ${threshold}% threshold. Reason recorded: "${transaction.reason}".`,
        )
        finding.inventoryTransactionId = transaction.id
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Stock adjustment entry',
            value: `${transaction.code} · ${transaction.itemName} (${transaction.itemCode}) · ${transaction.direction} ${transaction.quantity} · previous ${transaction.previousQuantity} → new ${transaction.newQuantity} · ${transaction.location}`,
            source: 'Inventory stock ledger',
            entityType: 'InventoryTransaction',
            entityId: transaction.id,
            href: `/inventory/items/${transaction.itemId}`,
          }),
        )
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Recorded reason and actor',
            value: `${transaction.reason} · recorded by ${transaction.responsibleUserName} · reference ${transaction.reference ?? 'none'}`,
            source: 'Inventory stock ledger',
            entityType: 'InventoryTransaction',
            entityId: transaction.id,
            href: `/inventory/transactions`,
          }),
        )
        findings.push(finding)
      }
      return { findings, evaluatedEvents: adjustments.length }
    }

    case 'FR-012': {
      const evaluated = dataset.inventoryTransactions.filter(
        (item) => item.type === 'STOCK_ADJUSTMENT' || item.type === 'STOCK_RECEIVED' || item.type === 'STOCK_TRANSFER',
      )
      const userById = new Map(dataset.users.map((user) => [user.id, user]))
      const unauthorised = new Map<string, { user: User; transactions: InventoryTransaction[] }>()
      for (const transaction of evaluated) {
        if (!transaction.responsibleUserId) continue
        const user = userById.get(transaction.responsibleUserId)
        if (!user) continue
        const required = INVENTORY_PERMISSION_BY_TYPE[transaction.type]
        if (!required || hasPermission(user.role, required)) continue
        const bucket = unauthorised.get(user.id) ?? { user, transactions: [] }
        bucket.transactions.push(transaction)
        unauthorised.set(user.id, bucket)
      }
      const findings: FraudFinding[] = []
      for (const [userId, bucket] of unauthorised) {
        if (bucket.transactions.length < Math.max(1, threshold)) continue
        const first = bucket.transactions[0]
        const finding = emptyFinding(
          `inventory-auth:${userId}`,
          `${bucket.user.name} recorded ${bucket.transactions.length} stock operation${bucket.transactions.length === 1 ? '' : 's'} without inventory permission`,
          `${bucket.user.name} (${bucket.user.role.replaceAll('_', ' ')}) does not hold the inventory permission required for ${bucket.transactions.length} stock ledger operation${bucket.transactions.length === 1 ? '' : 's'}: ${bucket.transactions.map((item) => `${item.code} ${item.type.replaceAll('_', ' ')}`).join(', ')}. Confirm whether the role should be granted the permission or the operations were unauthorised.`,
        )
        finding.officerId = bucket.user.role === 'FIELD_OFFICER' ? userId : null
        finding.inventoryTransactionId = first.id
        for (const transaction of bucket.transactions) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Operation without permission',
              value: `${transaction.code} · ${transaction.type.replaceAll('_', ' ')} · ${transaction.itemName} · ${transaction.direction} ${transaction.quantity} · ${transaction.reason}`,
              source: 'Inventory stock ledger',
              entityType: 'InventoryTransaction',
              entityId: transaction.id,
              href: `/inventory/transactions`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: evaluated.length }
    }

    case 'FR-013': {
      const reductions = dataset.inventoryTransactions.filter(
        (item) => item.type === 'STOCK_ADJUSTMENT' && item.direction === 'OUT',
      )
      const findings: FraudFinding[] = []
      for (const transaction of reductions) {
        if (transaction.quantity < threshold) continue
        const finding = emptyFinding(
          `stock-reduction:${transaction.id}`,
          `Single stock write-off of ${transaction.quantity.toLocaleString('en-IN')} units recorded`,
          `${transaction.code} wrote off ${transaction.quantity.toLocaleString('en-IN')} units of ${transaction.itemName} (${transaction.itemCode}) at ${transaction.location} in one manual adjustment, at or above the configured ${threshold}-unit review level. Reason recorded: "${transaction.reason}". Confirm physical stock and approving authority.`,
        )
        finding.inventoryTransactionId = transaction.id
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Stock reduction entry',
            value: `${transaction.code} · ${transaction.itemName} (${transaction.itemCode}) · OUT ${transaction.quantity} · previous ${transaction.previousQuantity} → new ${transaction.newQuantity}`,
            source: 'Inventory stock ledger',
            entityType: 'InventoryTransaction',
            entityId: transaction.id,
            href: '/inventory/transactions',
          }),
        )
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Recorded reason and actor',
            value: `${transaction.reason} · recorded by ${transaction.responsibleUserName} · reference ${transaction.reference ?? 'none'}`,
            source: 'Inventory stock ledger',
            entityType: 'InventoryTransaction',
            entityId: transaction.id,
            href: '/inventory/transactions',
          }),
        )
        findings.push(finding)
      }
      return { findings, evaluatedEvents: reductions.length }
    }

    case 'FR-014': {
      const findings: FraudFinding[] = []
      for (const transaction of dataset.inventoryTransactions) {
        const expected =
          transaction.direction === 'IN'
            ? transaction.previousQuantity + transaction.quantity
            : transaction.previousQuantity - transaction.quantity
        const issues: string[] = []
        if (transaction.quantity <= 0) issues.push('movement quantity is not positive')
        if (transaction.newQuantity < 0) issues.push('new quantity is negative')
        if (expected !== transaction.newQuantity) {
          issues.push(`previous ${transaction.previousQuantity} ${transaction.direction === 'IN' ? '+' : '−'} ${transaction.quantity} should equal ${expected}, but the ledger records ${transaction.newQuantity}`)
        }
        if (issues.length === 0) continue
        const finding = emptyFinding(
          `ledger:${transaction.id}`,
          `Stock ledger entry ${transaction.code} does not reconcile`,
          `${transaction.code} for ${transaction.itemName} (${transaction.itemCode}) fails the quantity check: ${issues.join('; ')}. Reconcile the stock ledger before relying on available quantities.`,
        )
        finding.inventoryTransactionId = transaction.id
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Ledger reconciliation',
            value: `${transaction.code} · ${transaction.type.replaceAll('_', ' ')} · ${transaction.direction} ${transaction.quantity} · previous ${transaction.previousQuantity} · expected ${expected} · recorded new ${transaction.newQuantity}`,
            source: 'Inventory stock ledger',
            entityType: 'InventoryTransaction',
            entityId: transaction.id,
            href: '/inventory/transactions',
          }),
        )
        findings.push(finding)
      }
      return { findings, evaluatedEvents: dataset.inventoryTransactions.length }
    }

    case 'FR-015': {
      const active = dataset.distributions.filter((item) => item.status !== 'CANCELLED')
      const byCampaign = new Map<string, Distribution[]>()
      for (const distribution of active) {
        const campaign = dataset.campaigns.find((item) => item.id === distribution.campaignId)
        if (!campaign) continue
        if (campaign.status === 'ACTIVE' || campaign.status === 'PAUSED' || campaign.status === 'COMPLETED') continue
        const list = byCampaign.get(campaign.id) ?? []
        list.push(distribution)
        byCampaign.set(campaign.id, list)
      }
      const findings: FraudFinding[] = []
      for (const [campaignId, items] of byCampaign) {
        if (items.length < Math.max(1, threshold)) continue
        const campaign = dataset.campaigns.find((entry) => entry.id === campaignId)
        const first = items[0]
        const finding = emptyFinding(
          `distribution-unauth:${campaignId}`,
          `${items.length} active distribution${items.length === 1 ? '' : 's'} in a non-distributing campaign`,
          `${campaign?.title ?? 'Campaign'} is ${campaign?.status ?? 'not active'}, yet ${items.length} non-cancelled distribution record${items.length === 1 ? '' : 's'} exist: ${items.map((item) => item.code).join(', ')}. Cancelled or draft campaigns cannot record distributions; confirm the records or cancel them with a reason.`,
        )
        finding.campaignId = campaignId
        finding.beneficiaryId = first.beneficiaryId
        finding.distributionId = first.id
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Campaign status',
            value: `${campaign?.code ?? campaignId} · ${campaign?.title ?? 'Campaign'} · ${campaign?.status ?? 'unknown'}`,
            source: 'Campaign register',
            entityType: 'Campaign',
            entityId: campaignId,
            href: `/campaigns/${campaignId}`,
          }),
        )
        for (const item of items) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Active distribution',
              value: `${item.code} · ${item.status.replaceAll('_', ' ')} · ${item.packageName} · ${dayKey(item.distributionDate)} · ${item.officerName}`,
              source: 'Distribution register',
              entityType: 'Distribution',
              entityId: item.id,
              href: `/distribution/${item.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: active.length }
    }

    case 'FR-016': {
      const campaignLogs = dataset.auditLogs.filter((entry) => entry.entityType === 'Campaign')
      const unauthorised = new Map<
        string,
        { actorId: string | null; actorName: string; actorRole: string; entries: AuditLog[] }
      >()
      for (const entry of campaignLogs) {
        if (entry.actorRole === 'SYSTEM') continue
        const role = entry.actorRole
        if (entry.action === 'LOGIN' || entry.action === 'LOGOUT' || entry.action === 'RESET_DATA') continue
        const summary = normalizeText(entry.summary)
        let required: Permission = 'campaigns.manage'
        if (entry.action === 'STATUS_CHANGE') {
          required = summary.includes('cancel') ? 'campaigns.cancel' : 'campaigns.changeStatus'
          if (
            !summary.includes('cancel') &&
            (summary.includes('priority') || summary.includes('eligibility') || summary.includes('target') || summary.includes('budget') || summary.includes('assign'))
          ) {
            required = 'campaigns.manage'
          }
        }
        if (hasPermission(role, required)) continue
        const key = entry.actorId ?? `name:${entry.actorName}`
        const bucket = unauthorised.get(key) ?? {
          actorId: entry.actorId,
          actorName: entry.actorName,
          actorRole: entry.actorRole,
          entries: [],
        }
        bucket.entries.push(entry)
        unauthorised.set(key, bucket)
      }
      const findings: FraudFinding[] = []
      for (const bucket of unauthorised.values()) {
        if (bucket.entries.length < Math.max(1, threshold)) continue
        const first = bucket.entries[0]
        const finding = emptyFinding(
          `campaign-auth:${bucket.actorId ?? bucket.actorName}`,
          `${bucket.entries.length} campaign change${bucket.entries.length === 1 ? '' : 's'} by ${bucket.actorName} without the matching permission`,
          `${bucket.actorName} (${bucket.actorRole.replaceAll('_', ' ')}) recorded ${bucket.entries.length} campaign audit event${bucket.entries.length === 1 ? '' : 's'} that their role is not authorized to make: ${bucket.entries.map((entry) => entry.summary).join('; ')}. Confirm authorization and whether the campaign record needs correction.`,
        )
        if (bucket.actorRole === 'FIELD_OFFICER' && bucket.actorId) finding.officerId = bucket.actorId
        const campaignEntry = bucket.entries.find((entry) => entry.entityId)
        finding.campaignId = campaignEntry?.entityId ?? null
        for (const entry of bucket.entries) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Campaign audit entry',
              value: `${entry.action.replaceAll('_', ' ')} · ${entry.summary} · ${dayKey(entry.createdAt)}`,
              source: 'Audit log',
              entityType: 'Campaign',
              entityId: entry.entityId,
              href: entry.entityId ? `/campaigns/${entry.entityId}` : '/audit-logs',
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: campaignLogs.length }
    }

    case 'FR-017': {
      const actions = dataset.auditLogs.filter(
        (entry) =>
          (entry.action === 'DELETE' || entry.action === 'RESET_DATA' || entry.action === 'STATUS_CHANGE') &&
          ['Campaign', 'InventoryItem', 'Beneficiary'].includes(entry.entityType),
      )
      const byActor = groupBy(actions, (entry) => entry.actorId ?? `name:${entry.actorName}`)
      const findings: FraudFinding[] = []
      for (const [actorKey, entries] of byActor) {
        const sorted = [...entries].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
        let best: AuditLog[] = []
        let start = 0
        for (let end = 0; end < sorted.length; end += 1) {
          while (
            new Date(sorted[end].createdAt).getTime() - new Date(sorted[start].createdAt).getTime() >
            24 * HOUR_MS
          ) {
            start += 1
          }
          const window = sorted.slice(start, end + 1)
          if (window.length > best.length) best = window
        }
        if (best.length < Math.max(2, threshold)) continue
        const first = best[0]
        const finding = emptyFinding(
          `admin-burst:${actorKey}`,
          `${first.actorName} recorded ${best.length} high-impact actions in 24 hours`,
          `${first.actorName} (${first.actorRole.replaceAll('_', ' ')}) recorded ${best.length} DELETE, RESET_DATA or STATUS_CHANGE audit actions across campaigns, inventory or beneficiary records within a 24-hour window beginning ${first.createdAt.replace('T', ' ').slice(0, 16)}. Review whether these changes were authorized and expected.`,
        )
        if (first.actorRole === 'FIELD_OFFICER') finding.officerId = first.actorId
        for (const entry of best) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'High-impact audit action',
              value: `${entry.createdAt.replace('T', ' ').slice(0, 16)} · ${entry.action.replaceAll('_', ' ')} · ${entry.entityType} · ${entry.summary}`,
              source: 'Audit log',
              entityType: entry.entityType,
              entityId: entry.entityId,
              href: '/audit-logs',
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: actions.length }
    }

    case 'FR-018': {
      const completed = dataset.distributions.filter((item) => item.status === 'COMPLETED')
      const byCampaign = new Map<string, Distribution[]>()
      const missingByDistribution = new Map<string, string[]>()
      for (const distribution of completed) {
        const hasCompletedEvent = distribution.history.some((event) => event.kind === 'COMPLETED')
        const missing: string[] = []
        if (!distribution.completedAt) missing.push('completion timestamp')
        if (!distribution.confirmedAt) missing.push('confirmation timestamp')
        if (!distribution.confirmationReference) missing.push('confirmation reference')
        if (!hasCompletedEvent) missing.push('completed history event')
        if (missing.length === 0) continue
        const list = byCampaign.get(distribution.campaignId) ?? []
        list.push(distribution)
        byCampaign.set(distribution.campaignId, list)
        missingByDistribution.set(distribution.id, missing)
      }
      const findings: FraudFinding[] = []
      for (const [campaignId, items] of byCampaign) {
        if (items.length < Math.max(1, threshold)) continue
        const campaign = dataset.campaigns.find((entry) => entry.id === campaignId)
        const first = items[0]
        const finding = emptyFinding(
          `dist-confirm:${campaignId}`,
          `${items.length} completed distribution${items.length === 1 ? '' : 's'} missing confirmation evidence`,
          `${items.length} distribution${items.length === 1 ? '' : 's'} in ${campaign?.title ?? 'a campaign'} are marked COMPLETED but are missing confirmation details: ${items.map((item) => `${item.code} (${(missingByDistribution.get(item.id) ?? []).join(', ')})`).join('; ')}. Confirm the handover record before the entitlement is treated as consumed.`,
        )
        finding.campaignId = campaignId
        finding.beneficiaryId = first.beneficiaryId
        finding.distributionId = first.id
        for (const item of items) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Incomplete distribution record',
              value: `${item.code} · missing ${(missingByDistribution.get(item.id) ?? []).join(', ')} · ${item.packageName} · ${dayKey(item.distributionDate)}`,
              source: 'Distribution register',
              entityType: 'Distribution',
              entityId: item.id,
              href: `/distribution/${item.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: completed.length }
    }

    case 'FR-019': {
      const findings: FraudFinding[] = []
      for (const distribution of dataset.distributions) {
        const issues: string[] = []
        for (const line of distribution.items) {
          const expectedQuantity = line.quantityPerPackage * distribution.packageCount
          if (line.quantity !== expectedQuantity) {
            issues.push(`${line.name}: line quantity ${line.quantity} ≠ ${line.quantityPerPackage} × ${distribution.packageCount} = ${expectedQuantity}`)
          }
          const expectedValue = line.quantity * line.unitCostBdt
          if (line.lineValueBdt !== expectedValue) {
            issues.push(`${line.name}: line value ${line.lineValueBdt} ≠ ${line.quantity} × ${line.unitCostBdt} = ${expectedValue}`)
          }
        }
        const lineTotal = distribution.items.reduce((total, line) => total + line.quantity, 0)
        if (lineTotal !== distribution.totalQuantity) {
          issues.push(`line quantities sum to ${lineTotal} but totalQuantity is ${distribution.totalQuantity}`)
        }
        if (distribution.packageCount < 1) issues.push(`package count ${distribution.packageCount} is invalid`)
        if (issues.length < Math.max(1, threshold)) continue
        const campaign = dataset.campaigns.find((entry) => entry.id === distribution.campaignId)
        const finding = emptyFinding(
          `qty-variance:${distribution.id}`,
          `Package quantities do not reconcile on ${distribution.code}`,
          `${distribution.code} in ${campaign?.title ?? 'a campaign'} has ${issues.length} quantity inconsistenc${issues.length === 1 ? 'y' : 'ies'}: ${issues.join('; ')}. Reconcile the distribution lines against the relief package before issuing stock or a receipt.`,
        )
        finding.beneficiaryId = distribution.beneficiaryId
        finding.campaignId = distribution.campaignId
        finding.distributionId = distribution.id
        finding.officerId = distribution.officerId
        for (const issue of issues) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Quantity mismatch',
              value: issue,
              source: 'Distribution register',
              entityType: 'Distribution',
              entityId: distribution.id,
              href: `/distribution/${distribution.id}`,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: dataset.distributions.length }
    }

    case 'FR-020': {
      const caseByApplication = new Map(dataset.verificationCases.map((item) => [item.applicationId, item]))
      const incomplete = new Map<
        string,
        { descriptions: string[]; evidence: FraudEvidence[]; beneficiaryId: string | null; applicationId: string | null; distributionId: null }
      >()
      let evaluatedEvents = dataset.verificationCases.length
      const pushIncomplete = (
        campaignId: string,
        description: string,
        evidence: FraudEvidence,
        meta: { beneficiaryId: string | null; applicationId: string | null },
      ) => {
        const bucket = incomplete.get(campaignId) ?? {
          descriptions: [],
          evidence: [],
          beneficiaryId: meta.beneficiaryId,
          applicationId: meta.applicationId,
          distributionId: null,
        }
        bucket.descriptions.push(description)
        bucket.evidence.push(evidence)
        if (!bucket.beneficiaryId) bucket.beneficiaryId = meta.beneficiaryId
        if (!bucket.applicationId) bucket.applicationId = meta.applicationId
        incomplete.set(campaignId, bucket)
      }
      for (const caseItem of dataset.verificationCases) {
        if (!['VERIFIED', 'REJECTED', 'REQUIRES_INVESTIGATION'].includes(caseItem.status)) continue
        if (caseItem.report) continue
        pushIncomplete(
          caseItem.campaignId,
          `${caseItem.code} is ${caseItem.status.replaceAll('_', ' ')} without a field report`,
          makeEvidence(now, {
            label: 'Verification case without report',
            value: `${caseItem.code} · ${caseItem.status.replaceAll('_', ' ')} · officer ${caseItem.assignedOfficerName ?? 'unassigned'}`,
            source: 'Verification cases',
            entityType: 'VerificationCase',
            entityId: caseItem.id,
            href: `/verification/${caseItem.id}`,
          }),
          { beneficiaryId: caseItem.beneficiaryId, applicationId: caseItem.applicationId },
        )
      }
      for (const application of dataset.applications) {
        if (!['VERIFIED', 'ELIGIBLE', 'INELIGIBLE'].includes(application.status)) continue
        evaluatedEvents += 1
        if (caseByApplication.has(application.id)) continue
        pushIncomplete(
          application.campaignId,
          `${application.code} is ${application.status.replaceAll('_', ' ')} without a verification case`,
          makeEvidence(now, {
            label: 'Application without verification case',
            value: `${application.code} · ${application.status.replaceAll('_', ' ')} · no linked field verification`,
            source: 'Application register',
            entityType: 'Application',
            entityId: application.id,
            href: `/applications/${application.id}`,
          }),
          { beneficiaryId: application.beneficiaryId, applicationId: application.id },
        )
      }
      const findings: FraudFinding[] = []
      for (const [campaignId, bucket] of incomplete) {
        if (bucket.descriptions.length < Math.max(1, threshold)) continue
        const campaign = dataset.campaigns.find((entry) => entry.id === campaignId)
        const finding = emptyFinding(
          `verification-incomplete:${campaignId}`,
          `${bucket.descriptions.length} incomplete verification record${bucket.descriptions.length === 1 ? '' : 's'}`,
          `${bucket.descriptions.length} verification record${bucket.descriptions.length === 1 ? '' : 's'} in ${campaign?.title ?? 'a campaign'} are incomplete: ${bucket.descriptions.join('; ')}. Complete the field evidence before the application proceeds.`,
        )
        finding.campaignId = campaignId
        finding.beneficiaryId = bucket.beneficiaryId
        finding.applicationId = bucket.applicationId
        finding.evidence.push(...bucket.evidence)
        findings.push(finding)
      }
      return { findings, evaluatedEvents }
    }

    case 'FR-021': {
      const verified = dataset.beneficiaries.filter((item) => item.status === 'VERIFIED')
      const findings: FraudFinding[] = []
      for (const beneficiary of verified) {
        const accepted = dataset.documents.filter(
          (document) =>
            document.beneficiaryId === beneficiary.id &&
            IDENTITY_DOCUMENT_CATEGORIES.has(document.category) &&
            document.status === 'VERIFIED',
        )
        if (accepted.length >= Math.max(1, threshold)) continue
        const allIdentityDocs = dataset.documents.filter(
          (document) =>
            document.beneficiaryId === beneficiary.id && IDENTITY_DOCUMENT_CATEGORIES.has(document.category),
        )
        const finding = emptyFinding(
          `missing-evidence:${beneficiary.id}`,
          `${beneficiary.fullName} verified with ${accepted.length} accepted identity document${accepted.length === 1 ? '' : 's'}`,
          `Household ${beneficiary.fullName} (${beneficiary.code}) is marked VERIFIED but has only ${accepted.length} accepted NID or photograph document${accepted.length === 1 ? '' : 's'} — below the configured minimum of ${threshold}. On file: ${allIdentityDocs.length === 0 ? 'none' : allIdentityDocs.map((document) => `${document.category.replaceAll('_', ' ')} (${document.status})`).join(', ')}. Obtain and verify the missing supporting evidence.`,
        )
        finding.beneficiaryId = beneficiary.id
        finding.campaignId = beneficiary.campaignIds[0] ?? null
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Verified household',
            value: `${beneficiary.fullName} · ${beneficiary.code} · verified ${dayKey(beneficiary.verifiedAt ?? beneficiary.registeredAt)}`,
            source: 'Beneficiary registry',
            entityType: 'Beneficiary',
            entityId: beneficiary.id,
            href: `/beneficiaries/${beneficiary.id}`,
          }),
        )
        for (const document of allIdentityDocs) {
          finding.evidence.push(
            makeEvidence(now, {
              label: `Identity document — ${document.status.replaceAll('_', ' ')}`,
              value: `${document.code} · ${document.category.replaceAll('_', ' ')} · ${document.fileName}`,
              source: 'Document register',
              entityType: 'BeneficiaryDocument',
              entityId: document.id,
              href: '/documents',
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: verified.length }
    }

    case 'FR-022': {
      const applications = dataset.applications.filter((item) => item.status !== 'DRAFT')
      const findings: FraudFinding[] = []
      for (const application of applications) {
        const beneficiary = dataset.beneficiaries.find((item) => item.id === application.beneficiaryId)
        if (!beneficiary) continue
        const declared = application.household.monthlyIncomeBdt
        const registered = beneficiary.monthlyIncomeBdt
        const gap = (Math.abs(declared - registered) / Math.max(registered, 1)) * 100
        if (gap < threshold) continue
        const campaign = dataset.campaigns.find((entry) => entry.id === application.campaignId)
        const finding = emptyFinding(
          `income-gap:${application.id}`,
          `Declared income differs from the household record by ${gap.toFixed(0)}%`,
          `${application.code} declares a monthly household income of Tk ${declared.toLocaleString('en-IN')}, while the beneficiary profile for ${beneficiary.fullName} (${beneficiary.code}) records Tk ${registered.toLocaleString('en-IN')} — a ${gap.toFixed(0)}% difference, at or above the configured ${threshold}% gap. Confirm which figure is correct and update the record with evidence.`,
        )
        finding.beneficiaryId = beneficiary.id
        finding.campaignId = application.campaignId
        finding.applicationId = application.id
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Application declaration',
            value: `Tk ${declared.toLocaleString('en-IN')} per month · occupation ${application.household.occupation} · household size ${application.household.householdSize}`,
            source: 'Application register',
            entityType: 'Application',
            entityId: application.id,
            href: `/applications/${application.id}`,
          }),
        )
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Household record',
            value: `Tk ${registered.toLocaleString('en-IN')} per month · occupation ${beneficiary.occupation} · ${campaign?.title ?? 'campaign'}`,
            source: 'Beneficiary registry',
            entityType: 'Beneficiary',
            entityId: beneficiary.id,
            href: `/beneficiaries/${beneficiary.id}`,
          }),
        )
        findings.push(finding)
      }
      return { findings, evaluatedEvents: applications.length }
    }

    case 'FR-023': {
      const identityDocs = dataset.documents.filter((document) =>
        IDENTITY_DOCUMENT_CATEGORIES.has(document.category),
      )
      const rejected = groupBy(
        identityDocs.filter((document) => document.status === 'REJECTED'),
        (document) => document.beneficiaryId,
      )
      const findings: FraudFinding[] = []
      for (const [beneficiaryId, documents] of rejected) {
        if (documents.length < Math.max(1, threshold)) continue
        const beneficiary = dataset.beneficiaries.find((item) => item.id === beneficiaryId) ?? null
        const finding = emptyFinding(
          `doc-rejected:${beneficiaryId}`,
          `${documents.length} identity documents rejected for ${beneficiary?.fullName ?? 'one household'}`,
          `${documents.length} NID or photograph documents were rejected during verification for ${beneficiary ? `${beneficiary.fullName} (${beneficiary.code})` : 'one household'}: ${documents.map((document) => `${document.code} ${document.category.replaceAll('_', ' ')}${document.notes ? ` — ${document.notes}` : ''}`).join('; ')}. Review the original documents for authenticity before accepting the household.`,
        )
        finding.beneficiaryId = beneficiaryId
        finding.campaignId = beneficiary?.campaignIds[0] ?? null
        finding.evidence.push(
          makeEvidence(now, {
            label: 'Household profile',
            value: `${beneficiary?.fullName ?? 'Household'} · ${beneficiary?.code ?? beneficiaryId} · ${beneficiary?.status.replaceAll('_', ' ') ?? 'unknown status'}`,
            source: 'Beneficiary registry',
            entityType: 'Beneficiary',
            entityId: beneficiaryId,
            href: `/beneficiaries/${beneficiaryId}`,
          }),
        )
        for (const document of documents) {
          finding.evidence.push(
            makeEvidence(now, {
              label: 'Rejected identity document',
              value: `${document.code} · ${document.category.replaceAll('_', ' ')} · ${document.fileName}${document.notes ? ` · ${document.notes}` : ''}`,
              source: 'Document register',
              entityType: 'BeneficiaryDocument',
              entityId: document.id,
              href: '/documents',
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents: identityDocs.length }
    }

    case 'FR-024': {
      interface AfterHoursItem {
        officerId: string
        officerName: string
        label: string
        value: string
        entityType: string
        entityId: string
        href: string
        beneficiaryId: string | null
        campaignId: string | null
        distributionId: string | null
      }
      const userById = new Map(dataset.users.map((user) => [user.id, user]))
      const byOfficer = new Map<string, AfterHoursItem[]>()
      let evaluatedEvents = 0

      for (const distribution of dataset.distributions) {
        if (distribution.status === 'CANCELLED') continue
        const timestamp = distribution.completedAt ?? distribution.confirmedAt
        if (!timestamp) continue
        evaluatedEvents += 1
        const hour = new Date(timestamp).getHours()
        if (hour >= 6 && hour < 21) continue
        const list = byOfficer.get(distribution.officerId) ?? []
        list.push({
          officerId: distribution.officerId,
          officerName: distribution.officerName,
          label: 'After-hours distribution',
          value: `${distribution.code} · ${timestamp.replace('T', ' ').slice(0, 16)} · ${distribution.status.replaceAll('_', ' ')} · ${distribution.locationLabel}`,
          entityType: 'Distribution',
          entityId: distribution.id,
          href: `/distribution/${distribution.id}`,
          beneficiaryId: distribution.beneficiaryId,
          campaignId: distribution.campaignId,
          distributionId: distribution.id,
        })
        byOfficer.set(distribution.officerId, list)
      }

      for (const caseItem of dataset.verificationCases) {
        if (!caseItem.report) continue
        evaluatedEvents += 1
        const timestamp = caseItem.report.submittedAt
        const hour = new Date(timestamp).getHours()
        if (hour >= 6 && hour < 21) continue
        const officerId = caseItem.assignedOfficerId ?? caseItem.report.submittedById
        const officerName =
          caseItem.assignedOfficerName ??
          userById.get(officerId)?.name ??
          caseItem.report.submittedByName
        if (!officerId) continue
        const list = byOfficer.get(officerId) ?? []
        list.push({
          officerId,
          officerName,
          label: 'After-hours verification report',
          value: `${caseItem.code} · report submitted ${timestamp.replace('T', ' ').slice(0, 16)} · outcome ${caseItem.report.outcome.replaceAll('_', ' ')} · ${caseItem.assignedOfficerName ?? caseItem.report.submittedByName}`,
          entityType: 'VerificationCase',
          entityId: caseItem.id,
          href: `/verification/${caseItem.id}`,
          beneficiaryId: caseItem.beneficiaryId,
          campaignId: caseItem.campaignId,
          distributionId: null,
        })
        byOfficer.set(officerId, list)
      }

      const findings: FraudFinding[] = []
      for (const [officerId, items] of byOfficer) {
        if (items.length < Math.max(1, threshold)) continue
        const first = items[0]
        const finding = emptyFinding(
          `officer-offhours:${officerId}`,
          `${first.officerName} recorded ${items.length} field activit${items.length === 1 ? 'y' : 'ies'} outside operating hours`,
          `${first.officerName} recorded ${items.length} field activit${items.length === 1 ? 'y' : 'ies'} between 21:00 and 06:00: ${items.map((item) => item.value.split(' · ').slice(0, 2).join(' at ')).join(', ')}. Confirm the actual handover or verification time and field conditions.`,
        )
        finding.officerId = officerId
        finding.beneficiaryId = first.beneficiaryId
        finding.campaignId = first.campaignId
        finding.distributionId = first.distributionId
        for (const item of items) {
          finding.evidence.push(
            makeEvidence(now, {
              label: item.label,
              value: item.value,
              source: item.entityType === 'Distribution' ? 'Distribution register' : 'Verification cases',
              entityType: item.entityType,
              entityId: item.entityId,
              href: item.href,
            }),
          )
        }
        findings.push(finding)
      }
      return { findings, evaluatedEvents }
    }

    default:
      return { findings: [], evaluatedEvents: 0 }
  }
}
