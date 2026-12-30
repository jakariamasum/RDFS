import { format, startOfMonth, subMonths } from 'date-fns'

import {
  FRAUD_ALERT_CODE_PREFIX,
  FRAUD_CATEGORY_META,
  FRAUD_CATEGORY_ORDER,
  FRAUD_EVIDENCE_LABEL_MAX,
  FRAUD_EVIDENCE_NOTES_MAX,
  FRAUD_EVIDENCE_REFERENCE_MAX,
  FRAUD_EVIDENCE_TYPES,
  FRAUD_INVESTIGATION_NOTE_MAX,
  FRAUD_INVESTIGATION_NOTE_MIN,
  FRAUD_RESOLUTION_MAX,
  FRAUD_RESOLUTION_MIN,
  getFraudRuleDefinition,
} from '@/lib/constants/fraud'
import { FRAUD_STATUS_META, SEVERITY_META } from '@/lib/constants/labels'
import { repositories } from '@/lib/repositories'
import {
  FRAUD_ALERT_STATUSES,
  SEVERITIES,
  type Application,
  type Beneficiary,
  type Campaign,
  type Distribution,
  type FraudAlert,
  type FraudAlertDetailData,
  type FraudAlertQuery,
  type FraudAlertRow,
  type FraudAlertStatus,
  type FraudAlertTrendPoint,
  type FraudCategory,
  type FraudCategorySummary,
  type FraudDashboardData,
  type FraudDashboardStats,
  type FraudEvaluationResult,
  type FraudEvaluationRuleResult,
  type FraudEvidence,
  type FraudEvidenceUploadInput,
  type FraudHighRiskRecord,
  type FraudInvestigationEvent,
  type FraudInvestigationEventKind,
  type FraudRule,
  type FraudRulePerformance,
  type FraudRuleRow,
  type FraudRuleUpdateInput,
  type FraudSeveritySummary,
  type FraudStatusSummary,
  type InventoryTransaction,
  type PaginatedResult,
  type Severity,
  type User,
  type UUID,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import { auditService, type Actor } from './audit.service'
import { dispatchNotification, dispatchNotificationToUsers } from './notification.service'
import { requirePermission } from './authorization'
import { ServiceError } from './errors'
import { evaluateFraudRule, type FraudDataset } from './fraud-engine'

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const SEVERITY_ORDER: Record<Severity, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 }
const SEVERITY_WEIGHT: Record<Severity, number> = { LOW: 1, MEDIUM: 2, HIGH: 4, CRITICAL: 8 }
const STATUS_ORDER: Record<FraudAlertStatus, number> = {
  OPEN: 0,
  UNDER_INVESTIGATION: 1,
  RESOLVED: 2,
  DISMISSED: 3,
}
const ACTIVE_STATUSES: FraudAlertStatus[] = ['OPEN', 'UNDER_INVESTIGATION']
const DAY_MS = 86_400_000
const BUSINESS_EVENT_EVALUATION_TOKEN = Symbol('business-event-evaluation')
const BUSINESS_EVENT_ACTOR: Actor = {
  id: 'system:reliefcare-workflow' as UUID,
  name: 'ReliefCare workflow',
  role: 'ADMIN',
}

