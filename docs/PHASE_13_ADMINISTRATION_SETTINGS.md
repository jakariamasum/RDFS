# Phase 13 — Administration and System Settings

Phase 13 completes the workspace administration module: user management, field officer
management, the central role & permission matrix, an upgraded append-only audit trail, system
settings and guarded demonstration data controls.

Everything continues to run on the browser-local mock repositories. `DATA_VERSION` is now **`v12`**
(`rdfps:v12:*`); older `rdfps:v11:*` demo data is ignored and a fresh interconnected seed is created.

## User management — `/users`

- **Listing** of administrators, field officers and beneficiary accounts with role, designation,
  organisation, phone, assigned area, account status, live activity counters (campaigns,
  verifications, distributions) and creation date.
- **Filters & search** — debounced search over name, email, phone, designation, organisation and
  officer code; role filter; account status filter (Active / Deactivated); column sorting.
- **Summary** — total accounts, administrators, field officers, beneficiaries, active and
  deactivated counts.
- **Create user** — validates name, email uniqueness, Bangladeshi mobile number, role, optional
  designation/organisation and required division → district → upazila coverage for staff roles.
  Generates `ADM-####` / `FO-####` identifiers.
- **Edit user** — updates account details, role, coverage, work status and account activation.
  Self-protection prevents the signed-in admin from changing their own role, email or activation
  status. The last active administrator cannot be demoted or deactivated.
- **Assign role** — via the edit dialog; recorded as a `ROLE_CHANGE` audit action.
- **Activate / deactivate** — via row actions, detail drawer or edit dialog; recorded as
  `STATUS_CHANGE`.
- **Reset demo password** — reapplies the shared demo password (`Demo123!`), stamps
  `passwordResetAt` and records a `PASSWORD_RESET` audit entry. No credential is stored, and
  sign-in remains limited to the three canonical demo accounts.
- **User details drawer** — profile, live statistics, assigned campaigns, role description and the
  full permission list, notification preference and recent audit activity.
- Services: `administrationService.listUsers`, `getUserDetail`, `createUser`, `updateUser`,
  `setUserActive`, `assignRole`, `resetDemoPassword` (`users.view` / `users.manage`).

## Field officer management — `/field-officers`

- **Officer directory** — officer ID (`FO-####`), name, email, phone, designation, organisation,
  assigned division / district / upazila, work status, assigned campaigns, and live verification
  and distribution statistics.
- **Summary cards** — officers by work status, campaigns covered, verifications completed and
  distribution value across completed handovers.
- **Filters** — search, division, cascading district, work status (Active / On leave / Inactive)
  and campaign; sortable columns.
- **Verification statistics** — assigned, completed (approved + rejected), approved, rejected,
  pending, under investigation and completion rate from `verificationCases`.
- **Distribution statistics** — total, completed, pending, cancelled, households assisted and
  value from `distributions`.
- **Manage assignment dialog** — updates assigned division → district → upazila, work status and
  campaign assignments. Campaign coordinator assignments are locked. Saving writes the officer
  record and the campaign staffing list together, and records before/after values in the audit
  trail.
- Service: `fieldOfficerService.listFieldOfficers`, `updateFieldOfficer`
  (`fieldOfficers.view` / `fieldOfficers.manage`).

## Role & permission management

- **Central policy** — `ROLE_PERMISSIONS` in `lib/constants/permissions.ts` remains the single
  source of truth for navigation, route guards and service checks. Phase 13 adds
  `users.manage`, `fieldOfficers.manage` and `settings.manage` for administrators.
- **Permission matrix** — generated from the same policy (`PERMISSION_MATRIX`): 22 modules,
  48 permissions, actions View / Create / Edit / Delete / Approve / Manage, roles Administrator /
  Field Officer / Beneficiary, and allowed cells. Search, module, action and role filters, plus
  per-role totals.
- Services: `settingsService.getPermissionMatrix`.

## Audit logs — `/audit-logs`

- **New audit fields** — `module`, `ipAddress` (placeholder `127.0.0.1 (demo placeholder)`) and
  `changes` (field-level before/after values). `AUDIT_ACTIONS` gains `ROLE_CHANGE` and
  `PASSWORD_RESET`. Existing operations map their `entityType` to a workspace module through
  `resolveAuditModule`.
- **Recorded operations include** login simulation, user changes, role changes, demo password
  resets, campaign changes, beneficiary updates, verification decisions, eligibility overrides,
  inventory transactions, distribution actions, fraud investigations, complaint resolutions,
  settings changes and demo data resets.
- **UI** — search, module / action / record-type filters, and a details drawer showing every field:
  ID, user, role, action, module, entity type, entity ID, description, timestamp, IP placeholder
  and a before/after table.
- **Append-only** — the repository exposes only `findMany`, `recent` and `append`; no update or
  delete operation exists. Access requires `activity.view`.

## System settings — `/settings`

Tabs:

1. **General** — workspace name, support email, timezone and language.
2. **Organisation** — organisation name, code, address, contact email and phone, website.
3. **Regional & currency** — default division / district / upazila, timezone, currency (BDT / USD,
   derived symbol and preview), date format (with example) and 12/24-hour time format.
4. **Notifications** — default categories, simulated Email / SMS / Push channels, daily digest
   time and critical-alerts-only switch.
