# Role-Based Dashboards (Phase 04)

Phase 04 turns the single preview dashboard into three distinct, repository-driven
dashboards. Every number, chart series, list and progress step is computed from the
mock repositories through the service layer — no dashboard statistic is hardcoded in
a component.

> **Demo stage.** Authentication, sessions, scoping and data storage remain a
> browser-local demonstration (`rdfps:v3:*`). See
> [`DEMO_AUTHENTICATION.md`](./DEMO_AUTHENTICATION.md).

## The three dashboards

| Role | Route | Service method | Purpose |
| --- | --- | --- | --- |
| Administrator (`ADMIN`) | `/dashboard` | `dashboardService.getAdminDashboard(actor, query)` | Programme-wide command view of campaigns, households, distribution, inventory and oversight. |
| Field Officer (`FIELD_OFFICER`) | `/dashboard` | `dashboardService.getFieldOfficerDashboard(actor, query)` | Assignment-scoped view of campaigns, verification workload, upcoming visits/deliveries and recent field records. |
| Beneficiary (`BENEFICIARY`) | `/portal` | `portalService.getData(actor)` | Personal household view of application progress, verification, eligibility, approved package, deliveries, complaints and notices. |

`components/dashboard/dashboard-view.tsx` selects the administrator or field officer
dashboard by the signed-in role. Beneficiaries continue to land on `/portal` and are
still blocked from `/dashboard` by the route guard.

## Administrator dashboard

### Indicators (all link to the relevant module)

Total campaigns · Active campaigns · Registered beneficiaries · Pending applications ·
Verified beneficiaries · Eligible beneficiaries · Distributed relief packages ·
Distribution value (BDT) · Inventory value on hand (inventory overview) · Open fraud
alerts · Critical alerts · Pending complaints.

### Visualisations

1. **Monthly distribution trends** — packages delivered (bars) and distributions
   scheduled (line) per month.
2. **Campaign status distribution** — donut by lifecycle status with counts and share.
3. **Beneficiary registration trends** — households registered and verified per month.
4. **Geographical distribution** — registered households by division.
5. **Inventory consumption** — value of delivered items by inventory category.
6. **Fraud alert trends** — alerts detected per month with critical alerts overlaid.

### Operational panels

- **Recent distributions** — delivered records first (newest first), then upcoming
  deliveries (soonest first), with campaign, package, officer and status.
- **Pending approvals** — applications submitted or under review (current queue).
- **Critical alerts** — critical fraud alerts still open or under investigation.
- **Campaign performance table** — approved households vs target (cumulative) plus
  packages delivered, households reached, budget used and open alerts for the
  selected reporting period.
- **Inventory overview** — stock value on hand by category, on-hand units and
  reorder-level warnings.
- **Recent activity** — audit trail entries in scope.
- **Quick actions** — create campaign, register beneficiary, review applications,
  track distributions, triage fraud alerts, open reports.

## Field officer dashboard

### Indicators

Assigned campaigns · Assigned beneficiaries · Pending verification · Completed
verification · Eligible beneficiaries · Pending distributions (with delivered value
in the reporting period).

### Panels

- **My assignments** — one card per assigned campaign with status and priority,
  location, dates, approved-vs-target progress, eligible households, pending visits,
  delivered households, scheduled deliveries and a link to campaigns.
- **Upcoming activities** — soonest scheduled/in-progress verification visits and
  planned/in-transit relief deliveries (up to five of each, merged by date).
- **Recent verification records** — completed visits with method, score, findings and
  application code.
- **Recent distribution activities** — latest delivered packages followed by upcoming
  deliveries.

Every query is scoped in the service layer to campaigns where the officer is the coordinator or
an assigned field officer (Phase 05 replaced `managerId` with `coordinatorId` +
`assignedOfficerIds`),
households linked to those campaigns (or verified by the officer) and the related
applications, verifications, distributions and fraud alerts. Selecting a campaign
filter narrows the whole dashboard to that assignment and is rejected by the service if
the campaign is not assigned to the officer.

