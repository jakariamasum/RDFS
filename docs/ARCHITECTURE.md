# Architecture and PostgreSQL readiness

## Current runtime (Phase 16)

ReliefCare is a Next.js 16 App Router client-side demonstration. React pages and components call domain services (`lib/services/*`); services enforce the existing role/permission and self-access policy, validate inputs, orchestrate business rules, and read/write through `repositories` (`lib/repositories/index.ts`). That composition point currently selects `mockRepositories` (`lib/repositories/mock/index.ts`). Each mock adapter fulfills an asynchronous typed contract in `lib/repositories/interfaces.ts` and stores records through the single mock database/storage adapter. No PostgreSQL client, Prisma client, migration, or server API is installed or introduced by this phase.

```text
App routes / UI components
       │ service calls (typed inputs/results)
       ▼
Domain services (authorization, validation, workflows, projections)
       │ repositories: Repositories
       ▼
repositories composition point ──► mockRepositories (current)
                                      ├─ mock adapters
                                      └─ mock database ─► mockStorage
                                                          ├─ localStorage in browser
                                                          └─ memory fallback (SSR/private mode)
```

The auth provider owns UI state and calls `authService`; session storage is accessed through that service, not imported from the mock adapter by React code. This is still demo authentication, not a secure server session. Browser-only operations such as printing, keyboard shortcuts, and scrolling are UI behavior rather than persistence. Report and dashboard aggregates are derived in services and passed to components.

## Layer responsibilities

- **Routes/components:** presentation, interaction state, forms, accessibility, service invocation. Do not import `lib/repositories/mock`, `readTable`, `writeTable`, seed builders, or `mockStorage`.
- **Services:** domain validation, permission enforcement, transitions, derived projections, notification/audit orchestration. Keep rules out of React event handlers.
- **Repository interfaces:** asynchronous persistence contract and transaction boundaries. The current adapter is the source of demo behavior.
- **Mock adapter:** deterministic seed generation, data-versioned browser persistence, cache, validation of stored shape, and in-memory transactional simulation.
- **Future server boundary:** server-only service/use-case calls; authenticate and authorize on every request. Never expose a client-supplied Actor as trusted identity.

## Data ownership and persistence today

`lib/repositories/mock/storage.ts` centralizes browser storage. Business collections use the key pattern `rdfps:v12:<collection>` (the constants are in `lib/constants/app.ts`); the simulated session uses `rdfps:v12:session`. JSON is read/written by `mock/database.ts` only through `mockStorage`. If browser storage is unavailable, the adapter falls back to a process-memory map. `mock/seed.ts` creates a reproducible dataset using its fixed RNG seed; reset operations build fresh seed data.

- **Reset all:** Settings → Demo data → Reset all demo data, or Account menu → Reset demo data. It reseeds all collections and restores the canonical demo session.
- **Restore seed:** Settings → Demo data → Restore original seed. It preserves `users` and `settings`, then reseeds the operational collections.
- These actions are demo-only and require the Administrator demo permission in the current app. They are not a substitute for database backups or production data administration.

## Extension point

Implement server-side Prisma adapters for the interfaces, with `Repositories` composed only in server-only code, then migrate each service invocation to an authenticated Server Action or Route Handler. Keep UI view models stable where possible. Replace browser `authService` semantics with server-managed authentication; do not move credentials or authorization decisions into the browser. Transaction callback contracts in `InventoryRepository.runStockOperation` and `DistributionRepository.runTransaction` are mock simulation contracts, not directly transportable to Prisma: implement their full operation in a server-only transaction-aware service/use case, not by passing executable callbacks over the network.

See [Repository interfaces](./REPOSITORY_INTERFACES.md), [Database schema](./DATABASE_SCHEMA.md), [API contracts](./API_CONTRACTS.md), [Business rules](./BUSINESS_RULES.md), and [Migration plan](./MIGRATION_TO_POSTGRESQL.md).