5. **Roles & permissions** — the permission matrix.
6. **Demo data** — demonstration-only controls.
7. **Application** — application name, purpose, organisation, version, release, data version,
   module counts, runtime, storage and authentication description.

- Services: `settingsService.getSettings`, `updateSettings`, `getPermissionMatrix`,
  `getApplicationInfo` (`settings.view` / `settings.manage`). Every save validates the section,
  stores changes in the `settings` collection and records before/after audit values.
- `settingsService.getApplicationInfo` reads `APP_VERSION = 1.13.0`, `APP_RELEASE = Phase 13`.

## Demo data management

Clearly labelled as a demonstration feature:

- **Restore original seed data** — re-seeds every operational collection while preserving workspace
  accounts and system settings; requires confirmation.
- **Reset all demo data** — clears every browser-local collection (including accounts, settings and
  audit logs) and rebuilds the original seed; requires confirmation; signs the administrator back
  in.
- **Dataset information** — live demo data version (`v12`), seed version (`v12.0.0`), storage
  namespace/backend, snapshot time, total records and per-collection counts.
- Services: `demoService.getDemoDataInfo`, `resetDemoData`, `restoreSeedData` (`demo.reset`).

## Data layer changes

- `DATA_VERSION = 'v12'`, `SEED_VERSION = 'v12.0.0'`; new `settings` collection in the seed.
- `User` gains optional `officerCode`, `assignedDivision`, `assignedDistrict`, `assignedUpazila`,
  `workStatus`, `passwordResetAt` and `updatedAt`; seeded staff are populated.
- `UserRepository` gains `create` and `update`; new `SettingsRepository` (`get`, `save`).
- `AuditLog` gains `module`, `ipAddress` and `changes`; `AuditQuery` gains `module`, `actorId`,
  `entityId`, `from` and `to` filters.
- `resetMockDatabase(preserve?)` can carry collections across a reset for “restore seed data”.
- New `lib/constants/audit.ts` (module catalogue, resolver, IP placeholder) and
  `lib/constants/settings.ts` (timezones, currencies, format metadata, defaults).

## Verification for Phase 13

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | ✅ No type errors |
| `pnpm exec next build` | ✅ Build succeeded; `/users`, `/field-officers`, `/settings` compiled |
| Users directory (1440×900, dark) | ✅ 8 seeded accounts; 1 admin · 3 field officers · 4 beneficiaries; search/filter/sort controls render |
| User detail drawer | ✅ Profile, live stats, 47 admin permissions, 3 campaign assignments, notification preference, recent activity |
| Create user | ✅ “Farhana Yasmin” created as `FO-0004`, coverage Dhaka / Dhaka / Savar; audit `CREATE` module Users with 5 field changes |
| Reset demo password | ✅ Confirmation dialog; `passwordResetAt` stamped; audit `PASSWORD_RESET` with before/after and IP placeholder |
| Deactivate user | ✅ “Abdul Karim” deactivated; row shows Deactivated; audit `STATUS_CHANGE` |
| Assign role + reactivate | ✅ “Abdul Karim” changed Beneficiary → Field Officer, coverage Dhaka / Dhaka / Savar, `FO-0004`; audit `ROLE_CHANGE` |
| Field officers page | ✅ 4 officers (after create); 4 active · 0 on leave · 0 inactive; 11 campaigns covered; 41 verifications completed; Tk 70.7k distribution value |
| Manage assignment | ✅ Sabina Akter work status Active → On leave and campaign `RD-2026-0004` assigned; campaign staffing updated; audit before/after captured |
| Permission matrix | ✅ 22 modules · 48 permissions; Administrator 47/48, Field Officer 16/48, Beneficiary 2/48; search “user” narrows rows |
| General settings save | ✅ Workspace name saved; audit module Settings, field-level before/after |
| Regional & currency save | ✅ Currency BDT → USD (symbol `$`) and date format → `MM/DD/YYYY`; previews update; audit records 3 field changes |
| Notification settings | ✅ 8 category switches, Email/SMS/Push simulated channels, digest time and critical-only switch render |
| Demo data panel | ✅ `v12` · seed `v12.0.0` · 21 collections · 906 records shown with per-collection counts |
| Restore seed data | ✅ Confirmation + audit; operational collections re-seeded; accounts (including created user) and settings preserved; settings page stays rendered |
| Reset all demo data | ✅ Confirmation + audit; accounts back to 8 seeded, settings back to defaults, currency BDT, created user removed, signed in as seeded admin |
| Application info | ✅ ReliefCare · 1.13.0 · Phase 13 · v12 · 19 ready / 0 planned modules |
| Field officer access (`/users`, `/settings`) | ✅ Redirected to `/access-denied?from=/users` and `/access-denied?from=/settings` |
| Console / runtime | ✅ No runtime errors during tested flows |

## Known limitations (by design for this stage)

- Authentication, permissions, settings and all data are browser-local (`localStorage`,
  `rdfps:v12:*`). The demo password reset is a simulated administrative action — no credential is
  stored and sign-in remains limited to the three canonical demo accounts.
- The permission matrix is a read-only view of the central policy; changing permissions requires a
  code change to `ROLE_PERMISSIONS`.
- “Restore seed data” intentionally preserves workspace accounts (including officer coverage and
  work status), system settings and signed-in access while resetting operational collections.
- The IP address field is a fixed placeholder; the demo has no network source metadata.
