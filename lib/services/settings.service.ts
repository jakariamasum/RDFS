import {
  APP_NAME,
  APP_ORGANIZATION,
  APP_RELEASE,
  APP_SUBTITLE,
  APP_VERSION,
  DATA_VERSION,
} from '@/lib/constants/app'
import { ALL_NAV_ITEMS } from '@/lib/constants/navigation'
import {
  CURRENCY_CODES,
  DATE_FORMATS,
  TIME_FORMATS,
  APP_LANGUAGES,
  type AppCurrencyCode,
  type AppDateFormat,
  type AppTimeFormat,
  type AppSettings,
  type AuditChange,
  type GeneralSettings,
  type NotificationCategory,
  type NotificationExternalChannel,
  type NotificationSettings,
  type OrganizationSettings,
  type PermissionMatrixModule,
  type RegionalSettings,
  type SettingsUpdateInput,
} from '@/lib/types'
import {
  CURRENCY_META,
  DEFAULT_GENERAL_SETTINGS,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_REGIONAL_SETTINGS,
  TIMEZONE_OPTIONS,
} from '@/lib/constants/settings'
import { NOTIFICATION_CATEGORY_ORDER } from '@/lib/constants/notifications'
import { getDistricts, getDivisionNames, getUpazilas } from '@/lib/constants/locations'
import { PERMISSION_MATRIX } from '@/lib/constants/permissions'
import { repositories } from '@/lib/repositories'
import { auditService, type Actor } from './audit.service'
import { requirePermission } from './authorization'
import { ServiceError } from './errors'

const SETTINGS_ID = 'app-settings'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_PATTERN = /^[0-9+\-\s()]{6,20}$/
const WEBSITE_PATTERN = /^https?:\/\/[^\s]+$/i
const DIGEST_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const EXTERNAL_CHANNELS: NotificationExternalChannel[] = ['EMAIL', 'SMS', 'PUSH']

function defaultSettings(): AppSettings {
  return {
    id: SETTINGS_ID,
    general: { ...DEFAULT_GENERAL_SETTINGS },
    organization: { ...DEFAULT_ORGANIZATION_SETTINGS },
    regional: { ...DEFAULT_REGIONAL_SETTINGS },
    notifications: {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      defaultCategories: { ...DEFAULT_NOTIFICATION_SETTINGS.defaultCategories },
      defaultChannels: { ...DEFAULT_NOTIFICATION_SETTINGS.defaultChannels },
    },
    updatedAt: new Date().toISOString(),
    updatedById: null,
    updatedByName: 'System',
  }
}

function validateEmail(value: string, label: string): string {
  const email = value.trim().toLowerCase()
  if (!EMAIL_PATTERN.test(email)) throw new ServiceError(`Enter a valid ${label} address.`)
  return email
}

function validateText(value: string, label: string, min: number, max: number): string {
  const text = value.trim()
  if (text.length < min) throw new ServiceError(`${label} must be at least ${min} characters.`)
  if (text.length > max) throw new ServiceError(`${label} cannot exceed ${max} characters.`)
  return text
}

function validateGeneral(current: GeneralSettings, input: Partial<GeneralSettings>): GeneralSettings {
  const workspaceName =
    input.workspaceName !== undefined
      ? validateText(input.workspaceName, 'Workspace name', 2, 60)
      : current.workspaceName
  const supportEmail =
    input.supportEmail !== undefined
      ? validateEmail(input.supportEmail, 'support email')
      : current.supportEmail
  const timezone = input.timezone ?? current.timezone
  if (!(TIMEZONE_OPTIONS as readonly string[]).includes(timezone)) {
    throw new ServiceError('Select a supported timezone.')
  }
  const language = input.language ?? current.language
  if (!(APP_LANGUAGES as readonly string[]).includes(language)) {
    throw new ServiceError('Select a supported language.')
  }
  return { workspaceName, supportEmail, timezone, language }
}

