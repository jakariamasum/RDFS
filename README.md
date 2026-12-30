# ReliefCare

**Relief Distribution and Transparency Management System** — a humanitarian operations platform for
planning relief campaigns, registering and verifying beneficiary households, tracking aid delivery
and overseeing fraud risk. Built for the Ministry of Disaster Management & Relief.

> **Stage:** Phase 16 — PostgreSQL migration readiness complete. The app remains on deterministic browser-local mock data; no PostgreSQL or Prisma backend is installed or connected.
> See [`PROJECT_STATUS.md`](./PROJECT_STATUS.md), [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md), [`docs/REPOSITORY_INTERFACES.md`](./docs/REPOSITORY_INTERFACES.md), [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md), [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md), [`docs/BUSINESS_RULES.md`](./docs/BUSINESS_RULES.md), and [`docs/MIGRATION_TO_POSTGRESQL.md`](./docs/MIGRATION_TO_POSTGRESQL.md).
> PostgreSQL / Prisma are intentionally not wired. See
> [`docs/PHASE_13_ADMINISTRATION_SETTINGS.md`](./docs/PHASE_13_ADMINISTRATION_SETTINGS.md),
> [`docs/PHASE_12_REPORTING_ANALYTICS.md`](./docs/PHASE_12_REPORTING_ANALYTICS.md),
> [`docs/PHASE_11_COMPLAINT_NOTIFICATIONS.md`](./docs/PHASE_11_COMPLAINT_NOTIFICATIONS.md),
> [`docs/PHASE_10_FRAUD_MONITORING.md`](./docs/PHASE_10_FRAUD_MONITORING.md),
> [`docs/PHASE_09_DISTRIBUTION.md`](./docs/PHASE_09_DISTRIBUTION.md),
> [`docs/PHASE_08_INVENTORY_PACKAGES.md`](./docs/PHASE_08_INVENTORY_PACKAGES.md),
> [`docs/PHASE_07_VERIFICATION_ELIGIBILITY.md`](./docs/PHASE_07_VERIFICATION_ELIGIBILITY.md),
> [`docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md`](./docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md),
> [`docs/PHASE_05_CAMPAIGNS.md`](./docs/PHASE_05_CAMPAIGNS.md),
> [`docs/PHASE_04_DASHBOARDS.md`](./docs/PHASE_04_DASHBOARDS.md) and
> [`docs/DEMO_AUTHENTICATION.md`](./docs/DEMO_AUTHENTICATION.md).

## Tech stack

- Next.js 16 (App Router) + React 19 + TypeScript (strict)
- Tailwind CSS v4 with semantic design tokens (emerald primary, navy secondary, soft neutral canvas, white cards)
- shadcn/ui (base-nova, Base UI primitives) + Lucide icons
- `next-themes` for the light / dark / system theme switcher
- React Hook Form + Zod (shared client/service validation)
- Recharts (dashboard charts), SWR for client data fetching, Sonner for toasts, date-fns for dates

## Demo sign-in

**DEMO MODE — not production authentication or security.** Sign-in, sessions and permissions are
simulated in the browser with the mock repositories. There is no auth provider, server session,
password hashing or real access control. Do not use real personal data in this demo.

| Role | Email | Password | Scope |
| --- | --- | --- | --- |
| Administrator (`ADMIN`) | `admin@reliefcare.demo` | `Demo123!` | Full demonstration access to every workspace module, audit logs, design system and demo reset. |
| Field Officer (`FIELD_OFFICER`) | `officer@reliefcare.demo` | `Demo123!` | Assigned campaigns, their beneficiaries, relief applications and document uploads, field verification, the distribution view and scoped reports (five report categories; inventory, fraud and complaint metrics restricted). Review decisions stay with administrators. |
| Beneficiary (`BENEFICIARY`) | `beneficiary@reliefcare.demo` | `Demo123!` | Personal profile, own applications, notices, complaints and distribution history only. |

Only these three demonstration accounts can sign in. On `/login`, clicking an account in the demo
account selector signs you in directly. Demo data lives in this browser's `localStorage`
(namespaced `rdfps:v12:*`) and can be restored from **Settings → Demo data** or **Account menu → Reset demo data** (Administrator).

Phase 03 demo authentication includes:

- Login page with credential validation and a demo account selector; logout from the account menu
  and profile page.
- Simulated session in browser storage, current-user context (`useAuth`) and a profile page
  (`/profile`) with account details, session info, role scope and granted permissions.
