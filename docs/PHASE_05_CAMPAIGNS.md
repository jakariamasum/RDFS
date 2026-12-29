# Campaign Management (Phase 05)

Phase 05 delivers the complete campaign management module on top of the mock repository and
service layers. Every campaign page reads and writes through `campaignService`
(`lib/services/campaign.service.ts`) → `CampaignRepository` / related repositories → browser
storage, so mutations update the campaign record, related campaign views, audit trail and
notifications together.

> **Demo only.** Campaign data, permissions and sessions are browser-local under
> `rdfps:v5:*`. There is no server session or production security here.

## Routes

| Route | Page |
| --- | --- |
| `/campaigns` | **Campaign overview** — portfolio KPIs, status chart, disaster-type mix, budget tracking, active campaigns and recent activity. Scoped to a field officer's assignments. |
| `/campaigns/list` | **Campaign listing** — search (name, code, ward, location), filters (status, disaster type, relief category, priority, division), sortable columns and pagination. |
| `/campaigns/new` | **Create campaign** — plan, budget, geographical selection, staffing and eligibility rules. New campaigns start as `DRAFT`. |
| `/campaigns/[id]` | **Campaign details** — header with lifecycle actions and tabs: Overview, Locations, Officers, Beneficiaries, Applications, Eligibility, Distribution, Inventory, Activity. |
| `/campaigns/[id]/edit` | **Edit campaign** — locked for `COMPLETED` / `CANCELLED` campaigns. |
| `/campaigns/[id]/beneficiaries` | **Campaign beneficiaries** — summary cards and the full household table. |
| `/campaigns/[id]/officers` | **Campaign officers** — coordinator, assigned field officers, workload and assignment management. |
| `/campaigns/[id]/analytics` | **Campaign analytics** — coverage, eligibility, budget and distribution charts. |

A shared `CampaignsSubnav` (`components/campaigns/campaigns-subnav.tsx`) links Overview,
All campaigns and New campaign (Administrators only).

## Campaign model

`Campaign` (`lib/types/index.ts`) carries:

- **Campaign ID** — human-readable `code` (`RD-YYYY-NNNN`); `id` remains a stable UUID.
- **Campaign name** (`title`) and **description**.
- **Disaster type** — `FLOOD`, `CYCLONE`, `RIVERBANK_EROSION`, `LANDSLIDE`, `DROUGHT`, `FIRE`,
  `EARTHQUAKE`, `WINTER_COLD_WAVE`, `WATERLOGGING`, `EPIDEMIC`, `OTHER`.
- **Relief category** — existing `FOOD_SECURITY`, `HEALTHCARE`, `SHELTER`, `EDUCATION`,
  `WATER_SANITATION`, `WINTER_RELIEF`, `MULTIPURPOSE` sector used to select relief items.
- **Start date / end date** (ISO dates).
- **Division, district, upazila, union** (`location`) plus multi-select **affected wards**
  (`affectedWards`) and **affected villages** (`affectedVillages`).
- **Target households** (`targetBeneficiaries`) and **budget in BDT** (`budgetBdt`).
- **Campaign coordinator** (`coordinatorId`) — an active staff account.
- **Assigned field officers** (`assignedOfficerIds`) — active `FIELD_OFFICER` accounts.
- **Eligibility rules** (`eligibilityRules`) — see below.
- **Status** — `DRAFT`, `ACTIVE`, `PAUSED`, `COMPLETED`, `CANCELLED`.
- Cancellation metadata (`cancelledAt`, `cancellationReason`) and timestamps.

The old `managerId` field is replaced by `coordinatorId` + `assignedOfficerIds`. Field officers
only see and act on campaigns where they are the coordinator or an assigned field officer
(`isOfficerAssignedToCampaign` in `lib/constants/campaigns.ts`), applied in the service layer,
route-level data reads and dashboard scoping.

## Lifecycle & permissions

`CAMPAIGN_STATUS_TRANSITIONS` in `lib/constants/campaigns.ts`:

```
DRAFT      → ACTIVE, CANCELLED
ACTIVE     → PAUSED, COMPLETED, CANCELLED
PAUSED     → ACTIVE, COMPLETED, CANCELLED
COMPLETED  → (terminal)
CANCELLED  → (terminal)
```

| Action | Permission | Notes |
| --- | --- | --- |
| View / list / overview / detail | `campaigns.view` | Field officers scoped to assigned campaigns. |
| Create / edit / staffing / eligibility rules | `campaigns.manage` | Administrator only. |
| Activate, pause, complete | `campaigns.changeStatus` | Administrator or assigned field officer. |
| Cancel | `campaigns.cancel` | Administrator only (authorised cancellation). |

Every status change:

1. Is validated against the transition table in `campaignService.changeStatus`.
2. Shows a confirmation dialog (`CampaignStatusDialog`); cancellation requires a reason of at
   least 5 characters.
3. Writes a `STATUS_CHANGE` audit record with the acting user.
4. Notifies the campaign coordinator and assigned field officers (excluding the actor) through
   the notification repository.