function validateOrganization(
  current: OrganizationSettings,
  input: Partial<OrganizationSettings>,
): OrganizationSettings {
  const organizationName =
    input.organizationName !== undefined
      ? validateText(input.organizationName, 'Organisation name', 2, 120)
      : current.organizationName
  const organizationCode =
    input.organizationCode !== undefined
      ? validateText(input.organizationCode, 'Organisation code', 2, 12).toUpperCase()
      : current.organizationCode
  if (!/^[A-Z0-9-]{2,12}$/.test(organizationCode)) {
    throw new ServiceError('Organisation code may contain 2–12 letters, digits or hyphens.')
  }
  const address =
    input.address !== undefined ? validateText(input.address, 'Address', 5, 160) : current.address
  const contactEmail =
    input.contactEmail !== undefined
      ? validateEmail(input.contactEmail, 'contact email')
      : current.contactEmail
  const contactPhone = (input.contactPhone ?? current.contactPhone).trim()
  if (!PHONE_PATTERN.test(contactPhone)) {
    throw new ServiceError('Enter a valid contact phone number.')
  }
  const website = (input.website ?? current.website).trim()
  if (website.length > 0 && !WEBSITE_PATTERN.test(website)) {
    throw new ServiceError('Website must start with http:// or https://.')
  }
  if (website.length > 160) throw new ServiceError('Website cannot exceed 160 characters.')
  return {
    organizationName,
    organizationCode,
    address,
    contactEmail,
    contactPhone,
    website,
  }
}

function validateRegional(current: RegionalSettings, input: Partial<RegionalSettings>): RegionalSettings {
  const defaultDivision = (input.defaultDivision ?? current.defaultDivision).trim()
  if (!getDivisionNames().includes(defaultDivision)) {
    throw new ServiceError('Select a supported default division.')
  }
  const defaultDistrict = (input.defaultDistrict ?? current.defaultDistrict).trim()
  if (!getDistricts(defaultDivision).some((entry) => entry.name === defaultDistrict)) {
    throw new ServiceError('Select a default district within the default division.')
  }
  const defaultUpazila = (input.defaultUpazila ?? current.defaultUpazila).trim()
  if (!getUpazilas(defaultDivision, defaultDistrict).some((entry) => entry.name === defaultUpazila)) {
    throw new ServiceError('Select a default upazila within the default district.')
  }
  const timezone = input.timezone ?? current.timezone
  if (!(TIMEZONE_OPTIONS as readonly string[]).includes(timezone)) {
    throw new ServiceError('Select a supported timezone.')
  }
  const currencyCode = (input.currencyCode ?? current.currencyCode) as AppCurrencyCode
  if (!(CURRENCY_CODES as readonly string[]).includes(currencyCode)) {
    throw new ServiceError('Select a supported currency.')
  }
  const dateFormat = (input.dateFormat ?? current.dateFormat) as AppDateFormat
  if (!(DATE_FORMATS as readonly string[]).includes(dateFormat)) {
    throw new ServiceError('Select a supported date format.')
  }
  const timeFormat = (input.timeFormat ?? current.timeFormat) as AppTimeFormat
  if (!(TIME_FORMATS as readonly string[]).includes(timeFormat)) {
    throw new ServiceError('Select a supported time format.')
  }
  return {
    defaultDivision,
    defaultDistrict,
    defaultUpazila,
    timezone,
    currencyCode,
    currencySymbol: CURRENCY_META[currencyCode].symbol,
    dateFormat,
    timeFormat,
  }
}

function validateNotifications(
  current: NotificationSettings,
  input: Partial<NotificationSettings>,
): NotificationSettings {
  const defaultCategories = { ...current.defaultCategories }
  if (input.defaultCategories) {
    for (const [key, value] of Object.entries(input.defaultCategories)) {
      if (!(NOTIFICATION_CATEGORY_ORDER as string[]).includes(key)) continue
      if (typeof value !== 'boolean') {
        throw new ServiceError('Notification category preferences must be true or false.')
      }
      defaultCategories[key as NotificationCategory] = value
    }
  }
  const defaultChannels = { ...current.defaultChannels }
  if (input.defaultChannels) {
    for (const [key, value] of Object.entries(input.defaultChannels)) {
      if (!EXTERNAL_CHANNELS.includes(key as NotificationExternalChannel)) continue
      if (typeof value !== 'boolean') {
        throw new ServiceError('Notification channel preferences must be true or false.')
      }
      defaultChannels[key as NotificationExternalChannel] = value
    }
  }
  const digestTime = (input.digestTime ?? current.digestTime).trim()
  if (!DIGEST_TIME_PATTERN.test(digestTime)) {
    throw new ServiceError('Enter the digest time as HH:MM (24-hour).')
  }
  return {
    defaultCategories,
    defaultChannels,
    digestTime,
    criticalAlertsOnly:
      input.criticalAlertsOnly !== undefined ? input.criticalAlertsOnly : current.criticalAlertsOnly,
  }
}

function change(field: string, before: unknown, after: unknown): AuditChange {
  const toText = (value: unknown): string | null => {
    if (value === null || value === undefined) return null
    if (typeof value === 'boolean') return value ? 'On' : 'Off'
    const text = String(value)
    return text.length > 0 ? text : null
  }
  return { field, before: toText(before), after: toText(after) }
}