- Role-aware navigation plus route-level protection: unauthenticated visitors go to
  `/login?next=…`; signed-in users who lack permission land on `/access-denied?from=…`.
- **Access denied page** explaining the required permission, the pages the role can open and a
  quick demo account switcher.
- **Profile dropdown** with My profile, Switch demo account dialog (Admin / Field Officer /
  Beneficiary) and Sign out.
- **Persistent DEMO MODE indicator** above the workspace topbar, plus pills on the sign-in,
  profile and access-denied screens.
- Central permission matrix (`lib/constants/permissions.ts`) read by navigation, the route guard
  (`authorizeRoute`) and every service call (`requirePermission` / `requireSelf`) — authorization is
  not implemented by hiding sidebar links alone.

See [`docs/DEMO_AUTHENTICATION.md`](./docs/DEMO_AUTHENTICATION.md) for the full role matrix,
service-level scoping rules and production replacement checklist.

## Administration & system settings (Phase 13)

Phase 13 completes the administration module. Full reference:
[`docs/PHASE_13_ADMINISTRATION_SETTINGS.md`](./docs/PHASE_13_ADMINISTRATION_SETTINGS.md).

| Route | Purpose |
| --- | --- |
| `/users` | User management — account listing with search, role and status filters, sorting, summary cards, create/edit user dialogs, role assignment, activation/deactivation, demo password reset and a detail drawer with statistics, permissions, campaign assignments and recent activity. |
| `/field-officers` | Field officer management — officer IDs, contact and coverage, work status, assigned campaigns, live verification and distribution statistics, detail drawer and managed assignment dialog (coverage, work status, campaign staffing). |
| `/settings` | System settings — general, organisation, regional & currency, notification defaults, the role & permission matrix, demo data management (restore seed / reset all with confirmation and version `v12`) and application information. |
| `/audit-logs` | Append-only audit trail upgraded with module, IP placeholder and before/after values, module/action/record-type filters and a full record detail drawer. |

`DATA_VERSION` is now **`v12`** (`rdfps:v12:*`); older `rdfps:v11:*` demo data is ignored and a fresh
seed is created. The new `settings` collection stores workspace configuration. Administration
permissions are `users.view`, `users.manage`, `fieldOfficers.view`, `fieldOfficers.manage`,
`settings.view`, `settings.manage`, `activity.view` and `demo.reset`, all held by the Administrator.
The permission matrix is generated from the central `ROLE_PERMISSIONS` policy: 22 modules, 48
permissions, actions View / Create / Edit / Delete / Approve / Manage. Demo data controls are
clearly labelled as demonstration features and require confirmation. Audit records cannot be
updated or deleted — the repository exposes append-only operations. Demo password reset is
simulated: no password is stored and sign-in remains limited to the three canonical demo accounts.

## Reporting & analytics (Phase 12)

Phase 12 adds a Reporting & Analytics center at `/reports` built entirely from the existing mock
repositories. Full reference:
[`docs/PHASE_12_REPORTING_ANALYTICS.md`](./docs/PHASE_12_REPORTING_ANALYTICS.md).

| Route | Purpose |
| --- | --- |
| `/reports` | Reporting & Analytics center — scope and report filters, ten key metrics, five Recharts visualisations plus a geographic summary, ten report category tabs and the active report table with search, sorting, pagination, column visibility, row date filters, CSV, PDF and printable exports. |

Report categories: Campaign Performance, Beneficiary Registration, Application Status, Verification
Performance, Eligibility Statistics, Relief Distribution, Inventory Consumption, Field Officer
Performance, Fraud Monitoring and Complaint Management. Every metric, chart point, summary tile and
table row is calculated at request time from repository records — no hardcoded statistics.
`reportingService` (in `lib/services/reporting.service.ts`) applies role scoping: administrators see
all categories and global metrics; field officers see five categories scoped to their assigned
campaigns and `Restricted` cards for inventory, fraud and complaint metrics; beneficiaries receive
`/access-denied`. `reports.view` is now held by administrators and field officers. Global filters
cover date range, campaign, division, district, upazila, union and field officer; status and
category are report-level filters labelled per report. Exports use the current filtered, searched,
sorted rows across all pages and the visible columns.

CSV export is built in `lib/utils/report-export.ts`; PDF export dynamically imports `jspdf` and
`jspdf-autotable`; the printable layout is a `.report-print-sheet` shown under `@media print` with a
fixed light palette so dark-mode sessions print legibly. Phase 12 added no collections and kept
`DATA_VERSION` at `v11` (Phase 13 later bumped it to `v12` for the settings collection).

