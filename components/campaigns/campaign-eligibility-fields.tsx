'use client'

import { useId } from 'react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { formatBdt } from '@/lib/utils/format'
import type { EligibilityRulesFormValues } from '@/lib/validations/campaign'

export type EligibilityRulesFieldErrors = Partial<
  Record<keyof EligibilityRulesFormValues, string>
>

interface CampaignEligibilityFieldsProps {
  value: EligibilityRulesFormValues
  onChange: (next: EligibilityRulesFormValues) => void
  errors?: EligibilityRulesFieldErrors
  disabled?: boolean
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  )
}

const TOGGLES: Array<{
  key:
    | 'requireVerifiedHousehold'
    | 'requireApprovedApplication'
    | 'excludeOpenFraudAlerts'
    | 'requireAffectedArea'
    | 'requireVerifiedApplication'
    | 'requireRequiredDocuments'
    | 'requireNoConfirmedDuplicate'
  label: string
  description: string
}> = [
  {
    key: 'requireAffectedArea',
    label: 'Beneficiary resides in an affected area',
    description: 'The household address must fall within the campaign wards, villages or union.',
  },
  {
    key: 'requireVerifiedApplication',
    label: 'Require a verified application',
    description: 'A field officer must have submitted an accepted verification report for the application.',
  },
  {
    key: 'requireVerifiedHousehold',
    label: 'Require household verification',
    description: 'Only households marked verified by a field officer can qualify.',
  },
  {
    key: 'requireRequiredDocuments',
    label: 'Require identity and photograph documents',
    description: 'A national ID (or birth certificate) and a photograph must be on file and not rejected.',
  },
  {
    key: 'requireNoConfirmedDuplicate',
    label: 'Restrict confirmed duplicates',
    description: 'A confirmed duplicate match blocks automatic approval until an administrator reviews it.',
  },
  {
    key: 'requireApprovedApplication',
    label: 'Require an approved application',
    description: 'The household must have at least one approved relief application.',
  },
  {
    key: 'excludeOpenFraudAlerts',
    label: 'Exclude open high-severity fraud alerts',
    description: 'Households with an open or investigated high/critical fraud alert cannot qualify.',
  },
]

function toNumber(raw: string): number {
  return raw === '' ? Number.NaN : Number(raw)
}

export function CampaignEligibilityFields({
  value,
  onChange,
  errors = {},
  disabled,
}: CampaignEligibilityFieldsProps) {
  const uid = useId()
  const fieldId = (name: string) => `${uid}-${name}`

  function update<K extends keyof EligibilityRulesFormValues>(
    key: K,
    next: EligibilityRulesFormValues[K],
  ) {
    onChange({ ...value, [key]: next })
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={fieldId('income')}>Monthly income ceiling (BDT)</Label>
          <Input
            id={fieldId('income')}
            type="number"
            min={1000}
            max={100000}
            step={500}
            inputMode="numeric"
            value={Number.isFinite(value.maxMonthlyIncomeBdt) ? value.maxMonthlyIncomeBdt : ''}
            onChange={(event) => update('maxMonthlyIncomeBdt', toNumber(event.target.value))}
            aria-invalid={Boolean(errors.maxMonthlyIncomeBdt) || undefined}
            aria-describedby={fieldId('income-hint')}
            disabled={disabled}
          />
          {errors.maxMonthlyIncomeBdt ? (
            <p id={fieldId('income-hint')} className="text-xs text-destructive">
              {errors.maxMonthlyIncomeBdt}
            </p>
          ) : (
            <p id={fieldId('income-hint')} className="text-xs text-muted-foreground tabular-nums">
              {Number.isFinite(value.maxMonthlyIncomeBdt)
                ? `Households earning more than ${formatBdt(value.maxMonthlyIncomeBdt)} are not eligible.`
                : 'Enter an amount in taka.'}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={fieldId('min')}>Minimum household size</Label>
          <Input
            id={fieldId('min')}
            type="number"
            min={1}
            max={50}
            step={1}
            inputMode="numeric"
            value={Number.isFinite(value.minHouseholdSize) ? value.minHouseholdSize : ''}
            onChange={(event) => update('minHouseholdSize', toNumber(event.target.value))}
            aria-invalid={Boolean(errors.minHouseholdSize) || undefined}
            disabled={disabled}
          />
          <FieldError id={fieldId('min-error')} message={errors.minHouseholdSize} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={fieldId('max')}>Maximum household size</Label>
          <Input
            id={fieldId('max')}
            type="number"
            min={1}
            max={50}
            step={1}
            inputMode="numeric"
            value={Number.isFinite(value.maxHouseholdSize) ? value.maxHouseholdSize : ''}
            onChange={(event) => update('maxHouseholdSize', toNumber(event.target.value))}
            aria-invalid={Boolean(errors.maxHouseholdSize) || undefined}
            disabled={disabled}
          />
          <FieldError id={fieldId('max-error')} message={errors.maxHouseholdSize} />
        </div>
      </div>

      <div className="space-y-2">
        {TOGGLES.map((toggle) => (
          <div
            key={toggle.key}
            className="flex items-start justify-between gap-4 rounded-lg border border-border bg-muted/30 px-3.5 py-3"
          >
            <div className="min-w-0 space-y-0.5">
              <Label htmlFor={fieldId(toggle.key)} className="text-sm font-medium">
                {toggle.label}
              </Label>
              <p className="text-xs leading-relaxed text-muted-foreground">{toggle.description}</p>
            </div>
            <Switch
              id={fieldId(toggle.key)}
              checked={value[toggle.key]}
              onCheckedChange={(checked) => update(toggle.key, checked)}
              disabled={disabled}
              aria-label={toggle.label}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
