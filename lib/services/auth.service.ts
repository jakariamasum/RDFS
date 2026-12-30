import { DEMO_PASSWORD } from '@/lib/constants/app'
import { DEMO_ACCOUNTS, isDemoAccountEmail } from '@/lib/constants/demo-accounts'
import { repositories } from '@/lib/repositories'
import { sessionStore, type StoredSession } from '@/lib/repositories/mock/storage'
import type { User, UUID } from '@/lib/types'
import { auditService } from './audit.service'
import { ServiceError } from './errors'

/**
 * Simulated demonstration authentication.
 *
 * Only the three canonical demo accounts can sign in, all with the shared demo
 * password. Sessions and credentials live in the browser and are NOT
 * production authentication or security — a real deployment replaces this
 * service with server sessions (e.g. Better Auth) while keeping the `User` and
 * `Actor` shapes.
 */
export const authService = {
  /** Demo-only browser session adapter; replace with server-managed sessions later. */
  readDemoSession(): StoredSession | null {
    return sessionStore.read()
  },

  writeDemoSession(session: StoredSession): void {
    sessionStore.write(session)
  },

  clearDemoSession(): void {
    sessionStore.clear()
  },

  async listDemoAccounts(): Promise<User[]> {
    const users = await repositories.users.findAll()
    return DEMO_ACCOUNTS.map((definition) =>
      users.find((user) => user.isActive && user.email.toLowerCase() === definition.email),
    ).filter((user): user is User => Boolean(user))
  },

  async signIn(email: string, password: string): Promise<User> {
    const normalizedEmail = email.trim().toLowerCase()
    if (!isDemoAccountEmail(normalizedEmail)) {
      throw new ServiceError(
        'This account is not part of the demo. Use one of the demo accounts listed below.',
      )
    }
    const user = await repositories.users.findByEmail(normalizedEmail)
    if (!user || !user.isActive) {
      throw new ServiceError('No active demo account matches that email address.')
    }
    if (password !== DEMO_PASSWORD) {
      throw new ServiceError('Incorrect password. Use the demo password shown on the sign-in page.')
    }
    await auditService.record(
      { id: user.id, name: user.name, role: user.role },
      { action: 'LOGIN', entityType: 'Session', entityId: user.id, summary: `${user.name} signed in` },
    )
    return user
  },

  async signOut(user: User): Promise<void> {
    await auditService.record(
      { id: user.id, name: user.name, role: user.role },
      { action: 'LOGOUT', entityType: 'Session', entityId: user.id, summary: `${user.name} signed out` },
    )
  },

  async getUser(id: UUID): Promise<User | null> {
    const user = await repositories.users.findById(id)
    return user && user.isActive ? user : null
  },
}
