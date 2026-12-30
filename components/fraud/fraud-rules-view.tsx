'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FilterPopover } from '@/components/shared/filter-popover'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { FraudCategoryBadge, SeverityBadge } from '@/components/fraud/fraud-badges'
import { FraudSubnav } from '@/components/fraud/fraud-subnav'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import {
  FRAUD_CATEGORY_META,
  FRAUD_CATEGORY_ORDER,
  getFraudRuleDefinition,
} from '@/lib/constants/fraud'
import { hasPermission } from '@/lib/constants/permissions'
import { fraudService, getErrorMessage } from '@/lib/services'
import type {
  FraudCategory,
  FraudEvaluationResult,
  FraudRuleRow,
  FraudRuleUpdateInput,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDateTime, formatNumber, formatRelativeTime } from '@/lib/utils/format'

type RuleStatusFilter = 'ALL' | 'ENABLED' | 'DISABLED'

type RuleSort =
  | 'code:asc'
  | 'severity:desc'
  | 'matches:desc'
  | 'alerts:desc'
  | 'lastRun:desc'

const RULE_SORT_OPTIONS: Array<{ value: RuleSort; label: string }> = [
  { value: 'code:asc', label: 'Rule ID (A–Z)' },
  { value: 'severity:desc', label: 'Severity: critical first' },
  { value: 'matches:desc', label: 'Most matches' },
  { value: 'alerts:desc', label: 'Most alerts raised' },
  { value: 'lastRun:desc', label: 'Most recently executed' },
]

const SEVERITY_RANK: Record<string, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 }

const OPERATOR_LABELS: Record<string, string> = {
  gte: '≥',
  gt: '>',
  lte: '≤',
  lt: '<',
  eq: '=',
  neq: '≠',
  within: 'within',
  outside: 'outside',
}

