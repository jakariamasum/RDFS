'use client'

import { AlertTriangle, MapPin } from 'lucide-react'
import { useFormContext } from 'react-hook-form'

import { FormSelect } from '@/components/shared/form-select'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  CAMPAIGN_STATUS_META,
  DAMAGE_CATEGORY_META,
  DISASTER_TYPE_LABELS,
  DISPLACEMENT_STATUS_META,
  HOUSE_DAMAGE_LABELS,
  LIVELIHOOD_DAMAGE_LABELS,
} from '@/lib/constants/labels'
import { formatLocationShort } from '@/lib/constants/locations'
import {
  DAMAGE_CATEGORIES,
  DAMAGE_LEVELS,
  DISASTER_TYPES,
  DISPLACEMENT_STATUSES,
  type Campaign,
} from '@/lib/types'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'
import type { ApplicationFormValues } from '@/lib/validations/application'

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-xs text-destructive">{message}</p>
}

interface WizardStepDisasterProps {
  campaigns: Campaign[]
}

export function WizardStepDisaster({ campaigns }: WizardStepDisasterProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<ApplicationFormValues>()

  const disaster = watch('disaster')
  const selectedCampaign = campaigns.find((campaign) => campaign.id === disaster?.campaignId) ?? null

  function handleCampaignChange(campaignId: string) {
    setValue('disaster.campaignId', campaignId, { shouldDirty: true, shouldValidate: true })
    const campaign = campaigns.find((item) => item.id === campaignId)
    if (campaign) {
      setValue('disaster.disasterType', campaign.disasterType, { shouldDirty: true })
    }
  }

  return (
    <SectionPanel
      title="Disaster impact"
      description="Choose the relief campaign and describe how the disaster affected the household."
    >
      <div className="space-y-4">
        {campaigns.length === 0 ? (
          <p className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/15 px-3.5 py-2.5 text-xs leading-relaxed text-warning-foreground dark:text-warning">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              No campaigns are currently open for applications. Ask an administrator to activate a
              campaign before submitting an application.
            </span>
          </p>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="app-campaign">Relief campaign</Label>
          <FormSelect
            id="app-campaign"
            value={disaster?.campaignId ?? ''}
            onValueChange={handleCampaignChange}
            options={campaigns.map((campaign) => ({
              value: campaign.id,
              label: `${campaign.code.replace('RD-2026-', '#')} · ${campaign.title}`,
            }))}
            placeholder="Select the campaign this application is for"
            invalid={Boolean(errors.disaster?.campaignId)}
          />
          <FieldError message={errors.disaster?.campaignId?.message} />
        </div>

        {selectedCampaign && (
          <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                label={CAMPAIGN_STATUS_META[selectedCampaign.status].label}
                tone={CAMPAIGN_STATUS_META[selectedCampaign.status].tone}
              />
              <span className="font-mono text-[11px] text-muted-foreground">
                {selectedCampaign.code}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="size-3.5" aria-hidden="true" />
                {formatLocationShort(selectedCampaign.location)}
              </span>
            </div>
            <p className="mt-2 text-sm font-medium text-foreground">{selectedCampaign.title}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Period</dt>
                <dd className="mt-0.5 text-foreground tabular-nums">
                  {formatDate(selectedCampaign.startDate)} – {formatDate(selectedCampaign.endDate)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Target households</dt>
                <dd className="mt-0.5 text-foreground tabular-nums">
                  {formatNumber(selectedCampaign.targetBeneficiaries)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Budget</dt>
                <dd className="mt-0.5 text-foreground tabular-nums">
                  {formatBdt(selectedCampaign.budgetBdt)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Income ceiling</dt>
                <dd className="mt-0.5 text-foreground tabular-nums">
                  {formatBdt(selectedCampaign.eligibilityRules.maxMonthlyIncomeBdt)}/mo
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="app-disaster-type">Disaster type</Label>
            <FormSelect
              id="app-disaster-type"
              value={disaster?.disasterType ?? ''}
              onValueChange={(value) =>
                setValue(
                  'disaster.disasterType',
                  value as ApplicationFormValues['disaster']['disasterType'],
                  { shouldDirty: true, shouldValidate: true },
                )
              }
              options={DISASTER_TYPES.map((value) => ({ value, label: DISASTER_TYPE_LABELS[value] }))}
            />
            <FieldError message={errors.disaster?.disasterType?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-damage-category">Damage category</Label>
            <FormSelect
              id="app-damage-category"
              value={disaster?.damageCategory ?? ''}
              onValueChange={(value) =>
                setValue(
                  'disaster.damageCategory',
                  value as ApplicationFormValues['disaster']['damageCategory'],
                  { shouldDirty: true, shouldValidate: true },
                )
              }
              options={DAMAGE_CATEGORIES.map((value) => ({
                value,
                label: DAMAGE_CATEGORY_META[value].label,
              }))}
            />
            <FieldError message={errors.disaster?.damageCategory?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-displacement">Displacement status</Label>
            <FormSelect
              id="app-displacement"
              value={disaster?.displacementStatus ?? ''}
              onValueChange={(value) =>
                setValue(
                  'disaster.displacementStatus',
                  value as ApplicationFormValues['disaster']['displacementStatus'],
                  { shouldDirty: true, shouldValidate: true },
                )
              }
              options={DISPLACEMENT_STATUSES.map((value) => ({
                value,
                label: DISPLACEMENT_STATUS_META[value].label,
              }))}
            />
            <FieldError message={errors.disaster?.displacementStatus?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-house-damage">House damage</Label>
            <FormSelect
              id="app-house-damage"
              value={disaster?.houseDamage ?? ''}
              onValueChange={(value) =>
                setValue(
                  'disaster.houseDamage',
                  value as ApplicationFormValues['disaster']['houseDamage'],
                  { shouldDirty: true, shouldValidate: true },
                )
              }
              options={DAMAGE_LEVELS.map((value) => ({ value, label: HOUSE_DAMAGE_LABELS[value] }))}
            />
            <FieldError message={errors.disaster?.houseDamage?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-livelihood-damage">Livelihood damage</Label>
            <FormSelect
              id="app-livelihood-damage"
              value={disaster?.livelihoodDamage ?? ''}
              onValueChange={(value) =>
                setValue(
                  'disaster.livelihoodDamage',
                  value as ApplicationFormValues['disaster']['livelihoodDamage'],
                  { shouldDirty: true, shouldValidate: true },
                )
              }
              options={DAMAGE_LEVELS.map((value) => ({
                value,
                label: LIVELIHOOD_DAMAGE_LABELS[value],
              }))}
            />
            <FieldError message={errors.disaster?.livelihoodDamage?.message} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="app-disaster-description">Disaster description</Label>
          <Textarea
            id="app-disaster-description"
            rows={3}
            placeholder="Describe the damage, losses and current shelter or displacement situation of the household."
            aria-invalid={Boolean(errors.disaster?.description) || undefined}
            {...register('disaster.description')}
          />
          <FieldError message={errors.disaster?.description?.message} />
        </div>
      </div>
    </SectionPanel>
  )
}
