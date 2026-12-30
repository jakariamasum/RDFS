# Phase 12 — Reporting and Analytics

_ReliefCare — Reporting & Analytics center built on the existing mock repositories._

Phase 12 adds `/reports`: a role-aware reporting center with ten report categories, ten repository-backed dashboard metrics, global scope filters, a report-level status/category filter, Recharts visualisations (line, area, pie, bar and administrative geographic summaries), and report tables with search, sorting, pagination, column visibility, row date filters, CSV export, PDF export and a printable report layout.

**No statistic on this page is hardcoded.** Every metric, chart point, summary tile and table row is calculated at request time from the existing mock repositories (`campaigns`, `beneficiaries`, `applications`, `verificationCases`, `eligibilityAssessments`, `distributions`, `inventory`, `inventoryTransactions`, `fraudAlerts`, `complaints`, `users`). `DATA_VERSION` remains **`v11`** — Phase 12 adds no new collections and reuses the existing seed.

## Route

| Route | Purpose |
| --- | --- |
| `/reports` | Reporting & Analytics center: filter bar, key metrics, five visualisations, geographic summary, ten report category tabs and the active report table with exports. |

Navigation: `Reports` moves from `planned` to `ready` in `lib/constants/navigation.ts` (`reports.view`). The `[module]` placeholder route no longer generates a page for `reports`.

## Report categories

| # | Category | Report id | Extra permission | Table grain | Status / Category filters | Row date |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Campaign Performance | `campaign-performance` | `campaigns.view` | One row per campaign | Campaign status / Campaign category | Start date |
| 2 | Beneficiary Registration | `beneficiary-registration` | `beneficiaries.view` | One row per household | Verification status / Disaster type | Registration date |
| 3 | Application Status | `application-status` | `applications.view` | One row per application | Application status / Disaster type | Submission date |
| 4 | Verification Performance | `verification-performance` | `verification.view` | One row per verification case | Case status / Priority | Last case activity |
| 5 | Eligibility Statistics | `eligibility-statistics` | `eligibility.view` | One row per assessment | Eligibility result / Disaster type | Assessment date |
| 6 | Relief Distribution | `relief-distribution` | `distribution.view` | One row per distribution | Distribution status / Campaign category | Distribution or completion date |
| 7 | Inventory Consumption | `inventory-consumption` | `inventory.view` | One row per inventory item | Stock status / Item category | Last updated |
| 8 | Field Officer Performance | `field-officer-performance` | `fieldOfficers.view` | One row per field officer | Account status / Primary division | Last recorded activity |
| 9 | Fraud Monitoring | `fraud-monitoring` | `fraud.view` | One row per fraud alert | Alert status / Fraud category | Detection date |
| 10 | Complaint Management | `complaint-management` | `complaints.view` | One row per complaint | Complaint status / Complaint category | Submission date |

Each category returns a summary strip (5–6 computed headline figures) above its table. All ten categories are listed for administrators; roles only receive categories whose permissions they hold.

## Dashboard metrics

| Metric | Definition (computed from scoped records) | Permission |
| --- | --- | --- |
| Total beneficiaries | Households registered in scope; date range restricts to `registeredAt` in period | `beneficiaries.view` |
| Total households assisted | Distinct `beneficiaryId` across `COMPLETED` distributions in scope | `distribution.view` |
| Total relief packages distributed | Sum of `packageCount` across `COMPLETED` distributions in scope | `distribution.view` |
| Total distribution value (BDT) | Sum of `estimatedValueBdt` across `COMPLETED` distributions in scope | `distribution.view` |
| Active campaigns | Campaigns in scope with status `ACTIVE` that overlap the selected period | `campaigns.view` |
| Pending applications | Applications in scope in a pending workflow status (`isApplicationPending`) | `applications.view` |
| Verification completion rate | `VERIFIED` cases ÷ all cases in scope × 100 (rounded to 1 decimal) | `verification.view` |
| Inventory utilization | Distributed ledger quantity (`STOCK_DISTRIBUTED`, `OUT`) ÷ (distributed + current on-hand) × 100 | `inventory.view` |
| Fraud alert resolution rate | `RESOLVED` alerts ÷ all alerts in scope × 100 | `fraud.view` |
| Complaint resolution rate | `RESOLVED` complaints ÷ all complaints in scope × 100 | `complaints.view` |

When the actor lacks the metric's permission, the card renders **Restricted** with a hint and the service returns `value: null` + `restricted: true` — the underlying number never leaves the service for that role.

## Filters

**Scope filters** apply to every metric, chart, summary and report table:

- **Date range** — presets / custom range (`DateRangePicker`). Applies to each record's primary date: beneficiary `registeredAt`, application `submittedAt`, verification `report.submittedAt ?? updatedAt`, eligibility `assessedAt`, distribution `completedAt ?? cancelledAt ?? distributionDate`, alert `detectedAt`, complaint `submittedAt`, inventory transaction `createdAt`; campaigns overlap the period by `startDate`–`endDate`.
- **Campaign** — one campaign in scope.
- **Division → District → Upazila → Union** — cascading administrative location filters; child selects enable as parents are chosen and reset when a parent changes. Location options come from the actor's visible location universe, cascaded into child lists.
- **Field officer** — narrows campaigns to the officer's assignments and distributions/cases to that officer.

