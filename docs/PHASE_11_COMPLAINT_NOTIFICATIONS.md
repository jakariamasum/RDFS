# Phase 11 — Complaint management and notifications

Phase 11 adds a complete beneficiary grievance module and a notification center across the ReliefCare
workspace. Beneficiaries raise complaints from the portal; administrators triage, assign, investigate
and resolve them with internal notes, evidence metadata and a full investigation history. Relevant
business operations generate mock notifications that respect per-user preferences, and email, SMS and
push delivery is clearly labelled as simulated.

> **Not production authentication or security.** Credentials, sessions, permissions, complaints,
> notifications and preferences are simulated in browser-local storage under `rdfps:v11:*`.
> Evidence uploads record file metadata only — no file is uploaded. Email, SMS and push delivery is
> simulated — no message leaves the browser.

## Routes

| Route | Role | Purpose |
| --- | --- | --- |
| `/complaints` | Administrator (`complaints.view`) | Complaint dashboard — KPIs, status pipeline, trend chart, category breakdown, recent complaints, unassigned queue and investigator workload. |
| `/complaints/list` | Administrator (`complaints.view`) | Complaint list — search, status / priority / category / investigator filters, sorting and pagination. |
| `/complaints/[id]` | Administrator (`complaints.view`; manage actions require `complaints.manage`) | Complaint details — description, evidence, investigation history, internal notes, assignment, priority, status updates, resolution and related records. |
| `/portal` → **My complaints** | Beneficiary (`portal.view`) | Submit a complaint, view own complaints, open details, follow progress and see the resolution. |
| `/notifications` | Any authenticated user (`profile.view`) | Notification center — read / unread, mark all as read, category filters, search, pagination, history, related record navigation and preferences. |

The topbar bell menu lists recent notifications with their category, simulated channel labels and a
**View all notifications** link to the notification center.

## Beneficiary complaints

### Categories

| Category | Label |
| --- | --- |
| `RELIEF_NOT_RECEIVED` | Relief not received |
| `INCORRECT_PACKAGE` | Incorrect relief package |
| `INCORRECT_QUANTITY` | Incorrect item quantity |
| `UNFAIR_DISTRIBUTION` | Unfair distribution |
| `OFFICER_MISCONDUCT` | Field Officer misconduct |
| `APPLICATION_REJECTION` | Application rejection |
| `VERIFICATION_ISSUE` | Verification issues |
| `OTHER` | Other concerns |

Each category carries a description and guidance in `lib/constants/complaints.ts`; a recommended
priority is applied when the beneficiary does not pick one.

### Complaint information

Complaint ID (`CMP-YYYY-NNNN`), beneficiary, linked campaign (restricted to campaigns the household
is enrolled in), category, subject, description, evidence attachments (label, file name, type, size —
metadata only), submission date, priority, assigned investigator, status, resolution, resolution date,
public investigation history and administrator-only internal notes.

### Statuses and transitions

`SUBMITTED → UNDER_REVIEW → ASSIGNED → INVESTIGATING → RESOLVED | REJECTED → CLOSED`

| Status | Allowed next statuses |
| --- | --- |
| `SUBMITTED` | `UNDER_REVIEW`, `ASSIGNED`, `RESOLVED`, `REJECTED`, `CLOSED` |
| `UNDER_REVIEW` | `ASSIGNED`, `INVESTIGATING`, `RESOLVED`, `REJECTED`, `CLOSED` |
| `ASSIGNED` | `INVESTIGATING`, `UNDER_REVIEW`, `RESOLVED`, `REJECTED` |
| `INVESTIGATING` | `ASSIGNED`, `UNDER_REVIEW`, `RESOLVED`, `REJECTED` |
| `RESOLVED` | `CLOSED`, `INVESTIGATING` |
| `REJECTED` | `CLOSED`, `UNDER_REVIEW` |
| `CLOSED` | Terminal |

Business rules enforced in `lib/services/complaint.service.ts`:

- `INVESTIGATING` requires an assigned investigator.
- `RESOLVED` and `REJECTED` require an outcome text (10–1,000 characters) that the beneficiary sees.
- Reassignment is only possible while a complaint is open; `CLOSED` complaints cannot change
  priority, receive internal notes or receive new evidence.
- Internal notes (2–1,000 characters) are stored separately from public history and are marked
  `internal` in the investigation history.

### Administrator features

- Complaint dashboard, complaint list and complaint details.
- Assignment / reassignment to an active administrator with workload counts.
- Internal notes (hidden from the beneficiary).
- Investigation history combining public status events and internal events.
- Evidence metadata attachments from the investigation (marked **internal**).
- Status updates, resolution and rejection with mandatory outcome text.
- Priority management with guidance per priority.
- Submit complaint receipt, assignment, status change, resolution and rejection generate simulated
  notifications for the beneficiary; assignment notifies the investigator.

