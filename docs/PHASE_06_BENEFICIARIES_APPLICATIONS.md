# Phase 06 — Beneficiary Management & Applications

Phase 06 delivers a complete beneficiary registration and relief application system on the
browser-local mock repository layer. `DATA_VERSION` is **`v6`** (`rdfps:v6:*`), so older demo
data is ignored and a fresh seed is created on first load or after **Reset demo data**.

## Beneficiary profile

`Beneficiary` in `lib/types/index.ts` now carries:

- **Personal information** — beneficiary ID (`code`), full name, father's name, mother's name,
  date of birth, gender, mobile number, NID number, birth registration number and photograph.
  Photographs are either one of the safe demo portraits under `public/demo/photos/` or a local
  image resized to a 256×256 data URL in the browser.
- **Household information** — household size, children, elderly members, persons with
  disabilities, occupation, monthly income and housing condition.
- **Address** — division, district, upazila, union, ward, village and detailed address.
- **Disaster information** — disaster type, damage category, house damage, livelihood damage,
  displacement status and a description.
- Registration metadata — status, risk level, registration and verification timestamps and
  field notes.

## Application workflow

`APPLICATION_STATUSES` is now:

`DRAFT → SUBMITTED → UNDER_REVIEW → PENDING_VERIFICATION → VERIFIED → ELIGIBLE`
with **`INELIGIBLE`** and **`REJECTED`** as terminal alternatives.

- `lib/constants/applications.ts` holds the transition table
  (`APPLICATION_STATUS_TRANSITIONS`), permission-aware transition helper,
  `applicationTransitionRequiresNote` (ineligible and rejected decisions require a written
  reason) and shared document requirements.
- Each `Application` stores a full snapshot (`personal`, `household`, `address`, `disaster`),
  campaign and beneficiary references, `submittedBy`, `lastUpdatedBy`, `createdAt`,
  `updatedAt` and a `history` of status events with actor and note. The pre-existing
  `householdSize`, `submittedAt`, `reviewedAt`, `reviewedBy` and `decisionNotes` fields remain.
- `applicationService.changeStatus` enforces the lifecycle, writes audit entries, notifies the
  beneficiary portal when the household has a login and, on `VERIFIED`, marks a pending
  beneficiary record as verified. `ELIGIBLE` is the approval outcome used by dashboards,
  campaigns, the portal and seeded distributions (replacing the old `APPROVED` status).
- Drafts can be edited or deleted; submitted applications are locked and retained.

## Multi-step application wizard

Route `/applications/new` (and `/applications/[id]/edit` for drafts) renders six steps with a
progress tracker, per-step validation and a sticky footer:

1. **Personal details** — new applicant or existing beneficiary picker (prefills the snapshot),
   photograph field and identity fields.
2. **Household details** — household composition, income and housing condition with cross-field
   validation (children + elderly cannot exceed the household besides the head).
3. **Address** — cascading division/district/upazila/union/ward fields plus detailed address.
4. **Disaster impact** — campaign selection (active or paused campaigns, scoped for field
   officers), campaign summary, disaster fields and description.
5. **Supporting documents** — safe demo attachments, one-click standard demo set, local file
   uploads (metadata only), requirement checklist and attached list.
6. **Review & submission** — section-by-section review with Edit shortcuts, document checklist
   and a live duplicate-check preview before **Save draft** or **Submit application**.

Saving a draft or submitting validates the full form with Zod on the client and again in
`applicationService.saveApplication`. New applicants are registered as beneficiary records in
status `PENDING` with the campaign linked; submission additionally requires at least one
identity document (NID front/back or birth certificate) and a passport photograph.

## Duplicate detection

`lib/services/duplicate-detection.ts` is a pure, simulated detection engine that compares one
application snapshot against the household registry and other applications:

| Signal | Risk | Notes |
| --- | --- | --- |
| Exact NID | HIGH | 100% confidence |
| Exact birth registration number | HIGH | 100% confidence |
| Matching mobile number | MEDIUM | 78% confidence |
| Similar full name | LOW / MEDIUM | ≥ 85% token similarity; MEDIUM when ≥ 95% |
| Similar household record | MEDIUM | Same village, union, upazila and ward, exact household size and comparable income |
| Existing application in the same campaign | MEDIUM / LOW | Own previous application in the campaign, or strengthens a matched beneficiary's same-campaign application |