**Report filters** apply to the active report only (the filter labels change with the active report):

- **Status** — statuses present in the active report's rows (e.g. Complaint status, Stock status, Account status).
- **Category** — categories present in the active report's rows (e.g. Fraud category, Campaign category, Primary division).

Active filters are shown as removable chips. Changing a scope filter clears status/category so no stale report filter survives a narrower scope. Switching report categories also resets status/category.

## Visualisations (Recharts)

| Visual | Component | Data |
| --- | --- | --- |
| Line chart | `components/reports/charts/activity-trend-chart.tsx` | Monthly registrations, applications and completed distributions (up to 12 monthly buckets in the period). |
| Area chart | `distribution-value-chart.tsx` | Monthly estimated value of completed handovers (BDT). |
| Pie chart | `distribution-status-pie-chart.tsx` | Distribution records in scope grouped by workflow status, with count + share legend and total. |
| Bar chart | `division-bar-chart.tsx` | Households assisted by administrative division (horizontal bars) plus total value. |
| Geographic summary | `geographic-summary-table.tsx` | Division + district breakdown of registered households, verified households, households assisted, completed distributions and distribution value, with division row grouping and an all-division total row. |

Charts use the shared `components/dashboard/charts/chart-theme.ts` tokens (`--chart-1`…`--chart-5`), `ChartEmpty` fallbacks and `sr-only` textual summaries.

## Report table

Every category's table provides:

- **Search** — debounced (200 ms) across all formatted cell values.
- **Sorting** — click any column header to sort ascending → descending → default; numeric/currency/percent sort numerically, dates chronologically; null values always sort last; `aria-sort` and an updated screen-reader caption.
- **Pagination** — 10 / 20 / 50 rows per page via the shared `Pagination` component.
- **Column visibility** — a `Columns n/m` menu with checkbox items (at least one column stays visible) and **Reset columns**. Defaults are per report.
- **Row date filters** — a table-level `DateRangePicker` applied to the row's primary date (`report.dateLabel`), independent of the global scope date range, plus **Clear table filters**.
- **Export actions** — Export CSV, Export PDF and Print; all disabled when the filtered result set is empty.

### Exports

All export actions are client-side and use the table's **current filtered, searched, date-filtered and sorted rows** (all pages, not only the visible page) restricted to the **visible columns**.

- **CSV** — `lib/utils/report-export.ts` (`buildReportCsv`, `downloadReportCsv`). UTF-8 BOM, RFC-style quoting, numeric values ungrouped for spreadsheets, ISO dates (`yyyy-MM-dd`), status/category labels, and formula-injection neutralisation for free-text cells. Filename `reliefcare-{reportId}-{yyyyMMdd-HHmm}.csv`.
- **PDF** — `downloadReportPdf` dynamically imports `jspdf` (4.2.1) and `jspdf-autotable` (5.0.9) so they are not part of the initial page bundle. Generates an A4 landscape report with title, description, period, scope, row count, applied filters, summary tiles table, the full report table (right-aligned numeric columns, repeating header, page footers) and saves `reliefcare-{reportId}-{yyyyMMdd-HHmm}.pdf`.
- **Printable layout** — `ReportTable` renders a hidden `.report-print-sheet` that becomes visible under `@media print` (`app/globals.css`): title block, generated/period/scope/row-count metadata, applied filters and sort, summary tiles, full filtered table with repeating `<thead>` and a footer. The app sidebar, topbar, skip link and interactive report UI carry `print:hidden`; `AppShell` removes padding for print. The print sheet overrides design tokens to a fixed light palette (`color-scheme: light`, white background, dark text) so printing from a dark-mode session stays legible.

Exports include the active global filters plus table-level filters (search, row date, sort) in their metadata.

## Role-based data visibility

- `reports.view` is granted to **Administrator** and now to **Field Officer** (scoped access); **Beneficiary** does not hold it, so `/reports` lands on `/access-denied` (verified: "View reports" required).
- `reportingService.getCenter` calls `requirePermission(actor, 'reports.view', …)` before loading data.
- Accessible report categories are filtered by each category's extra permission (`field-officers`, `inventory`, `fraud`, `complaints`, and `eligibility` reports stay administrator-only).
- **Field officer** requests are restricted in the service layer to campaigns where they are coordinator or assigned officer (`isOfficerAssignedToCampaign`), beneficiaries linked to those campaigns or verified by them, their own verification cases, and distributions in those campaigns. Selecting another officer raises `PermissionError`; the officer filter only lists the officer themselves. Report categories are limited to Campaign Performance, Beneficiary Registration, Application Status, Verification Performance and Relief Distribution; inventory, fraud and complaint metrics render **Restricted**.
- Administrator data can additionally be narrowed with the campaign, location and officer filters; requesting a campaign outside scope raises `PermissionError`.
- Every repository read goes through the service; the UI never reads repositories directly.

