# Proposed relational schema (design only)

This is a target design, not an applied migration. PostgreSQL and Prisma are intentionally not installed or connected in Phase 16. Keep enum values aligned with `lib/types/index.ts`; serialize API timestamps as ISO-8601 UTC strings and store them as PostgreSQL `timestamptz`. Money is currently represented as numeric BDT values. The backend should persist money as integer minor units (poisha) or `numeric(14,2)` and convert explicitly at the service boundary; never use binary floating point for financial arithmetic. Quantities use `numeric` with a documented per-unit precision.

## Proposed tables and primary relationships

| Table | Key fields / relationships | Suggested constraints |
|---|---|---|
| `User` | UUID; unique normalized email; role, active/work status, officer coverage | `email` unique; role/work status enum; no demo passwords in production |
| `Campaign` | UUID, unique code, coordinator → User, lifecycle, dates, budget | code unique; `endDate >= startDate`; positive target and nonnegative budget |
| `CampaignOfficer` | campaignId → Campaign, userId → User | composite PK `(campaignId,userId)` |
| `CampaignArea` | campaignId, geographic scope/ward/village | FK campaign; unique scope tuple per campaign |
| `Beneficiary` | UUID, optional unique userId → User, household and location fields | unique nullable userId; normalized NID / birth registration uniqueness policy; validated household counts |
| `BeneficiaryCampaign` | beneficiaryId → Beneficiary, campaignId → Campaign | composite PK; indexed both directions |
| `Application` | beneficiaryId → Beneficiary, campaignId → Campaign, status and submitted snapshot | FK pair; unique active/submitted application per beneficiary+campaign if business policy confirms; indexes by campaign/status and beneficiary/date |
| `BeneficiaryDocument` | beneficiaryId and optional applicationId, uploader → User | FKs; index by owner/status/category; storage object key, not a data URL |
| `DuplicateReview` | applicationId, normalized match key, decision/actor | unique `(applicationId,matchKey)`; indexed match key/status |
| `Verification` / `VerificationCase` | application/beneficiary/campaign, officer → User, status and findings | FKs; unique applicationId where one current case is intended; queue indexes on status/scheduledAt/officerId |
| `EligibilityAssessment` | application, beneficiary, campaign, reviewer → User | FKs; index `(campaignId,beneficiaryId,assessedAt)`; retain assessment history rather than destructive overwrite |
| `InventoryItem` | UUID, SKU/product key, stock, unit cost, warehouse | unique SKU; nonnegative quantity and cost; index status/category/expiry/warehouse |
| `InventoryTransaction` | itemId → InventoryItem, actor → User, reference, signed movement | FK; unique transaction code; indexes item/date and reference; append-only ledger |
| `ReliefPackage` / `ReliefPackageLine` | package and item FKs, quantity per package | unique code; composite PK `(packageId,inventoryItemId)`; positive line quantity |
| `DistributionEntitlement` | beneficiaryId + campaignId, key/code, lifecycle | unique `(campaignId,beneficiaryId)` and unique key/code; FKs |
| `Distribution` / `DistributionLine` / `DistributionEvent` | entitlement, campaign, beneficiary, package, officer; immutable item/value snapshot; status events | unique entitlementId for non-cancelled distribution enforced with partial unique index (or active-claim table); FKs and status/date indexes |
| `FraudRule` / `FraudAlert` / `FraudEvidence` / `FraudEvent` | rule, target entities, investigator/actor | unique rule code; indexes status/severity/createdAt and beneficiary; immutable event log |
| `Complaint` / `ComplaintEvent` / `ComplaintAttachment` / `ComplaintNote` | beneficiary, campaign, assignee and actor users | FKs; index status/priority/assignee/date and beneficiary/date |
| `Notification` / `NotificationPreference` | recipient user and related entity; category/channel/read state | FK user; index `(userId,readAt,createdAt)`; unique preference userId |
| `AuditLog` | actor, entity type/id, action, before/after JSON, request metadata | append-only permissions; indexes entity/date, actor/date, module/action; never hard-delete |
| `AppSettings` | singleton or tenant-scoped organization/regional/notification settings | unique tenantId; JSON only for truly flexible policy/config values |

## Prisma shape sketch

The intended model shape is relational; nested arrays in current TypeScript view models become child tables rather than opaque JSON. This schema excerpt communicates conventions only and is not buildable/pushable as-is:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
}

model User {
  id        String   @id @default(uuid()) @db.Uuid
  email     String   @unique
  name      String
  role      UserRole
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now()) @db.Timestamptz(6)
  updatedAt DateTime @updatedAt @db.Timestamptz(6)
  campaigns Campaign[] @relation("CampaignCoordinator")
  beneficiary Beneficiary?
}

model Campaign {
  id            String   @id @default(uuid()) @db.Uuid
  code          String   @unique
  title         String
  status        CampaignStatus
  coordinatorId String   @db.Uuid
  coordinator   User     @relation("CampaignCoordinator", fields: [coordinatorId], references: [id], onDelete: Restrict)
  startDate     DateTime @db.Date
  endDate       DateTime @db.Date
  budgetMinor   BigInt   @default(0)
  applications  Application[]
  entitlements  DistributionEntitlement[]
  @@index([status, startDate, endDate])
}

model Beneficiary {
  id        String @id @default(uuid()) @db.Uuid
  userId    String? @unique @db.Uuid
  user      User?  @relation(fields: [userId], references: [id], onDelete: SetNull)
  fullName  String
  status    BeneficiaryStatus
  applications Application[]
  @@index([status, fullName])
}

model Application {
  id            String @id @default(uuid()) @db.Uuid
  beneficiaryId String @db.Uuid
  campaignId    String @db.Uuid
  status        ApplicationStatus
  beneficiary   Beneficiary @relation(fields: [beneficiaryId], references: [id], onDelete: Restrict)
  campaign      Campaign @relation(fields: [campaignId], references: [id], onDelete: Restrict)
  createdAt     DateTime @default(now()) @db.Timestamptz(6)
  @@index([campaignId, status, createdAt])
  @@index([beneficiaryId, createdAt])
}
```

Define every remaining relation explicitly, including named multi-relations to User (actor, reviewer, assignee, coordinator). Add the PostgreSQL partial unique index for active distributions in a custom SQL migration because Prisma schema syntax may not express the conditional uniqueness. Use restrictive deletes for financial/operational history and soft deletion or status changes where records must remain auditable. Use `ON DELETE SET NULL` only for optional attribution where policy allows it.

## Data and integrity policy

- UUID PKs for all persisted entities; never derive identity from row order or display code.
- Human-readable codes remain separately unique and are generated safely under concurrent transactions (database sequence or dedicated counter, not `max()+1`).
- Foreign keys for every relationship. Existing arrays (`campaignIds`, assigned officer IDs, package items, events/history) normalize to join/child tables.
- Unique constraints: normalized user email; SKU; campaign/package/rule/code; notification preference per user; entitlement per beneficiary+campaign; duplicate review per application+match key; active distribution per entitlement.
- Check constraints: nonnegative currency/stock; positive package-line quantities; valid ranges for household counts; campaign date ordering.
- Add indexes for every high-volume filter/sort, especially status/date queues, FK lookup columns, audit entity/time and notifications recipient/unread/time. Validate with real query plans before adding speculative indexes.