5. Cancellation also cancels `PLANNED` / `IN_TRANSIT` distributions for the campaign
   (`DistributionRepository.cancelOpenForCampaign`) and records the count in the audit summary.

### Business rules

- **End date cannot precede start date** — enforced in the Zod schema (`campaignFormSchema`) and
  again in `campaignService.toCampaignDto` / update.
- **Completed campaigns cannot receive new distributions** — `campaignAcceptsDistributions`
  blocks `COMPLETED` and `CANCELLED`; `campaignService.assertCampaignAcceptsDistributions(id, actor)`
  is the shared guard for the distribution layer. The Distribution tab shows a locked banner for
  completed/cancelled campaigns and pending distributions were cancelled on cancellation.
- **Historical campaign data is preserved** — no hard delete in the service or UI; completed and
  cancelled campaigns cannot be edited or reassigned, and their audit trail, applications,
  distributions and inventory history remain readable.
- **Status changes create audit records** — every transition (including edits that change staffing
  or eligibility rules) is recorded through `auditService`.
- **Sensitive actions require confirmation** — activate, resume, pause, complete and cancel use
  `CampaignStatusDialog`; cancellation requires a written reason.

## Eligibility rule configuration

Each campaign stores configurable rules (`CampaignEligibilityRules`) evaluated by
`evaluateBeneficiaryEligibility` (`lib/services/eligibility.service.ts`):

- `maxMonthlyIncomeBdt` — monthly income ceiling (default Tk 10,000).
- `requireVerifiedHousehold` — household must be verified.
- `requireApprovedApplication` — household needs an approved application for the campaign.
- `excludeOpenFraudAlerts` — open/under-investigation high or critical fraud alerts block relief.
- `minHouseholdSize` / `maxHouseholdSize` — household size range (default 1–12). A household-size
  check appears only when custom bounds are configured, preserving the four-check portal view.

Rules are editable on the Eligibility tab (Administrators, open campaigns) through
`CampaignEligibilityDialog` → `campaignService.updateEligibilityRules`. Saving writes an audit
record and re-evaluates every household linked to the campaign. The Eligibility tab shows rule
cards, aggregate counts (`Eligible / Pending / Not eligible`) and a per-household evaluation table.

## Budget tracking

`campaignService.getDetail` derives budget figures from distribution records and inventory unit
costs:

- **Allocated** — `campaign.budgetBdt`.
- **Spent** — sum of `quantity × unitCostBdt` for `DELIVERED` distributions.
- **Committed** — same value calculation for `PLANNED` and `IN_TRANSIT` distributions.
- **Remaining** — allocated − spent − committed (negative values show an over-committed warning).
- **Utilisation** — spent ÷ allocated; total utilised/committed includes committed spend.

Budget figures appear on the overview, campaign overview tab, analytics page and campaign cards.

## Activity timeline

The Activity tab merges:

- `AuditLog` records for the campaign (`CREATE`, `UPDATE`, `STATUS_CHANGE`), including seeded
  status history, staffing and eligibility rule updates.
- Application milestone events (submitted, approved/rejected with reviewer and timestamp).
- Distribution milestones (grouped deliveries with item count/value and scheduling events).

Entries are sorted newest first and rendered with `ActivityTimeline` (tone-coded icons, actor and
relative time). The first 15 are shown with a “Show all” toggle.

## Campaign tabs

| Tab | Content |
| --- | --- |
| **Overview** | Description, campaign ID, disaster type, relief category, status/priority badges, timeline, coordinator, officer count, affected area counts, budget tracking and eligibility snapshot with recent activity. |
| **Locations** | Division/district/upazila/union cards, affected ward chips, affected village chips and coverage summary. |
| **Officers** | Coordinator + assigned field officers with designation, contact details, portfolio assignments, completed/pending verifications and delivery counts; "Manage assignments" dialog for Administrators. |
| **Beneficiaries** | Household table: location, size, income, verification badge, application status, eligibility badge + summary, delivered package count. |
| **Applications** | Status counts and table with submitted date, household, size, status badge, reviewer and decision notes. |
| **Eligibility** | Rule summary cards, editable rules dialog and per-household evaluation table. |
| **Distribution** | Locked/paused notices, delivered/pending/value summary tiles and distribution records table. |
| **Inventory** | Items allocated to the campaign derived from distribution records: delivered/planned quantities, value, households, stock on hand/reserved and warehouse. |
| **Activity** | Chronological merged audit/application/distribution timeline. |

## Seed data (v5)

`DATA_VERSION` is bumped to **`v5`** (`lib/constants/app.ts`); old `rdfps:v4:*` demo data is
ignored and a fresh v5 seed is created under `rdfps:v5:*`.

