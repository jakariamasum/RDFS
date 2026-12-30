# Phase 07 — Verification and Eligibility Management

Phase 07 adds the complete field verification workflow and the persisted eligibility
assessment workflow on top of the Phase 06 beneficiary and application modules. Every
record stays interconnected: a field verification report updates the application, the
household record and the automatic eligibility assessment, and those changes flow into the
beneficiary profile, campaign detail pages, dashboards and the beneficiary portal.

> **Demo only.** Authentication, sessions, authorization, GPS coordinates and evidence
> attachments are simulated in the browser (`rdfps:v7:*`). Evidence files are metadata only
> and no real identity data is shown. See [`DEMO_AUTHENTICATION.md`](./DEMO_AUTHENTICATION.md).

## Roles & permissions

| Permission | Admin | Field Officer | Beneficiary |
| --- | --- | --- | --- |
| `verification.view` | ✅ | ✅ | — |
| `verification.manage` — assign / reassign, set deadlines, review reports | ✅ | — | — |
| `verification.submit` — conduct visits, add field notes, submit reports | ✅ | ✅ | — |
| `eligibility.view` | ✅ | — | — |
| `eligibility.assess` — run automatic assessments | ✅ | — | — |
| `eligibility.override` — override a result with a mandatory reason | ✅ | — | — |

Route guards follow the same matrix: `/verification` and `/verification/queue` require
`verification.view`; `/verification/assignments` shows an access notice unless the signed-in
account has `verification.manage`; `/eligibility` and `/eligibility/history` require
`eligibility.view`. Field officers only ever see verification cases assigned to them — the
service layer enforces the scope, not just the UI.

## Data layer

### New collections (`rdfps:v7:*`)

| Collection | Shape |
| --- | --- |
| `verificationCases` | `VerificationCase` — case code (`VER-2026-0001`), application, household, campaign, workflow `status`, `priority`, assignment fields, `deadline`, submitted `report`, administrator `review` and a full `history` timeline. |
| `eligibilityAssessments` | `EligibilityAssessment` — assessment code (`ELG-2026-0001`), application, household, campaign, `result`, `automaticResult`, `explanation`, `criteria[]`, assessment / review metadata, `rulesSnapshot`, `overrides[]` and `history[]`. |

`DATA_VERSION` is now `v7`; earlier `rdfps:v6:*` data is ignored and a fresh interconnected
seed is created.

### Verification statuses

`PENDING → IN_PROGRESS → VERIFIED | REJECTED | REQUIRES_INVESTIGATION`

- **PENDING** — case opened (application sent for field verification) and awaiting an officer
  or a visit.
- **IN_PROGRESS** — the assigned officer started the visit, or an administrator returned a
  report for re-verification.
- **VERIFIED** — a field report confirmed identity, household, address, disaster damage and
  income. The application moves to `VERIFIED`, the household is marked verified when pending,
  and the eligibility assessment runs automatically.
- **REJECTED** — the field visit could not verify the household; the application is rejected
  with the officer's remarks as the recorded reason.
- **REQUIRES_INVESTIGATION** — discrepancies need follow-up; the application stays
  `PENDING_VERIFICATION` and the officer can submit a follow-up report.

### Verification form fields

1. Verification date.
2. Identity — NID sighted, name matches, photograph matches, notes.
3. Household — verified member count, children / elderly / disability counts, matches
   declared composition, notes.
4. Address — matches declared address, landmark, GPS latitude / longitude (demonstration only,
   can be filled from demo points), notes.
5. Disaster damage — observed house damage level, matches declared, notes.
6. Income — verified monthly income, matches declared, notes.
7. Supporting evidence — one or more evidence items (type, label, optional metadata-only
   file), previewed with the safe demo mockups. At least one item is required.
8. Officer remarks and outcome (`VERIFIED`, `REQUIRES_INVESTIGATION`, `REJECTED`).

A `VERIFIED` outcome requires every confirmation switch (identity, household, address,
disaster damage, income) to be on. Non-verified outcomes require a longer explanation in the
remarks.

### Eligibility criteria (campaign-specific)

Every campaign's `eligibilityRules` now includes the Phase 07 criteria in addition to the
existing income ceiling (`maxMonthlyIncomeBdt`), household size range and verification /
application rules:

| Rule | Criterion evaluated | Failure handling |
| --- | --- | --- |
| `requireAffectedArea` | Household address falls in the campaign's upazila and a covered ward, village or union. | Blocking → automatic `INELIGIBLE`. |
| `requireVerifiedApplication` | Application has a completed verification (report accepted or application verified). | `PENDING` until verification completes. |
| `requireVerifiedHousehold` + household bounds | Household record verified, size within range, field-counted composition matches. | Blocking → automatic `INELIGIBLE`. |
| `maxMonthlyIncomeBdt` | Declared and field-verified monthly income within the ceiling. | Blocking → automatic `INELIGIBLE`. |
| `requireRequiredDocuments` | An accepted national ID / birth certificate and photograph are on file. | `REQUIRES_REVIEW` — administrator decides. |
| `requireNoConfirmedDuplicate` | No duplicate match was confirmed for the application. | `REQUIRES_REVIEW` (distribution restriction). |
| `excludeOpenFraudAlerts` | No open high / critical fraud alert for the household. | `REQUIRES_REVIEW`. |

The rules are editable from **Campaigns → campaign → Eligibility → Edit rules** and from the
campaign form. Every assessment stores the rules snapshot it was evaluated against; if the
campaign rules change later the assessment detail shows a re-evaluation against the current
rules and offers to run a new assessment.

