# Phase 10 — Fraud prevention and investigation engine

Phase 10 adds a rule-based fraud prevention and investigation module that reads the same mock
business events every other module writes: beneficiaries, applications, documents, verification
cases, distribution entitlements, distributions, inventory items, the stock ledger and audit logs.

Everything remains deterministic and explainable. An alert is a **risk indicator**, never proof of
fraud, and the interface states this next to every detection reason and evidence list.

`DATA_VERSION` is now **`v10`** (`rdfps:v10:*`). Old `rdfps:v9:*` data is ignored and a fresh seed
with 24 configurable rules and 13 seeded investigation alerts is created. The mock database also
validates the fraud-rule and fraud-alert shapes before using cached data.

---

## 1. Data model

All types live in `lib/types/index.ts`.

### Fraud rule

| Field | Meaning |
| --- | --- |
| `id`, `code` | UUID and stable rule ID (`FR-001` … `FR-024`). |
| `name`, `description` | Human-readable rule explanation. |
| `category` | One of the six detection categories. |
| `severity`, `type` | Baseline severity (`LOW`–`CRITICAL`) and alert type used for emitted alerts. |
| `enabled` | Whether the evaluation engine runs the rule. |
| `threshold`, `thresholdUnit`, `thresholdLabel` | Configurable numeric threshold, its unit and its description. |
| `conditionSummary`, `conditions` | Detection conditions as structured `{ field, operator, value, description }` entries. |
| `lastExecutedAt` | Timestamp of the last evaluation run for this rule. |
| `lastRunEvaluated`, `lastRunMatches`, `lastRunNewAlerts`, `lastRunDurationMs` | Last-run performance counters. |
| `totalRuns`, `totalMatches` | Cumulative counters for rule performance reporting. |

### Fraud alert

A `FraudAlert` stores the rule that raised it (`ruleCode`, `ruleId`, `ruleName`), category, severity,
status, a stable `subjectKey` used for de-duplication, linked record ids (beneficiary, campaign,
application, distribution, officer, inventory transaction), detection reason, evidence list,
investigation history and resolution.

