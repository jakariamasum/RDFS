import {
  getPermissionsForRole,
  hasPermission,
  ROLE_DESCRIPTIONS,
  type Permission,
} from '@/lib/constants/permissions'
import { repositories } from '@/lib/repositories'
import type { User } from '@/lib/types'
import type { Actor } from './audit.service'
import { PermissionError } from './errors'

export interface UserProfile {
  user: User
  permissions: Permission[]
  roleDescription: string
}

export const userService = {
  /** Staff who can own campaigns or be referenced in assignment lists. */
  async listStaff(actor: Actor): Promise<User[]> {
    if (!hasPermission(actor.role, 'campaigns.view') && !hasPermission(actor.role, 'beneficiaries.view')) {
      throw new PermissionError('view staff accounts')
    }
    const users = await repositories.users.findAll()
    return users.filter((user) => user.isActive && user.role !== 'BENEFICIARY')
  },

  /**
   * Reads the signed-in user's own profile from the repository. The actor id is
   * always the lookup key, so a role can never read another account's profile.
   */
  async getProfile(actor: Actor): Promise<UserProfile> {
    const user = await repositories.users.findById(actor.id)
    if (!user || !user.isActive) {
      throw new PermissionError('view this profile')
    }
    return {
      user,
      permissions: getPermissionsForRole(user.role),
      roleDescription: ROLE_DESCRIPTIONS[user.role],
    }
  },

  async findByIds(ids: string[]): Promise<Record<string, User>> {
    const users = await repositories.users.findAll()
    return Object.fromEntries(users.filter((user) => ids.includes(user.id)).map((user) => [user.id, user]))
  },
}
