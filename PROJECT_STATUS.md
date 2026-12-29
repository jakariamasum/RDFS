# Project Status — ReliefCare

_Relief Distribution and Transparency Management System_

_Last updated: Phase 06 completion_

## Current phase

**Phase 06 — Beneficiary management and applications** ✅ complete

Phase 06 delivers a complete beneficiary registration and relief application system on the mock
repository and service layers:

- **Beneficiary registry** (`/beneficiaries`) — search, filters (verification status, risk,
  disaster type, division, campaign), sorting, pagination, profile links and CRUD actions. Profiles
  now capture father's and mother's names, birth registration number, photograph, children,
  elderly members, persons with disabilities, housing condition, detailed address and disaster
  information.
- **Beneficiary registration and editing** (`/beneficiaries/new`, `/beneficiaries/[id]/edit`) —
  professional sectioned form with photograph picker, household composition validation, cascading
  address fields and disaster impact details.
- **Beneficiary profile** (`/beneficiaries/[id]`) — profile summary, eligibility assessment,
  application/document KPIs and tabs for Overview, Applications, Documents and Activity timeline,
  plus verification status actions.
- **Relief applications** (`/applications`, `/applications/new`, `/applications/[id]`,
  `/applications/[id]/edit`) — application queue with KPIs and five filters, a six-step wizard
  (personal details, household details, address, disaster impact, supporting documents, review &
  submission), draft saving/editing, submission locking and an application detail view with a
  lifecycle tracker, snapshot, campaign, eligibility checks, duplicate-check review, documents,
  activity timeline and reason-based workflow decisions.
- **Document management** (`/documents`) — document register with search/category/status filters,
  safe demo previews and metadata, preview drawer, verify/reject actions, attachment dialog and
  removal. Documents can also be attached from a beneficiary profile or application detail page.
- **Duplicate detection** — simulated detection from exact NID, exact birth registration number,
  matching mobile number, similar full name, similar household record and existing applications in
  the same campaign. Matches show reasons, confidence, risk classification and review status.
  Applications are **never automatically rejected**; authorised reviewers clear or confirm each
  match manually and no duplicate decision changes workflow status on its own.

Application workflow statuses are **DRAFT, SUBMITTED, UNDER_REVIEW, PENDING_VERIFICATION,
VERIFIED, ELIGIBLE, INELIGIBLE, REJECTED**. `ELIGIBLE` replaces the previous `APPROVED` outcome
across dashboards, campaigns, the portal and seeds. The full reference is in
[`docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md`](./docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md).

> **Not production authentication or security.** Credentials, sessions and permission checks are
> simulated client-side. Document uploads are metadata-only and no real identity data is displayed
> or stored. See [`docs/DEMO_AUTHENTICATION.md`](./docs/DEMO_AUTHENTICATION.md).

## Demo accounts

| Role | Email | Password | Landing page | Access |
| --- | --- | --- | --- | --- |
| Admin (`ADMIN`) | `admin@reliefcare.demo` | `Demo123!` | `/dashboard` | Full demonstration access to every module, including beneficiary registration, applications review decisions, duplicate review, document verification, campaign management and demo reset. |
| Field Officer (`FIELD_OFFICER`) | `officer@reliefcare.demo` | `Demo123!` | `/dashboard` | Assigned campaigns only; can view campaign pages, manage assigned households, create/edit/submit application drafts and attach documents. Cannot register/edit beneficiaries, record review decisions, verify documents or review duplicates. |
| Beneficiary (`BENEFICIARY`) | `beneficiary@reliefcare.demo` | `Demo123!` | `/portal` | Personal beneficiary dashboard only; staff intake modules and campaign module are not accessible. |

Only these three accounts can sign in. `DATA_VERSION` is now **`v6`**: old `rdfps:v5:*` demo data
is ignored and a fresh seed is created under `rdfps:v6:*`.

## Verification for this phase

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | ✅ No type errors |
| Browser verification on `http://localhost:3000` (966×636, fresh `rdfps:v6` seed) | ✅ Flows below exercised |
| Beneficiary registry & profile | ✅ 51 seeded households render with avatar, household, disaster and risk columns; profile summary, eligibility panel, tabs and verification actions load |
| Beneficiary registration validation | ✅ Empty submit shows field-level errors for full name, parents, NID, birth registration, mobile, occupation, village, detailed address and disaster description |
| Application queue | ✅ 5 KPI tiles, search/filters and duplicate-check column render; seeded drafts show edit/delete actions |
| New application wizard | ✅ New applicant submitted through all six steps with the standard demo document set; duplicate preview showed no matches; `APP-2026-0071` created and `BEN-2026-0052` saved automatically as a pending beneficiary |
| Draft editing | ✅ Draft `APP-2026-0067` opens in the wizard prefilled from the existing beneficiary snapshot and its saved documents |
| Workflow decisions | ✅ Application moved `Submitted → Under review` with a review note; actions update to the next permitted transitions and audit/activity update |
| Duplicate detection & manual review | ✅ Planted duplicate scenarios show grouped reasons, risk and review status; confirming with a note persists the decision while the application remains `Submitted` (never auto-rejected) |
| Document management | ✅ Register loads 264 documents; preview drawer shows safe demo preview, metadata and links; verify action persists; attach dialog created `DOC-2026-0265` linked to the application |
| Role scoping | ✅ Field Officer sees 25 scoped applications, no register-beneficiary action and no review/duplicate decision controls; beneficiary portal still loads |
| Regression | ✅ Administrator dashboard, campaign list, campaign detail Applications tab and beneficiary portal load without runtime errors |

## What Phase 06 delivers

### Data layer