## Beneficiary dashboard (`/portal`)

### Status cards (8)

Application status · Verification status · Eligibility status · Approved relief
package · Distribution history · Unread notifications · Complaint status · Household
record (links to `/profile`). In-page cards link to their section anchors.

### Sections

- **Application progress timeline** — six stages derived from the application,
  verification, decision and distribution records: submitted → household verification →
  eligibility decision → package approved → distribution scheduled → relief delivered.
  Each step is `complete`, `current`, `upcoming` or `blocked` with timestamps and
  descriptions. Multiple applications get an accessible application selector.
- **Eligibility status** — status summary and the four eligibility checks with income
  ceiling.
- **Approved relief package** — items from the latest approved application's campaign
  with quantity, unit, value, delivered/scheduled date, status per item and package
  total value.
- **Verification status** — latest method, score, scheduled/completed dates, findings
  and verification history.
- **Distribution history** — client-side filter for All / Delivered / Upcoming.
- **Notices** — mark one notice as read or mark all read; mutations go through
  `portalService` and the summary cards refresh.
- **My applications** and **Complaint status** lists.

## Eligibility rule

`lib/services/eligibility.service.ts` is the single rule source shared by the
dashboards and the portal.

A household is **eligible** when all four checks pass:

1. Household record is `VERIFIED`.
2. Declared monthly income is at or below **Tk 10,000** (`ELIGIBILITY_INCOME_CEILING_BDT`).
3. At least one linked application is `APPROVED`.
4. No `HIGH`/`CRITICAL` fraud alert is `OPEN` or `UNDER_INVESTIGATION`.

Status derivation:

- `NOT_ELIGIBLE` — suspended/rejected household, income above ceiling, a blocking fraud
  alert, or only rejected applications.
- `PENDING` — verified household awaiting an approved application, or household still
  awaiting verification.
- `ELIGIBLE` — all checks pass.

## Filter semantics

Both staff dashboards use the shared `DashboardFilterBar` (campaign select, date range
picker, clear, period label and refresh). `DashboardQuery` carries `campaignId`, `from`
and `to`; the date picker accepts `yyyy-MM-dd` values and adds **Last 6 months** and
**Last 12 months** presets alongside the existing windows.

- **Campaign filter** — narrows every widget on the dashboard. Administrators can pick
  any campaign; field officers only see their assigned campaigns.
- **Date range** — scopes event-based widgets: deliveries and distribution value,
  deliveries/spend in campaign performance, completed verifications, recent
  verification/distribution records, recent distributions, recent activity, inventory
  consumption and all trend charts (monthly buckets, capped at 12 months; unbounded
  ranges default to the last six months).
- **Snapshot totals** — total/active campaigns, registered/verified/eligible
  beneficiaries, pending applications, open/critical fraud alerts, pending complaints,
  inventory overview, pending verification/distributions, assignments and upcoming
  activities remain current-position metrics.

`DashboardFilterState` returned with each payload includes the resolved period label,
campaign label and whether any filter is active.

## Connected seed data

`lib/repositories/mock/seed.ts` was tuned so the dashboards show connected, realistic
activity across time and the demo accounts have meaningful states:

- Deliveries are spread across each campaign's start-to-end window (clamped to not
  exceed today) instead of clustering in the last eight weeks, so monthly distribution
  and inventory-consumption trends have history.
- Fraud alert detection dates are spread from recent days back to ~150 days, and
  resolved alerts are always detected early enough that their resolution is in the past.
- Open verification visits (`SCHEDULED` / `IN_PROGRESS`) are scheduled in the current
  and coming days so field officers see upcoming visits rather than stale past dates.
- Upcoming relief deliveries are scheduled 1–18 days ahead.

