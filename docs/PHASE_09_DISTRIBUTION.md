# Phase 09 — Relief distribution management

Phase 09 connects campaigns, beneficiaries, eligibility assessments, inventory, relief packages and
field officers into one end-to-end relief distribution workflow: eligible households receive a
relief package against a unique campaign entitlement, stock is reserved and deducted through the
stock ledger, every handover produces a receipt, and every change is written to the audit trail.

Everything runs on the browser-local mock repository layer. `DATA_VERSION` is now **`v9`**
(`rdfps:v9:*`): old `rdfps:v8:*` demo data is ignored and a fresh seed with 31 distribution
records, 31 entitlements and matching stock ledger references is created. The mock database also
validates stored distribution shapes and rebuilds the version if an older structure was cached.

---

## 1. Domain model

All types live in `lib/types/index.ts`.

### Distribution record

`Distribution` is the full distribution record. One record covers one household, one campaign, one
relief package (with an optional package count) and a list of resolved inventory lines.

| Field | Meaning |
| --- | --- |
| `id`, `code` | UUID and distribution ID (`DST-2026-0001`). |
| `entitlementKey` | Unique entitlement key `campaignId:beneficiaryId`. |
| `campaignId`, `beneficiaryId` | The household receiving relief under a campaign. |
| `packageId`, `packageCode`, `packageName` | Relief package snapshot. |
| `packageCount` | Packages covered by the distribution (1–10). Each line quantity is multiplied by this count. |
| `officerId`, `officerName` | Assigned field officer who is authorised to distribute. |
| `distributionDate` | Handover date (scheduled or actual). |
| `location`, `locationLabel` | Household location snapshot and the named distribution point. |
| `items` | `DistributionItemLine[]` — item snapshot, quantity per package, total quantity, unit cost, line value and warehouse. |
| `totalQuantity`, `estimatedValueBdt` | Total units issued and estimated value (unit cost × quantity). |
| `confirmationMethod`, `confirmationReference` | How the household confirmed handover and the recorded (or auto-generated) reference. |
| `status` | `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `REQUIRES_REVIEW`. |
| `notes`, `reason`, `previousStatus` | Handover notes; mandatory reason for cancellation / review / correction; status to restore after review. |
| `receiptCode` | Receipt number (`RCP-…`, paired with the distribution code). |
| `createdAt`, `createdById`, `createdByName`, `confirmedAt`, `completedAt`, `cancelledAt`, `updatedAt` | Lifecycle timestamps and actor. |
| `history` | `DistributionEvent[]` — every created / confirmed / completed / cancelled / flagged / returned step. |

`DistributionItemLine` stores `inventoryItemId`, `sku`, `name`, `category`, `unit`,
`quantityPerPackage`, `quantity`, `unitCostBdt`, `lineValueBdt` and `warehouse`.

### Campaign entitlement

`DistributionEntitlement` is the unique entitlement concept keyed by **campaign ID + beneficiary
ID**. Exactly one entitlement exists per campaign and household.

| Field | Meaning |
| --- | --- |
| `id`, `code` | UUID and entitlement code (`ENT-2026-0001`). |
| `key` | Unique key `campaignId:beneficiaryId`. |
| `campaignId`, `beneficiaryId` | The household and campaign the entitlement belongs to. |
| `status` | `AVAILABLE`, `RESERVED`, `CONSUMED`, `REVOKED`. |
| `distributionId`, `distributionCode`, `packageId` | The open or completed distribution holding the entitlement. |
| `issuedAt`, `updatedAt`, `reservedAt`, `consumedAt`, `releasedAt`, `releaseReason` | Lifecycle audit fields. |

Entitlement status transitions:

| Event | Entitlement |
| --- | --- |
| Confirmed distribution | `AVAILABLE` → `RESERVED` |
| Pending distribution (saved as pending) | `AVAILABLE` → `RESERVED` (held, no stock reserved) |
| Cancelled distribution / campaign cancellation | `RESERVED` → `AVAILABLE` (reason recorded) |
| Completed handover | `RESERVED` → `CONSUMED` |

### Status lifecycle

| Status | Stock | Allowed next actions |
| --- | --- | --- |
| `PENDING` | Not reserved | Confirm (reserve stock), cancel with reason, flag for review |
| `CONFIRMED` | Reserved against the item lines | Complete handover (deduct stock), cancel with reason (release stock), flag for review |
| `COMPLETED` | Deducted (`STOCK_DISTRIBUTED`) | Terminal — historical record and receipt |
| `CANCELLED` | Released if it was reserved | Terminal — historical record with reason |
| `REQUIRES_REVIEW` | Kept reserved if previously confirmed | Return to previous status with reason, cancel with reason |

---

## 2. Distribution eligibility

Before a distribution can be recorded or confirmed, `distributionService` checks:

1. **Campaign is active** — paused, draft, completed and cancelled campaigns cannot distribute.
2. **Beneficiary belongs to the campaign** — enrolled through `beneficiary.campaignIds` or an
   application for the campaign.
3. **Beneficiary is verified** — status `VERIFIED`.
4. **Beneficiary is eligible** — an eligibility assessment with result `ELIGIBLE` exists for the
   campaign and beneficiary.
5. **No prohibited previous distribution** — no non-cancelled distribution exists for the same
   `campaignId:beneficiaryId` entitlement key and the entitlement is not `RESERVED` /
   `CONSUMED`. Duplicate distribution in the same campaign is blocked.
6. **Selected package is available** — the package is enabled and every item line is enabled, not
   expired, and has enough usable stock for the requested package count.
7. **Inventory is sufficient** — usable stock (available excluding expired / disabled) must cover
   every line; shortages are reported line by line. Inventory can never go negative.
8. **Field officer is assigned and authorised** — the officer is an active `FIELD_OFFICER`
   assigned to the campaign (or the campaign coordinator). Administrators can record on behalf of
   any assigned officer; a field officer can only record for themselves and only for assigned
   campaigns.

Blockers are shown on the eligible-household list and the new distribution review step.

---

## 3. Workflow

1. Select campaign.
2. Select eligible beneficiary.
3. Review beneficiary profile, eligibility assessment and entitlement.
4. Select relief package and package count; check usable stock per item line.
5. Confirm distribution date, distribution point, confirmation method and notes.
6. **Confirm distribution** (or save as pending).
7. Generate distribution receipt (`RCP-…`).
8. Reserve inventory (`STOCK_RESERVED`) or save as pending without reserving.
9. Hold the household entitlement.
10. Record audit activity.
11. **Complete handover** on the confirmation screen: deduct reserved stock
    (`STOCK_DISTRIBUTED`), consume the entitlement and finalise the receipt.

### Screens

| Route | Purpose |
| --- | --- |
| `/distribution` | Distribution dashboard — KPIs, workflow pipeline, open queue, exceptions, campaign breakdown and recent completions. |
| `/distribution/eligible` | Eligible household list — search, campaign / entitlement / readiness filters, entitlement status, previous distribution and blockers. |
| `/distribution/new` | New distribution wizard — campaign, household, eligibility review, package and stock check, location and confirmation. Supports "Save as pending". |
| `/distribution/[id]` | Distribution details — record, items, stock ledger movements, entitlement and full history; cancel / flag / return actions with mandatory reasons. |
| `/distribution/[id]/confirm` | Distribution confirmation — confirm a pending record (reserve stock) or complete the handover (simulated OTP / QR / signature / biometric / manual). |
| `/distribution/[id]/receipt` | Receipt preview — printable household entitlement receipt with simulated-feature labelling. |
| `/distribution/history` | Distribution history — search, status / campaign / officer filters, pagination. |
| `/distribution/reports` | Distribution reports — outcomes by status, campaign, package and officer, monthly completions, review queue and cancellations. |

---

## 4. Simulated all-or-nothing transaction

The mock `DistributionRepository.runTransaction(work)` snapshots five tables — `distributions`,
`distributionEntitlements`, `inventory`, `inventoryTransactions` and `auditLogs` — runs the
service callback against cloned snapshots, and commits every table together only when the callback
returns. If any check fails (duplicate distribution, insufficient stock, missing reservation,
invalid status), every table is restored to its pre-operation snapshot so distribution records,
entitlements, stock and audit entries never drift apart.

Every mutation (create / confirm pending / complete / cancel / flag / return / campaign
cancellation) runs inside one transaction:

- **Stock movements** — `STOCK_RESERVED` on confirmation, `STOCK_RELEASED` on cancellation of a
  reserved record, `STOCK_DISTRIBUTED` on completion. `previousQuantity` / `newQuantity` track the
  item's available quantity; a reserved handover consumes reserved stock so available stock stays
  consistent while on hand and reserved both fall by the issued quantity.
- **Beneficiary history** — derived from the distribution records (beneficiary profile activity,
  campaign activity feed and portal distribution history update automatically).
- **Audit records** — a `Distribution` audit entry is appended in the same transaction.
- **Entitlement** — updated in the same transaction.

### Business rules enforced

- A prohibited duplicate distribution in the same campaign is prevented by the unique
  `campaignId:beneficiaryId` entitlement and the active-record check.
- Reserved stock can only be issued while `quantityReserved ≥ line quantity`; otherwise the
  handover is rejected and the transaction rolls back.
- Cancelling, flagging for review and returning a record all require a reason (5–240 characters).
- Unauthorised officers cannot distribute or complete handovers for campaigns they are not
  assigned to.
- Completed and cancelled records are never edited; they remain in history for audit.
- Cancelling a campaign cancels its open distributions, releasing reserved stock and entitlements
  inside the same transaction.

---

## 5. Simulated features — clearly labelled

The following confirmation channels are **simulated** in this demo. They are labelled "Simulated"
in the UI, on the receipt and in this document:

- **Digital signature** — no signature is captured; a `SIG-…` reference is generated.
- **OTP verification** — no SMS is sent; an `OTP-…` reference is generated.
- **QR code verification** — no QR is scanned; the receipt shows a simulation placeholder.
- **Biometric fingerprint** — no sensor is used; a `BIO-…` reference is generated.
- **SMS notices** — no message is sent.

`MANUAL` acknowledgement records the officer's on-site confirmation without a simulated channel.

---

## 6. Data layer additions

- `lib/types/index.ts` — new `Distribution`, `DistributionItemLine`, `DistributionEvent`,
  `DistributionEntitlement`, `DistributionQuery`, `DistributionRow`, dashboard, candidate,
  receipt and report types; status enums (`PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`,
  `REQUIRES_REVIEW`), confirmation methods and entitlement statuses. Existing row types used by
  dashboards, campaigns and the portal were updated to reference packages instead of single items.
- `lib/constants/distributions.ts` — code prefixes, limits, confirmation method metadata,
  entitlement metadata and the simulated-feature notice.
- `lib/constants/permissions.ts` — added `distribution.manage` (admin, field officer) and
  `distribution.review` (admin).
- `lib/constants/navigation.ts` — Distribution module marked ready.
- `lib/constants/app.ts` — `DATA_VERSION = 'v9'`.
- `lib/repositories/interfaces.ts` — `DistributionRepository.runTransaction`, new
  `DistributionTransactionSnapshot` / `DistributionTransactionOutcome`,
  `DistributionEntitlementRepository` registered as `distributionEntitlements`.
- `lib/repositories/mock/support.repositories.ts` — transactional mock distribution repository and
  entitlement repository.
- `lib/repositories/mock/database.ts` — shape validation for distributions and entitlements.
- `lib/repositories/mock/seed.ts` — 31 distribution records (22 completed, 2 pending, 2 confirmed,
  1 requires review, 4 cancelled), 31 entitlements (22 consumed, 5 reserved, 4 available) and
  related audit entries.

### Service

`lib/services/distribution.service.ts` (exported as `distributionService`):

- Reads: `getDashboard`, `getFormOptions`, `listEligibleBeneficiaries`, `getCandidate`, `list`,
  `getDetail`, `getReceipt`, `getReports`.
- Mutations: `createDistribution` (confirm or save as pending), `confirmDistribution`,
  `completeDistribution`, `cancelDistribution`, `flagForReview`, `resumeFromReview`,
  `cancelOpenForCampaign`.

Field officers are scoped to their assigned campaigns (and distributions they own); administrators
see the full workspace. All mutations call `requirePermission` and validate authorisation and
business rules inside the transaction.

---

## 7. Integration with existing modules

- **Campaigns** — campaign analytics, budget spend/commitment, inventory tab and distribution tab
  now read the new distribution records. Cancelling a campaign calls
  `distributionService.cancelOpenForCampaign`.
- **Dashboards** — administrator and field-officer dashboards derive recent distributions,
  distribution trend, inventory consumption, pending distributions and aid value from the new
  records (package lines instead of single item rows).
- **Beneficiary portal** — approved package items, distribution history, portal summary and the
  application progress timeline use the new statuses and package records.
- **Inventory** — stock reserved/released/distributed operations appear in the existing stock
  ledger (`/inventory/transactions`) and item pages, referenced by the distribution code.
- **Eligibility** — only assessments with result `ELIGIBLE` are distributable.

---

## 8. Verification evidence

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | No type errors |
| `pnpm exec next build` | Production build includes all distribution routes |
| Browser: dashboard | KPIs, workflow pipeline, queue, campaign breakdown and recent completions render from the `v9` seed |
| Browser: eligible households | 31 eligible households, entitlement statuses and blockers render; filters work |
| Browser: new distribution | Wizard creates `DST-2026-0032` (CONFIRMED), reserves 4 item lines, writes 4 `STOCK_RESERVED` ledger entries, holds entitlement `ENT-2026-0010` and writes audit entries |
| Browser: duplicate guard | Re-opening the same campaign + household shows the duplicate blocker and disables Continue |
| Browser: handover confirmation | OTP (simulated) handover completed; stock on hand fell 2/2/2/1, reserved returned to original, 4 `STOCK_DISTRIBUTED` entries, entitlement `CONSUMED`, reference `OTP-2026-0032` |
| Browser: receipt preview | Printable receipt `RCP-2026-0032` shows items, value, simulated labels and confirmation reference |
| Browser: save as pending | `DST-2026-0033` saved as PENDING with no stock ledger entries and entitlement RESERVED |
| Browser: confirm pending | Pending record confirmed, 4 reservation entries written |
| Browser: cancel with reason | Confirmed record cancelled with reason; 4 `STOCK_RELEASED` entries, entitlement back to AVAILABLE |
| Browser: field officer scope | Only assigned-campaign distributions and eligible households are visible |
| Browser: beneficiary portal | Distribution history and approved package render with new statuses |
| Regression: admin dashboard, campaign distribution tab | Render with the new distribution model |