function normalize(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().trim()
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

function nextAlertSequence(alerts: FraudAlert[]): number {
  let max = 0
  for (const alert of alerts) {
    const match = /^[A-Z]+-\d{4}-(\d+)$/.exec(alert.code)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return max + 1
}

function formatAlertCode(sequence: number): string {
  const year = new Date().getFullYear()
  return `${FRAUD_ALERT_CODE_PREFIX}-${year}-${String(sequence).padStart(4, '0')}`
}

function isActiveStatus(status: FraudAlertStatus): boolean {
  return ACTIVE_STATUSES.includes(status)
}

function dismissedRateFor(alerts: FraudAlert[]): number {
  const resolved = alerts.filter((alert) => alert.status === 'RESOLVED').length
  const dismissed = alerts.filter((alert) => alert.status === 'DISMISSED').length
  const closed = resolved + dismissed
  return closed === 0 ? 0 : Math.round((dismissed / closed) * 100)
}

interface FraudLookups {
  campaignById: Map<UUID, Campaign>
  beneficiaryById: Map<UUID, Beneficiary>
  applicationById: Map<UUID, Application>
  distributionById: Map<UUID, Distribution>
  userById: Map<UUID, User>
  transactionById: Map<UUID, InventoryTransaction>
  ruleByCode: Map<string, FraudRule>
}

function buildLookups(input: {
  campaigns: Campaign[]
  beneficiaries: Beneficiary[]
  applications?: Application[]
  distributions: Distribution[]
  users: User[]
  inventoryTransactions?: InventoryTransaction[]
  rules?: FraudRule[]
}): FraudLookups {
  return {
    campaignById: new Map(input.campaigns.map((item) => [item.id, item])),
    beneficiaryById: new Map(input.beneficiaries.map((item) => [item.id, item])),
    applicationById: new Map((input.applications ?? []).map((item) => [item.id, item])),
    distributionById: new Map(input.distributions.map((item) => [item.id, item])),
    userById: new Map(input.users.map((item) => [item.id, item])),
    transactionById: new Map((input.inventoryTransactions ?? []).map((item) => [item.id, item])),
    ruleByCode: new Map((input.rules ?? []).map((item) => [item.code, item])),
  }
}

function buildAlertRow(alert: FraudAlert, lookups: FraudLookups): FraudAlertRow {
  const beneficiary = alert.beneficiaryId ? lookups.beneficiaryById.get(alert.beneficiaryId) : undefined
  const campaign = alert.campaignId ? lookups.campaignById.get(alert.campaignId) : undefined
  const distribution = alert.distributionId
    ? lookups.distributionById.get(alert.distributionId)
    : undefined
  const officer = alert.officerId ? lookups.userById.get(alert.officerId) : undefined
  const rule = lookups.ruleByCode.get(alert.ruleCode)
  return {
    alert,
    ruleName: rule?.name ?? alert.ruleName,
    category: alert.category,
    beneficiaryName: beneficiary?.fullName ?? null,
    beneficiaryCode: beneficiary?.code ?? null,
    campaignTitle: campaign?.title ?? null,
    campaignCode: campaign?.code ?? null,
    officerName: officer?.name ?? distribution?.officerName ?? null,
    distributionCode: distribution?.code ?? null,
    assignedToName:
      alert.assignedToName ?? (alert.assignedTo ? (lookups.userById.get(alert.assignedTo)?.name ?? null) : null),
  }
}

function rowSearchText(row: FraudAlertRow): string {
  const { alert } = row
  return [
    alert.code,
    alert.summary,
    alert.detail,
    alert.detectionReason,
    alert.ruleCode,
    row.ruleName,
    FRAUD_CATEGORY_META[alert.category].label,
    SEVERITY_META[alert.severity].label,
    FRAUD_STATUS_META[alert.status].label,
    row.beneficiaryName,
    row.beneficiaryCode,
    row.campaignTitle,
    row.campaignCode,
    row.officerName,
    row.distributionCode,
    row.assignedToName,
    ...alert.evidence.map((item) => `${item.label} ${item.value}`),
    ...alert.history.map((item) => `${item.title} ${item.note ?? ''} ${item.byName}`),
  ]
    .filter(Boolean)
    .map(normalize)
    .join(' ')
}

function sortAlertRows(rows: FraudAlertRow[], query: FraudAlertQuery): FraudAlertRow[] {
  const sortBy = query.sortBy ?? 'detectedAt'
  const direction = query.sortDirection === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    let comparison = 0
    if (sortBy === 'severity') {
      comparison = SEVERITY_ORDER[a.alert.severity] - SEVERITY_ORDER[b.alert.severity]
    } else if (sortBy === 'status') {
      comparison = STATUS_ORDER[a.alert.status] - STATUS_ORDER[b.alert.status]
    } else if (sortBy === 'code') {
      comparison = a.alert.code.localeCompare(b.alert.code)
    } else if (sortBy === 'updatedAt') {
      comparison = a.alert.updatedAt.localeCompare(b.alert.updatedAt)
    } else {
      comparison = a.alert.detectedAt.localeCompare(b.alert.detectedAt)
    }
    if (comparison === 0) comparison = a.alert.detectedAt.localeCompare(b.alert.detectedAt)
    return comparison * direction
  })
}

function computeRulePerformance(rule: FraudRule, alerts: FraudAlert[]): FraudRulePerformance {
  const forRule = alerts.filter((alert) => alert.ruleCode === rule.code)
  return {
    ruleId: rule.id,
    code: rule.code,
    name: rule.name,
    category: rule.category,
    severity: rule.severity,
    enabled: rule.enabled,
    lastExecutedAt: rule.lastExecutedAt,
    totalRuns: rule.totalRuns,
    lastRunEvaluated: rule.lastRunEvaluated,
    lastRunMatches: rule.lastRunMatches,
    lastRunDurationMs: rule.lastRunDurationMs,
    matches: rule.totalMatches,
    alertsRaised: forRule.length,
    openAlerts: forRule.filter((alert) => isActiveStatus(alert.status)).length,
    resolvedAlerts: forRule.filter((alert) => alert.status === 'RESOLVED').length,
    dismissedAlerts: forRule.filter((alert) => alert.status === 'DISMISSED').length,
    dismissedRate: dismissedRateFor(forRule),
  }
}

function computeRuleRow(rule: FraudRule, alerts: FraudAlert[]): FraudRuleRow {
  const forRule = alerts.filter((alert) => alert.ruleCode === rule.code)
  return {
    rule,
    alertsRaised: forRule.length,
    openAlerts: forRule.filter((alert) => isActiveStatus(alert.status)).length,
    resolvedAlerts: forRule.filter((alert) => alert.status === 'RESOLVED').length,
    dismissedAlerts: forRule.filter((alert) => alert.status === 'DISMISSED').length,
    dismissedRate: dismissedRateFor(forRule),
  }
}

function validateRequiredText(raw: string, label: string, min: number, max: number): string {
  const text = raw.trim()
  if (text.length < min) {
    throw new ServiceError(`${label} must be at least ${min} characters.`)
  }
  if (text.length > max) {
    throw new ServiceError(`${label} must be ${max} characters or fewer.`)
  }
  return text
}

function appendEvent(
  alert: FraudAlert,
  event: Omit<FraudInvestigationEvent, 'id'>,
): FraudInvestigationEvent[] {
  return [...alert.history, { ...event, id: generateId() }]
}

function makeHistoryEvent(
  kind: FraudInvestigationEventKind,
  title: string,
  note: string | null,
  at: string,
  actor: Actor | null,
  status: FraudAlertStatus,
  evidenceId: string | null = null,
): FraudInvestigationEvent {
  return {
    id: generateId(),
    kind,
    title,
    note,
    at,
    byId: actor?.id ?? null,
    byName: actor?.name ?? 'Rule engine',
    status,
    evidenceId,
  }
}

function assertEditable(alert: FraudAlert): void {
  if (alert.status === 'RESOLVED' || alert.status === 'DISMISSED') {
    throw new ServiceError(
      `Alert ${alert.code} is closed (${FRAUD_STATUS_META[alert.status].label.toLowerCase()}). Closed alerts cannot be modified.`,
    )
  }
}