Signals for the same record are grouped into one candidate with its matching reasons,
confidence, risk classification and review status. A shared campaign alone is not treated as a
duplicate. Preview runs live in the wizard review step and checks run again whenever an
application detail or queue is computed.

**Manual review only.** Detection never changes an application's status and never rejects an
applicant. Authorised reviewers (`duplicates.review`, Administrator only) can **Clear — not a
duplicate** or **Confirm duplicate** with a note (required to confirm). Decisions persist in the
`duplicateReviews` collection keyed by application + matched record, appear in the duplicate tab,
application activity timeline and audit logs, and the application stays in its workflow status
until a reviewer records a reason-based decision. The seeded demo includes:

- a planted record matching by exact NID, mobile, similar name and household (reviewed as
  cleared);
- a planted record matching by exact birth registration number (reviewed as confirmed duplicate,
  application still awaiting a manual decision);
- a planted record with only a similar household record;
- seeded draft applications awaiting completion.

## Document management

`BeneficiaryDocument` records store metadata only: code, beneficiary, optional application,
category (NID front/back, birth certificate, photograph, income certificate, land record,
disability card, house damage photo, other), file name, MIME type, size, source (`DEMO` or
`UPLOAD`), attachment key, review status (`PENDING`, `VERIFIED`, `REJECTED`), uploader,
reviewer, timestamps and notes.

- Safe demo attachments resolve to shipped images under `public/demo/documents/`: NID mockup,
  birth certificate, income certificate, house damage photo and land record. Uploaded files stay
  metadata-only in the browser and render a clearly labelled placeholder.
- `/documents` lists every document with KPIs, search, category/status filters, pagination and a
  preview drawer with metadata, links to the beneficiary and application, verify/reject actions
  (note required to reject) and removal. Documents can be attached from the registry page, the
  beneficiary profile, the application detail page or the document register itself.

## Pages

| Route | Component |
| --- | --- |
| `/beneficiaries` | `components/beneficiaries/beneficiaries-view.tsx` — registry list, search, filters (verification, risk, disaster type, division, campaign), sorting, pagination, profile links, edit, new application, delete. |
| `/beneficiaries/new` | `beneficiary-form-view.tsx` + `beneficiary-form.tsx` — registration form. |
| `/beneficiaries/[id]` | `beneficiary-profile-view.tsx` — profile summary + Overview / Applications / Documents / Activity tabs, verification status actions, edit/new application/delete actions. |
| `/beneficiaries/[id]/edit` | `beneficiary-form-view.tsx` — edit profile. |
| `/applications` | `components/applications/applications-view.tsx` — application queue with 5 KPI tiles, search, five filters, pagination, draft actions. |
| `/applications/new` | `application-form-view.tsx` + `application-wizard.tsx` and `wizard-step-*.tsx`. |
| `/applications/[id]` | `application-detail-view.tsx` — lifecycle tracker, stat tiles, Overview / Documents / Duplicate check / Activity tabs, decision actions, submit/delete dialogs, document drawer and upload dialog. |
| `/applications/[id]/edit` | `application-form-view.tsx` with `applicationId` — edit an existing draft. |
| `/documents` | `components/documents/documents-view.tsx` — document register with drawer, upload dialog and delete confirmation. |

Shared UI pieces: `components/shared/intake-subnav.tsx`, `components/beneficiaries/beneficiary-summary.tsx`,
`components/beneficiaries/beneficiary-photo-field.tsx`, `components/documents/document-preview.tsx`,
`document-gallery.tsx`, `document-drawer.tsx`, `document-upload-dialog.tsx`,
`components/applications/duplicate-summary-panel.tsx`, `application-status-track.tsx` and
`application-status-dialog.tsx`.

## Data layer

- Collections: existing collections plus `documents` and `duplicateReviews`.
- Repositories: `MockApplicationRepository` (now with query/create/update/delete),
  `MockDocumentRepository` and `MockDuplicateReviewRepository` in
  `lib/repositories/mock/intake.repositories.ts`; beneficiary queries support disaster type,
  housing condition and damage category filters, and registration DTOs can link campaigns.
