# Demo Authentication & Role Permissions (Phase 03)

> **Not production authentication or security.**
>
> Phase 03 implements a frontend demonstration of sign-in, sessions and role
> permissions using the browser-local mock repositories. There is no auth
> provider, no server session, no password hashing, no token signing and no
> database row-level security. Anyone with browser developer tools can read or
> change the stored session. Do not reuse these credentials, this session store
> or these client-side checks in a real deployment, and do not enter real
> personal or sensitive data into the demo.

## Demo accounts

Only these three demonstration accounts can sign in. All share the password
`Demo123!`.

| Role | Email | Password | What the role can reach |
| --- | --- | --- | --- |
| Administrator (`ADMIN`) | `admin@reliefcare.demo` | `Demo123!` | Full demonstration access: every workspace module, all records, audit logs, design system and demo data reset. |
| Field Officer (`FIELD_OFFICER`) | `officer@reliefcare.demo` | `Demo123!` | Only assigned campaigns, the beneficiaries linked to those campaigns, field verification and the distribution view (plus own dashboard and profile). |
| Beneficiary (`BENEFICIARY`) | `beneficiary@reliefcare.demo` | `Demo123!` | Only their personal profile, own applications, notifications, complaints and distribution history through `/portal`. |

The seeded data also contains other staff and beneficiary records (for campaign
managers, verifiers and complaints). Those records are dataset rows only — they
are not demo sign-in accounts and are rejected by the sign-in service.

## What Phase 03 delivers

- **Login page** (`/login`) with credential form, validation, error alert and a
  one-click **demo account selector** for the three canonical accounts.
- **Logout** from the profile menu and the profile page; the session is cleared
  and an audit `LOGOUT` entry is recorded.
- **Demo session management** in `sessionStore` (browser `localStorage`,
  namespaced `rdfps:v5:session`) with signed-in timestamp exposed as
  `session` from `useAuth()`.
- **Current user context** (`AuthProvider`) exposing `user`, service-layer
  `actor`, `status`, `session`, `signIn`, `signOut`, `switchDemoAccount` and
  `resetDemoData`.
- **Role-aware navigation** generated from the central permission matrix
  (`lib/constants/navigation.ts`).
- **Profile dropdown** with My profile, role-specific administration items,
  Switch demo account dialog and Sign out, plus a Demo mode tag.
- **Protected page experience** — unauthenticated visitors are sent to
  `/login?next=…` and returned to the requested page after sign-in when their
  role allows it.
- **Access denied page** (`/access-denied?from=…`) explaining the requested
  page, the signed-in role, the required permission and the pages the role may
  open, with a quick demo account switcher.
- **User profile page** (`/profile`) showing account details, active demo
  session, role scope, granted permissions, workspace pages and demo account
  switching.
- **Persistent DEMO MODE indicator** — an amber strip above the workspace
  topbar on every authenticated page (plus pills on the sign-in screen,
  profile, access denied page and account menu). It states that demo accounts
  and permissions are simulated and are not production authentication or
  security.

## Central permission model

Definitions live in `lib/constants/permissions.ts`:

- `Permission` — union of every capability in the demo (for example
  `campaigns.view`, `beneficiaries.verify`, `portal.view`, `demo.reset`).
- `ROLE_PERMISSIONS` — the single role → permission matrix.
- `ROUTE_PERMISSIONS` — first path segment → required permissions.
- `PERMISSION_LABELS` and `ROLE_DESCRIPTIONS` — human-readable copy for the
  profile and access-denied pages.
- Helpers: `hasPermission`, `hasAnyPermission`, `canAccessRoute`,
  `getRequiredPermissions`, `normalizeRoute`, `getLandingRoute`.

`lib/constants/demo-accounts.ts` holds the canonical demo account definitions
(email, role, summary, scope) used by the sign-in selector, profile and
switcher.

### Role matrix