## Data layer

- `lib/types/index.ts` — Phase 12 reporting types: `REPORT_CATEGORY_IDS`, `ReportCategoryId`, `ReportColumn`, `ReportRow`, `ReportOption`, `ReportSummaryItem`, `ReportCategoryOption`, `ReportCategoryView`, `REPORT_METRIC_KEYS`, `ReportingMetric`, `ReportingTrendPoint`, `ReportingStatusSlice`, `ReportingDivisionPoint`, `ReportingGeographicRow`, `ReportingFilterOptions`, `ReportingActiveFilter`, `ReportingQuery`, `ReportingCenterData`.
- `lib/constants/reports.ts` — `REPORT_CATEGORY_CATALOG` (id, label, description, Lucide icon, required permission) and `getReportCatalogEntry`.
- `lib/services/reporting.service.ts` — `reportingService.getCenter(actor, query)`:
  - loads all repositories in parallel;
  - resolves date bounds, location filter, officer/campaign scope and actor campaign scope;
  - computes scoped datasets (beneficiaries, applications, verification cases, assessments, distributions, completed distributions, alerts, complaints, inventory transactions, campaigns for report/charting);
  - computes the ten metrics with per-metric permission gating;
  - builds monthly trend, distribution status slices, division points and division/district geographic rows;
  - builds the active report (columns, rows, status/category options, summary computed from the filtered rows);
  - builds cascading filter options, active filter chips and period/scope labels.
  - Report builders: campaign, beneficiary, application, verification, eligibility, distribution, inventory, field officer, fraud, complaint.
- `lib/services/index.ts` — exports `reportingService`.
- `lib/constants/permissions.ts` — adds `reports.view` to `FIELD_OFFICER_PERMISSIONS`; updates the field-officer description.
- `lib/utils/report-export.ts` — display formatting, CSV builder/download, PDF generation.
- `package.json` — adds `jspdf` and `jspdf-autotable`.

### Calculation notes

- Percentages are rounded to one decimal (`percentOf`).
- Beneficiary/application/assessment/verification/alerts/complaints location filtering uses each record's own administrative location (application address, beneficiary location, distribution location, campaign location fallback for alerts/complaints).
- For distributions, location uses the distribution's captured `location`; completed metrics use `status === 'COMPLETED'` with a non-null `completedAt`.
- Inventory rows are global (not campaign-scoped); the selected date range restricts the stock ledger (`STOCK_DISTRIBUTED`/`OUT`), and "Distributed in scope" sums completed distribution lines in the current campaign/location/date scope. Inventory utilisation per row and globally is `issued ÷ (issued + on-hand)`.
- Field officer performance groups the already-scoped distributions, verification cases, alerts and complaints by officer; "Households served" is distinct per officer (so the sum across officers can exceed the global distinct count when a household is served by two officers).
- The campaign budget-utilisation summary uses total completed distribution value ÷ total campaign budget in the report rows; it is naturally low because campaign budgets cover activity beyond delivered package value.

## Components and pages

- `app/(app)/reports/page.tsx` — route metadata and `ReportsView`.
- `components/reports/reports-view.tsx` — data fetching (`useServiceQuery` with `keepPreviousData`), filter state, report selection, header actions (Refresh / Print report), and layout of filters → metrics → charts → report tabs → table.
- `components/reports/report-filters.tsx` — scope and report filter bar with cascading location selects, active filter chips and reset.
- `components/reports/report-metrics.tsx` — ten metric cards (restricted state with lock).
- `components/reports/report-category-tabs.tsx` — accessible `tablist` of accessible categories.
- `components/reports/report-table.tsx` — summary tiles, table toolbar, sortable table, pagination, columns menu, CSV/PDF/print, and the `PrintSheet`.
- `components/reports/charts/*` — activity trend (line), distribution value (area), distribution status (pie), division bars (bar), geographic summary table.
- `components/layout/app-shell.tsx` — `print:hidden` on sidebar/topbar/skip link and print padding reset.
- `app/globals.css` — `@media print` page setup (A4 landscape, 10 mm margin), `.report-print-sheet` light token overrides, table pagination/header-repeat rules.

## Phase 12 limitations (by design)

- All data is browser-local demo data (`rdfps:v11:*`); reporting is computed in the browser from localStorage-backed repositories.
- Trend charts cover at most 12 monthly buckets; a longer selected period still affects totals, summaries and tables.
- Print output uses only the visible columns; wide tables may shrink and wrap text.
- PDF generation runs client-side in the browser; jsPDF’s built-in Helvetica font is used, so characters outside Latin-1 (e.g. Bengali script) are not supported in PDF output. The printable layout uses the browser/OS fonts and can render any script the system supports.
- No scheduled report delivery, saved report views or server-side exports.