- Services: `applicationService` and `documentService` added; `beneficiaryService` extended with
  `getProfile` (applications, docs, activity, eligibility, stats), duplicate checks and richer
  create/update validation; `eligibilityService`, `portalService`, `dashboardService` and
  `campaignService` migrated to the new application statuses via shared helpers.
- `hooks/use-intake-refresh.ts` revalidates registry, profile, application, document, campaign,
  dashboard, notifications and audit SWR caches after intake mutations.
- Seed `v6` populates extended beneficiary profiles, documents with safe previews, duplicate
  reviews and planted duplicate scenarios.

## Permissions added

| Permission | Administrator | Field Officer |
| --- | --- | --- |
| `applications.view` | Yes | Yes (assigned campaigns only) |
| `applications.manage` (create, edit drafts, submit, delete drafts) | Yes | Yes (assigned campaigns) |
| `applications.review` (workflow decisions) | Yes | No |
| `documents.view` / `documents.manage` (attach, edit metadata, remove) | Yes | Yes (assigned scope) |
| `documents.verify` (verify/reject documents) | Yes | No |
| `duplicates.view` | Yes | Yes |
| `duplicates.review` (clear/confirm matches) | Yes | No |

`/documents` is registered in `ROUTE_PERMISSIONS`, and the `Documents` navigation item now marks
`/applications` and `/documents` as ready. Field officers still cannot register or edit
beneficiaries directly, cannot delete records and cannot decision applications; administrators
have full access.

## Verification for this phase

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | ✅ No type errors |
| Browser flows on `http://localhost:3000` at 966×636 | ✅ Checked with the seeded `v6` data |
| Beneficiary registry & profile | ✅ 51 seeded households listed with new columns/metrics; profile summary, tabs and verification actions render |
| Beneficiary registration | ✅ Empty submit shows field-level validation errors for personal, household, address and disaster fields |
| Applications queue | ✅ 5 KPI tiles, searchable/filterable table and duplicate-review column render; draft rows expose edit/delete |
| Application submission wizard | ✅ New applicant `Test Applicant Rahman` completed all six steps, attached the standard demo documents, previewed duplicate detection (no matches) and submitted as `APP-2026-0071`; beneficiary `BEN-2026-0052` was created automatically |
| Draft editing | ✅ Seeded draft `APP-2026-0067` opens in the wizard prefilled with the existing beneficiary snapshot and documents |
| Workflow decisions | ✅ Submitted application moved `Submitted → Under review` with note; audit and activity update; field officer view hides review actions |
| Duplicate detection & manual review | ✅ Planted matches show grouped reasons, risk and review status; confirming a match with a note persists the decision in the Duplicate check tab while the application stays `Submitted` (never auto-rejected) |
| Documents | ✅ Register loads 264 seeded documents; drawer renders the safe demo preview, metadata and links; verify action persists; attach dialog creates `DOC-2026-0265` |
| Role scoping | ✅ Field Officer sees 25 scoped applications, no register-beneficiary action and no review/duplicate decision controls; Beneficiary portal still loads |
| Regression checks | ✅ Dashboard, campaign list, campaign detail Applications tab and beneficiary portal load without runtime errors |

## Known limitations (by design for this phase)

- Everything remains browser-local (`localStorage`, `rdfps:v6:*`); there is no server session,
  production security or file upload persistence. Uploaded attachments store metadata only.
- Duplicate detection is a deterministic simulation over loaded collections; date of birth and
  address similarity are not scored beyond the listed signals and there are no fuzzy-match tuning
  controls in the UI.
- Only drafts can be edited or deleted; terminal workflow states are locked.
- Application submission requires the full form to validate before saving a draft, so a partial
  draft cannot be persisted from an incomplete step.
- Analytics remain computed client-side from full repository collections.

## Recommended next phase

Phase 07 — Verification, eligibility and distribution workflows built on this intake layer:
schedule field verification visits for `PENDING_VERIFICATION` applications, expose an
eligibility workspace on top of `evaluateBeneficiaryEligibility`, and introduce distribution
scheduling that calls `campaignService.assertCampaignAcceptsDistributions` for `ELIGIBLE`
households.