## Complaints & notifications (Phase 11)

Phase 11 completes the beneficiary grievance workflow and adds a notification center across the
workspace. Full reference:
[`docs/PHASE_11_COMPLAINT_NOTIFICATIONS.md`](./docs/PHASE_11_COMPLAINT_NOTIFICATIONS.md).

| Route | Purpose |
| --- | --- |
| `/complaints` | Complaint dashboard — open, unassigned, high-priority and resolved KPIs, six-month trend chart, status pipeline, category breakdown, recent complaints, unassigned queue and investigator workload. |
| `/complaints/list` | Complaint list — search, status / priority / category / investigator filters, sorting and pagination. |
| `/complaints/[id]` | Complaint details — description, evidence metadata, investigation history, internal notes, assignment, priority, status updates, resolution and related distributions / fraud alerts. |
| `/portal` | Beneficiaries submit complaints with optional evidence metadata, track progress and see resolutions. Internal notes are never exposed to the portal. |
| `/notifications` | Notification center — read/unread, mark all as read, category filters, search, history, related record navigation and per-category / per-channel preferences. |

Categories cover relief not received, incorrect package, incorrect quantity, unfair distribution,
field officer misconduct, application rejection, verification issues and other concerns. Statuses
follow `SUBMITTED → UNDER_REVIEW → ASSIGNED → INVESTIGATING → RESOLVED | REJECTED → CLOSED` with
service-enforced transitions, mandatory outcome text for resolutions and rejections, and an assigned
investigator before an investigation can start. Every assignment, status change, resolution and
rejection is audited and generates a mock notification for the beneficiary; assignments notify the
investigator.

Notification categories cover application updates, verification updates, eligibility decisions,
distribution updates, complaint updates, campaign announcements, system notifications and fraud
investigation assignments. Preferences control in-app categories and simulated Email, SMS and Push
channels, which are labelled “simulated” wherever they appear. `DATA_VERSION` is now **`v11`**.

## Fraud monitoring (Phase 10)

Phase 10 adds a modular, rule-based fraud prevention and investigation engine that evaluates the
existing mock business events from applications, beneficiaries, documents, verification cases,
entitlements, distributions, the stock ledger and audit logs. Full reference:
[`docs/PHASE_10_FRAUD_MONITORING.md`](./docs/PHASE_10_FRAUD_MONITORING.md).

| Route | Purpose |
| --- | --- |
| `/fraud-monitoring` | Monitoring dashboard — total / open / critical / under-investigation / resolved KPIs, alert trends, alerts by category, recent incidents, high-signal records and rule performance. |
| `/fraud-monitoring/alerts` | Alert queue — search, status / severity / category / rule filters, sorting, pagination and detail drawers. |
| `/fraud-monitoring/rules` | Rule engine — 24 configurable rules, enable switches, validated threshold editor, detection conditions, last execution and **Run evaluation**. |

The rule catalogue covers duplicate application detection, duplicate distribution prevention,
unusual distribution activity, inventory irregularities, unauthorized activities and
incomplete/inconsistent records (`FR-001`–`FR-024`). Each rule records its rule ID, name,
description, category, severity, enabled status, threshold, detection conditions and last executed
date. The evaluation engine (`lib/services/fraud-engine.ts`) is a pure function over a business-event
snapshot; `fraudService.runEvaluation` de-duplicates findings by `ruleCode:subjectKey`, raises
explainable alerts, updates rule performance counters and writes an audit entry.

Alerts are **risk indicators — not proof of fraud**. Every alert links to its triggered rule,
related beneficiary / campaign / application / distribution / officer / inventory transaction,
detection reason, supporting evidence and full investigation history. Administrators with
`fraud.manage` can assign an investigator, start an investigation, add notes, attach evidence
metadata (metadata only), resolve with an explanation or dismiss as a false positive. All actions
are audited. Phase 10 introduced `DATA_VERSION = 'v10'`; Phase 11 bumped the seed to **`v11`** for
complaints, notifications and notification preferences.

## Distribution management (Phase 09)

Phase 09 connects campaigns, beneficiaries, eligibility assessments, inventory, relief packages and
field officers into an end-to-end distribution workflow. Full reference:
[`docs/PHASE_09_DISTRIBUTION.md`](./docs/PHASE_09_DISTRIBUTION.md).

