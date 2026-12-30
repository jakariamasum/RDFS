'use client'

import {
  BellRing,
  Building2,
  Globe2,
  Loader2,
  Save,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { FormSelect } from '@/components/shared/form-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  LANGUAGE_META,
  CURRENCY_META,
  DATE_FORMAT_META,
  TIME_FORMAT_META,
  TIMEZONE_OPTIONS,
} from '@/lib/constants/settings'
import {
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_CATEGORY_ORDER,
  NOTIFICATION_CHANNEL_META,
} from '@/lib/constants/notifications'
import { getDistricts, getDivisionNames, getUpazilas } from '@/lib/constants/locations'
import type {
  AppSettings,
  AppCurrencyCode,
  AppDateFormat,
  AppLanguage,
  AppTimeFormat,
  GeneralSettings,
  NotificationCategory,
  NotificationExternalChannel,
  NotificationSettings,
  OrganizationSettings,
  RegionalSettings,
  SettingsUpdateInput,
} from '@/lib/types'

interface SettingsPanelProps {
  settings: AppSettings
  canManage: boolean
  onSave: (patch: SettingsUpdateInput) => Promise<void>
}

function SettingsCard({
  icon: Icon,
  title,
  description,
  children,
  footer,
}: {
  icon: LucideIcon
  title: string
  description: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <section className="rounded-xl border border-border bg-card" aria-label={title}>
      <div className="flex items-start gap-3 border-b border-border px-5 py-4">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="px-5 py-5">{children}</div>
      {footer && (
        <div className="flex flex-col gap-2 border-t border-border bg-muted/40 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          {footer}
        </div>
      )}
    </section>
  )
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}

function PanelFooter({
  canManage,
  dirty,
  submitting,
}: {
  canManage: boolean
  dirty: boolean
  submitting: boolean
}) {
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {canManage
          ? dirty
            ? 'Unsaved changes — save to apply and record them in the audit trail.'
            : 'All changes saved.'
          : 'Read-only — the settings.manage permission is required to edit.'}
      </p>
      <Button type="submit" size="sm" disabled={!canManage || !dirty || submitting}>
        {submitting ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <Save aria-hidden="true" />
        )}
        {submitting ? 'Saving…' : 'Save changes'}
      </Button>
    </>
  )
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p
      role="alert"
      className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
    >
      {message}
    </p>
  )
}

/* -------------------------------------------------------------------------- */
/*                                  General                                   */
/* -------------------------------------------------------------------------- */