function RuleMetric({
  label,
  value,
  hint,
}: {
  label: string
  value: React.ReactNode
  hint?: string
}) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/40 px-3 py-2.5">
      <dt className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-foreground">{value}</dd>
      {hint && <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function FraudRulesView() {
  const { actor, user } = useAuth()
  const refreshAll = useIntakeRefresh()
  const canManage = Boolean(user && hasPermission(user.role, 'fraud.manage'))

  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)
  const [category, setCategory] = useState<FraudCategory | 'ALL'>('ALL')
  const [statusFilter, setStatusFilter] = useState<RuleStatusFilter>('ALL')
  const [sort, setSort] = useState<RuleSort>('code:asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const [evaluating, setEvaluating] = useState(false)
  const [lastResult, setLastResult] = useState<FraudEvaluationResult | null>(null)
  const [pendingRuleId, setPendingRuleId] = useState<string | null>(null)
  const [editingRow, setEditingRow] = useState<FraudRuleRow | null>(null)
  const [thresholdValue, setThresholdValue] = useState('')
  const [thresholdError, setThresholdError] = useState<string | null>(null)
  const [savingThreshold, setSavingThreshold] = useState(false)

  const { data: ruleRows, error, isLoading, mutate } = useServiceQuery<FraudRuleRow[]>(
    actor ? ['fraud-rules', actor.id] : null,
    () => fraudService.listRules(actor!),
  )

  useEffect(() => {
    setPage(1)
  }, [search, category, statusFilter, sort])

  const filtered = useMemo(() => {
    const term = search.toLowerCase()
    let rows = [...(ruleRows ?? [])]
    if (term) {
      rows = rows.filter(({ rule }) =>
        [
          rule.code,
          rule.name,
          rule.description,
          rule.thresholdLabel,
          rule.conditionSummary,
          FRAUD_CATEGORY_META[rule.category].label,
        ]
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
    }
    if (category !== 'ALL') rows = rows.filter(({ rule }) => rule.category === category)
    if (statusFilter === 'ENABLED') rows = rows.filter(({ rule }) => rule.enabled)
    if (statusFilter === 'DISABLED') rows = rows.filter(({ rule }) => !rule.enabled)

    rows.sort((a, b) => {
      if (sort === 'severity:desc') {
        return (
          (SEVERITY_RANK[b.rule.severity] ?? 0) - (SEVERITY_RANK[a.rule.severity] ?? 0) ||
          a.rule.code.localeCompare(b.rule.code)
        )
      }
      if (sort === 'matches:desc') {
        return b.rule.totalMatches - a.rule.totalMatches || a.rule.code.localeCompare(b.rule.code)
      }
      if (sort === 'alerts:desc') {
        return b.alertsRaised - a.alertsRaised || a.rule.code.localeCompare(b.rule.code)
      }
      if (sort === 'lastRun:desc') {
        return (b.rule.lastExecutedAt ?? '').localeCompare(a.rule.lastExecutedAt ?? '')
      }
      return a.rule.code.localeCompare(b.rule.code)
    })
    return rows
  }, [ruleRows, search, category, statusFilter, sort])

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  const totalAlertsRaised = (ruleRows ?? []).reduce((sum, row) => sum + row.alertsRaised, 0)
  const enabledCount = (ruleRows ?? []).filter((row) => row.rule.enabled).length
  const lastExecuted = (ruleRows ?? [])
    .map((row) => row.rule.lastExecutedAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)

  const hasActiveFilters =
    searchInput.trim().length > 0 || category !== 'ALL' || statusFilter !== 'ALL'

  function clearFilters() {
    setSearchInput('')
    setCategory('ALL')
    setStatusFilter('ALL')
  }

  function toggleExpanded(ruleId: string) {
    setExpanded((current) => ({ ...current, [ruleId]: !current[ruleId] }))
  }

  async function handleRunEvaluation() {
    if (!actor) return
    setEvaluating(true)
    try {
      const result = await fraudService.runEvaluation(actor)
      setLastResult(result)
      if (result.newAlerts > 0) {
        toast.success(
          `Evaluation complete — ${result.rulesEvaluated} rule${result.rulesEvaluated === 1 ? '' : 's'} evaluated and ${result.newAlerts} new alert${result.newAlerts === 1 ? '' : 's'} raised.`,
        )
      } else {
        toast.success(
          `Evaluation complete — ${result.rulesEvaluated} rule${result.rulesEvaluated === 1 ? '' : 's'} evaluated with no new alerts.`,
        )
      }
      await mutate()
      await refreshAll()
    } catch (runError) {
      toast.error(getErrorMessage(runError))
    } finally {
      setEvaluating(false)
    }
  }

  async function handleToggleRule(row: FraudRuleRow, enabled: boolean) {
    if (!actor) return
    setPendingRuleId(row.rule.id)
    try {
      await fraudService.updateRule(actor, row.rule.id, { enabled })
      toast.success(
        `Rule ${row.rule.code} ${enabled ? 'enabled' : 'disabled'}. Future evaluations will ${
          enabled ? 'include' : 'skip'
        } this rule.`,
      )
      await mutate()
      await refreshAll()
    } catch (toggleError) {
      toast.error(getErrorMessage(toggleError))
    } finally {
      setPendingRuleId(null)
    }
  }

  function openThresholdDialog(row: FraudRuleRow) {
    setEditingRow(row)
    setThresholdValue(String(row.rule.threshold))
    setThresholdError(null)
  }

  async function handleThresholdSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !editingRow) return
    const definition = getFraudRuleDefinition(editingRow.rule.code)
    if (!definition) return
    const next = Number(thresholdValue)
    if (!Number.isFinite(next) || !Number.isInteger(next)) {
      setThresholdError('Enter a whole number.')
      return
    }
    if (next < definition.minThreshold || next > definition.maxThreshold) {
      setThresholdError(
        `Enter a value between ${definition.minThreshold} and ${definition.maxThreshold} ${definition.thresholdUnit}.`,
      )
      return
    }
    setSavingThreshold(true)
    setThresholdError(null)
    try {
      const input: FraudRuleUpdateInput = { threshold: next }
      await fraudService.updateRule(actor, editingRow.rule.id, input)
      toast.success(`Threshold for ${editingRow.rule.code} updated to ${next} ${definition.thresholdUnit}.`)
      setEditingRow(null)
      await mutate()
      await refreshAll()
    } catch (saveError) {
      setThresholdError(getErrorMessage(saveError))
    } finally {
      setSavingThreshold(false)
    }
  }

  const editingDefinition = editingRow ? getFraudRuleDefinition(editingRow.rule.code) : null

  return (
    <div className="space-y-6">
      <FraudSubnav />

      <PageHeader
        icon={SlidersHorizontal}
        title="Fraud rule engine"
        description="A modular, configurable catalogue of detection rules. Each evaluation runs every enabled rule against current business events — applications, identities, entitlements, distributions, stock movements, audit actions and verification records."
        meta={
          ruleRows ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatNumber(ruleRows.length)} rules · {enabledCount} enabled ·{' '}
              {formatNumber(totalAlertsRaised)} alert{totalAlertsRaised === 1 ? '' : 's'} raised
              {lastExecuted ? ` · last executed ${formatRelativeTime(lastExecuted)}` : ''}
            </span>
          ) : undefined
        }
        actions={
          <>
            <Link
              href="/fraud-monitoring/alerts"
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              View alerts
            </Link>
            <Button
              onClick={handleRunEvaluation}
              disabled={!canManage || evaluating}
              title={!canManage ? 'Administrator permission is required to run evaluations.' : undefined}
            >
              {evaluating ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Play aria-hidden="true" />
              )}
              {evaluating ? 'Running rules…' : 'Run evaluation'}
            </Button>
          </>
        }
      />

      {!canManage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-3">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            You can inspect every rule, its threshold, conditions and performance. Changing rules or
            running an evaluation requires the fraud management permission.
          </p>
        </div>
      )}

      {lastResult && (
        <SectionPanel
          title="Latest evaluation"
          description={`Run at ${formatDateTime(lastResult.runAt)} — deterministic evaluation of ${formatNumber(lastResult.eventsEvaluated)} business events.`}
          action={<SectionPanelLink href="/fraud-monitoring/alerts">Open alert queue</SectionPanelLink>}
          bodyClassName="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <RuleMetric
              label="Rules evaluated"
              value={formatNumber(lastResult.rulesEvaluated)}
              hint={`${lastResult.rulesSkipped} disabled and skipped`}
            />
            <RuleMetric
              label="Business events inspected"
              value={formatNumber(lastResult.eventsEvaluated)}
              hint={`${lastResult.durationMs} ms total`}
            />
            <RuleMetric
              label="Findings"
              value={formatNumber(lastResult.findingsTotal)}
              hint="Matches returned by enabled rules"
            />
            <RuleMetric
              label="New alerts"
              value={formatNumber(lastResult.newAlerts)}
              hint="Deduplicated against existing alerts"
            />
            <RuleMetric
              label="Deduplication"
              value="Rule + subject key"
              hint="Repeat runs never duplicate an alert"
            />
          </div>
          {lastResult.results.some((row) => row.matches > 0) ? (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-2 font-medium">Rule with matches</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Events</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Matches</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">New alerts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lastResult.results
                    .filter((row) => row.matches > 0)
                    .sort((a, b) => b.matches - a.matches || a.code.localeCompare(b.code))
                    .map((row) => (
                      <tr key={row.ruleId}>
                        <td className="px-4 py-2 text-xs">
                          <span className="font-mono text-[11px] text-muted-foreground">{row.code}</span>{' '}
                          <span className="text-foreground">{row.name}</span>
                        </td>
                        <td className="px-3 py-2 text-right text-xs text-muted-foreground tabular-nums">
                          {formatNumber(row.evaluatedEvents)}
                        </td>
                        <td className="px-3 py-2 text-right text-xs text-foreground tabular-nums">
                          {formatNumber(row.matches)}
                        </td>
                        <td className="px-4 py-2 text-right text-xs font-medium text-foreground tabular-nums">
                          {row.newAlerts}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-border px-4 py-3 text-xs text-muted-foreground">
              No enabled rule matched the current business events.
            </p>
          )}
        </SectionPanel>
      )}

      <section className="rounded-xl border border-border bg-card" aria-label="Fraud rules">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search rule ID, name, description or threshold…"
              ariaLabel="Search fraud rules"
              containerClassName="w-full sm:max-w-[340px]"
            />
            <FilterPopover
              title="Filter fraud rules"
              filters={[
                {
                  key: 'category',
                  label: 'Category',
                  value: category,
                  options: [
                    { value: 'ALL', label: 'All categories' },
                    ...FRAUD_CATEGORY_ORDER.map((value) => ({
                      value,
                      label: FRAUD_CATEGORY_META[value].shortLabel,
                    })),
                  ],
                  onChange: (value) => setCategory(value as FraudCategory | 'ALL'),
                },
                {
                  key: 'status',
                  label: 'Status',
                  value: statusFilter,
                  options: [
                    { value: 'ALL', label: 'All statuses' },
                    { value: 'ENABLED', label: 'Enabled' },
                    { value: 'DISABLED', label: 'Disabled' },
                  ],
                  onChange: (value) => setStatusFilter(value as RuleStatusFilter),
                },
              ]}
              onClear={clearFilters}
            />
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="self-start sm:self-auto">
                Clear filters
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <FormSelect
              value={sort}
              onValueChange={(value) => setSort(value as RuleSort)}
              options={RULE_SORT_OPTIONS}
              size="sm"
              className="w-[220px]"
              ariaLabel="Sort fraud rules"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-4">
            <LoadingSkeleton variant="list" rows={6} />
          </div>
        ) : error && !ruleRows ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={() => mutate()} />
          </div>
        ) : paged.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title={hasActiveFilters ? 'No rules match these filters' : 'No fraud rules configured'}
            description={
              hasActiveFilters
                ? 'Try a different search term or clear the filters to see the full rule catalogue.'
                : 'The rule catalogue is empty. Reset demo data to restore the default fraud rules.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-border">
              {paged.map((row) => {
                const { rule } = row
                const definition = getFraudRuleDefinition(rule.code)
                const isExpanded = Boolean(expanded[rule.id])
                const switchId = `fraud-rule-${rule.id}`
                const pendingThis = pendingRuleId === rule.id
                return (
                  <li key={rule.id} className="px-4 py-4 sm:px-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                            {rule.code}
                          </span>
                          <h2 className="text-sm font-semibold tracking-tight text-foreground">
                            {rule.name}
                          </h2>
                        </div>
                        <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                          {rule.description}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <FraudCategoryBadge category={rule.category} compact />
                          <SeverityBadge severity={rule.severity} />
                          <StatusBadge
                            label={rule.enabled ? 'Enabled' : 'Disabled'}
                            tone={rule.enabled ? 'success' : 'neutral'}
                          />
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/20 px-2.5 py-1.5">
                          <Switch
                            id={switchId}
                            checked={rule.enabled}
                            onCheckedChange={(checked) => handleToggleRule(row, checked)}
                            disabled={!canManage || pendingThis}
                            aria-label={`${rule.enabled ? 'Disable' : 'Enable'} rule ${rule.code}`}
                          />
                          <Label htmlFor={switchId} className="cursor-pointer text-xs font-medium">
                            {rule.enabled ? 'Enabled' : 'Disabled'}
                          </Label>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openThresholdDialog(row)}
                          disabled={!canManage}
                          title={!canManage ? 'Administrator permission is required.' : undefined}
                        >
                          <SlidersHorizontal aria-hidden="true" />
                          Edit threshold
                        </Button>
                      </div>
                    </div>

                    <dl className="mt-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                      <RuleMetric
                        label="Configured threshold"
                        value={
                          <>
                            {formatNumber(rule.threshold)}{' '}
                            <span className="font-normal text-muted-foreground">{rule.thresholdUnit}</span>
                          </>
                        }
                        hint={rule.thresholdLabel}
                      />
                      <RuleMetric
                        label="Last executed"
                        value={rule.lastExecutedAt ? formatDateTime(rule.lastExecutedAt) : 'Never executed'}
                        hint={`${formatNumber(rule.totalRuns)} run${rule.totalRuns === 1 ? '' : 's'} · ${rule.lastRunDurationMs} ms last run`}
                      />
                      <RuleMetric
                        label="Last run"
                        value={`${formatNumber(rule.lastRunEvaluated)} events · ${formatNumber(rule.lastRunMatches)} matches`}
                        hint={`${formatNumber(rule.lastRunNewAlerts)} new alert${rule.lastRunNewAlerts === 1 ? '' : 's'} raised`}
                      />
                      <RuleMetric
                        label="Alerts raised"
                        value={`${formatNumber(row.alertsRaised)} total · ${formatNumber(row.openAlerts)} active`}
                        hint={`${formatNumber(row.resolvedAlerts)} resolved · ${formatNumber(row.dismissedAlerts)} dismissed (${row.dismissedRate}%)`}
                      />
                    </dl>

                    <div className="mt-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleExpanded(rule.id)}
                        aria-expanded={isExpanded}
                        className="-ml-2 h-7 gap-1.5 px-2 text-xs text-muted-foreground"
                      >
                        {isExpanded ? (
                          <ChevronUp aria-hidden="true" />
                        ) : (
                          <ChevronDown aria-hidden="true" />
                        )}
                        Detection conditions ({rule.conditions.length})
                      </Button>
                      {isExpanded && (
                        <div className="mt-2 space-y-2.5 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
                          <p className="text-xs leading-relaxed text-foreground">
                            {rule.conditionSummary}
                          </p>
                          <ul className="space-y-1.5">
                            {rule.conditions.map((condition, index) => (
                              <li
                                key={`${condition.field}-${condition.operator}-${index}`}
                                className="flex flex-col gap-1 text-xs sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-2"
                              >
                                <code className="w-fit rounded bg-card px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                                  {condition.field} {OPERATOR_LABELS[condition.operator] ?? condition.operator}{' '}
                                  {condition.value}
                                </code>
                                <span className="leading-relaxed text-muted-foreground">
                                  {condition.description}
                                </span>
                              </li>
                            ))}
                          </ul>
                          {definition && (
                            <p className="text-[11px] text-muted-foreground">
                              Configurable range for this threshold:{' '}
                              {definition.minThreshold}–{definition.maxThreshold}{' '}
                              {definition.thresholdUnit}.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
            <Pagination
              page={safePage}
              pageSize={pageSize}
              total={total}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
              itemLabel="fraud rules"
            />
          </>
        )}
      </section>

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-3.5">
        <Layers className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
          <p>
            Each rule is evaluated independently against the mock business-event snapshot
            (applications, beneficiaries, documents, verification cases, entitlements, distributions,
            stock ledger and audit logs). Thresholds are read at evaluation time, and findings are
            de-duplicated by rule + subject key so repeat runs never double-alert.
          </p>
          <p className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
            Rules are indicators, not accusations — every finding carries its detection reason and
            supporting evidence for investigator review.
          </p>
        </div>
      </div>

      <FormDialog
        open={editingRow !== null}
        onOpenChange={(open) => {
          if (!open && !savingThreshold) setEditingRow(null)
        }}
        title={editingRow ? `Edit threshold — ${editingRow.rule.code}` : 'Edit threshold'}
        description={
          editingDefinition
            ? editingRow?.rule.thresholdLabel
            : undefined
        }
        onSubmit={handleThresholdSubmit}
        submitLabel="Save threshold"
        submittingLabel="Saving…"
        submitting={savingThreshold}
        submitDisabled={
          editingRow !== null &&
          thresholdValue.trim() !== '' &&
          Number(thresholdValue) === editingRow.rule.threshold
        }
        size="sm"
      >
        {editingRow && editingDefinition && (
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">{editingRow.rule.name}</p>
              <p className="mt-1">{editingRow.rule.description}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fraud-threshold-input">
                {editingDefinition.thresholdLabel}
              </Label>
              <Input
                id="fraud-threshold-input"
                type="number"
                inputMode="numeric"
                min={editingDefinition.minThreshold}
                max={editingDefinition.maxThreshold}
                step={1}
                value={thresholdValue}
                onChange={(event) => {
                  setThresholdValue(event.target.value)
                  setThresholdError(null)
                }}
                aria-invalid={thresholdError ? true : undefined}
                aria-describedby="fraud-threshold-help"
                disabled={savingThreshold}
                autoFocus
              />
              <p id="fraud-threshold-help" className="text-[11px] leading-relaxed text-muted-foreground">
                Current value: {editingRow.rule.threshold} {editingDefinition.thresholdUnit}. Allowed
                range: {editingDefinition.minThreshold}–{editingDefinition.maxThreshold}. Changing
                the threshold applies to the next evaluation run.
              </p>
              {thresholdError && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {thresholdError}
                </p>
              )}
            </div>
          </div>
        )}
      </FormDialog>
    </div>
  )
}
