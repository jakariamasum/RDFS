# Business rules and persistence boundaries

Authoritative demo behavior lives in `lib/services/*`, shared policy/constants in `lib/constants/*`, and repository contracts in `lib/repositories/interfaces.ts`. UI components should render service results and collect commands; they must not independently implement eligibility, inventory arithmetic, lifecycle or access control. The rules below document current service responsibilities and future server requirements.

| Operation | Owning service | Invariants to preserve |
|---|---|---|
| Campaign lifecycle | `campaignService` | Allowed status transitions, date/target validation, cancellation reason, assignment and audit/notification effects |
| Duplicate detection | `applicationService` / `duplicate-detection` | Match identity signals; distinguish candidate matches from confirmed duplicate; persist review decision; prevent bypass before distribution |
| Verification | `verificationService` | Assignment/scope, valid evidence and report, review permissions, state transitions and audit trail |
| Eligibility evaluation | `eligibilityService` / `eligibility-rules` | Evaluate campaign criteria, household/application verification, affected area, required documents, duplicate/fraud gates; record assessment and explain decisions |
| Inventory calculations | `inventoryService` / `stock-calculations` | Never permit negative usable/on-hand quantity; account for reservations, expiry, active status and ledger movement |
| Package availability | `reliefPackageService` | Calculate buildability from usable stock across every line; package line refers to valid active inventory and quantities are positive |
| Distribution validation | `distributionService` | Campaign active, beneficiary enrolled and verified, latest eligible assessment, no active prior claim, valid active package, sufficient unexpired stock, bounded quantity/date and valid confirmation |
| Entitlement checks | `distributionService` | One claim per beneficiary/campaign; status transitions and entitlement state remain consistent with distribution state |
| Fraud detection | `fraudService` / `fraud-engine` | Deterministic rule inputs, duplicate alert suppression/deduplication, review/investigation transition, evidence/history preservation |
| Complaint resolution | `complaintService` | Valid state transition, authorized assignment/resolution, beneficiary-visible updates and immutable event trail |
| Notification generation | `notificationService` | Recipient determined from trusted records, preference/channel policy, no false success notification before commit |
| Audit logging | `auditService` | Append-only actor/action/entity and changes; database identity-derived actor; write atomically with critical business mutations |

## Critical transaction boundary: distribution

The current `DistributionRepository.runTransaction` mock method simulates atomic writes over distributions, entitlements, inventory, stock transactions and audit records. PostgreSQL implementation must provide one Prisma `$transaction` (prefer serializable isolation where needed) encompassing:

1. Lock/re-read the beneficiary + campaign entitlement and check no non-cancelled distribution already exists.
2. Re-evaluate campaign, beneficiary, eligibility, package state and stock from authoritative rows inside the transaction.
3. Create/update entitlement and distribution record with immutable item, unit-cost, quantity and total snapshots.
4. Deduct or reserve inventory with guarded updates (`available >= requested`) and append stock-ledger rows.
5. Append audit event with the same transaction identifier.
6. Commit all writes together; otherwise rollback. Emit notification only after commit (or via transactional outbox).

Use a unique entitlement `(campaignId, beneficiaryId)` and a unique active distribution claim. PostgreSQL partial unique index example: `CREATE UNIQUE INDEX ... ON "Distribution" ("entitlementId") WHERE status <> 'CANCELLED';`. If lifecycle permits replacement claims or concurrent cancel/create, model a dedicated `ActiveDistributionClaim` keyed by entitlement and atomically insert/delete it. Do not rely on a prior SELECT alone: concurrent requests can both pass that check. Use a deterministic idempotency key and unique constraint as a second defense.

Inventory adjustments and transfers require guarded atomic quantity updates and corresponding append-only ledger rows. This parallels `InventoryRepository.runStockOperation`; a read-calculate-write spread across separate transactions is unsafe. In a serializable conflict, retry a bounded number of times from the start using the same idempotency key, or return a conflict; never retry partial external side effects.

## Access-control rule

`requirePermission` / `requireSelf` currently run in the demo service layer. In production, service methods must receive an actor created from verified server auth, scope every repository query by permission/ownership, and re-authorize writes. Client-side route guards, hidden controls and a serialized mock Actor are not security boundaries.