function assertInvestigating(alert: FraudAlert, action: string): void {
  if (alert.status !== 'UNDER_INVESTIGATION') {
    throw new ServiceError(`Start the investigation before ${action} this alert.`)
  }
}

function formatEvidenceSize(sizeKb: number | undefined): string | null {
  if (sizeKb === undefined) return null
  if (!Number.isFinite(sizeKb) || sizeKb <= 0 || sizeKb > 102_400) {
    throw new ServiceError('Evidence size must be a positive number of kilobytes up to 100,000 KB.')
  }
  if (sizeKb >= 1024) return `${(sizeKb / 1024).toFixed(1)} MB`
  return `${Math.round(sizeKb)} KB`
}

async function loadAlertForMutation(actor: Actor, alertId: UUID): Promise<FraudAlert> {
  requirePermission(actor, 'fraud.manage', 'manage fraud alerts')
  const alert = await repositories.fraudAlerts.findById(alertId)
  if (!alert) throw new ServiceError('That fraud alert could not be found. Refresh the list and try again.')
  return alert
}

/* -------------------------------------------------------------------------- */
/*                                  Service                                   */
/* -------------------------------------------------------------------------- */

export const fraudService = {
  /** Monitoring dashboard computed from stored alerts, rules and linked records. */
  async getDashboard(actor: Actor): Promise<FraudDashboardData> {
    requirePermission(actor, 'fraud.view', 'view fraud monitoring')

    const [alerts, rules, campaigns, beneficiaries, distributions, users] = await Promise.all([
      repositories.fraudAlerts.findAll(),
      repositories.fraudRules.findAll(),
      repositories.campaigns.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.distributions.findAll(),
      repositories.users.findAll(),
    ])

    const lookups = buildLookups({ campaigns, beneficiaries, distributions, users, rules })
    const activeAlerts = alerts.filter((alert) => isActiveStatus(alert.status))
    const now = new Date()
    const thirtyDaysAgo = new Date(now.getTime() - 30 * DAY_MS).toISOString()

    const stats: FraudDashboardStats = {
      totalAlerts: alerts.length,
      openAlerts: alerts.filter((alert) => alert.status === 'OPEN').length,
      criticalAlerts: activeAlerts.filter((alert) => alert.severity === 'CRITICAL').length,
      highAlerts: activeAlerts.filter((alert) => alert.severity === 'HIGH').length,
      underInvestigation: alerts.filter((alert) => alert.status === 'UNDER_INVESTIGATION').length,
      resolvedAlerts: alerts.filter((alert) => alert.status === 'RESOLVED').length,
      dismissedAlerts: alerts.filter((alert) => alert.status === 'DISMISSED').length,
      newAlerts30Days: alerts.filter((alert) => alert.detectedAt >= thirtyDaysAgo).length,
      rulesEnabled: rules.filter((rule) => rule.enabled).length,
      rulesTotal: rules.length,
    }

    const categoryCounts: FraudCategorySummary[] = FRAUD_CATEGORY_ORDER.map((category) => {
      const inCategory = alerts.filter((alert) => alert.category === category)
      const active = inCategory.filter((alert) => isActiveStatus(alert.status))
      return {
        category,
        label: FRAUD_CATEGORY_META[category].label,
        total: inCategory.length,
        open: inCategory.filter((alert) => alert.status === 'OPEN').length,
        active: active.length,
        critical: active.filter((alert) => alert.severity === 'CRITICAL').length,
        resolved: inCategory.filter((alert) => alert.status === 'RESOLVED').length,
        dismissed: inCategory.filter((alert) => alert.status === 'DISMISSED').length,
      }
    })

    const severityCounts: FraudSeveritySummary[] = SEVERITIES.map((severity) => ({
      severity,
      total: alerts.filter((alert) => alert.severity === severity).length,
      active: activeAlerts.filter((alert) => alert.severity === severity).length,
    }))

    const statusCounts: FraudStatusSummary[] = FRAUD_ALERT_STATUSES.map((status) => ({
      status,
      count: alerts.filter((alert) => alert.status === status).length,
    }))

    const monthBuckets = Array.from({ length: 6 }, (_, index) =>
      startOfMonth(subMonths(now, 5 - index)),
    )
    const trend: FraudAlertTrendPoint[] = monthBuckets.map((monthStart) => {
      const key = format(monthStart, 'yyyy-MM')
      const detected = alerts.filter((alert) => alert.detectedAt.slice(0, 7) === key)
      const resolved = alerts.filter(
        (alert) => alert.resolvedAt !== null && alert.resolvedAt.slice(0, 7) === key,
      )
      return {
        month: key,
        label: format(monthStart, 'MMM'),
        total: detected.length,
        critical: detected.filter((alert) => alert.severity === 'CRITICAL').length,
        high: detected.filter((alert) => alert.severity === 'HIGH').length,
        resolved: resolved.length,
      }
    })

    const rows = alerts.map((alert) => buildAlertRow(alert, lookups))
    const recentIncidents = [...rows]
      .sort((a, b) => b.alert.detectedAt.localeCompare(a.alert.detectedAt))
      .slice(0, 6)

    const buckets = new Map<
      string,
      {
        kind: FraudHighRiskRecord['kind']
        id: UUID
        label: string
        sublabel: string
        href: string
        score: number
        alertCount: number
        activeAlerts: number
        highestSeverity: Severity
        categories: Set<FraudCategory>
      }
    >()
    const addRecord = (
      kind: FraudHighRiskRecord['kind'],
      id: UUID | null,
      label: string,
      sublabel: string,
      href: string,
      alert: FraudAlert,
    ) => {
      if (!id) return
      const key = `${kind}:${id}`
      const existing = buckets.get(key)
      if (existing) {
        existing.score += SEVERITY_WEIGHT[alert.severity]
        existing.alertCount += 1
        existing.activeAlerts += 1
        if (SEVERITY_ORDER[alert.severity] > SEVERITY_ORDER[existing.highestSeverity]) {
          existing.highestSeverity = alert.severity
        }
        existing.categories.add(alert.category)
        return
      }
      buckets.set(key, {
        kind,
        id,
        label,
        sublabel,
        href,
        score: SEVERITY_WEIGHT[alert.severity],
        alertCount: 1,
        activeAlerts: 1,
        highestSeverity: alert.severity,
        categories: new Set([alert.category]),
      })
    }

    for (const alert of activeAlerts) {
      const beneficiary = alert.beneficiaryId ? lookups.beneficiaryById.get(alert.beneficiaryId) : undefined
      if (beneficiary) {
        addRecord(
          'BENEFICIARY',
          beneficiary.id,
          beneficiary.fullName,
          `${beneficiary.code} · ${beneficiary.location.upazila}, ${beneficiary.location.district}`,
          `/beneficiaries/${beneficiary.id}`,
          alert,
        )
      }
      const campaign = alert.campaignId ? lookups.campaignById.get(alert.campaignId) : undefined
      if (campaign) {
        addRecord(
          'CAMPAIGN',
          campaign.id,
          campaign.title,
          `${campaign.code} · ${campaign.status.replaceAll('_', ' ')}`,
          `/campaigns/${campaign.id}`,
          alert,
        )
      }
      const officer = alert.officerId ? lookups.userById.get(alert.officerId) : undefined
      if (officer) {
        addRecord(
          'OFFICER',
          officer.id,
          officer.name,
          `${officer.designation} · ${officer.organization}`,
          `/fraud-monitoring/alerts`,
          alert,
        )
      }
      const distribution = alert.distributionId
        ? lookups.distributionById.get(alert.distributionId)
        : undefined
      if (distribution) {
        addRecord(
          'DISTRIBUTION',
          distribution.id,
          distribution.code,
          `${distribution.packageName} · ${distribution.status.replaceAll('_', ' ')}`,
          `/distribution/${distribution.id}`,
          alert,
        )
      }
      const application = alert.applicationId
        ? lookups.applicationById.get(alert.applicationId)
        : undefined
      if (application) {
        addRecord(
          'APPLICATION',
          application.id,
          application.code,
          `Application · ${application.status.replaceAll('_', ' ')}`,
          `/applications/${application.id}`,
          alert,
        )
      }
    }

    const highRiskRecords: FraudHighRiskRecord[] = Array.from(buckets.entries())
      .map(([key, bucket]) => ({
        key,
        kind: bucket.kind,
        id: bucket.id,
        label: bucket.label,
        sublabel: bucket.sublabel,
        href: bucket.href,
        score: bucket.score,
        alertCount: bucket.alertCount,
        activeAlerts: bucket.activeAlerts,
        highestSeverity: bucket.highestSeverity,
        categories: Array.from(bucket.categories),
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.activeAlerts - a.activeAlerts ||
          a.label.localeCompare(b.label),
      )
      .slice(0, 6)

    const rulePerformance = rules
      .map((rule) => computeRulePerformance(rule, alerts))
      .sort(
        (a, b) =>
          b.openAlerts - a.openAlerts ||
          b.alertsRaised - a.alertsRaised ||
          b.matches - a.matches ||
          a.code.localeCompare(b.code),
      )

    return {
      generatedAt: now.toISOString(),
      stats,
      categoryCounts,
      severityCounts,
      statusCounts,
      trend,
      recentIncidents,
      highRiskRecords,
      rulePerformance,
    }
  },

  async listAlerts(
    actor: Actor,
    query: FraudAlertQuery,
  ): Promise<PaginatedResult<FraudAlertRow>> {
    requirePermission(actor, 'fraud.view', 'view fraud alerts')

    const [alerts, rules, campaigns, beneficiaries, applications, distributions, users] =
      await Promise.all([
        repositories.fraudAlerts.findAll(),
        repositories.fraudRules.findAll(),
        repositories.campaigns.findAll(),
        repositories.beneficiaries.findAll(),
        repositories.applications.findAll(),
        repositories.distributions.findAll(),
        repositories.users.findAll(),
      ])

    const lookups = buildLookups({
      campaigns,
      beneficiaries,
      applications,
      distributions,
      users,
      rules,
    })
    const search = normalize(query.search)
    let rows = alerts.map((alert) => buildAlertRow(alert, lookups))

    if (query.category && query.category !== 'ALL') {
      rows = rows.filter((row) => row.alert.category === query.category)
    }
    if (query.severity && query.severity !== 'ALL') {
      rows = rows.filter((row) => row.alert.severity === query.severity)
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((row) => row.alert.status === query.status)
    }
    if (query.ruleCode && query.ruleCode !== 'ALL') {
      rows = rows.filter((row) => row.alert.ruleCode === query.ruleCode)
    }
    if (query.campaignId && query.campaignId !== 'ALL') {
      rows = rows.filter((row) => row.alert.campaignId === query.campaignId)
    }
    if (query.assignedTo && query.assignedTo !== 'ALL') {
      rows = rows.filter((row) =>
        query.assignedTo === 'UNASSIGNED'
          ? row.alert.assignedTo === null
          : row.alert.assignedTo === query.assignedTo,
      )
    }
    if (search) {
      rows = rows.filter((row) => rowSearchText(row).includes(search))
    }

    rows = sortAlertRows(rows, query)
    return paginateRows(rows, query.page, query.pageSize)
  },

  async getAlertDetail(actor: Actor, id: UUID): Promise<FraudAlertDetailData> {
    requirePermission(actor, 'fraud.view', 'view fraud alert details')

    const [alerts, rules, campaigns, beneficiaries, applications, distributions, users, transactions] =
      await Promise.all([
        repositories.fraudAlerts.findAll(),
        repositories.fraudRules.findAll(),
        repositories.campaigns.findAll(),
        repositories.beneficiaries.findAll(),
        repositories.applications.findAll(),
        repositories.distributions.findAll(),
        repositories.users.findAll(),
        repositories.inventoryTransactions.findAll(),
      ])

    const alert = alerts.find((item) => item.id === id)
    if (!alert) throw new ServiceError('That fraud alert could not be found. Refresh the list and try again.')

    const relatedAlerts = alerts
      .filter(
        (item) =>
          item.id !== alert.id &&
          ((alert.beneficiaryId !== null && item.beneficiaryId === alert.beneficiaryId) ||
            (alert.campaignId !== null && item.campaignId === alert.campaignId)),
      )
      .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt))
      .slice(0, 4)

    return {
      alert,
      rule: rules.find((rule) => rule.code === alert.ruleCode) ?? null,
      beneficiary: alert.beneficiaryId
        ? (beneficiaries.find((item) => item.id === alert.beneficiaryId) ?? null)
        : null,
      campaign: alert.campaignId
        ? (campaigns.find((item) => item.id === alert.campaignId) ?? null)
        : null,
      application: alert.applicationId
        ? (applications.find((item) => item.id === alert.applicationId) ?? null)
        : null,
      distribution: alert.distributionId
        ? (distributions.find((item) => item.id === alert.distributionId) ?? null)
        : null,
      officer: alert.officerId ? (users.find((item) => item.id === alert.officerId) ?? null) : null,
      inventoryTransaction: alert.inventoryTransactionId
        ? (transactions.find((item) => item.id === alert.inventoryTransactionId) ?? null)
        : null,
      investigators: users
        .filter(
          (user) =>
            user.isActive && (user.role === 'ADMIN' || user.role === 'FIELD_OFFICER'),
        )
        .map((user) => ({
          id: user.id,
          name: user.name,
          role: user.role,
          designation: user.designation,
        })),
      relatedAlerts,
    }
  },

  async listRules(actor: Actor): Promise<FraudRuleRow[]> {
    requirePermission(actor, 'fraud.view', 'view fraud rules')
    const [rules, alerts] = await Promise.all([
      repositories.fraudRules.findAll(),
      repositories.fraudAlerts.findAll(),
    ])
    return [...rules]
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((rule) => computeRuleRow(rule, alerts))
  },

  async updateRule(
    actor: Actor,
    ruleId: UUID,
    input: FraudRuleUpdateInput,
  ): Promise<FraudRule> {
    requirePermission(actor, 'fraud.manage', 'configure fraud rules')
    const rule = await repositories.fraudRules.findById(ruleId)
    if (!rule) throw new ServiceError('That fraud rule could not be found.')
    const definition = getFraudRuleDefinition(rule.code)
    if (!definition) throw new ServiceError('This rule has no evaluation definition and cannot be changed.')

    const patch: {
      enabled?: boolean
      threshold?: number
      updatedAt: string
      updatedByName: string
    } = {
      updatedAt: new Date().toISOString(),
      updatedByName: actor.name,
    }
    const changes: string[] = []

    if (input.enabled !== undefined) {
      if (typeof input.enabled !== 'boolean') throw new ServiceError('Enabled must be true or false.')
      if (input.enabled !== rule.enabled) {
        patch.enabled = input.enabled
        changes.push(`status ${rule.enabled ? 'enabled' : 'disabled'} → ${input.enabled ? 'enabled' : 'disabled'}`)
      }
    }
    if (input.threshold !== undefined) {
      const next = Number(input.threshold)
      if (!Number.isFinite(next) || !Number.isInteger(next)) {
        throw new ServiceError('Threshold must be a whole number.')
      }
      if (next < definition.minThreshold || next > definition.maxThreshold) {
        throw new ServiceError(
          `Threshold for ${rule.code} must be between ${definition.minThreshold} and ${definition.maxThreshold} ${definition.thresholdUnit}.`,
        )
      }
      if (next !== rule.threshold) {
        patch.threshold = next
        changes.push(`threshold ${rule.threshold} → ${next} ${definition.thresholdUnit}`)
      }
    }
    if (changes.length === 0) {
      throw new ServiceError('No changes were submitted for this rule.')
    }

    const updated = await repositories.fraudRules.update(rule.id, patch)
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'FraudRule',
      entityId: rule.id,
      summary: `${actor.name} updated fraud rule ${rule.code} (${rule.name}) — ${changes.join('; ')}`,
    })
    return updated
  },

  /**
   * Runs every enabled rule against the current business-event snapshot.
   * Findings are deduplicated against existing alerts by rule + subject key so
   * repeated runs never duplicate the same alert.
   */
  async runEvaluation(actor: Actor, evaluationToken?: symbol): Promise<FraudEvaluationResult> {
    if (evaluationToken !== BUSINESS_EVENT_EVALUATION_TOKEN) {
      requirePermission(actor, 'fraud.manage', 'run fraud rule evaluations')
    }

    const startedAt = Date.now()
    const runAt = new Date(startedAt).toISOString()

    const [
      rules,
      alerts,
      users,
      campaigns,
      beneficiaries,
      applications,
      documents,
      verificationCases,
      inventory,
      inventoryTransactions,
      distributions,
      entitlements,
      auditLogs,
    ] = await Promise.all([
      repositories.fraudRules.findAll(),
      repositories.fraudAlerts.findAll(),
      repositories.users.findAll(),
      repositories.campaigns.findAll(),
      repositories.beneficiaries.findAll(),
      repositories.applications.findAll(),
      repositories.documents.findAll(),
      repositories.verificationCases.findAll(),
      repositories.inventory.findAll(),
      repositories.inventoryTransactions.findAll(),
      repositories.distributions.findAll(),
      repositories.distributionEntitlements.findAll(),
      repositories.auditLogs.recent(500),
    ])

    const dataset: FraudDataset = {
      now: runAt,
      users,
      campaigns,
      beneficiaries,
      applications,
      documents,
      verificationCases,
      inventory,
      inventoryTransactions,
      distributions,
      entitlements,
      auditLogs,
    }

    const seenKeys = new Set(alerts.map((alert) => `${alert.ruleCode}:${alert.subjectKey}`))
    let nextSequence = nextAlertSequence(alerts)
    const newAlertPayloads: Omit<FraudAlert, 'id'>[] = []
    const results: FraudEvaluationRuleResult[] = []
    let rulesEvaluated = 0
    let rulesSkipped = 0
    let eventsEvaluated = 0
    let findingsTotal = 0

    for (const rule of [...rules].sort((a, b) => a.code.localeCompare(b.code))) {
      if (!rule.enabled) {
        rulesSkipped += 1
        results.push({
          ruleId: rule.id,
          code: rule.code,
          name: rule.name,
          category: rule.category,
          severity: rule.severity,
          enabled: false,
          evaluatedEvents: 0,
          matches: 0,
          newAlerts: 0,
          durationMs: 0,
          lastExecutedAt: rule.lastExecutedAt ?? runAt,
        })
        continue
      }

      const ruleStart = Date.now()
      const evaluation = evaluateFraudRule(rule, dataset)
      eventsEvaluated += evaluation.evaluatedEvents
      findingsTotal += evaluation.findings.length
      rulesEvaluated += 1

      let createdForRule = 0
      for (const finding of evaluation.findings) {
        const dedupeKey = `${rule.code}:${finding.subjectKey}`
        if (seenKeys.has(dedupeKey)) continue
        seenKeys.add(dedupeKey)
        const sequence = nextSequence
        nextSequence += 1
        const code = formatAlertCode(sequence)
        const history: FraudInvestigationEvent[] = [
          makeHistoryEvent(
            'DETECTED',
            `Alert raised by ${rule.code}`,
            finding.summary,
            runAt,
            null,
            'OPEN',
          ),
        ]
        newAlertPayloads.push({
          code,
          type: rule.type,
          category: rule.category,
          ruleId: rule.id,
          ruleCode: rule.code,
          ruleName: rule.name,
          severity: rule.severity,
          status: 'OPEN',
          subjectKey: finding.subjectKey,
          beneficiaryId: finding.beneficiaryId,
          campaignId: finding.campaignId,
          applicationId: finding.applicationId,
          distributionId: finding.distributionId,
          officerId: finding.officerId,
          inventoryTransactionId: finding.inventoryTransactionId,
          summary: finding.summary,
          detail: finding.detectionReason,
          detectionReason: finding.detectionReason,
          evidence: finding.evidence,
          detectedAt: runAt,
          assignedTo: null,
          assignedToName: null,
          resolvedAt: null,
          resolution: null,
          history,
          updatedAt: runAt,
        })
        createdForRule += 1
      }

      const durationMs = Math.max(1, Date.now() - ruleStart)
      await repositories.fraudRules.update(rule.id, {
        lastExecutedAt: runAt,
        lastRunEvaluated: evaluation.evaluatedEvents,
        lastRunMatches: evaluation.findings.length,
        lastRunNewAlerts: createdForRule,
        lastRunDurationMs: durationMs,
        totalRuns: rule.totalRuns + 1,
        totalMatches: rule.totalMatches + evaluation.findings.length,
        updatedAt: runAt,
        updatedByName: actor.name,
      })

      results.push({
        ruleId: rule.id,
        code: rule.code,
        name: rule.name,
        category: rule.category,
        severity: rule.severity,
        enabled: true,
        evaluatedEvents: evaluation.evaluatedEvents,
        matches: evaluation.findings.length,
        newAlerts: createdForRule,
        durationMs,
        lastExecutedAt: runAt,
      })
    }

    if (newAlertPayloads.length > 0) {
      await repositories.fraudAlerts.createMany(newAlertPayloads)
      const administratorIds = users
        .filter((user) => user.isActive && user.role === 'ADMIN')
        .map((user) => user.id)
      if (administratorIds.length > 0) {
        await dispatchNotificationToUsers(administratorIds, {
          category: 'SYSTEM',
          title: `${newAlertPayloads.length} new fraud alert${newAlertPayloads.length === 1 ? '' : 's'}`,
          message: newAlertPayloads.slice(0, 3).map((alert) => `${alert.code}: ${alert.summary}`).join(' · '),
          severity: 'WARNING',
          href: '/fraud-monitoring/alerts',
          source: `fraud:evaluation:${runAt}`,
        })
      }
    }

    const durationMs = Math.max(1, Date.now() - startedAt)
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'FraudEvaluation',
      entityId: null,
      summary: `Ran fraud rule evaluation — ${rulesEvaluated} rule${rulesEvaluated === 1 ? '' : 's'} evaluated, ${rulesSkipped} skipped, ${findingsTotal} finding${findingsTotal === 1 ? '' : 's'}, ${newAlertPayloads.length} new alert${newAlertPayloads.length === 1 ? '' : 's'}`,
    })

    return {
      runAt,
      durationMs,
      rulesEvaluated,
      rulesSkipped,
      eventsEvaluated,
      findingsTotal,
      newAlerts: newAlertPayloads.length,
      results,
    }
  },

  async evaluateBusinessEvent(): Promise<FraudEvaluationResult> {
    return fraudService.runEvaluation(BUSINESS_EVENT_ACTOR, BUSINESS_EVENT_EVALUATION_TOKEN)
  },

  async assignInvestigator(actor: Actor, alertId: UUID, investigatorId: UUID): Promise<FraudAlert> {
    const alert = await loadAlertForMutation(actor, alertId)
    assertEditable(alert)
    const users = await repositories.users.findAll()
    const investigator = users.find((user) => user.id === investigatorId)
    if (!investigator || !investigator.isActive) {
      throw new ServiceError('Select an active investigator to assign this alert.')
    }
    if (investigator.role !== 'ADMIN' && investigator.role !== 'FIELD_OFFICER') {
      throw new ServiceError('Only an administrator or field officer can be assigned as investigator.')
    }
    if (alert.assignedTo === investigator.id) {
      throw new ServiceError(`${investigator.name} is already assigned to this alert.`)
    }
    const now = new Date().toISOString()
    const history = appendEvent(alert, {
      kind: 'ASSIGNED',
      title: `Assigned to ${investigator.name}`,
      note: `${investigator.designation} · ${investigator.organization}`,
      at: now,
      byId: actor.id,
      byName: actor.name,
      status: alert.status,
      evidenceId: null,
    })
    const updated = await repositories.fraudAlerts.update(alert.id, {
      assignedTo: investigator.id,
      assignedToName: investigator.name,
      history,
      updatedAt: now,
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'FraudAlert',
      entityId: alert.id,
      summary: `${actor.name} assigned fraud alert ${alert.code} to ${investigator.name}`,
    })
    await dispatchNotification({
      userId: investigator.id,
      category: 'FRAUD_INVESTIGATION_ASSIGNMENT',
      title: `Fraud alert ${alert.code} assigned to you`,
      message: `${alert.summary} ${FRAUD_CATEGORY_META[alert.category].shortLabel} indicator at ${alert.severity.toLowerCase()} severity. Review the evidence and start the investigation.`,
      severity: 'WARNING',
      href: '/fraud-monitoring/alerts',
      related: {
        type: 'FRAUD_ALERT',
        id: alert.id,
        label: alert.code,
        href: '/fraud-monitoring/alerts',
      },
      source: 'fraud:assignment',
    })
    return updated
  },

  async startInvestigation(actor: Actor, alertId: UUID): Promise<FraudAlert> {
    const alert = await loadAlertForMutation(actor, alertId)
    assertEditable(alert)
    if (alert.status === 'UNDER_INVESTIGATION') {
      throw new ServiceError('An investigation is already in progress for this alert.')
    }
    const now = new Date().toISOString()
    let history = alert.history
    let assignedTo = alert.assignedTo
    let assignedToName = alert.assignedToName
    if (!assignedTo) {
      assignedTo = actor.id
      assignedToName = actor.name
      history = [
        ...history,
        makeHistoryEvent(
          'ASSIGNED',
          `Assigned to ${actor.name}`,
          'Assigned automatically when the investigation started.',
          now,
          actor,
          alert.status,
        ),
      ]
    }
    history = [
      ...history,
      makeHistoryEvent(
        'INVESTIGATION_STARTED',
        'Investigation started',
        'Reviewing linked records, detection reason and supporting evidence.',
        now,
        actor,
        'UNDER_INVESTIGATION',
      ),
    ]
    const updated = await repositories.fraudAlerts.update(alert.id, {
      status: 'UNDER_INVESTIGATION',
      assignedTo,
      assignedToName,
      history,
      updatedAt: now,
    })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'FraudAlert',
      entityId: alert.id,
      summary: `${actor.name} started investigation of fraud alert ${alert.code} (OPEN → UNDER_INVESTIGATION)`,
    })
    return updated
  },

  async addInvestigationNote(actor: Actor, alertId: UUID, rawNote: string): Promise<FraudAlert> {
    const alert = await loadAlertForMutation(actor, alertId)
    assertEditable(alert)
    const note = validateRequiredText(
      rawNote,
      'Investigation note',
      FRAUD_INVESTIGATION_NOTE_MIN,
      FRAUD_INVESTIGATION_NOTE_MAX,
    )
    const now = new Date().toISOString()
    const history = appendEvent(alert, {
      kind: 'NOTE',
      title: 'Investigation note added',
      note,
      at: now,
      byId: actor.id,
      byName: actor.name,
      status: alert.status,
      evidenceId: null,
    })
    const updated = await repositories.fraudAlerts.update(alert.id, { history, updatedAt: now })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'FraudAlert',
      entityId: alert.id,
      summary: `${actor.name} added an investigation note to fraud alert ${alert.code}`,
    })
    return updated
  },

  async uploadEvidenceMetadata(
    actor: Actor,
    alertId: UUID,
    input: FraudEvidenceUploadInput,
  ): Promise<FraudAlert> {
    const alert = await loadAlertForMutation(actor, alertId)
    assertEditable(alert)
    const label = validateRequiredText(
      input.label,
      'Evidence file label',
      2,
      FRAUD_EVIDENCE_LABEL_MAX,
    )
    if (!(FRAUD_EVIDENCE_TYPES as readonly string[]).includes(input.evidenceType)) {
      throw new ServiceError('Select a valid evidence type.')
    }
    const reference = (input.reference ?? '').trim()
    if (reference.length > FRAUD_EVIDENCE_REFERENCE_MAX) {
      throw new ServiceError(`Evidence reference must be ${FRAUD_EVIDENCE_REFERENCE_MAX} characters or fewer.`)
    }
    const notes = (input.notes ?? '').trim()
    if (notes.length > FRAUD_EVIDENCE_NOTES_MAX) {
      throw new ServiceError(`Evidence notes must be ${FRAUD_EVIDENCE_NOTES_MAX} characters or fewer.`)
    }
    const sizeLabel = formatEvidenceSize(input.sizeKb)
    const now = new Date().toISOString()
    const evidence: FraudEvidence = {
      id: generateId(),
      kind: 'UPLOAD',
      label,
      value: [input.evidenceType, sizeLabel, reference ? `Ref ${reference}` : null, notes || null]
        .filter(Boolean)
        .join(' · '),
      source: 'Investigator evidence — metadata only',
      entityType: 'FraudAlert',
      entityId: alert.id,
      href: null,
      recordedAt: now,
      recordedByName: actor.name,
    }
    const history = appendEvent(alert, {
      kind: 'EVIDENCE',
      title: 'Evidence metadata added',
      note: `${label}${reference ? ` · ${reference}` : ''}`,
      at: now,
      byId: actor.id,
      byName: actor.name,
      status: alert.status,
      evidenceId: evidence.id,
    })
    const updated = await repositories.fraudAlerts.update(alert.id, {
      evidence: [...alert.evidence, evidence],
      history,
      updatedAt: now,
    })
    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'FraudAlert',
      entityId: alert.id,
      summary: `${actor.name} attached evidence metadata to fraud alert ${alert.code} — ${label} (${input.evidenceType})`,
    })
    return updated
  },

  async changeAlertStatus(
    actor: Actor,
    alertId: UUID,
    nextStatus: 'OPEN' | 'UNDER_INVESTIGATION',
  ): Promise<FraudAlert> {
    const alert = await loadAlertForMutation(actor, alertId)
    assertEditable(alert)
    if (nextStatus !== 'OPEN' && nextStatus !== 'UNDER_INVESTIGATION') {
      throw new ServiceError('Status can only be changed between Open and Under investigation here.')
    }
    if (alert.status === nextStatus) {
      throw new ServiceError('The alert is already in that status.')
    }
    const now = new Date().toISOString()
    let history = alert.history
    let assignedTo = alert.assignedTo
    let assignedToName = alert.assignedToName
    if (nextStatus === 'UNDER_INVESTIGATION' && !assignedTo) {
      assignedTo = actor.id
      assignedToName = actor.name
      history = [
        ...history,
        makeHistoryEvent(
          'ASSIGNED',
          `Assigned to ${actor.name}`,
          'Assigned automatically when the status changed to under investigation.',
          now,
          actor,
          alert.status,
        ),
      ]
    }
    history = [
      ...history,
      makeHistoryEvent(
        'STATUS_CHANGE',
        nextStatus === 'OPEN' ? 'Returned to open queue' : 'Investigation in progress',
        `Status changed from ${FRAUD_STATUS_META[alert.status].label} to ${FRAUD_STATUS_META[nextStatus].label}.`,
        now,
        actor,
        nextStatus,
      ),
    ]
    const updated = await repositories.fraudAlerts.update(alert.id, {
      status: nextStatus,
      assignedTo,
      assignedToName,
      history,
      updatedAt: now,
    })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'FraudAlert',
      entityId: alert.id,
      summary: `${actor.name} changed fraud alert ${alert.code} status (${alert.status} → ${nextStatus})`,
    })
    return updated
  },

  async resolveAlert(actor: Actor, alertId: UUID, rawExplanation: string): Promise<FraudAlert> {
    const alert = await loadAlertForMutation(actor, alertId)
    assertEditable(alert)
    assertInvestigating(alert, 'resolving')
    const explanation = validateRequiredText(
      rawExplanation,
      'Resolution explanation',
      FRAUD_RESOLUTION_MIN,
      FRAUD_RESOLUTION_MAX,
    )
    const now = new Date().toISOString()
    const history = appendEvent(alert, {
      kind: 'RESOLVED',
      title: 'Alert resolved',
      note: explanation,
      at: now,
      byId: actor.id,
      byName: actor.name,
      status: 'RESOLVED',
      evidenceId: null,
    })
    const updated = await repositories.fraudAlerts.update(alert.id, {
      status: 'RESOLVED',
      resolvedAt: now,
      resolution: explanation,
      history,
      updatedAt: now,
    })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'FraudAlert',
      entityId: alert.id,
      summary: `${actor.name} resolved fraud alert ${alert.code} — ${explanation}`,
    })
    return updated
  },

  async dismissAlert(actor: Actor, alertId: UUID, rawExplanation: string): Promise<FraudAlert> {
    const alert = await loadAlertForMutation(actor, alertId)
    assertEditable(alert)
    assertInvestigating(alert, 'dismissing')
    const explanation = validateRequiredText(
      rawExplanation,
      'Reason for dismissing as a false positive',
      FRAUD_RESOLUTION_MIN,
      FRAUD_RESOLUTION_MAX,
    )
    const now = new Date().toISOString()
    const history = appendEvent(alert, {
      kind: 'DISMISSED',
      title: 'Dismissed as a false positive',
      note: explanation,
      at: now,
      byId: actor.id,
      byName: actor.name,
      status: 'DISMISSED',
      evidenceId: null,
    })
    const updated = await repositories.fraudAlerts.update(alert.id, {
      status: 'DISMISSED',
      resolvedAt: now,
      resolution: explanation,
      history,
      updatedAt: now,
    })
    await auditService.record(actor, {
      action: 'STATUS_CHANGE',
      entityType: 'FraudAlert',
      entityId: alert.id,
      summary: `${actor.name} dismissed fraud alert ${alert.code} as a false positive — ${explanation}`,
    })
    return updated
  },
}
