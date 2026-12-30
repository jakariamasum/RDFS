# Future API contracts (proposal only)

There is no application API or Server Action persistence boundary in this phase; the UI calls client-side services over mock repositories. These endpoints are a design for later implementation, not deployed routes. Use authenticated server-side services and derive actor ID/role from verified session claims. Ignore any client-supplied actor, role, ownership, status, timestamps, entitlement state or computed money values.

## Proposed resources

| Resource | Proposed operations |
|---|---|
| `/api/campaigns` | GET filtered/page query; POST create; `/[id]` GET/PATCH; explicit lifecycle action endpoint for activate/pause/complete/cancel |
| `/api/beneficiaries` | GET scoped list; POST; `/[id]` GET/PATCH; status transition action |
| `/api/applications` | GET scoped list; POST/submit; `/[id]` GET/PATCH; review/status action |
| `/api/verifications` | GET work queue; POST assign/schedule; `/[id]` submit report/review action |
| `/api/eligibility-assessments` | GET; POST evaluate; `/[id]` review/override action with reason |
| `/api/inventory` | GET; POST/PATCH item; explicit receive/adjust/transfer/reserve/release commands |
| `/api/relief-packages` | GET/POST/PATCH package and child lines |
| `/api/distributions` | GET; POST create/reserve; `/[id]/confirm`, `/complete`, `/cancel` explicit transitions |
| `/api/fraud-rules`, `/api/fraud-alerts` | read/manage rules; run authorized evaluation; assign/investigate/resolve/dismiss alerts |
| `/api/complaints` | GET scoped; POST; `/[id]` status/assignment/note/resolution actions |
| `/api/notifications` | GET current recipient; PATCH own read state/preferences |
| `/api/audit-logs` | GET authorized, filtered, paginated records; no mutation endpoint |

## Request/response standards

- JSON request and response; UUID path IDs; UTC ISO-8601 timestamps; explicit `page`, `pageSize`, `sortBy`, `sortDirection`, and filter parameters with allowlisted values and bounded page size.
- Validate content type, shape, lengths, enums, numeric precision/range, IDs and cross-field invariants server-side. Reject unknown writable fields. Return normalized DTOs, never Prisma records or secrets.
- Use `400` for malformed input, `401` unauthenticated, `403` unauthorized, `404` inaccessible or absent resources (avoid existence leaks), `409` uniqueness/state conflicts, and `422` valid syntax violating business rules; generic `500` without internals.
- Use idempotency keys on commands that create distributions or trigger external side effects. Store the key, actor, request hash and result under a unique constraint; replay same request result, reject key reuse with a different payload.
- Use optimistic concurrency (`version` or `updatedAt`/ETag) for concurrent edits; return `409` on stale writes.
- Paginate large collections and include stable ordering (timestamp plus UUID tie-breaker). Never send full tables to the browser for client-side authorization/filtering.

## Authentication and authorization

Add real server-managed authentication in a separately approved phase. Every endpoint enforces both authentication and the permission/ownership policy for that operation and target resource. Field officer scopes must be applied in the database query, not merely after fetching all rows. Beneficiary self-service queries must filter by the verified identity-to-beneficiary mapping. Recheck active account status and policy when processing writes. Use CSRF protections appropriate to cookie sessions, secure HttpOnly cookies, rate limits for sensitive routes, and audit security-relevant transitions. The current demo sign-in and route guard are not production controls.

## Error / transaction model

Distribution creation, stock change, entitlement mutation and audit append form one database transaction. Return success only after commit. On a conflict or validation failure, roll back all writes; no side-effect notification should describe an uncommitted event. Queue non-critical notifications after commit via an outbox if guaranteed delivery is required. See [Business rules](./BUSINESS_RULES.md) and [Migration](./MIGRATION_TO_POSTGRESQL.md).