- `lib/types/index.ts` — extended `Beneficiary` (parents, birth registration, photograph,
  children/elderly/disability counts, housing condition, detailed address, disaster fields);
  new application snapshot types (`ApplicationPersonalInfo`, `ApplicationHouseholdInfo`,
  `ApplicationAddressInfo`, `ApplicationDisasterInfo`, `ApplicationStatusEvent`,
  `ApplicationEditData`); new document, duplicate-review and profile/application detail types;
  updated `APPLICATION_STATUSES` (`DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `PENDING_VERIFICATION`,
  `VERIFIED`, `ELIGIBLE`, `INELIGIBLE`, `REJECTED`).
- `lib/constants/applications.ts` — lifecycle transitions, permission-aware transition helper,
  reason-required rules, document categories/demo templates and requirement helpers.
- `lib/constants/labels.ts` — statuses for application, housing condition, damage, displacement,
  documents and duplicate review/risk labels; `lib/constants/permissions.ts` — new
  applications/documents/duplicates permissions and `/documents` route rule;
  `lib/constants/navigation.ts` — Applications marked ready and Documents item added;
  `lib/constants/app.ts` — `DATA_VERSION = 'v6'`.
- `lib/validations/beneficiary.ts`, `lib/validations/application.ts` — comprehensive Zod schemas
  including cross-field household composition checks and step field maps.
- `lib/repositories/interfaces.ts`, `lib/repositories/mock/intake.repositories.ts` — application
  CRUD/query, documents and duplicate-review repositories; beneficiary repository filters for
  disaster type, housing condition and damage category, plus campaign linking on create.
- `lib/repositories/mock/seed.ts` — extended beneficiary seed profiles, application snapshots,
  history, documents with safe attachment keys, duplicate reviews and planted duplicate scenarios.
- `lib/services/duplicate-detection.ts` — pure duplicate detection engine with token-similarity
  name matching, household similarity, same-campaign checks and manual review merging.
- `lib/services/application.service.ts` — queue/detail/profile-scoped reads, duplicate preview and
  manual review, six-step save/submit workflow, status transitions and audit/notifications.
- `lib/services/document.service.ts` — scoped document queries, attachment creation (validated
  metadata), metadata updates, verify/reject review and removal.
- `lib/services/beneficiary.service.ts` — extended create/update validation, `getProfile` with
  applications, documents, activity timeline, eligibility and stats; `eligibilityService`,
  `portalService`, `dashboardService`, `campaignService` migrated to the new status helpers;
  `hooks/use-intake-refresh.ts` revalidates intake-related SWR caches.

### Pages and components

- Routes: `app/(app)/beneficiaries/page.tsx`, `beneficiaries/new/page.tsx`,
  `beneficiaries/[id]/page.tsx`, `beneficiaries/[id]/edit/page.tsx`,
  `applications/page.tsx`, `applications/new/page.tsx`, `applications/[id]/page.tsx`,
  `applications/[id]/edit/page.tsx`, `documents/page.tsx`.
- Components: `components/beneficiaries/beneficiaries-view.tsx`, `beneficiary-form.tsx`,
  `beneficiary-form-view.tsx`, `beneficiary-profile-view.tsx`, `beneficiary-summary.tsx`,
  `beneficiary-photo-field.tsx`; `components/applications/applications-view.tsx`,
  `application-form-view.tsx`, `application-wizard.tsx`, `wizard-step-personal.tsx`,
  `wizard-step-household.tsx`, `wizard-step-address.tsx`, `wizard-step-disaster.tsx`,
  `wizard-step-documents.tsx`, `wizard-step-review.tsx`, `application-detail-view.tsx`,
  `application-status-track.tsx`, `application-status-dialog.tsx`, `duplicate-summary-panel.tsx`;
  `components/documents/documents-view.tsx`, `document-preview.tsx`, `document-gallery.tsx`,
  `document-drawer.tsx`, `document-upload-dialog.tsx`; `components/shared/intake-subnav.tsx`.
- Removed superseded `beneficiary-form-dialog.tsx` and `beneficiary-detail-sheet.tsx`.
- Demo assets: five safe portrait photos under `public/demo/photos/` and five fictional document
  mockups under `public/demo/documents/` (NID card, birth certificate, income certificate, house
  damage photo, land record).

### Documentation

- [`docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md`](./docs/PHASE_06_BENEFICIARIES_APPLICATIONS.md) —
  full module reference, duplicate-detection table, permissions and verification.
- `README.md` and this file updated for Phase 06 and `DATA_VERSION` v6.

## Known limitations (by design for this stage)

- Authentication, sessions, authorization, all intake data and document metadata are browser-local
  (`localStorage`, `rdfps:v6:*`); uploaded files are stored as metadata only and there is no
  server-side file storage or production security.
- Duplicate detection is a deterministic simulation over in-memory collections, not a certified
  identity matching service.
- Draft saving validates the complete application schema, so a partially completed step cannot be
  saved as a draft.
- Analytics are computed client-side from full repository collections; a real backend would move
  aggregation into database queries.
- Planned modules (Verification, Eligibility, Distribution, Inventory, Relief Packages, Fraud
  Monitoring, Complaints, Reports, Field Officers, Users, Settings) still render the shared
  placeholder page.

## Recommended next phase

**Phase 07 — Verification, eligibility & distribution workflows**
1. `/verification` field workspace for applications in `PENDING_VERIFICATION`, recording visit
   outcomes through the verification repository.
2. `/eligibility` workspace built on `evaluateBeneficiaryEligibility` and campaign eligibility
   rules, exposing the checks now shown on application and profile pages.
3. Distribution scheduling for `ELIGIBLE` households that calls
   `campaignService.assertCampaignAcceptsDistributions` before creating dispatch records.
