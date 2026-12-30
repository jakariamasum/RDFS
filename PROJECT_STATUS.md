# Project Status — ReliefCare

## Phase 16 — PostgreSQL migration readiness ✅ complete

Readiness and architecture documentation added without introducing PostgreSQL/Prisma or replacing the mock implementation. The app still composes `mockRepositories` behind typed async contracts; demo collections remain browser-local under the `rdfps:v12:*` namespace with deterministic seed/reset behavior. UI components use domain services; auth session storage is now reached through `authService` instead of a direct mock adapter import in the React provider.

Deliverables: `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/REPOSITORY_INTERFACES.md`, `docs/API_CONTRACTS.md`, `docs/MIGRATION_TO_POSTGRESQL.md`, and `docs/BUSINESS_RULES.md`. The schema, API and migration material is a proposal only. Critical distribution, entitlement, inventory ledger and audit atomicity plus database uniqueness requirements are specified. No live database, schema, API, server authentication, data import, or backend cutover was performed; see the migration guide for remaining work.


_Relief Distribution and Transparency Management System_

_Last updated: Phase 14 completion_

## Current phase

**Phase 14 — End-to-end application integration** ✅ complete

Existing campaign, application, verification, eligibility, distribution, fraud, complaints, inventory,
notifications, audit and reporting services are connected through shared repositories and derived
views. Critical distribution and stock operations preserve their transactional boundaries. Stock
reduction and distribution completion now generate in-app warnings for active administrators when
an item crosses into low stock; the alert links directly to the affected inventory record and is
only emitted on a healthy-to-low transition.

Phase 14 verification: `pnpm exec tsc --noEmit` and `git diff --check` pass. The application remains
browser-local demo data (`rdfps:v12:*`); this integration does not claim production persistence.

## Earlier phase — Phase 13 administration and system settings

Phase 13 delivers the full administration module:

- **User management (`/users`)** — administrator, field officer and beneficiary accounts with
  search, role/status filters, sorting, summary cards, create/edit dialogs, role assignment,
  activate/deactivate, shared demo password reset, detail drawer, self-protection and last-active-
  administrator protection. Services: `administrationService` (`users.view` / `users.manage`).
- **Field officer management (`/field-officers`)** — officer ID, coverage (division/district/
  upazila), assigned campaigns, work status, live verification and distribution statistics,
  detail drawer and a managed assignment dialog that updates the officer record and campaign
  staffing together. Services: `fieldOfficerService` (`fieldOfficers.view` / `fieldOfficers.manage`).
- **Role & permission management** — permission matrix generated from the central
  `ROLE_PERMISSIONS` policy: 22 modules, 48 permissions, actions View / Create / Edit / Delete /
  Approve / Manage, roles Administrator / Field Officer / Beneficiary, with search, module, action
  and role filters. New `users.manage`, `fieldOfficers.manage`, `settings.manage` permissions.
- **Audit logs (`/audit-logs`)** — append-only records now include module, IP placeholder and
  before/after field changes. Records cover login simulation, user changes, role changes, demo
  password resets, campaign changes, beneficiary updates, verification decisions, eligibility
  overrides, inventory transactions, distribution actions, fraud investigations, complaint
  resolutions, settings changes and demo resets. New module/action/record-type filters and a full
  record drawer. Repository exposes only find/recent/append — no update or delete.
- **System settings (`/settings`)** — General, Organisation, Regional & currency, Notifications,
  Roles & permissions, Demo data and Application tabs. Section-level validation and field-level
  audit changes. Services: `settingsService` (`settings.view` / `settings.manage`).
- **Demo data management** — clearly labelled demonstration controls: restore original seed
  (preserves accounts and settings), reset all demo data (clears and re-seeds everything),
  live data version (`v12`), seed version (`v12.0.0`), storage namespace, total records and
  per-collection counts. Confirmation dialogs protect both actions. Services: `demoService`.
