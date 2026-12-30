# Repository interfaces

The authoritative TypeScript contracts are in `lib/repositories/interfaces.ts`; `lib/repositories/index.ts` is the single adapter composition point. `Repositories` is currently populated by `mockRepositories`, and every contract method returns a Promise. User-facing modules call services, not concrete repositories.

| Required domain contract | Current interface / property |
|---|---|
| UserRepository | `UserRepository` / `repositories.users` |
| CampaignRepository | `CampaignRepository` / `campaigns` |
| BeneficiaryRepository | `BeneficiaryRepository` / `beneficiaries` |
| ApplicationRepository | `ApplicationRepository` / `applications` |
| VerificationRepository | `VerificationRepository` / `verifications` and `verificationCases` |
| EligibilityRepository | `EligibilityAssessmentRepository` / `eligibilityAssessments` |
| InventoryRepository | `InventoryRepository` and `InventoryTransactionRepository` / `inventory`, `inventoryTransactions` |
| ReliefPackageRepository | `ReliefPackageRepository` / `reliefPackages` |
| DistributionRepository | `DistributionRepository`, `DistributionEntitlementRepository` / `distributions`, `distributionEntitlements` |
| FraudRuleRepository | `FraudRuleRepository` / `fraudRules` |
| FraudAlertRepository | `FraudAlertRepository` / `fraudAlerts` |
| ComplaintRepository | `ComplaintRepository` / `complaints` |
| NotificationRepository | `NotificationRepository`, `NotificationPreferenceRepository` / `notifications`, `notificationPreferences` |
| AuditRepository | `AuditLogRepository` / `auditLogs` |

Additional contracts: document, duplicate-review, verification-case, inventory-transaction, notification-preference and settings repositories. Names are intentionally specific to current models; no new database-specific contract is required to use the current app.

## Contract conventions

- UUIDs identify persisted records; `ISODate` values are ISO-8601 strings at the current app boundary.
- Repository methods are asynchronous and return typed entities, `null` for an absent optional lookup, booleans for deletion, or typed paginated results.
- Create/update input DTOs exclude server-generated identifiers/codes/timestamps and non-writable fields where the current domain defines DTOs. Never accept unrestricted client objects at a future HTTP boundary; parse and allowlist writable fields there.
- Preserve existing service-level validation and role scoping; database repositories must not silently broaden results.
- `AuditLogRepository` exposes append/read operations only. Maintain append-only behavior in SQL grants as well as application code.

## Replacing the mock adapter

1. Create server-only Prisma repository adapters implementing these interfaces; keep mock modules out of server production imports and browser bundles.
2. Compose an implementation for server use. Do not export a global mutable Prisma client or expose repository instances to client components.
3. Convert callback-shaped mock operations to explicit server use cases: inventory changes and distributions must run as a whole inside `$transaction`.
4. Put auth, authorization, input validation, and response mapping in server routes/actions; derive actor identity from the verified server session.
5. Keep the current mock adapters as the demo adapter until a separately approved backend cutover. Do not switch `lib/repositories/index.ts` to Prisma before deployment credentials, migrations, auth and API boundaries exist.
6. Run contract tests against both mock and Prisma adapters. Cover absent rows, filtering/pagination order, updates, uniqueness races, rollback, and tenant/actor scope.
