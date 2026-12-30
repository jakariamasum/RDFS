# Migration to PostgreSQL + Prisma (future work)

**Phase 16 is readiness and documentation only.** It deliberately does not install PostgreSQL/Prisma, create a schema, provision a database, change the active mock repository, or replace local demo data.

## Recommended architecture

- PostgreSQL as the durable relational source of truth; Prisma Client used only in server-only code.
- Server-side domain/use-case services own authorization and business logic. Routes or Server Actions validate inputs and invoke services; client UI never imports Prisma or repositories.
- Prisma repositories implement the contracts in `lib/repositories/interfaces.ts`; add explicit transaction-aware use cases instead of trying to pass current mock callback functions across a network boundary.
- Real authentication must be selected and implemented before exposing sensitive data. Derive actor identity from verified server sessions, and enforce resource-scoped authorization in each use case and query.
- Database audit/event data and inventory ledger are durable/append-only. Use an outbox for reliable asynchronous notification delivery where needed.

## Ordered migration plan

1. **Approve security and product policies:** identity provider/session lifecycle, role provisioning, data retention, PII handling, uniqueness semantics for national identifiers, tenant/org boundaries, cancellation/reissue rules, money/quantity precision, backup/restore and incident response.
2. **Provision isolated development PostgreSQL** through the project's approved integration path; set secrets only in project environment management. Confirm backup, access and network policy. Do not use demo accounts/passwords as real credentials.
3. **Add Prisma tooling and schema** from [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md); define enums, FKs, checks, unique constraints and indexes. Add custom SQL migrations for partial unique indexes and any unsupported constraint.
4. **Build and test server identity/authorization** before exposing production data. Verify allowed and denied paths for each role and cross-tenant/resource access.
5. **Implement server-only repositories and use cases**, starting with low-risk read-only lists, then user/campaign/intake, verification/eligibility, inventory/packages, distribution, fraud/complaints, notifications/audit. Build contract tests against mock and SQL adapters.
6. **Implement migration/import tooling separately:** map existing deterministic demo records only if explicitly requested; production migration should use verified data, UUID mapping, dedupe review and dry-run/reconciliation reports. Browser localStorage is per browser and cannot be treated as a central database export.
7. **Cut over behind explicit environment/config selection** only after migrations, auth, API boundary and tests are ready. Keep mock mode selectable for demos, but never silently fall back to mock in production after database/auth failure.
8. **Operate safely:** monitor errors and transaction conflicts, backups/PITR, least-privilege DB roles, migrations in deployment pipeline, rollback procedure, privacy/retention, audit integrity and recovery exercises.

## Migration mechanics

- Use versioned Prisma migrations committed with the code. Review generated SQL; custom indexes/checks belong in migration SQL. Apply to a disposable development database first, then staging and production through controlled deployment jobs.
- Prefer expand/migrate/contract for schema changes: add backward-compatible nullable/new columns and tables, dual-read/write only where justified, backfill with resumable batches, validate counts/constraints, switch readers, then remove obsolete schema in a later release.
- Wrap distribution, entitlement, stock ledger and audit mutations in one database transaction. Avoid external calls inside retryable transactions; enqueue after-commit work with an outbox.
- Use unique constraints as race-safe rules, not only application checks. Use transactional code/sequence generation, never `MAX(code)+1` across concurrent writers.
- Keep dates as UTC/explicit timezone-aware instants; business calendar dates (campaign start/end) use SQL `date`. Make currency unit and rounding explicit; current numeric BDT amount fields must not be blindly cast to float.

## Out of scope / remaining

No live database, Prisma schema/client, generated migrations, API routes, real authentication, server session, authorization enforcement on a server, data import, production deployment, or data backup is included. Those are future implementation and security review items; this change only makes the present mock architecture explicit, keeps the current app operable and documents the target.