### Beneficiary features

- Submit a complaint from the portal with category, optional campaign, subject, description, urgency
  and up to five evidence attachments (metadata only).
- View own complaints, open a detail drawer, follow the five-step progress timeline
  (submitted → under review → investigator assigned → investigation → resolution), read public
  updates and see the resolution or rejection reason.
- **Beneficiaries never receive internal notes or internal investigation events.** The service
  strips them with `toBeneficiaryComplaintView` before the portal data leaves the service layer, and
  beneficiary-visible attachments are limited to household evidence (`source: 'BENEFICIARY'`).

## Notifications

### Categories

| Category | Label | Simulated channels (when enabled) |
| --- | --- | --- |
| `APPLICATION_UPDATE` | Application update | Email, SMS |
| `VERIFICATION_UPDATE` | Verification update | SMS |
| `ELIGIBILITY_DECISION` | Eligibility decision | Email, SMS |
| `DISTRIBUTION_UPDATE` | Distribution update | SMS |
| `COMPLAINT_UPDATE` | Complaint update | Email |
| `CAMPAIGN_ANNOUNCEMENT` | Campaign announcement | Email, SMS, Push |
| `SYSTEM` | System notification | Email |
| `FRAUD_INVESTIGATION_ASSIGNMENT` | Fraud investigation assignment | Email, Push |

### Features

- Read / unread state with unread counts on the bell menu, notification center and portal notices.
- Mark one notification as read or **Mark all as read**.
- Category filter chips with unread/total counts, read-state filter (All / Unread / Read), search
  across title, message, category label and related record label, and pagination (history).
- Related record navigation: each notification can link to the complaint, fraud alert, campaign,
  distribution, inventory, portal or dashboard it refers to.
- Notification preferences: per-category in-app toggles (`SYSTEM` is always on) and per-channel
  toggles for **simulated** Email, SMS and Push delivery. Preferences are stored per user and
  respected by the dispatch helper before a notification is created.
- Simulated channels are labelled everywhere: channel chips read “Email · simulated”, “SMS ·
  simulated” and “Push · simulated”.

### Mock notification generation

`dispatchNotification` / `dispatchNotificationToUsers` in `lib/services/notification.service.ts`
create notifications for relevant business operations:

| Business operation | Category | Recipient |
| --- | --- | --- |
| Complaint submitted | `COMPLAINT_UPDATE` | Beneficiary (receipt) and active administrators |
| Complaint assigned | `COMPLAINT_UPDATE` | Investigator (assigned to you) and beneficiary |
| Complaint status changed / resolved / rejected / closed | `COMPLAINT_UPDATE` | Beneficiary |
| Application submitted / reviewed / document verified or rejected | `APPLICATION_UPDATE` | Beneficiary |
| Application verified, beneficiary status changed, field verification events | `VERIFICATION_UPDATE` | Beneficiary / field officer |
| Eligibility assessment and override outcomes | `ELIGIBILITY_DECISION` | Beneficiary |
| Distribution confirmed, completed or cancelled | `DISTRIBUTION_UPDATE` | Beneficiary |
| Campaign status announcements | `CAMPAIGN_ANNOUNCEMENT` | Campaign coordinator and assigned officers |
| Fraud alert assigned to an investigator | `FRAUD_INVESTIGATION_ASSIGNMENT` | Investigator |
| Seed data and system notices | `SYSTEM` | Seeded per user |

Dispatch fails closed for unknown users, skips categories the recipient disabled (except `SYSTEM`)
and records only the channels enabled in the recipient's preferences. In-app delivery is stored in
the `notifications` collection; external channels are labels only.

## Data layer

- `lib/types/index.ts` — new complaint categories, statuses, event kinds, attachment sources,
  `ComplaintAttachment`, `ComplaintInternalNote`, `ComplaintEvent`, `Complaint`, `ComplaintRow`,
  `ComplaintAssignee`, `ComplaintQuery`, dashboard and detail types, input types,
  `ComplaintBeneficiaryView`, notification categories/severities/channels/related record types,
  extended `Notification`, `NotificationPreference`, `NotificationQuery`, `NotificationCenterData`
  and `PortalCampaignOption`.
- `lib/constants/complaints.ts` — category metadata and guidance, status order/transitions,
  priority guidance, validation limits and notices.
- `lib/constants/notifications.ts` — category metadata, channel metadata, simulated notice,
  default preferences, channel computation.
- `lib/constants/labels.ts` — updated complaint category and status metadata.
- `lib/constants/permissions.ts` — added `complaints.manage` (admin-only), `/notifications` route
  permission (`profile.view`).