### Eligibility results

`PENDING`, `ELIGIBLE`, `INELIGIBLE`, `REQUIRES_REVIEW`

- **ELIGIBLE** — all required criteria pass. The application becomes `ELIGIBLE`, which flows
  into dashboards, campaign pages and the beneficiary portal.
- **INELIGIBLE** — a blocking criterion failed (affected area, income, household, verified
  application). The application becomes `INELIGIBLE`. Every automatic decision includes the
  criteria it was derived from and a written explanation.
- **REQUIRES_REVIEW** — only soft criteria failed (documents, confirmed duplicate, fraud
  alert). The application stays `VERIFIED` until an administrator records a decision.
- **PENDING** — verification is incomplete or the result was suspended because a verification
  report was returned for re-verification.

### Administrative overrides

Administrators with `eligibility.override` can override any assessment to a different result.
A reason of at least 10 characters is mandatory. Each override records:

- previous result → new result, the reason, the administrator and the timestamp;
- an entry in the assessment `history` and the workspace audit log;
- a status update on the linked application (and beneficiary notification) so the outcome
  propagates everywhere.

## Screens

| Route | Purpose |
| --- | --- |
| `/verification` | **Verification dashboard** — open cases, unassigned, overdue, reports awaiting review, completion rate, officer workload, upcoming deadlines, review queue and recent activity. |
| `/verification/assignments` | **Assignment management** (administrators) — assign, reassign, set deadlines and monitor progress for every case. |
| `/verification/queue` | **Verification queue** — searchable and filterable list of cases; field officers see only their assigned cases. |
| `/verification/[id]` | **Verification details** — beneficiary / application snapshot, assignment, report, evidence, linked records (application, household, eligibility assessment) and timeline. |
| `/verification/[id]/form` | **Field verification form** — the full field report capture for the assigned officer. |
| `/eligibility` | **Eligibility dashboard** — result KPIs, assessment queue with "Run assessment" for verified applications, campaign criteria overview and recent activity. |
| `/eligibility/[id]` | **Eligibility details** — result, explanation, passed / failed criteria, assessment date, reviewing officer, override history, assessment history, rules snapshot and verification summary. |
| `/eligibility/history` | **Assessment history** — every automatic assessment, override and suspended result with filters. |

A shared section switcher (`VerificationSubnav`) links the verification and eligibility
screens and hides items the current role cannot open. The application detail page now also
links to the linked verification case and eligibility assessment.

## Services & files

- `lib/services/eligibility-rules.ts` — pure criteria engine (`evaluateEligibilityRules`),
  shared by the seed, automatic assessments and the "re-evaluate against current rules" view.
- `lib/services/verification.service.ts` — `verificationService` (`list`, `getDashboard`,
  `getDetail`, `listFieldOfficers`, `assign`, `setDeadline`, `start`, `addNote`,
  `submitReport`, `reviewReport`) and `ensureVerificationCaseForApplication`.
- `lib/services/eligibility.service.ts` — existing household evaluation plus
  `eligibilityService` (`list`, `getDashboard`, `getDetail`, `assess`, `override`,
  `listHistory`).
- `lib/services/application.service.ts` — opening a verification case when an application is
  sent for field verification; application detail now includes the linked case and
  assessment.
- `lib/repositories/mock/verification.repositories.ts` — mock repositories for
  `verificationCases` and `eligibilityAssessments`.
- `lib/constants/verification.ts` — workflow constants, reporting labels, evidence templates
  and demo GPS points.
- `components/verification/*`, `components/eligibility/*` — screens and dialogs.

## Verification performed

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | ✅ No type errors |
| `pnpm exec next build` | ✅ Production build completes with the new routes |
| Browser: admin assigns case `VER-2026-0002` to a field officer with a deadline | ✅ Assignment saved and shown in the table and toast |
| Browser: field officer (Sabina Akter) opens the assigned case, loads the field verification form | ✅ Form prefilled from the application; validation blocks `VERIFIED` until all confirmation switches are on |
| Browser: submit field report with GPS demo point, evidence and remarks | ✅ Report `VERIFIED`, application became `ELIGIBLE`, automatic assessment `ELG-2026-0042` — `Eligible` |
| Browser: admin accepts a submitted report | ✅ Review decision recorded and timeline updated |
| Browser: admin returns a `REQUIRES_INVESTIGATION` report for re-verification | ✅ Case back to `IN_PROGRESS`, review `RETURNED`, application stays `PENDING_VERIFICATION` |
| Browser: eligibility dashboard, assessment detail, override dialog | ✅ Filters and "Run assessment" work; override requires a reason of 10+ characters and updates application status, override history and assessment history |
| Browser: assessment history & application detail workflow links | ✅ History lists automatic assessments, overrides and suspended results; application detail links to `VER-*` and `ELG-*` |
| Browser: campaign Eligibility tab | ✅ New criteria cards render alongside the existing rules |
| Regression | ✅ Admin dashboard, campaign detail and other modules render after `Reset demo data` (fresh `rdfps:v7` seed) |

## Known limitations (by design)

- Client-side mock repository only — no server-side persistence or real file uploads.
- GPS fields are manual inputs / demo points; the browser location API is not used.
- Eligibility assessment runs client-side against the in-memory collections.
- Manual application status changes from the legacy application review dialog can still move
  an application to `VERIFIED`, `ELIGIBLE` or `INELIGIBLE`; those applications appear in the
  eligibility dashboard as "Not assessed" and can be assessed with "Run assessment".