export function GeneralSettingsPanel({ settings, canManage, onSave }: SettingsPanelProps) {
  const [form, setForm] = useState<GeneralSettings>(settings.general)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setForm(settings.general)
    setError(null)
  }, [settings.general])

  const dirty = JSON.stringify(form) !== JSON.stringify(settings.general)

  function update<K extends keyof GeneralSettings>(key: K, value: GeneralSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await onSave({ general: form })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save general settings.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <SettingsCard
        icon={SlidersHorizontal}
        title="General settings"
        description="Workspace name, support contact and default display preferences for this demonstration."
        footer={<PanelFooter canManage={canManage} dirty={dirty} submitting={submitting} />}
      >
        <FormError message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="workspace-name" label="Workspace name">
            <Input
              id="workspace-name"
              value={form.workspaceName}
              onChange={(event) => update('workspaceName', event.target.value)}
              disabled={!canManage}
              autoComplete="off"
            />
          </Field>
          <Field id="support-email" label="Support email">
            <Input
              id="support-email"
              type="email"
              value={form.supportEmail}
              onChange={(event) => update('supportEmail', event.target.value)}
              disabled={!canManage}
              autoComplete="off"
            />
          </Field>
          <Field id="general-timezone" label="Timezone" hint="Used as the workspace default for dates and audit timestamps.">
            <FormSelect
              id="general-timezone"
              value={form.timezone}
              onValueChange={(value) => update('timezone', value)}
              options={TIMEZONE_OPTIONS.map((zone) => ({ value: zone, label: zone }))}
              disabled={!canManage}
            />
          </Field>
          <Field
            id="general-language"
            label="Language"
            hint="This demo renders the interface in English; Bengali selection is stored for completeness."
          >
            <FormSelect
              id="general-language"
              value={form.language}
              onValueChange={(value) => update('language', value as AppLanguage)}
              options={(Object.keys(LANGUAGE_META) as AppLanguage[]).map((language) => ({
                value: language,
                label: LANGUAGE_META[language],
              }))}
              disabled={!canManage}
            />
          </Field>
        </div>
      </SettingsCard>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/*                               Organisation                                 */
/* -------------------------------------------------------------------------- */

export function OrganizationSettingsPanel({ settings, canManage, onSave }: SettingsPanelProps) {
  const [form, setForm] = useState<OrganizationSettings>(settings.organization)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setForm(settings.organization)
    setError(null)
  }, [settings.organization])

  const dirty = JSON.stringify(form) !== JSON.stringify(settings.organization)

  function update<K extends keyof OrganizationSettings>(key: K, value: OrganizationSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await onSave({ organization: form })
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : 'Could not save organisation settings.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <SettingsCard
        icon={Building2}
        title="Organisation information"
        description="The implementing organisation shown across the workspace header, reports and printable documents."
        footer={<PanelFooter canManage={canManage} dirty={dirty} submitting={submitting} />}
      >
        <FormError message={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="organization-name" label="Organisation name">
            <Input
              id="organization-name"
              value={form.organizationName}
              onChange={(event) => update('organizationName', event.target.value)}
              disabled={!canManage}
              autoComplete="off"
            />
          </Field>
          <Field id="organization-code" label="Organisation code" hint="2–12 letters, digits or hyphens.">
            <Input
              id="organization-code"
              value={form.organizationCode}
              onChange={(event) => update('organizationCode', event.target.value.toUpperCase())}
              disabled={!canManage}
              className="font-mono"
              autoComplete="off"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field id="organization-address" label="Address">
              <Input
                id="organization-address"
                value={form.address}
                onChange={(event) => update('address', event.target.value)}
                disabled={!canManage}
                autoComplete="off"
              />
            </Field>
          </div>
          <Field id="organization-email" label="Contact email">
            <Input
              id="organization-email"
              type="email"
              value={form.contactEmail}
              onChange={(event) => update('contactEmail', event.target.value)}
              disabled={!canManage}
              autoComplete="off"
            />
          </Field>
          <Field id="organization-phone" label="Contact phone">
            <Input
              id="organization-phone"
              value={form.contactPhone}
              onChange={(event) => update('contactPhone', event.target.value)}
              disabled={!canManage}
              autoComplete="off"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field id="organization-website" label="Website" hint="Optional; must start with http:// or https://.">
              <Input
                id="organization-website"
                type="url"
                value={form.website}
                onChange={(event) => update('website', event.target.value)}
                disabled={!canManage}
                placeholder="https://example.gov.bd"
                autoComplete="off"
              />
            </Field>
          </div>
        </div>
      </SettingsCard>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/*                             Regional & currency                            */
/* -------------------------------------------------------------------------- */

export function RegionalSettingsPanel({ settings, canManage, onSave }: SettingsPanelProps) {
  const [form, setForm] = useState<RegionalSettings>(settings.regional)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setForm(settings.regional)
    setError(null)
  }, [settings.regional])

  const dirty = JSON.stringify(form) !== JSON.stringify(settings.regional)
  const currencyMeta = CURRENCY_META[form.currencyCode]
  const dateExample = DATE_FORMAT_META[form.dateFormat].example

  function update<K extends keyof RegionalSettings>(key: K, value: RegionalSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function handleDivision(division: string) {
    const district = getDistricts(division)[0]?.name ?? ''
    const upazila = getUpazilas(division, district)[0]?.name ?? ''
    setForm((current) => ({
      ...current,
      defaultDivision: division,
      defaultDistrict: district,
      defaultUpazila: upazila,
    }))
  }

  function handleDistrict(district: string) {
    const upazila = getUpazilas(form.defaultDivision, district)[0]?.name ?? ''
    setForm((current) => ({ ...current, defaultDistrict: district, defaultUpazila: upazila }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await onSave({
        regional: {
          ...form,
          currencySymbol: CURRENCY_META[form.currencyCode].symbol,
        },
      })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save regional settings.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <SettingsCard
        icon={Globe2}
        title="Regional, currency & format settings"
        description="Default administrative area, currency symbol and date and time formats used across the workspace."
        footer={<PanelFooter canManage={canManage} dirty={dirty} submitting={submitting} />}
      >
        <FormError message={error} />

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-foreground">Regional settings</legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field id="regional-division" label="Default division">
              <FormSelect
                id="regional-division"
                value={form.defaultDivision}
                onValueChange={handleDivision}
                options={getDivisionNames().map((name) => ({ value: name, label: name }))}
                disabled={!canManage}
              />
            </Field>
            <Field id="regional-district" label="Default district">
              <FormSelect
                id="regional-district"
                value={form.defaultDistrict}
                onValueChange={handleDistrict}
                options={getDistricts(form.defaultDivision).map((entry) => ({
                  value: entry.name,
                  label: entry.name,
                }))}
                disabled={!canManage || !form.defaultDivision}
              />
            </Field>
            <Field id="regional-upazila" label="Default upazila">
              <FormSelect
                id="regional-upazila"
                value={form.defaultUpazila}
                onValueChange={(value) => update('defaultUpazila', value)}
                options={getUpazilas(form.defaultDivision, form.defaultDistrict).map((entry) => ({
                  value: entry.name,
                  label: entry.name,
                }))}
                disabled={!canManage || !form.defaultDistrict}
              />
            </Field>
            <Field id="regional-timezone" label="Timezone">
              <FormSelect
                id="regional-timezone"
                value={form.timezone}
                onValueChange={(value) => update('timezone', value)}
                options={TIMEZONE_OPTIONS.map((zone) => ({ value: zone, label: zone }))}
                disabled={!canManage}
              />
            </Field>
          </div>
        </fieldset>

        <div className="my-5 border-t border-border" />

        <div className="grid gap-6 lg:grid-cols-2">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-foreground">Currency settings</legend>
            <Field id="regional-currency" label="Currency">
              <FormSelect
                id="regional-currency"
                value={form.currencyCode}
                onValueChange={(value) => update('currencyCode', value as AppCurrencyCode)}
                options={(Object.keys(CURRENCY_META) as AppCurrencyCode[]).map((code) => ({
                  value: code,
                  label: CURRENCY_META[code].label,
                }))}
                disabled={!canManage}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="regional-currency-symbol" label="Currency symbol" hint="Derived from the selected currency.">
                <Input id="regional-currency-symbol" value={currencyMeta.symbol} readOnly disabled />
              </Field>
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">Preview</p>
                <p className="flex h-9 items-center rounded-lg border border-dashed border-border bg-muted/40 px-3 text-sm text-foreground">
                  {currencyMeta.symbol} 12,500
                </p>
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-foreground">Date &amp; time format</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="regional-date-format" label="Date format">
                <FormSelect
                  id="regional-date-format"
                  value={form.dateFormat}
                  onValueChange={(value) => update('dateFormat', value as AppDateFormat)}
                  options={(Object.keys(DATE_FORMAT_META) as AppDateFormat[]).map((format) => ({
                    value: format,
                    label: `${format} — ${DATE_FORMAT_META[format].label}`,
                  }))}
                  disabled={!canManage}
                />
              </Field>
              <Field id="regional-time-format" label="Time format">
                <FormSelect
                  id="regional-time-format"
                  value={form.timeFormat}
                  onValueChange={(value) => update('timeFormat', value as AppTimeFormat)}
                  options={(Object.keys(TIME_FORMAT_META) as AppTimeFormat[]).map((format) => ({
                    value: format,
                    label: TIME_FORMAT_META[format],
                  }))}
                  disabled={!canManage}
                />
              </Field>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Example: <span className="font-medium text-foreground">{dateExample}</span> ·{' '}
              <span className="font-medium text-foreground">{TIME_FORMAT_META[form.timeFormat]}</span>
            </p>
          </fieldset>
        </div>
      </SettingsCard>
    </form>
  )
}

/* -------------------------------------------------------------------------- */
/*                                Notifications                               */
/* -------------------------------------------------------------------------- */

const EXTERNAL_CHANNELS: NotificationExternalChannel[] = ['EMAIL', 'SMS', 'PUSH']

export function NotificationSettingsPanel({ settings, canManage, onSave }: SettingsPanelProps) {
  const [form, setForm] = useState<NotificationSettings>(settings.notifications)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setForm(settings.notifications)
    setError(null)
  }, [settings.notifications])

  const dirty = JSON.stringify(form) !== JSON.stringify(settings.notifications)

  function toggleCategory(category: NotificationCategory, checked: boolean) {
    setForm((current) => ({
      ...current,
      defaultCategories: { ...current.defaultCategories, [category]: checked },
    }))
  }

  function toggleChannel(channel: NotificationExternalChannel, checked: boolean) {
    setForm((current) => ({
      ...current,
      defaultChannels: { ...current.defaultChannels, [channel]: checked },
    }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await onSave({ notifications: form })
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : 'Could not save notification settings.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <SettingsCard
        icon={BellRing}
        title="Notification preferences"
        description="Default notification categories and simulated delivery channels for the workspace. Individual accounts can override these in the notification centre."
        footer={<PanelFooter canManage={canManage} dirty={dirty} submitting={submitting} />}
      >
        <FormError message={error} />

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-foreground">Default notification categories</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {NOTIFICATION_CATEGORY_ORDER.map((category) => {
              const meta = NOTIFICATION_CATEGORY_META[category]
              const switchId = `notification-category-${category}`
              return (
                <div
                  key={category}
                  className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <Label htmlFor={switchId} className="text-sm font-medium">
                      {meta.label}
                    </Label>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {meta.description}
                    </p>
                  </div>
                  <Switch
                    id={switchId}
                    checked={form.defaultCategories[category]}
                    onCheckedChange={(checked) => toggleCategory(category, checked)}
                    disabled={!canManage}
                  />
                </div>
              )
            })}
          </div>
        </fieldset>

        <div className="my-5 border-t border-border" />

        <div className="grid gap-6 lg:grid-cols-2">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-foreground">
              Default simulated channels
            </legend>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Email, SMS and push delivery are simulated in this demonstration; nothing is sent.
            </p>
            <div className="space-y-2">
              {EXTERNAL_CHANNELS.map((channel) => {
                const meta = NOTIFICATION_CHANNEL_META[channel]
                const switchId = `notification-channel-${channel}`
                return (
                  <div
                    key={channel}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <Label htmlFor={switchId} className="text-sm font-medium">
                        {meta.label}
                        {meta.simulated && (
                          <span className="ml-2 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            Simulated
                          </span>
                        )}
                      </Label>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {meta.description}
                      </p>
                    </div>
                    <Switch
                      id={switchId}
                      checked={form.defaultChannels[channel]}
                      onCheckedChange={(checked) => toggleChannel(channel, checked)}
                      disabled={!canManage}
                    />
                  </div>
                )
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-foreground">Digest &amp; escalation</legend>
            <Field
              id="notification-digest-time"
              label="Daily digest time"
              hint="24-hour time (HH:MM) for the simulated summary digest."
            >
              <Input
                id="notification-digest-time"
                type="time"
                value={form.digestTime}
                onChange={(event) =>
                  setForm((current) => ({ ...current, digestTime: event.target.value }))
                }
                disabled={!canManage}
                className="max-w-[10rem]"
              />
            </Field>
            <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-card px-3.5 py-3">
              <div>
                <Label htmlFor="notification-critical-only" className="text-sm font-medium">
                  Only send critical alerts
                </Label>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  When enabled, informational notices are suppressed for external channels.
                </p>
              </div>
              <Switch
                id="notification-critical-only"
                checked={form.criticalAlertsOnly}
                onCheckedChange={(checked) =>
                  setForm((current) => ({ ...current, criticalAlertsOnly: checked }))
                }
                disabled={!canManage}
              />
            </div>
          </fieldset>
        </div>
      </SettingsCard>
    </form>
  )
}