| Route | Purpose |
| --- | --- |
| `/distribution` | Distribution dashboard — ready / awaiting / completed KPIs, workflow pipeline, open queue, exceptions, campaign breakdown and recent completions. |
| `/distribution/eligible` | Eligible household list — entitlement status, previous distribution, blockers, filters and "Distribute" entry point. |
| `/distribution/new` | New distribution wizard — campaign, household, eligibility review, package and usable stock check, location and confirmation (or save as pending). |
| `/distribution/[id]` | Distribution details — record, items, stock ledger movements, entitlement, history and cancel / flag / return actions with mandatory reasons. |
| `/distribution/[id]/confirm` | Distribution confirmation — confirm a pending allocation (reserve stock) or complete the handover. |
| `/distribution/[id]/receipt` | Receipt preview — printable household entitlement receipt. |
| `/distribution/history` | Distribution history — search, status / campaign / officer filters and pagination. |
| `/distribution/reports` | Distribution reports — outcomes by status, campaign, package and officer, monthly completions, review queue and cancellations. |

Every household holds one **unique entitlement per campaign** keyed by `campaignId:beneficiaryId`
(`DistributionEntitlement`). The entitlement blocks prohibited duplicate distributions in the same
campaign: `AVAILABLE → RESERVED` on confirmation (or pending save), `RESERVED → CONSUMED` on
completed handover, and back to `AVAILABLE` when a record is cancelled with a reason.

Distribution records move through `PENDING → CONFIRMED → COMPLETED`, with `CANCELLED` and
`REQUIRES_REVIEW` as exception states. Before a distribution is recorded the service verifies that
the campaign is active, the beneficiary belongs to it, is verified and assessed eligible, has no
prohibited previous distribution, the selected relief package is enabled and available, inventory
is sufficient (never negative), and the field officer is assigned and authorised. Confirming
reserves stock (`STOCK_RESERVED`), completing deducts reserved stock (`STOCK_DISTRIBUTED`), and
cancelling releases it (`STOCK_RELEASED`).

All of this runs inside a simulated **all-or-nothing transaction**
(`DistributionRepository.runTransaction`) across distributions, entitlements, inventory, the stock
ledger and audit records. Digital signatures, OTP, QR verification, biometrics and SMS notices are
**simulated** and labelled as such in the UI and on the receipt. Phase 09 introduced
`DATA_VERSION = 'v9'`; Phase 10 bumped the seed to **`v10`** for fraud rules and alerts.

## Inventory & relief packages (Phase 08)

Phase 08 adds stock management, an immutable stock transaction ledger and configurable relief
packages. Full reference:
[`docs/PHASE_08_INVENTORY_PACKAGES.md`](./docs/PHASE_08_INVENTORY_PACKAGES.md).

| Route | Purpose |
| --- | --- |
| `/inventory` | Inventory overview — stock valuation, available / reserved quantity, low-stock alerts, expiry monitoring, storage locations and recent stock movements. |
| `/inventory/items` | Item listing with search, category / location / status / expiry filters, sorting, pagination, add item, edit item and per-row stock actions. |
| `/inventory/items/[id]` | Item details — stock position, catalogue fields, ledger for the item, relief package usage, other lots and receive / adjust / transfer / reserve / release actions. |
| `/inventory/transactions` | Stock transaction history — filters by type, location and direction, ledger-wide search and value summaries. |
| `/relief-packages` | Relief package listing — availability and value KPIs, search, filters, enable / disable and per-package availability summary. |
| `/relief-packages/new` | Create package — template starter, package details, item quantity builder, live estimated value and availability, campaign associations. |
| `/relief-packages/[id]` | Package details — items, quantities, estimated value, shortage warnings, interactive stock availability check, campaigns and enable / disable. |
| `/relief-packages/[id]/edit` | Edit package — change items, quantities, campaign links and status. |

Inventory categories are **Food, Water, Medicine, Hygiene, Clothing, Shelter, Other**. Every item
records item ID (SKU), name, category, description, unit, quantities on hand / reserved, minimum
stock, storage location, unit cost in BDT, expiry date and status, and derives available
(`on hand − reserved`), usable stock (excludes expired and disabled batches), stock state and
valuation through one pure calculation module (`lib/services/stock-calculations.ts`).

Transaction types are **STOCK_RECEIVED, STOCK_ADJUSTMENT, STOCK_TRANSFER, STOCK_RESERVED,
STOCK_RELEASED and STOCK_DISTRIBUTED**. Every transaction stores its transaction ID, item,
quantity, type, previous and new available quantity, location, reference, responsible user, reason
and timestamp. Negative stock is prevented by `inventoryService`, and every stock-changing
operation runs inside a simulated atomic operation in the mock inventory repository
(`runStockOperation`) so the item rows and the ledger commit or roll back together.