- Statuses: `OPEN`, `UNDER_INVESTIGATION`, `RESOLVED`, `DISMISSED`.
- Severities: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`.
- `evidence` entries are either `DETECTION` signals produced by the engine or `UPLOAD` metadata
  added by an investigator.
- `history` holds every lifecycle event (`DETECTED`, `ASSIGNED`, `INVESTIGATION_STARTED`, `NOTE`,
  `EVIDENCE`, `STATUS_CHANGE`, `RESOLVED`, `DISMISSED`) with actor, timestamp, status and note.

---

## 2. Detection categories and rules

Categories (`lib/constants/fraud.ts`):

1. **Duplicate application detection** — exact identity matches, repeated application attempts,
   similarities and multiple applications within one campaign.
2. **Duplicate distribution prevention** — repeated distribution attempts, entitlement conflicts.
3. **Unusual distribution activity** — high volume, rapid frequency, geographic inconsistencies,
   activity outside an officer's assigned area.
4. **Inventory irregularities** — unusual adjustments, unauthorised stock operations, unexpected
   reductions, ledger inconsistencies.
5. **Unauthorized activities** — distributions in non-distributing campaigns, unauthorised campaign
   changes, suspicious administrative bursts, off-hours field activity.
6. **Incomplete or inconsistent records** — missing confirmations, quantity mismatches, incomplete
   verification, missing supporting evidence, income discrepancies, rejected identity documents.

The catalogue (`FRAUD_RULE_DEFINITIONS`) contains 24 rules, `FR-001` through `FR-024`. Each rule is
seeded into the `fraudRules` collection and can be enabled/disabled or re-thresholded from
`/fraud-monitoring/rules`.

---

## 3. Evaluation engine

`lib/services/fraud-engine.ts` is a pure evaluator:

```ts
evaluateFraudRule(rule, dataset) => { findings, evaluatedEvents }
```

The dataset is assembled from the repositories on every run: users, campaigns, beneficiaries,
applications, documents, verification cases, inventory items, inventory transactions,
distributions, distribution entitlements and recent audit logs.

Key behaviours:

- The persisted rule `threshold` and `enabled` flag are read at evaluation time.
- Each rule returns findings plus the number of relevant business events inspected.
- Findings carry a detection reason and structured evidence with links back to source records.
- `fraudService.runEvaluation(actor)` runs every enabled rule, de-duplicates findings against
  existing alerts by `ruleCode:subjectKey`, creates `OPEN` alerts for new findings, updates rule
  execution counters, and writes an audit entry for the run.
- Repeated runs with unchanged data raise zero new alerts; changing a threshold changes matches on
  the next run.

Disabled rules are skipped and reported in the evaluation result (`rulesSkipped`).

---

## 4. Investigation workflow

From any alert drawer (`components/fraud/fraud-alert-drawer.tsx`), an administrator with
`fraud.manage` can:

1. **Assign investigator** — active administrators or field officers.
2. **Start investigation** — `OPEN` → `UNDER_INVESTIGATION`; auto-assigns the actor if unassigned.
3. **Return to open queue** — `UNDER_INVESTIGATION` → `OPEN`.
4. **Add investigation notes** — appended to history and audit trail.
5. **Upload evidence metadata** — file label, type, optional size/reference/notes. Metadata only;
   no file is uploaded or read.
6. **Resolve alert** — requires investigation in progress and a 10–2000 character explanation.
7. **Dismiss false positive** — requires investigation in progress and a recorded explanation.

Resolved and dismissed alerts are read-only. Every mutation is checked server-side against
`fraud.manage` and written to the audit log (`FraudAlert`, `FraudRule`, `FraudEvaluation`).

---

## 5. Screens and components

Routes:

- `/fraud-monitoring` — dashboard: total/open/critical/under-investigation/resolved cards, alert
  trends (six months), alerts by category, status breakdown, recent incidents with drawers,
  high-signal records (active alerts ranked by severity-weighted signal score, labelled as
  indicators not findings), rule performance and interpretation notice.
- `/fraud-monitoring/alerts` — searchable, filterable (status, severity, category, rule),
  sortable, paginated alert queue with detail drawers.
- `/fraud-monitoring/rules` — searchable/filterable/sortable/paginated rule catalogue with enable
  switches, threshold editing dialog (validated against each rule's allowed range), expandable
  detection conditions, last execution/performance metrics and **Run evaluation** with latest
  evaluation results.

Components: `components/fraud/fraud-subnav.tsx`, `fraud-badges.tsx`, `fraud-trend-chart.tsx`,
`fraud-alert-drawer.tsx`, `fraud-dashboard-view.tsx`, `fraud-alerts-view.tsx`,
`fraud-rules-view.tsx`.

Navigation: Monitoring → Fraud Monitoring is now `ready`. Permission: `fraud.view` (admin);
mutations require the new `fraud.manage` permission.

---

## 6. Seed data and verification

Seed data attaches each of the 13 demonstration alerts to the rule that explains its signal, with
evidence, assigned investigator, investigation history and resolution where applicable.

Verification performed for this phase:

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | No type errors |
| Dashboard render | 13 seeded alerts, 24 rules enabled, category counts, trend chart, high-signal records and rule performance render |
| Run evaluation | 24 rules evaluated, 28 findings/alerts created from seeded business events (FR-021, FR-009, FR-010, FR-012, FR-001, FR-002, FR-008, FR-011, FR-015, FR-016, FR-023 and others) |
| De-duplication | Second run created 0 new alerts |
| Threshold configuration | Validation rejects out-of-range value; saved threshold 2 → 3 for FR-001 and next run no longer matched FR-001 |
| Investigation workflow | Assigned Sabina Akter, started investigation, added note, attached evidence metadata, resolved with explanation; history and evidence persisted |
| Dismiss false positive | Seeded `FRD-2026-0007` dismissed with recorded explanation; alert closed |
| Audit trail | Audit log contains entries for evaluation run, rule update, assignment, start, note, evidence and resolution/dismissal |
| Alerts workspace | Search, status filter (Under investigation → 4 alerts), pagination (Showing 11–20 of 41) and review drawer verified in browser |

---

## 7. Limitations (by design)

- All data is browser-local mock storage; authorization is simulated client-side and provides no
  production security.
- Evidence uploads are metadata only.
- Rule thresholds are whole numbers within each rule's documented range; custom rule authoring is
  not part of this phase (rules are a fixed, configurable catalogue).
- High-signal scores are deterministic severity weights over active alerts for analyst triage, not
  predictive risk scores.