`campaignSeeds` are extended with management metadata (`campaignManagementSeeds` in
`lib/repositories/mock/seed.ts`): disaster types, assigned field officers, affected wards and
villages and per-campaign eligibility rule overrides. The seed now contains 12 campaigns:
6 active, 1 paused, 2 draft, 2 completed and 1 cancelled (`Sanitation Recovery — Patuakhali` with
a cancellation reason and timestamp). Seed audit logs include campaign creation, pause, status
updates, an eligibility rule change, an officer assignment and the cancellation.

`campaignService.getOverview` treats the portfolio dynamically, so new campaigns, statuses and
rule changes are reflected immediately after reset/reseed.

## Files added / changed

- **Types** — `lib/types/index.ts`: `DisasterType`, `CampaignEligibilityRules`, new `Campaign`
  fields, `CampaignQuery`, `CampaignDetailData`, `CampaignOverviewData`, activity/budget types.
- **Constants** — `lib/constants/campaigns.ts` (new: transitions, closed statuses, default rules,
  assignment helper, transition labels), `labels.ts` (`CANCELLED` status meta,
  `DISASTER_TYPE_LABELS`), `permissions.ts` (`campaigns.cancel`), `app.ts` (`v5`).
- **Validation** — `lib/validations/campaign.ts` (new form + eligibility rule schemas),
  `lib/validations/auth.ts` status enum.
- **Repositories** — `lib/repositories/interfaces.ts` (`cancelOpenForCampaign`),
  `lib/repositories/mock/campaign.repository.ts` (new filters/sort),
  `lib/repositories/mock/support.repositories.ts` (open distribution cancellation).
- **Services** — `lib/services/campaign.service.ts` rewritten: overview, detail, create, update,
  status lifecycle, staffing, eligibility rules, distribution-acceptance guard;
  `lib/services/eligibility.service.ts` accepts optional campaign rules;
  `lib/services/dashboard.service.ts` and `authorization.ts` use coordinator/assigned-officer scoping.
- **Seed** — `lib/repositories/mock/seed.ts` extended campaign model and audit entries.
- **Pages** — `app/(app)/campaigns/page.tsx`, `list/page.tsx`, `new/page.tsx`,
  `[id]/page.tsx`, `[id]/edit/page.tsx`, `[id]/beneficiaries/page.tsx`,
  `[id]/officers/page.tsx`, `[id]/analytics/page.tsx`.
- **Components** — `components/campaigns/`: `campaigns-overview-view.tsx`,
  `campaigns-view.tsx` (listing), `campaigns-subnav.tsx`, `campaign-form.tsx`,
  `campaign-form-view.tsx`, `campaign-location-fields.tsx`, `campaign-eligibility-fields.tsx`,
  `campaign-eligibility-dialog.tsx`, `campaign-detail-view.tsx`, `campaign-section-view.tsx`,
  `campaign-overview-tab.tsx`, `campaign-locations-tab.tsx`, `campaign-officers-panel.tsx`,
  `campaign-officers-dialog.tsx`, `campaign-beneficiaries-panel.tsx`,
  `campaign-applications-tab.tsx`, `campaign-eligibility-tab.tsx`,
  `campaign-distribution-tab.tsx`, `campaign-inventory-tab.tsx`, `campaign-activity-tab.tsx`,
  `campaign-analytics-charts.tsx`, `campaign-analytics-panel.tsx`, `campaign-status-dialog.tsx`,
  `campaign-activity.ts`.
  Removed superseded `campaign-detail-sheet.tsx` and `campaign-form-dialog.tsx`.
- **Hooks** — `hooks/use-campaign-refresh.ts` revalidates campaign, activity and notification SWR
  keys after mutations.
- **Navigation search** — campaign search results deep-link to `/campaigns/list?q=…`.

## Verification notes

- `pnpm exec tsc --noEmit` passes with no type errors.
- Browser checks (966×636 dark preview, 390×844 mobile, fresh `rdfps:v5` seed):
  - Overview KPIs, status chart, disaster breakdown and activity populated from repositories;
    field officer overview scoped to assigned campaigns.
  - Listing search (“Kurigram” → 1 result), completed filter (2 results), pagination (page 2 → 2
    results), sorting (Campaign ascending → “Clean Water & Sanitation — Haor Basin” first).
  - Create campaign validation (required title/description), creation with default draft status,
    selections of extra ward/village and an assigned field officer, redirect to details.
  - Edit campaign updates target households; closed campaign edit page shows the locked state.
  - Detail tabs all render; activation, pause/complete actions, cancellation reason validation,
    cancellation banner, audit/activity entries and cancellation of pending distributions.
  - Officers page assignment management (assign an additional field officer) updates the team
    cards and audit trail; eligibility rule dialog updates the income ceiling/verification flag,
    re-evaluates households and writes an audit entry.
  - Dedicated beneficiaries, officers and analytics pages render at 966×636; analytics charts
    render with accessible summaries; mobile pages have no horizontal document overflow.
  - Field officer role: overview/list scoped to assigned campaigns, no create/edit/cancel actions,
    unassigned campaign detail returns a permission error, create page shows restricted state.
  - Demo reset restores the clean 12-campaign v5 seed.