Relief packages bundle multiple inventory items with configurable quantities. Each package
calculates its estimated value (quantity × current unit cost), checks usable stock per item,
reports shortages, shows how many packages can be built, supports campaign associations, and can
be enabled or disabled. The demo seed includes eight interconnected packages (including partially
available and disabled examples). Phase 08 introduced `DATA_VERSION = 'v8'`; Phase 09 bumped the
seed to `v9` for distribution records and entitlements.

## Verification & eligibility (Phase 07)

Phase 07 adds the field verification workflow and persisted eligibility assessments. Full reference:
[`docs/PHASE_07_VERIFICATION_ELIGIBILITY.md`](./docs/PHASE_07_VERIFICATION_ELIGIBILITY.md).

| Route | Purpose |
| --- | --- |
| `/verification` | Verification dashboard — open cases, unassigned, overdue, reports awaiting review, officer workload, upcoming deadlines and recent activity. |
| `/verification/assignments` | Assign or reassign verification cases to field officers and set verification deadlines. |
| `/verification/queue` | Verification queue — field officers see only cases assigned to them. |
| `/verification/[id]` | Verification details — beneficiary / application snapshot, assignment, report, evidence, linked records and timeline. |
| `/verification/[id]/form` | Field verification form — identity, household, address (with demo GPS), disaster damage, income, evidence, officer remarks and outcome. |
| `/eligibility` | Eligibility dashboard — result KPIs, assessment queue with "Run assessment", campaign criteria overview and recent activity. |
| `/eligibility/[id]` | Assessment details — passed / failed criteria, explanation, assessment date, reviewing officer, override history and rules snapshot. |
| `/eligibility/history` | Assessment history — automatic assessments, administrative overrides and suspended results. |

Verification statuses are **PENDING, IN_PROGRESS, VERIFIED, REJECTED, REQUIRES_INVESTIGATION**.
Eligibility results are **PENDING, ELIGIBLE, INELIGIBLE, REQUIRES_REVIEW**. Every campaign can
configure affected-area residence, verified application, household requirements, income ceiling,
required documents, duplicate restrictions and fraud alerts as criteria. Administrators can
override any assessment to a different result with a mandatory reason; override history is kept
on the assessment and in the audit log. Verified reports and eligibility outcomes propagate to the
application, household profile, dashboards, campaign pages and beneficiary portal. Phase 07
introduced `DATA_VERSION = 'v7'`; Phase 08 bumped the seed to `v8` for inventory and packages.

## Beneficiary management & applications (Phase 06)

Phase 06 adds a complete beneficiary registration and relief application system on the same mock
repository layer. Beneficiary profiles now capture father's and mother's names, birth registration
number, photograph, number of children, elderly members, persons with disabilities, housing
condition, detailed address and disaster information (type, damage category, house and livelihood
damage, displacement status and description). The full reference is in
[`docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md`](./docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md).

| Route | Purpose |
| --- | --- |
| `/beneficiaries` | Household registry with search, filters (verification, risk, disaster, division, campaign), sorting, pagination, profile links and CRUD actions. |
| `/beneficiaries/new` | Professional registration form — personal information, household information, address, disaster information and field notes. |
| `/beneficiaries/[id]` | Beneficiary profile summary with tabs: Overview (personal, household, address, disaster, verification record), Applications, Documents and Activity timeline. |
| `/beneficiaries/[id]/edit` | Edit a beneficiary profile with audit logging. |
| `/applications` | Application queue with KPIs, search, status/campaign/disaster/duplicate filters and pagination. |
| `/applications/new` | Six-step application wizard — Personal details → Household details → Address → Disaster impact → Supporting documents → Review & submission. |
| `/applications/[id]` | Application details with lifecycle tracker, snapshot, campaign, eligibility checks, documents, duplicate-check review, activity timeline and workflow decisions. |
| `/applications/[id]/edit` | Continue or submit a draft application. |
| `/documents` | Document management with previews, metadata, verification, attachment and removal. |

