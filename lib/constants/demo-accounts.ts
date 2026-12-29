import type { Role } from '@/lib/types'

export interface DemoAccountDefinition {
  role: Role
  email: string
  /** Short description shown next to the account in the demo account selector. */
  summary: string
  /** Full description of what the role can reach in the demonstration. */
  scope: string
}

/**
 * Canonical demonstration accounts for Phase 03.
 *
 * These are demonstration credentials only. They exist so reviewers can try
 * each role without a real identity provider — they are NOT production
 * authentication and offer no security guarantees.
 */
export const DEMO_ACCOUNTS: DemoAccountDefinition[] = [
  {
    role: 'ADMIN',
    email: 'admin@reliefcare.demo',
    summary: 'Full access to every workspace module, records and demo controls.',
    scope:
      'Full demonstration access: every campaign, household, verification, distribution, complaint, fraud alert, audit log and administration screen, plus demo data reset.',
  },
  {
    role: 'FIELD_OFFICER',
    email: 'officer@reliefcare.demo',
    summary: 'Assigned campaigns, their beneficiaries, field verification and distribution view.',
    scope:
      'Only the campaigns assigned to this officer, the beneficiaries linked to those campaigns, field verification and authorised distribution features.',
  },
  {
    role: 'BENEFICIARY',
    email: 'beneficiary@reliefcare.demo',
    summary: 'Personal profile, own applications, notices, complaints and distribution history.',
    scope:
      'Only their personal profile, applications, notifications, complaints and distribution history. No staff workspace modules are available.',
  },
]

export const DEMO_ACCOUNT_BY_EMAIL: Record<string, DemoAccountDefinition> = Object.fromEntries(
  DEMO_ACCOUNTS.map((account) => [account.email, account]),
)

export const DEMO_ACCOUNT_BY_ROLE: Record<Role, DemoAccountDefinition> = Object.fromEntries(
  DEMO_ACCOUNTS.map((account) => [account.role, account]),
) as Record<Role, DemoAccountDefinition>

export function isDemoAccountEmail(email: string): boolean {
  return Boolean(DEMO_ACCOUNT_BY_EMAIL[email.trim().toLowerCase()])
}
