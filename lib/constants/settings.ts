import { APP_ORGANIZATION } from '@/lib/constants/app'
import { NOTIFICATION_CATEGORY_ORDER } from '@/lib/constants/notifications'
import type {
  AppCurrencyCode,
  AppDateFormat,
  AppLanguage,
  AppTimeFormat,
  GeneralSettings,
  NotificationSettings,
  OrganizationSettings,
  RegionalSettings,
} from '@/lib/types'

export const TIMEZONE_OPTIONS = [
  'Asia/Dhaka',
  'Asia/Kolkata',
  'Asia/Colombo',
  'Asia/Bangkok',
  'UTC',
] as const

export const CURRENCY_META: Record<AppCurrencyCode, { label: string; symbol: string; locale: string }> = {
  BDT: { label: 'Bangladeshi Taka (BDT)', symbol: 'Tk', locale: 'en-IN' },
  USD: { label: 'US Dollar (USD)', symbol: '$', locale: 'en-US' },
}

export const DATE_FORMAT_META: Record<AppDateFormat, { label: string; example: string }> = {
  'DD/MM/YYYY': { label: 'Day / Month / Year', example: '29/12/2026' },
  'MM/DD/YYYY': { label: 'Month / Day / Year', example: '12/29/2026' },
  'YYYY-MM-DD': { label: 'Year - Month - Day (ISO)', example: '2026-12-29' },
  'DD MMM YYYY': { label: 'Day Month Year', example: '29 Dec 2026' },
}

export const TIME_FORMAT_META: Record<AppTimeFormat, string> = {
  '12H': '12-hour clock (9:30 AM)',
  '24H': '24-hour clock (09:30)',
}

export const LANGUAGE_META: Record<AppLanguage, string> = {
  EN: 'English (interface and reports)',
  BN: 'Bengali (বাংলা) — labels remain English in this demo',
}

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  workspaceName: 'ReliefCare',
  supportEmail: 'support@reliefcare.demo',
  timezone: 'Asia/Dhaka',
  language: 'EN',
}

export const DEFAULT_ORGANIZATION_SETTINGS: OrganizationSettings = {
  organizationName: APP_ORGANIZATION,
  organizationCode: 'MDMR',
  address: 'Building 4, Bangladesh Secretariat, Dhaka 1000',
  contactEmail: 'relief@reliefcare.demo',
  contactPhone: '02 9540000',
  website: 'https://reliefcare.demo',
}

export const DEFAULT_REGIONAL_SETTINGS: RegionalSettings = {
  defaultDivision: 'Dhaka',
  defaultDistrict: 'Dhaka',
  defaultUpazila: 'Savar',
  timezone: 'Asia/Dhaka',
  currencyCode: 'BDT',
  currencySymbol: 'Tk',
  dateFormat: 'DD MMM YYYY',
  timeFormat: '12H',
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  defaultCategories: Object.fromEntries(
    NOTIFICATION_CATEGORY_ORDER.map((category) => [category, true]),
  ) as NotificationSettings['defaultCategories'],
  defaultChannels: { EMAIL: true, SMS: true, PUSH: true },
  digestTime: '08:00',
  criticalAlertsOnly: false,
}