| Capability | Admin | Field Officer | Beneficiary |
| --- | --- | --- | --- |
| Own profile (`profile.view`) | Yes | Yes | Yes |
| Dashboard (`dashboard.view`) | Yes (workspace-wide) | Yes (assignment-scoped) | No |
| Campaigns view | Yes | Yes (assigned only) | No |
| Campaign create / edit / delete | Yes | No | No |
| Campaign status change | Yes | Yes (assigned only) | No |
| Beneficiaries view | Yes | Yes (assigned / verified only) | No |
| Beneficiary register / edit | Yes | No | No |
| Beneficiary verify / status change | Yes | Yes (assigned / verified only) | No |
| Beneficiary delete | Yes | No | No |
| Applications, verification, eligibility, distribution, inventory, packages, fraud, complaints, reports, field officers, users, settings | Yes | Verification & distribution view only | No |
| Audit logs (`activity.view`) | Yes | No | No |
| Design system (`designSystem.view`) | Yes | No | No |
| Demo data reset (`demo.reset`) | Yes | No | No |
| Beneficiary portal (`portal.view`) | No | No | Yes |

### Enforcement in the shared application layer

Authorization is **not** implemented by hiding sidebar links alone. The same
central policy is read in three places:

1. **Navigation filtering** — `getNavGroupsForRole` / `getNavItemsForRole`
   only render permitted destinations.
2. **Route-level checks** — `authorizeRoute` in
   `lib/services/authorization.ts` is called by `AuthGate` for every workspace
   route. Unauthenticated → `/login?next=…`; authenticated but forbidden →
   `/access-denied?from=…`.
3. **Service-layer checks** — every service method calls
   `requirePermission`, `requireSelf` or `requireAnyPermission` from the same
   authorization module and throws `PermissionError` when denied. Bypassing the
   UI and calling a service directly still fails. Examples:
   - `campaignService.list/listAll/getById/changeStatus` scope field officers
     to campaigns where the officer is `coordinatorId === actor.id` or listed in
     `assignedOfficerIds`; other campaigns throw
     `PermissionError`.
   - `beneficiaryService.list/getById/changeStatus` scope field officers to
     households whose `campaignIds` intersect their assigned campaigns or where
     `verifiedBy === actor.id`; registry writes require `beneficiaries.manage`
     or `beneficiaries.delete`, which only Admin holds.
   - `dashboardService.getSummary` filters campaigns, beneficiaries,
     applications, distributions, fraud alerts and complaints to the field
     officer's assignment and omits fraud, complaint, inventory and audit
     metrics the role cannot view. Admin sees the unscoped workspace summary.
   - `portalService.getData` resolves the beneficiary from `actor.id` and
     returns only that household's applications, distributions, notifications
     and complaints. Portal and notification mutation methods require
     `portal.view` or `requireSelf`.
   - `userService.getProfile` looks up the profile by `actor.id` only, so a
     role can never read another account's profile.
   - `demoService.resetDemoData` requires `demo.reset` (Admin only).
   - `auditService.list` requires `activity.view` (Admin only).

These are still **client-side simulated checks** — they demonstrate the shape
of a real authorization layer and keep the UI honest, but they are not a
security boundary.

## Session and data storage

- `DATA_VERSION` is now `v5` (bumped in Phase 05 for the extended campaign management
  model). Demo sessions and collections now live under `rdfps:v5:*`.
- Sessions are stored at `rdfps:v5:session` as `{ userId, signedInAt }`.
- Seeds and collections are
  stored under `rdfps:v5:<collection>` in `localStorage` (falling back to
  in-memory storage when storage is unavailable).
- `Reset demo data` (Admin → account menu or profile) rebuilds every collection
  from the deterministic seed and re-establishes the admin session.

## Production replacement checklist

1. Replace `authService` with a real server-side auth stack (for example
   Better Auth on Postgres) issuing HttpOnly cookies; hash passwords with the
   provider's built-in hashing.
2. Move `ROLE_PERMISSIONS` / `authorizeRoute` / `requirePermission` behind
   server route handlers or server actions, resolving the actor from the
   verified session — never from client-supplied ids or roles.
3. Enforce resource ownership and assignment rules in database queries or row
   level security (field officer ↔ assigned campaign ↔ household).
4. Keep the demo mode indicator out of production builds; remove the shared
   demo password and demo account selector.
5. Add rate limiting, audit logging of denied attempts and CSRF protection.