function collectChanges(
  section: string,
  beforeObject: object,
  afterObject: object,
  changes: AuditChange[],
): void {
  const before = beforeObject as Record<string, unknown>
  const after = afterObject as Record<string, unknown>
  for (const key of Object.keys(after)) {
    const beforeValue = before[key]
    const afterValue = after[key]
    const equal =
      typeof beforeValue === 'object' && beforeValue !== null
        ? JSON.stringify(beforeValue) === JSON.stringify(afterValue)
        : String(beforeValue ?? '') === String(afterValue ?? '')
    if (!equal) changes.push(change(`${section} · ${key}`, beforeValue, afterValue))
  }
}

export interface ApplicationInfo {
  name: string
  subtitle: string
  organization: string
  version: string
  release: string
  dataVersion: string
  readyModules: number
  plannedModules: number
  runtime: string
  storage: string
  authentication: string
}

export const settingsService = {
  async getSettings(actor: Actor): Promise<AppSettings> {
    requirePermission(actor, 'settings.view', 'view settings')
    const stored = await repositories.settings.get()
    return stored ?? defaultSettings()
  },

  async updateSettings(actor: Actor, input: SettingsUpdateInput): Promise<AppSettings> {
    requirePermission(actor, 'settings.manage', 'edit system settings')
    const current = (await repositories.settings.get()) ?? defaultSettings()
    const changes: AuditChange[] = []
    const sections: string[] = []

    const next: AppSettings = {
      ...current,
      general: { ...current.general },
      organization: { ...current.organization },
      regional: { ...current.regional },
      notifications: {
        ...current.notifications,
        defaultCategories: { ...current.notifications.defaultCategories },
        defaultChannels: { ...current.notifications.defaultChannels },
      },
    }

    if (input.general) {
      next.general = validateGeneral(current.general, input.general)
      if (JSON.stringify(next.general) !== JSON.stringify(current.general)) {
        collectChanges('general', current.general, next.general, changes)
        sections.push('general')
      }
    }
    if (input.organization) {
      next.organization = validateOrganization(current.organization, input.organization)
      if (JSON.stringify(next.organization) !== JSON.stringify(current.organization)) {
        collectChanges('organization', current.organization, next.organization, changes)
        sections.push('organisation')
      }
    }
    if (input.regional) {
      next.regional = validateRegional(current.regional, input.regional)
      if (JSON.stringify(next.regional) !== JSON.stringify(current.regional)) {
        collectChanges('regional', current.regional, next.regional, changes)
        sections.push('regional')
      }
    }
    if (input.notifications) {
      next.notifications = validateNotifications(current.notifications, input.notifications)
      if (JSON.stringify(next.notifications) !== JSON.stringify(current.notifications)) {
        collectChanges('notifications', current.notifications, next.notifications, changes)
        sections.push('notifications')
      }
    }

    if (sections.length === 0) return current

    const saved = await repositories.settings.save({
      ...next,
      id: current.id || SETTINGS_ID,
      updatedAt: new Date().toISOString(),
      updatedById: actor.id,
      updatedByName: actor.name,
    })

    await auditService.record(actor, {
      action: 'UPDATE',
      entityType: 'AppSettings',
      entityId: saved.id,
      module: 'Settings',
      summary: `Updated system settings — ${sections.join(', ')}`,
      changes,
    })
    return saved
  },

  async getPermissionMatrix(actor: Actor): Promise<PermissionMatrixModule[]> {
    requirePermission(actor, 'settings.view', 'view the permission matrix')
    return PERMISSION_MATRIX
  },

  async getApplicationInfo(actor: Actor): Promise<ApplicationInfo> {
    requirePermission(actor, 'settings.view', 'view application information')
    return {
      name: APP_NAME,
      subtitle: APP_SUBTITLE,
      organization: APP_ORGANIZATION,
      version: APP_VERSION,
      release: APP_RELEASE,
      dataVersion: DATA_VERSION,
      readyModules: ALL_NAV_ITEMS.filter((item) => item.status === 'ready').length,
      plannedModules: ALL_NAV_ITEMS.filter((item) => item.status === 'planned').length,
      runtime: 'Next.js 16 App Router · React 19 · Tailwind CSS 4',
      storage: 'Browser localStorage via mock repositories (no server database)',
      authentication: 'Simulated demo accounts — not production authentication or security',
    }
  },
}