`DATA_VERSION` was bumped to **`v3`** for Phase 04 (`lib/constants/app.ts`), so old
`rdfps:v2:*` demo data was ignored. **Phase 05 later bumped it to `v5`** for the extended
campaign model; current sessions and collections live under `rdfps:v5:*`.

## Components

```
components/dashboard/
  dashboard-view.tsx                      Role dispatcher
  dashboard-filter-bar.tsx                Campaign + date filters, period label, refresh
  admin-dashboard-view.tsx                Administrator dashboard composition
  admin/admin-kpi-grid.tsx                12 KPI cards
  admin/campaign-performance-table.tsx    Campaign performance table
  admin/inventory-overview-panel.tsx      Inventory overview
  admin/critical-alerts-panel.tsx         Critical alerts
  admin/pending-approvals-panel.tsx       Pending approvals
  admin/recent-distributions-panel.tsx    Recent distributions
  admin/recent-activity-panel.tsx         Audit timeline
  admin/quick-actions.tsx                 Quick action links
  field-officer-dashboard-view.tsx        Field officer dashboard composition
  field-officer/assignment-card.tsx       Assigned campaign card
  field-officer/upcoming-activities-panel.tsx
  field-officer/verification-records-panel.tsx
  field-officer/distribution-activities-panel.tsx
  charts/monthly-distribution-chart.tsx
  charts/registration-trend-chart.tsx
  charts/campaign-status-chart.tsx
  charts/geographic-distribution-chart.tsx
  charts/inventory-consumption-chart.tsx
  charts/fraud-trend-chart.tsx
  charts/chart-theme.ts / chart-empty.tsx

components/portal/
  portal-view.tsx                         Beneficiary dashboard
  beneficiary-status-cards.tsx            8 status cards
  application-progress-timeline.tsx       6-stage timeline with application selector
  eligibility-panel.tsx                   Eligibility criteria
  approved-package-panel.tsx              Approved relief package
  verification-panel.tsx                  Verification outcome + history
  distribution-history-panel.tsx          Filterable delivery history
  portal-notices-panel.tsx                Notices with mark-read mutations
  applications-panel.tsx
  complaints-panel.tsx
```

Shared additions: `components/shared/section-panel.tsx` (`SectionPanel`,
`SectionPanelLink` with anchor offset). Charts render with animation disabled, expose
screen-reader summaries (`sr-only`), read only semantic chart/status tokens and adapt
to light and dark themes.

## Accessibility & theming fixes

- Warning-tinted icon wells and badges (`StatusBadge`, `StatCard`,
  `ActivityTimeline`, `ModulePlaceholder`, quick actions, inventory overview and the
  portal banner) previously kept dark `--warning-foreground` text on translucent amber
  in dark mode. They now add `dark:text-warning` so warning text stays readable in both
  themes.
- Dashboard filter controls, quick action links, chart summaries, status-card deep
  links, application tabs, distribution filter chips and notices all have accessible
  names, pressed/selected states and focus rings.

## Verification (Phase 04)

- `pnpm exec tsc --noEmit` — no type errors.
- Browser checks (`pnpm dev`, fresh `rdfps:v3` seed):
  - Administrator dashboard at 966×636 dark, 1280×800 dark and 390×844 mobile: all 12
    KPI cards populated and linked, six charts rendered, panels and performance table
    populated, campaign filter, date filter (Last 30 days) and Clear verified, no
    console/page errors, no horizontal overflow on mobile.
  - Field officer dashboard: 3 assigned campaigns and scoped data, campaign filter and
    date range verified, upcoming activities include visits and deliveries, completed
    verification records show scores/findings, distribution activities ordered
    delivered-first; no "unknown campaign" records; no console errors.
  - Beneficiary dashboard at `/portal`: status cards, timeline, eligibility, package,
    verification and delivery history populated; distribution filter switches to the
    empty state; marking a notice read updates the unread count from 1 to 0; no
    overflow at 390×844.
  - Light and dark themes inspected; warning contrast verified in dark mode.
