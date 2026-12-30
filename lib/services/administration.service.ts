import { isDemoAccountEmail } from '@/lib/constants/demo-accounts'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { getDistricts, getDivisionNames, getUpazilas } from '@/lib/constants/locations'
import { getPermissionsForRole, PERMISSION_LABELS, ROLE_DESCRIPTIONS } from '@/lib/constants/permissions'
import { repositories } from '@/lib/repositories'
import {
  ROLES,
  WORK_STATUSES,
  type AuditAction,
  type AuditChange,
  type Campaign,
  type CreateUserInput,
  type Distribution,
  type Role,
  type User,
  type UserAdminDetail,
  type UserAdminListResult,
  type UserAdminQuery,
  type UserAdminRow,
  type UserAdminSummary,
  type UUID,
  type UpdateUserInput,
  type WorkStatus,
} from '@/lib/types'
import { generateId } from '@/lib/utils/id'
import { auditService, type Actor } from './audit.service'
import { requirePermission } from './authorization'
import { ServiceError } from './errors'

/* -------------------------------------------------------------------------- */
/*                                  Helpers                                   */
/* -------------------------------------------------------------------------- */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_PATTERN = /^01[3-9]\d{8}$/

function nowIso(): string {
  return new Date().toISOString()
}

function normalize(value: string | null | undefined): string {
  return (value ?? '').trim()
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

function effectiveWorkStatus(user: User): WorkStatus {
  if (!user.isActive) return 'INACTIVE'
  return user.workStatus ?? 'ACTIVE'
}

function assertRole(value: string): Role {
  if (!(ROLES as readonly string[]).includes(value)) {
    throw new ServiceError('Select a valid role.')
  }
  return value as Role
}

function assertWorkStatus(value: string): WorkStatus {
  if (!(WORK_STATUSES as readonly string[]).includes(value)) {
    throw new ServiceError('Select a valid work status.')
  }
  return value as WorkStatus
}

function validateName(value: string): string {
  const name = normalize(value)
  if (name.length < 2) throw new ServiceError('Enter the user’s full name (at least 2 characters).')
  if (name.length > 80) throw new ServiceError('The user name cannot exceed 80 characters.')
  return name
}

function validateEmail(value: string): string {
  const email = normalizeEmail(value)
  if (!EMAIL_PATTERN.test(email)) throw new ServiceError('Enter a valid email address.')
  if (email.length > 120) throw new ServiceError('The email address is too long.')
  return email
}

function validatePhone(value: string): string {
  const phone = normalize(value).replace(/\s+/g, '')
  if (!PHONE_PATTERN.test(phone)) {
    throw new ServiceError('Enter a valid 11-digit Bangladeshi mobile number (e.g. 01712345678).')
  }
  return phone
}

function validateText(value: string, label: string, max: number, fallback = ''): string {
  const text = normalize(value)
  if (text.length > max) throw new ServiceError(`${label} cannot exceed ${max} characters.`)
  return text || fallback
}

interface CoverageInput {
  assignedDivision?: string | null
  assignedDistrict?: string | null
  assignedUpazila?: string | null
}

function resolveCoverage(
  input: CoverageInput,
  role: Role,
): Pick<User, 'assignedDivision' | 'assignedDistrict' | 'assignedUpazila'> {
  const division = normalize(input.assignedDivision)
  const district = normalize(input.assignedDistrict)
  const upazila = normalize(input.assignedUpazila)
  const empty = { assignedDivision: null, assignedDistrict: null, assignedUpazila: null }

  if (!division && !district && !upazila) {
    if (role === 'FIELD_OFFICER') {
      throw new ServiceError('Select the officer’s assigned division, district and upazila.')
    }
    return empty
  }
  if (!division) throw new ServiceError('Select an assigned division.')
  if (!getDivisionNames().includes(division)) {
    throw new ServiceError('Select a division from the supported administrative list.')
  }
  if (!district) throw new ServiceError('Select an assigned district.')
  if (!getDistricts(division).some((entry) => entry.name === district)) {
    throw new ServiceError('Select a district within the assigned division.')
  }
  if (!upazila) {
    if (role === 'FIELD_OFFICER') throw new ServiceError('Select the officer’s assigned upazila.')
    return { assignedDivision: division, assignedDistrict: district, assignedUpazila: null }
  }
  if (!getUpazilas(division, district).some((entry) => entry.name === upazila)) {
    throw new ServiceError('Select an upazila within the assigned district.')
  }
  return { assignedDivision: division, assignedDistrict: district, assignedUpazila: upazila }
}

function formatCoverage(user: Pick<User, 'assignedDivision' | 'assignedDistrict' | 'assignedUpazila'>): string | null {
  const parts = [user.assignedDivision, user.assignedDistrict, user.assignedUpazila].filter(Boolean)
  return parts.length > 0 ? parts.join(' / ') : null
}

function change(field: string, before: unknown, after: unknown): AuditChange {
  const toText = (value: unknown): string | null => {
    if (value === null || value === undefined) return null
    if (typeof value === 'boolean') return value ? 'Active' : 'Inactive'
    if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : 'None'
    const text = String(value)
    return text.length > 0 ? text : null
  }
  return { field, before: toText(before), after: toText(after) }
}

function nextRoleCode(users: User[], role: Role, excludeId?: UUID): string | null {
  if (role === 'BENEFICIARY') return null
  const prefix = role === 'ADMIN' ? 'ADM' : 'FO'
  let max = 0
  for (const user of users) {
    if (user.id === excludeId) continue
    const code = user.officerCode ?? ''
    if (!code.startsWith(`${prefix}-`)) continue
    const parsed = Number(code.split('-')[1])
    if (Number.isFinite(parsed)) max = Math.max(max, parsed)
  }
  return `${prefix}-${String(max + 1).padStart(4, '0')}`
}

function paginateRows<T>(
  rows: T[],
  page: number,
  pageSize: number,
): { items: T[]; total: number; page: number; pageSize: number; totalPages: number } {
  const safePageSize = Math.max(1, pageSize)
  const totalPages = Math.max(1, Math.ceil(rows.length / safePageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * safePageSize
  return {
    items: rows.slice(start, start + safePageSize),
    total: rows.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
  }
}

interface UserMetrics {
  assignedCampaigns: number
  verificationCompleted: number
  distributionCompleted: number
  distributionValueBdt: number
}

async function loadUserMetrics(users: User[]): Promise<{
  campaigns: Campaign[]
  distributions: Distribution[]
  byUserId: Map<UUID, UserMetrics>
}> {
  const [campaigns, verificationCases, distributions, beneficiaries] = await Promise.all([
    repositories.campaigns.findAll(),
    repositories.verificationCases.findAll(),
    repositories.distributions.findAll(),
    repositories.beneficiaries.findAll(),
  ])
  const beneficiaryOwner = new Map(
    beneficiaries.filter((entry) => entry.userId).map((entry) => [entry.id, entry.userId as UUID]),
  )
  const byUserId = new Map<UUID, UserMetrics>()
  users.forEach((user) => {
    const userCampaigns = campaigns.filter(
      (campaign) =>
        campaign.coordinatorId === user.id || campaign.assignedOfficerIds.includes(user.id),
    )
    const verificationCompleted = verificationCases.filter(
      (entry) =>
        entry.assignedOfficerId === user.id &&
        (entry.status === 'VERIFIED' || entry.status === 'REJECTED'),
    ).length
    const userDistributions = distributions.filter((entry) => {
      if (user.role === 'FIELD_OFFICER') return entry.officerId === user.id
      if (user.role === 'BENEFICIARY') return beneficiaryOwner.get(entry.beneficiaryId) === user.id
      return false
    })
    const completed = userDistributions.filter((entry) => entry.status === 'COMPLETED')
    byUserId.set(user.id, {
      assignedCampaigns: userCampaigns.length,
      verificationCompleted,
      distributionCompleted: completed.length,
      distributionValueBdt: completed.reduce((sum, entry) => sum + entry.estimatedValueBdt, 0),
    })
  })
  return { campaigns, distributions, byUserId }
}

function toRow(user: User, metrics: UserMetrics | undefined): UserAdminRow {
  return {
    user,
    workStatus: effectiveWorkStatus(user),
    officerCode: user.officerCode ?? null,
    assignedCampaigns: metrics?.assignedCampaigns ?? 0,
    verificationCompleted: metrics?.verificationCompleted ?? 0,
    distributionCompleted: metrics?.distributionCompleted ?? 0,
    isDemoAccount: isDemoAccountEmail(user.email),
    lastPasswordResetAt: user.passwordResetAt ?? null,
  }
}

function summarize(users: User[]): UserAdminSummary {
  return {
    total: users.length,
    admins: users.filter((user) => user.role === 'ADMIN').length,
    fieldOfficers: users.filter((user) => user.role === 'FIELD_OFFICER').length,
    beneficiaries: users.filter((user) => user.role === 'BENEFICIARY').length,
    active: users.filter((user) => user.isActive).length,
    inactive: users.filter((user) => !user.isActive).length,
  }
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b)
}

/* -------------------------------------------------------------------------- */
/*                                   Service                                  */
/* -------------------------------------------------------------------------- */

export const administrationService = {
  async listUsers(query: UserAdminQuery, actor: Actor): Promise<UserAdminListResult> {
    requirePermission(actor, 'users.view', 'view users')
    const users = await repositories.users.findAll()
    const { byUserId } = await loadUserMetrics(users)
    const summary = summarize(users)
    const search = query.search?.trim().toLowerCase() ?? ''

    let rows = users.map((user) => toRow(user, byUserId.get(user.id)))

    if (search) {
      rows = rows.filter((row) =>
        [
          row.user.name,
          row.user.email,
          row.user.phone,
          row.user.designation,
          row.user.organization,
          row.officerCode ?? '',
        ]
          .map((value) => value.toLowerCase())
          .some((value) => value.includes(search)),
      )
    }
    if (query.role && query.role !== 'ALL') {
      rows = rows.filter((row) => row.user.role === query.role)
    }
    if (query.status && query.status !== 'ALL') {
      rows = rows.filter((row) =>
        query.status === 'ACTIVE' ? row.user.isActive : !row.user.isActive,
      )
    }

    const sortBy = query.sortBy ?? 'createdAt'
    const direction = query.sortDirection === 'asc' ? 1 : -1
    rows.sort((a, b) => {
      if (sortBy === 'name') return compareText(a.user.name, b.user.name) * direction
      if (sortBy === 'email') return compareText(a.user.email, b.user.email) * direction
      if (sortBy === 'role') return compareText(a.user.role, b.user.role) * direction
      return (a.user.createdAt < b.user.createdAt ? -1 : a.user.createdAt > b.user.createdAt ? 1 : 0) * direction
    })

    return { ...paginateRows(rows, query.page, query.pageSize), summary }
  },

  async getUserDetail(id: UUID, actor: Actor): Promise<UserAdminDetail> {
    requirePermission(actor, 'users.view', 'view user details')
    const users = await repositories.users.findAll()
    const user = users.find((entry) => entry.id === id)
    if (!user) throw new ServiceError('That user account no longer exists.')
    const { byUserId, campaigns } = await loadUserMetrics(users)
    const metrics = byUserId.get(user.id)
    const row = toRow(user, metrics)

    const assignments = campaigns
      .filter(
        (campaign) =>
          campaign.coordinatorId === user.id || campaign.assignedOfficerIds.includes(user.id),
      )
      .map((campaign) => ({
        id: campaign.id,
        code: campaign.code,
        title: campaign.title,
        status: campaign.status,
        isCoordinator: campaign.coordinatorId === user.id,
      }))

    const activity = await auditService.list({ page: 1, pageSize: 6, actorId: user.id }, actor)
    const notificationPreference = await repositories.notificationPreferences.findByUser(user.id)

    return {
      ...row,
      roleDescription: ROLE_DESCRIPTIONS[user.role],
      permissionLabels: getPermissionsForRole(user.role).map((permission) => PERMISSION_LABELS[permission]),
      campaigns: assignments,
      stats: {
        assignedCampaigns: metrics?.assignedCampaigns ?? 0,
        verificationCompleted: metrics?.verificationCompleted ?? 0,
        distributionCompleted: metrics?.distributionCompleted ?? 0,
        distributionValueBdt: metrics?.distributionValueBdt ?? 0,
      },
      recentActivity: activity.items,
      notificationPreference,
    }
  },

  async createUser(input: CreateUserInput, actor: Actor): Promise<User> {
    requirePermission(actor, 'users.manage', 'create users')
    const users = await repositories.users.findAll()
    const role = assertRole(input.role)
    const name = validateName(input.name)
    const email = validateEmail(input.email)
    const phone = validatePhone(input.phone)
    if (users.some((user) => user.email.toLowerCase() === email)) {
      throw new ServiceError('A user with this email address already exists.')
    }
    const coverage = resolveCoverage(input, role)
    const now = nowIso()
    const user: User = {
      id: generateId(),
      name,
      email,
      role,
      phone,
      designation: validateText(input.designation, 'Designation', 80, 'Team member'),
      organization: validateText(input.organization, 'Organisation', 120, 'ReliefCare'),
      createdAt: now,
      updatedAt: now,
      isActive: input.isActive ?? true,
      officerCode: nextRoleCode(users, role),
      ...coverage,
      workStatus: input.workStatus ? assertWorkStatus(input.workStatus) : 'ACTIVE',
      passwordResetAt: null,
    }
    const created = await repositories.users.create(user)
    await auditService.record(actor, {
      action: 'CREATE',
      entityType: 'User',
      entityId: created.id,
      module: 'Users',
      summary: `Created ${ROLE_LABELS[role].toLowerCase()} account for ${created.name} (${created.email})`,
      changes: [
        change('name', null, created.name),
        change('email', null, created.email),
        change('role', null, ROLE_LABELS[created.role]),
        change('account status', null, created.isActive ? 'Active' : 'Inactive'),
        change('coverage', null, formatCoverage(created)),
      ].filter((entry) => entry.after !== null),
    })
    return created
  },

  async updateUser(id: UUID, input: UpdateUserInput, actor: Actor): Promise<User> {
    requirePermission(actor, 'users.manage', 'edit users')
    const users = await repositories.users.findAll()
    const existing = users.find((user) => user.id === id)
    if (!existing) throw new ServiceError('That user account no longer exists.')

    const nextRole = input.role !== undefined ? assertRole(input.role) : existing.role
    const nextActive = input.isActive !== undefined ? input.isActive : existing.isActive
    const nextName = input.name !== undefined ? validateName(input.name) : existing.name
    const nextEmail = input.email !== undefined ? validateEmail(input.email) : existing.email
    const nextPhone = input.phone !== undefined ? validatePhone(input.phone) : existing.phone
    const nextDesignation =
      input.designation !== undefined
        ? validateText(input.designation, 'Designation', 80, existing.designation)
        : existing.designation
    const nextOrganization =
      input.organization !== undefined
        ? validateText(input.organization, 'Organisation', 120, existing.organization)
        : existing.organization
    const nextWorkStatus =
      input.workStatus !== undefined ? assertWorkStatus(input.workStatus) : existing.workStatus ?? 'ACTIVE'

    if (nextEmail !== existing.email && users.some((user) => user.id !== id && user.email.toLowerCase() === nextEmail)) {
      throw new ServiceError('A user with this email address already exists.')
    }

    const touchesCoverage =
      input.assignedDivision !== undefined ||
      input.assignedDistrict !== undefined ||
      input.assignedUpazila !== undefined ||
      nextRole !== existing.role
    const nextCoverage = touchesCoverage
      ? resolveCoverage(
          {
            assignedDivision:
              input.assignedDivision !== undefined ? input.assignedDivision : existing.assignedDivision,
            assignedDistrict:
              input.assignedDistrict !== undefined ? input.assignedDistrict : existing.assignedDistrict,
            assignedUpazila:
              input.assignedUpazila !== undefined ? input.assignedUpazila : existing.assignedUpazila,
          },
          nextRole,
        )
      : {
          assignedDivision: existing.assignedDivision ?? null,
          assignedDistrict: existing.assignedDistrict ?? null,
          assignedUpazila: existing.assignedUpazila ?? null,
        }

    const wasActiveAdmin = existing.role === 'ADMIN' && existing.isActive
    const willBeActiveAdmin = nextRole === 'ADMIN' && nextActive
    if (wasActiveAdmin && !willBeActiveAdmin) {
      const otherActiveAdmins = users.filter(
        (user) => user.id !== id && user.role === 'ADMIN' && user.isActive,
      ).length
      if (otherActiveAdmins === 0) {
        throw new ServiceError('At least one active administrator must remain in the workspace.')
      }
    }

    if (id === actor.id) {
      if (nextRole !== existing.role) {
        throw new ServiceError('You cannot change the role on your own signed-in account.')
      }
      if (!nextActive) {
        throw new ServiceError('You cannot deactivate the account you are signed in with.')
      }
      if (nextEmail !== existing.email) {
        throw new ServiceError('You cannot change the email on your own signed-in demo account.')
      }
    }

    const nextOfficerCode =
      nextRole === existing.role
        ? existing.officerCode ?? null
        : nextRoleCode(users, nextRole, id)
    const updatedInput: Partial<Omit<User, 'id' | 'createdAt'>> = {
      name: nextName,
      email: nextEmail,
      phone: nextPhone,
      role: nextRole,
      designation: nextDesignation,
      organization: nextOrganization,
      isActive: nextActive,
      workStatus: nextWorkStatus,
      officerCode: nextOfficerCode,
      ...nextCoverage,
    }

    const changes: AuditChange[] = []
    const compare = (field: string, before: unknown, after: unknown) => {
      if (String(before ?? '') !== String(after ?? '')) changes.push(change(field, before, after))
    }
    compare('name', existing.name, nextName)
    compare('email', existing.email, nextEmail)
    compare('phone', existing.phone, nextPhone)
    compare('role', ROLE_LABELS[existing.role], ROLE_LABELS[nextRole])
    compare('designation', existing.designation, nextDesignation)
    compare('organisation', existing.organization, nextOrganization)
    compare('coverage', formatCoverage(existing), formatCoverage(nextCoverage))
    compare('work status', existing.workStatus ?? 'ACTIVE', nextWorkStatus)
    compare('account status', existing.isActive ? 'Active' : 'Inactive', nextActive ? 'Active' : 'Inactive')

    const updated = await repositories.users.update(id, {
      ...updatedInput,
      updatedAt: nowIso(),
    })

    const roleChanged = existing.role !== nextRole
    const statusChanged = existing.isActive !== nextActive
    const action: AuditAction = roleChanged
      ? 'ROLE_CHANGE'
      : statusChanged
        ? 'STATUS_CHANGE'
        : 'UPDATE'
    const summary = roleChanged
      ? `Changed role for ${updated.name} from ${ROLE_LABELS[existing.role]} to ${ROLE_LABELS[nextRole]}`
      : statusChanged
        ? `${nextActive ? 'Activated' : 'Deactivated'} ${updated.name} (${updated.email})`
        : `Updated user ${updated.name} (${updated.email})`

    await auditService.record(actor, {
      action,
      entityType: 'User',
      entityId: updated.id,
      module: 'Users',
      summary,
      changes,
    })
    return updated
  },

  async setUserActive(id: UUID, isActive: boolean, actor: Actor): Promise<User> {
    return administrationService.updateUser(id, { isActive }, actor)
  },

  async assignRole(id: UUID, role: Role, actor: Actor): Promise<User> {
    return administrationService.updateUser(id, { role }, actor)
  },

  async resetDemoPassword(id: UUID, actor: Actor): Promise<User> {
    requirePermission(actor, 'users.manage', 'reset demo passwords')
    const existing = await repositories.users.findById(id)
    if (!existing) throw new ServiceError('That user account no longer exists.')
    const now = nowIso()
    const updated = await repositories.users.update(id, {
      passwordResetAt: now,
      updatedAt: now,
    })
    await auditService.record(actor, {
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: updated.id,
      module: 'Users',
      summary: `Reset the demo password for ${updated.name} (${updated.email}) to the shared demo password`,
      changes: [
        change('demo password reset', existing.passwordResetAt ?? 'Never', now),
        change('password', 'Shared demo password', 'Shared demo password (unchanged)'),
      ],
    })
    return updated
  },
}