Application statuses follow **Draft → Submitted → Under review → Pending verification → Verified →
Eligible**, ending in **Ineligible** or **Rejected** with a written reason. Submitted records are
locked for editing. Eligible is the approval outcome consumed by distribution, dashboards,
campaign metrics and the beneficiary portal (previously `APPROVED`). Duplicate detection is
simulated from exact NID, exact birth registration number, matching mobile number, similar full
name, similar household record and existing applications in the same campaign. Matches display
their reasons, risk classification and review status; **an applicant is never rejected
automatically** — authorised reviewers clear or confirm each match manually, and duplicate flags
never change application status on their own. Phase 06 introduced `DATA_VERSION = 'v6'`; Phase 07
bumped the seed to `v7` and Phase 08 bumped it to `v8`.

## Campaign management (Phase 05)

The campaign module covers the full lifecycle from planning to cancellation or completion.
Every page reads and writes through `campaignService` and the repository layer, so status
changes, staffing, eligibility rules and budget tracking immediately update related views,
audit records and notifications. The full reference lives in
[`docs/PHASE_05_CAMPAIGNS.md`](./docs/PHASE_05_CAMPAIGNS.md).

| Route | Purpose |
| --- | --- |
| `/campaigns` | Portfolio overview: KPIs, status chart, disaster mix, budget tracking, active campaigns and recent activity. |
| `/campaigns/list` | Campaign listing with search, filters (status, disaster type, category, priority, division), sorting and pagination. |
| `/campaigns/new` | Create campaign page — initial plan, budget, geographical selection, staffing and eligibility rules. |
| `/campaigns/[id]` | Campaign details with Overview, Locations, Officers, Beneficiaries, Applications, Eligibility, Distribution, Inventory and Activity tabs. |
| `/campaigns/[id]/edit` | Edit campaign page (locked for completed / cancelled campaigns). |
| `/campaigns/[id]/beneficiaries` | Campaign beneficiaries page with verification, application and eligibility status. |
| `/campaigns/[id]/officers` | Campaign officers page with coordinator, assigned field officers and assignment management. |
| `/campaigns/[id]/analytics` | Campaign analytics page with coverage, eligibility, budget and distribution charts. |

Campaign statuses are **Draft → Active → Paused → Completed** plus authorised **Cancellation**.
Status changes enforce the transition policy in `lib/constants/campaigns.ts`, require
confirmation dialogs, write `STATUS_CHANGE` audit records and notify the campaign team.
Completed and cancelled campaigns are locked to preserve historical records and cannot
receive new distributions (`campaignService.assertCampaignAcceptsDistributions`). The demo
seed is refreshed under `DATA_VERSION = 'v8'` (Phase 07 bumped the seed for verification cases
and eligibility assessments; Phase 08 added inventory transactions and relief packages).

## Role-based dashboards (Phase 04)

Every KPI, chart series, list and progress step is computed from repository reads through
the service layer — no dashboard statistic is hardcoded. The full breakdown lives in
[`docs/PHASE_04_DASHBOARDS.md`](./docs/PHASE_04_DASHBOARDS.md).

| Role | Route | Dashboard |
| --- | --- | --- |
| Administrator | `/dashboard` | 12 KPI cards (total/active campaigns, registered/verified/eligible beneficiaries, pending applications, distributed packages, distribution value in BDT, inventory value, open fraud alerts, critical alerts, pending complaints) · 6 charts (monthly distributions, registration trends, campaign status, geographical distribution, inventory consumption, fraud trends) · recent distributions, pending approvals, critical alerts, campaign performance table, inventory overview, recent activity and quick actions. |
| Field Officer | `/dashboard` | 6 KPI cards (assigned campaigns, assigned beneficiaries, pending/completed verification, eligible beneficiaries, pending distributions) · My assignments cards · upcoming verification visits and relief deliveries · recent completed verification records · recent distribution activities. Scoped to assigned campaigns and households. |
| Beneficiary | `/portal` | 8 status cards · interactive application progress timeline (submitted → verification → decision → package approved → scheduled → delivered) · eligibility checks (Tk 10,000 income ceiling) · approved relief package · verification status · filterable distribution history · notices with mark-read · applications and complaint status. |

Both staff dashboards share a filter bar:

- **Campaign filter** narrows every widget (field officers only see their assigned campaigns).
- **Date range** with Last 30/90 days, Last 6/12 months, this/last month, 7 days, today
  and custom dates scopes deliveries, distribution value, completed verifications,
  recent records, activity and trend charts. Snapshot totals stay current.

Shared additions: `SectionPanel` / `SectionPanelLink`
(`components/shared/section-panel.tsx`), Recharts chart components under
`components/dashboard/charts/`, and new **Last 6 months / Last 12 months** presets in
`DateRangePicker`. Phase 04 refreshed the connected seed (deliveries spread across campaign
windows, fraud alerts across months, open verification visits scheduled upcoming); Phase 05
bumps `DATA_VERSION` to `v5` for the extended campaign model.