- `lib/constants/navigation.ts` — Complaints marked `ready`; Notifications added to Overview.
- `lib/constants/app.ts` — `DATA_VERSION = 'v11'`.
- `lib/repositories/interfaces.ts`, `mock/support.repositories.ts`, `mock/index.ts` — complaint
  create/update, notification findById/createMany, `NotificationPreferenceRepository`.
- `lib/repositories/mock/database.ts` — shape checks for complaints, notifications and
  notification preferences.
- `lib/repositories/mock/seed.ts` — 14 seeded complaints across all seven statuses and eight
  categories (including two for the demo beneficiary), internal notes, public history and evidence;
  seeded notifications covering all eight categories with related records and simulated channels;
  seeded preferences for every user.

## Services and pages

- New: `lib/services/complaint.service.ts` (`complaintService`, `toBeneficiaryComplaintView`).
- Extended: `lib/services/notification.service.ts` (notification center, preferences, dispatch),
  `lib/services/portal.service.ts` (complaint views and enrolled campaign options),
  `lib/services/dashboard.service.ts` (open complaint count uses the new statuses).
- Converted existing mock notifications (application, beneficiary, document, campaign, eligibility
  and verification services) to `dispatchNotification`; added distribution and fraud-assignment
  notifications.
- Routes and components: `app/(app)/complaints/*`, `components/complaints/*`,
  `components/portal/complaints-panel.tsx`, `submit-complaint-dialog.tsx`,
  `complaint-detail-drawer.tsx`, `app/(app)/notifications/page.tsx`,
  `components/notifications/*`; updated `notifications-menu.tsx` and `portal-notices-panel.tsx`.
- Also fixed a pre-existing duplicate React key in `approved-package-panel.tsx` (package item lines
  were keyed by distribution id alone).

## Seed data

`DATA_VERSION` is **`v11`**. Older `rdfps:v10:*` demo data is ignored and a fresh seed is created
under `rdfps:v11:*` containing 14 complaints (`CMP-2026-0001`–`CMP-2026-0014`), seeded notifications
across all eight categories for each role, notification preferences for every user and matching
audit entries.

## Verification

| Check | Result |
| --- | --- |
| `pnpm exec tsc --noEmit` | No type errors |
| Complaint dashboard | 14 seeded complaints, open/unassigned/high-priority/resolved KPIs, six-month trend chart, status pipeline, category breakdown, recent list, unassigned queue and investigator workload |
| Complaint list | Search, filters, sort and pagination render seeded rows with status, priority, category, investigator and internal-note counts |
| Complaint detail (admin) | Description, evidence, history and internal notes visible; beneficiary evidence marked Household evidence |
| Assignment | Assigned `CMP-2026-0001` to Md. Rafiqul Islam; status moved to Assigned, history event recorded, toast shown, investigator workload updated, assignment notification created for the assignee |
| Internal note | Added note; appears in Internal notes and as an internal history event; audit entry created |
| Evidence metadata | Attached `register-extract.pdf` metadata (248 KB); listed as Investigation · internal; history event recorded |
| Status workflow | Investigating (with public progress note) then Resolved with mandatory resolution text; status badge, resolution date and resolution panel updated |
| Priority management | Changed `CMP-2026-0015` from Medium to High; badge and history updated |
| Portal submission | Beneficiary submitted `CMP-2026-0015` with a Verification issues category and an evidence attachment; receipt notification appeared in portal notices; new complaint appeared in My complaints with 1 open |
| Beneficiary privacy | Portal complaint drawer showed progress steps, public updates and household evidence only — zero occurrences of internal notes, internal history or administrator evidence |
| Portal tracking | Complaint progress timeline and public updates render for active and resolved complaints |
| Notification center | Category chips and counts, read-state filter (All 7 / Unread 1 / Read 6), search, Mark as read, Mark all as read, pagination and preferences render |
| Related navigation | “Open related record” on the complaint notification navigated to the complaint detail page |
| Preferences | Turning off Campaign announcement persisted; turning off Complaint update suppressed the admin's new-complaint notification (history stayed at 7 while the beneficiary still received her receipt notice); preference restored afterwards |
| Bell menu | Unread badge, category labels, simulated channel labels, Mark all read and View all notifications link verified |
| Beneficiary portal packages | Duplicate React key error no longer appears after the package item key fix |

## Known limitations

- All data, preferences and notifications are browser-local (`localStorage`, `rdfps:v11:*`); there is
  no server, email, SMS or push transport. Channels are simulated labels only.
- Evidence attachments record metadata only (label, file name, type, size); no file content is
  stored or previewed.
- Complaint notifications are generated by mock business operations inside the same browser; they
  are not delivered outside the demonstration.