- **Data layer** — `DATA_VERSION` bumped to **`v12`** (`rdfps:v12:*`); new `settings` collection;
  `User` gains officer/code/coverage/work-status/password-reset fields; `UserRepository` gains
  `create`/`update`; new `SettingsRepository`; `AuditLog` gains module/IP/changes; audit query
  gains module/actor/entity/date filters; `resetMockDatabase(preserve?)` supports seed restore.

Full reference: [`docs/PHASE_13_ADMINISTRATION_SETTINGS.md`](./docs/PHASE_13_ADMINISTRATION_SETTINGS.md).

> **Not production authentication or security.** Sessions, permissions, settings, data and
> exports are browser-local under `rdfps:v12:*`. Demo password reset is simulated: no credential is
> stored and sign-in remains limited to the three canonical demo accounts. Audit records are
> append-only in the service/repository layer.

## Verification for Phase 13

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | ✅ No type errors |
| `pnpm exec next build` | ✅ Build succeeded; `/users`, `/field-officers`, `/settings` compiled |
| Users directory | ✅ 8 seeded accounts · 1 admin · 3 field officers · 4 beneficiaries; search, filters, sorting render |
| User detail drawer | ✅ Profile, statistics, 47 admin permissions, 3 campaign assignments, notification preference, recent activity |
| Create user | ✅ “Farhana Yasmin” created as `FO-0004` with Dhaka / Dhaka / Savar coverage; audit `CREATE` module Users with 5 changes |
| Reset demo password | ✅ Confirm dialog; `passwordResetAt` stamped; audit `PASSWORD_RESET` with before/after and IP placeholder |
| Deactivate user | ✅ “Abdul Karim” deactivated; audit `STATUS_CHANGE` |
| Assign role + reactivate | ✅ Beneficiary → Field Officer with coverage and `FO-0004`; audit `ROLE_CHANGE` |
| Field officers page | ✅ 4 officers after create; 11 campaigns covered; 41 verifications completed; Tk 70.7k distribution value |
| Manage assignment | ✅ Sabina Akter Active → On leave and `RD-2026-0004` assigned; campaign staffing updated; audit before/after captured |
| Permission matrix | ✅ 22 modules · 48 permissions; Administrator 47/48 · Field Officer 16/48 · Beneficiary 2/48; search/filters work |
| General settings save | ✅ Workspace name saved; audit module Settings with field-level before/after |
| Regional & currency save | ✅ BDT → USD (`$`) and date format → `MM/DD/YYYY`; previews update; 3 audit changes |
| Notification settings | ✅ 8 category switches, Email/SMS/Push simulated channels, digest time and critical-only switch render |
| Demo data panel | ✅ `v12` · seed `v12.0.0` · 21 collections · live per-collection counts |
| Restore seed data | ✅ Confirmation + audit; operational collections reset; accounts and settings preserved; page stays rendered |
| Reset all demo data | ✅ Confirmation + audit; 8 seeded accounts, default settings, BDT currency, created user removed, admin signed back in |
| Application info | ✅ ReliefCare · 1.13.0 · Phase 13 · v12 · 19 ready / 0 planned modules |
| Field officer access control | ✅ `/users` and `/settings` redirect to `/access-denied?from=…` |
| Console / runtime | ✅ No runtime errors during tested flows |

## What Phase 13 delivers

### Data layer & logic

- `lib/types/index.ts` — permission actions, work status, date/currency/time/language options,
  `AppSettings` and section types, permission matrix types, user administration and field officer
  types, demo data info; `AuditLog` module/IP/changes; `AuditQuery` filters.
- `lib/constants/permissions.ts` — `users.manage`, `fieldOfficers.manage`, `settings.manage`,
  action labels, module catalogue and generated `PERMISSION_MATRIX`.
- `lib/constants/audit.ts` — audit module catalogue, `resolveAuditModule`, `DEMO_IP_ADDRESS`.
- `lib/constants/settings.ts` — timezones, currencies, date/time format metadata, defaults.
- `lib/constants/app.ts` — `DATA_VERSION = 'v12'`, `SEED_VERSION = 'v12.0.0'`, `APP_VERSION`,
  `APP_RELEASE`.
