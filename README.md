# ReliefCare

**Relief Distribution and Transparency Management System** — a humanitarian operations platform for
planning relief campaigns, registering and verifying beneficiary households, tracking aid delivery
and overseeing fraud risk. Built for the Ministry of Disaster Management & Relief.

> **Stage:** Phase 06 complete (beneficiary management and applications backed by the mock repository layer).
> PostgreSQL / Prisma are still intentionally not wired. See
> [`PROJECT_STATUS.md`](./PROJECT_STATUS.md),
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
| Field Officer (`FIELD_OFFICER`) | `officer@reliefcare.demo` | `Demo123!` | Assigned campaigns, their beneficiaries, relief applications and document uploads, field verification and the distribution view only. Review decisions stay with administrators. |
| Beneficiary (`BENEFICIARY`) | `beneficiary@reliefcare.demo` | `Demo123!` | Personal profile, own applications, notices, complaints and distribution history only. |

Only these three demonstration accounts can sign in. On `/login`, clicking an account in the demo
account selector signs you in directly. Demo data lives in this browser's `localStorage`
(namespaced `rdfps:v6:*`) and can be restored from **Account menu → Reset demo data** (Administrator).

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
never change application status on their own. `DATA_VERSION` is now `v6`.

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
seed is refreshed under `DATA_VERSION = 'v6'` (Phase 06 bumped the seed for beneficiary profiles,
documents and duplicate reviews).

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
  Verification and Distribution — campaigns and households are scoped to their assignment in the
  service layer. **Beneficiary** sees only My support (`/portal`); `/profile` is available from the
  account menu to every role.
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