## Navigation & roles

Navigation is generated from one role-aware registry (`lib/constants/navigation.ts`) used by the
sidebar, breadcrumbs, global search, route guards and placeholder pages:

| Group | Modules |
| --- | --- |
| Overview | Dashboard |
| Operations | Campaigns, Beneficiaries, Applications, Documents, Verification, Eligibility, Distribution |
| Resources | Inventory, Relief Packages |
| Monitoring | Fraud Monitoring, Complaints, Reports |
| Administration | Field Officers, Users, Audit Logs, Settings |
| My household (beneficiary only) | My support |

- **Administrator** sees every group. **Field Officer** sees Dashboard, Campaigns, Beneficiaries,
  Applications, Documents, Verification, Distribution and Reports — campaigns, households and
  reports are scoped to their assignment in the service layer. **Beneficiary** sees only My support
  (`/portal`); `/profile` is available from the account menu to every role.
- Modules marked `planned` in the registry render a shared "coming in a later phase" page so the
  shell is fully navigable without shipping unfinished workflows.
- Access is enforced in three places from the same permission matrix:
  `lib/constants/permissions.ts` → navigation visibility, route guard (`AuthGate` +
  `authorizeRoute`) and service methods (`requirePermission` / `requireSelf` in
  `lib/services/authorization.ts`).

## Application shell

- Persistent **DEMO MODE** strip above the topbar on every workspace page.
- Responsive navy sidebar with grouped navigation and a collapsible desktop icon rail
  (persisted in the `reliefcare.sidebar` cookie so SSR renders the right width).
- Mobile navigation drawer (Base UI Sheet).
- Sticky top header with breadcrumbs, global search, theme switcher, notifications dropdown and
  user profile menu.
- **Global search** (`⌘K` / `Ctrl K`): instantly jumps to workspace pages and, from 2 characters,
  searches campaigns and beneficiary households through the service layer (scoped by role). Record
  results deep-link to `/campaigns/list?q=…` or `/beneficiaries?q=…`, which pre-fill the list search.
  Keyboard navigation (`↑` `↓` `Home` `End` `↵`) with combobox/listbox semantics and IME-safe Enter
  handling.
- Theme switcher: light, dark or system, powered by `next-themes` and the `.dark` token set.
- Main content container with skip link, max-width and responsive padding.

## Shared design system

Tokens live in `app/globals.css`. Components live in `components/shared/` and are showcased live at
**Account menu → Design system** (`/design-system`, Administrator only):

| Component | Purpose |
| --- | --- |
| `PageHeader` | Page title, description, icon, meta badges and actions |
| `StatCard` | KPI tile with icon tone, hint, optional trend and deep link |
| `DataTable` | Generic column-driven table with server-side sort, loading / error / empty states and footer slot |
| `SearchInput` | Debounced-search input with clear button |
| `FilterPopover` | Multi-field filter popover with active-count badge, chips and clear-all |
| `StatusBadge` | Semantic status pill with colour dot |
| `DemoModePill` / `DemoModeBar` | Persistent demo mode indicator for login, shell and notices |
| `EmptyState` / `ErrorState` / `LoadingSkeleton` | Consistent feedback and loading states (page, table, cards, list, form, detail) |
| `ConfirmDialog` | Destructive confirmation with loading state |
| `FormDialog` | Scrollable create/edit dialog with submit footer |
| `DetailDrawer` | Right-hand record drawer with badges, sticky footer and accessible description |
| `DateRangePicker` | Presets (incl. Last 6/12 months) + custom start/end date range filter |
| `SectionPanel` | Bordered section card with title, description, action link and anchor offset |
| `Pagination` | Page window, rows-per-page and result summary |
| `FileUpload` | Drag-and-drop uploads with type, size and count validation |
| `ActivityTimeline` | Audit / milestone feed with tone-coded icons |

Feature modules in `components/campaigns`, `components/beneficiaries`, `components/activity`,
`components/dashboard`, `components/portal`, `components/profile` and `components/auth` compose these
components rather than re-implementing them.

## Routing