- `lib/repositories/interfaces.ts`, `mock/user.repository.ts`, `mock/settings.repository.ts`,
  `mock/index.ts`, `mock/database.ts`, `mock/support.repositories.ts`, `mock/seed.ts`.
- `lib/services/administration.service.ts`, `field-officer.service.ts`, `settings.service.ts`,
  extended `audit.service.ts` and `demo.service.ts`; exports in `lib/services/index.ts`.
- `hooks/use-intake-refresh.ts` — new administration refresh prefixes.
- `components/auth/auth-provider.tsx` — `resetDemoData(mode: 'all' | 'seed')`.

### Pages and components

- `app/(app)/users/page.tsx`, `app/(app)/field-officers/page.tsx`, `app/(app)/settings/page.tsx`.
- `components/administration/` — `admin-badges`, `users-view`, `user-form-dialog`,
  `user-detail-drawer`, `field-officers-view`, `field-officer-assignment-dialog`,
  `settings-view`, `settings-panels`, `permission-matrix`, `demo-data-panel`,
  `application-info-panel`.
- `components/activity/activity-view.tsx` — upgraded audit table and record drawer.
- `lib/constants/navigation.ts` — Field Officers, Users and Settings marked ready.
- `components/dashboard/admin/recent-activity-panel.tsx` — icon/tone entries for new actions.

## Earlier phases

- Phase 12 — Reporting and analytics ✅
  ([`docs/PHASE_12_REPORTING_ANALYTICS.md`](./docs/PHASE_12_REPORTING_ANALYTICS.md)).
- Phase 11 — Complaint management and notification center ✅
  ([`docs/PHASE_11_COMPLAINT_NOTIFICATIONS.md`](./docs/PHASE_11_COMPLAINT_NOTIFICATIONS.md)).
- Phase 10 — Fraud prevention and investigation engine ✅
  ([`docs/PHASE_10_FRAUD_MONITORING.md`](./docs/PHASE_10_FRAUD_MONITORING.md)).
- Phases 04–09 — Dashboards, campaigns, beneficiaries/applications, verification/eligibility,
  inventory/packages, distribution ✅ (see `docs/`).

## Demo accounts

| Role | Email | Password | Landing page | Access |
| --- | --- | --- | --- | --- |
| Admin (`ADMIN`) | `admin@reliefcare.demo` | `Demo123!` | `/dashboard` | Full access to every module, including user management, field officer management, system settings, the permission matrix, demo data controls and audit logs. |
| Field Officer (`FIELD_OFFICER`) | `officer@reliefcare.demo` | `Demo123!` | `/dashboard` | Assigned campaigns only; beneficiaries, applications, verification and distribution features in scope; reports scoped. Administration routes redirect to `/access-denied`. |
| Beneficiary (`BENEFICIARY`) | `beneficiary@reliefcare.demo` | `Demo123!` | `/portal` | Personal beneficiary dashboard only. |

`DATA_VERSION` is **`v12`** (`rdfps:v12:*`). Phase 13 adds the `settings` collection and new audit
and user fields; older `rdfps:v11:*` demo data is ignored and a fresh seed is created.

## Known limitations (by design for this stage)

- Authentication, sessions, authorization, settings, all data and report calculations are
  browser-local (`localStorage`, `rdfps:v12:*`). `runTransaction` simulates database atomicity in
  memory.
- Demo password reset is simulated — no credential is stored and sign-in remains limited to the
  three canonical demo accounts; accounts created in User management are workspace records.
- The permission matrix is read-only; changing permissions requires editing the central policy.
- “Restore seed data” preserves workspace accounts (including officer coverage/work status) and
  system settings while resetting operational collections.
- The audit IP address is a fixed placeholder (`127.0.0.1 (demo placeholder)`).
- Reports remain browser-computed; PDF export uses jsPDF's built-in Helvetica font.
- All 19 navigation modules are now ready; no further phases are started.

## Status

Phase 13 complete. No further phases started.