```
app/
  layout.tsx                  Fonts, metadata/viewport, ThemeProvider + app providers
  page.tsx                    Role-based entry redirect
  login/                      Sign-in screen (demo account selector + credentials)
  (app)/                      Authenticated workspace (AuthGate + AppShell + DemoModeBar)
    layout.tsx                Reads the sidebar cookie, renders the shell
    dashboard/                Administrator or Field Officer dashboard (selected by role)
    campaigns/                Campaign overview, listing, create/edit, details tabs, beneficiaries,
                              officers and analytics pages (field officers scoped to assignments)
    beneficiaries/            Household registry (search, filters, CRUD, verification; scoped)
    audit-logs/               Audit trail (DataTable + filters); /activity redirects here
    complaints/               Complaint dashboard, complaint list and complaint details
    notifications/            Notification center (categories, history, preferences, simulated channels)
    portal/                   Beneficiary dashboard (status, timeline, package, deliveries, notices, complaints)
    profile/                  My profile: account, demo session, role scope, permissions, account switcher
    access-denied/            Access denied experience with required permission and switch role
    design-system/            Live component catalogue (Administrator)
    [module]/                 Planned-module placeholder generated from the navigation registry
  globals.css                 Design tokens (light + dark)
```

## Architecture

```
components/
  ui/                         shadcn/ui primitives (incl. popover wrapper)
  layout/                     AppShell, sidebar, topbar, breadcrumbs, global search,
                              notifications, user menu, theme switcher, brand
  shared/                     Reusable design-system components (incl. demo mode indicator)
  auth/                       AuthProvider, AuthGate, login view, access denied view,
                              demo account switcher
  profile/                    User profile view
  dashboard/                  Role dispatcher, admin + field officer dashboards, filter bar,
                              charts/, admin/ and field-officer/ panels
  campaigns/ beneficiaries/ activity/ portal/ design-system/   Feature modules
                              (portal/ holds the beneficiary dashboard and its panels)
hooks/                        useServiceQuery (SWR wrapper), useDebouncedValue
lib/
  types/                      Entity + DTO + query types (PostgreSQL-ready shapes)
  constants/                  app config, demo accounts, navigation registry, BD locations, labels, permissions
  validations/                Zod schemas shared by forms and services
  repositories/               Repository contracts + localStorage mock adapter
  services/                   Business logic + authorization + audit (async API)
  utils/                      Formatting (BDT, dates, NID mask), ids
docs/
  DEMO_AUTHENTICATION.md      Demo auth architecture, role matrix, production replacement checklist
  PHASE_05_CAMPAIGNS.md       Campaign lifecycle, eligibility rules, budget tracking, pages and verification
  PHASE_04_DASHBOARDS.md      Dashboard metrics, eligibility rule, filter semantics, seed spread
```

### Data flow rules

1. **UI → service → repository → storage.** Components never import seed data or touch
   `localStorage` for app data (the sidebar collapse preference is a cookie).
2. Services are the policy layer: role permissions (via `lib/services/authorization.ts`),
   assignment scoping, validation/business rules, audit entries and beneficiary notifications.
3. **Swapping the backend later:** implement `lib/repositories/interfaces.ts` with Prisma adapters,
   change the single assignment in `lib/repositories/index.ts`, and replace `authService` +
   client-side permission checks with server sessions and server-side authorization.

### Adding a module

1. Add the item to `NAV_GROUPS` in `lib/constants/navigation.ts` with its icon and permission.
2. Add the permission to `ROLE_PERMISSIONS` and `ROUTE_PERMISSIONS` in
   `lib/constants/permissions.ts`, and add a label to `PERMISSION_LABELS`.
3. Create `app/(app)/<route>/page.tsx` and build the view from `components/shared/*`. Call
   `requirePermission` (and any assignment scoping) in its service methods.
   Sidebar, breadcrumbs, global search and route guards pick it up automatically.

## Scripts

```bash
pnpm dev                 # start the development server (http://localhost:3000)
pnpm build               # production build (TypeScript errors fail the build)
pnpm start               # serve the production build
pnpm exec tsc --noEmit   # type-check the whole project
```

## Design direction

- **Brand:** ReliefCare — emerald primary (`--primary`), navy sidebar/secondary (`--navy`,
  `--sidebar`), soft neutral gray canvas (`--background`), white cards with subtle borders.
- **Typography:** **Public Sans** for interface and body, **Geist Mono** for codes, identifiers and
  NIDs (raw BDT uses Bangladeshi lakh/crore grouping: `Tk 1,25,000`).
- **Themes:** light, dark and system; all components read semantic tokens only.
- **Demo mode:** amber strip/pill (`--warning`) stays visible whenever the user is in the simulated
  demonstration environment.
"# RDFS" 
