'use client'

import { useFormContext } from 'react-hook-form'

import { FormSelect } from '@/components/shared/form-select'
import { SectionPanel } from '@/components/shared/section-panel'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HOUSING_CONDITION_LABELS } from '@/lib/constants/labels'
import { HOUSING_CONDITIONS } from '@/lib/types'
import { formatBdt } from '@/lib/utils/format'
import type { ApplicationFormValues } from '@/lib/validations/application'

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-xs text-destructive">{message}</p>
}

export function WizardStepHousehold() {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<ApplicationFormValues>()

  const household = watch('household')

  return (
    <SectionPanel
      title="Household details"
      description="Household composition, income and housing condition used for the eligibility assessment."
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="app-household-size">Household size</Label>
          <Input
            id="app-household-size"
            type="number"
            min={1}
            max={30}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.household?.householdSize) || undefined}
            {...register('household.householdSize', { valueAsNumber: true })}
          />
          <FieldError message={errors.household?.householdSize?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="app-children">Number of children</Label>
          <Input
            id="app-children"
            type="number"
            min={0}
            max={30}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.household?.childrenCount) || undefined}
            {...register('household.childrenCount', { valueAsNumber: true })}
          />
          <FieldError message={errors.household?.childrenCount?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="app-elderly">Elderly members</Label>
          <Input
            id="app-elderly"
            type="number"
            min={0}
            max={20}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.household?.elderlyCount) || undefined}
            {...register('household.elderlyCount', { valueAsNumber: true })}
          />
          <FieldError message={errors.household?.elderlyCount?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="app-disability">Persons with disabilities</Label>
          <Input
            id="app-disability"
            type="number"
            min={0}
            max={20}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.household?.disabilityCount) || undefined}
            {...register('household.disabilityCount', { valueAsNumber: true })}
          />
          <FieldError message={errors.household?.disabilityCount?.message} />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="app-occupation">Occupation</Label>
          <Input
            id="app-occupation"
            placeholder="e.g. Day labourer, Homemaker, Fisherman"
            aria-invalid={Boolean(errors.household?.occupation) || undefined}
            {...register('household.occupation')}
          />
          <FieldError message={errors.household?.occupation?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="app-income">Monthly income (BDT)</Label>
          <Input
            id="app-income"
            type="number"
            min={0}
            step={100}
            inputMode="numeric"
            aria-invalid={Boolean(errors.household?.monthlyIncomeBdt) || undefined}
            {...register('household.monthlyIncomeBdt', { valueAsNumber: true })}
          />
          {errors.household?.monthlyIncomeBdt ? (
            <FieldError message={errors.household.monthlyIncomeBdt.message} />
          ) : (
            <p className="text-xs text-muted-foreground tabular-nums">
              {Number.isFinite(household?.monthlyIncomeBdt)
                ? formatBdt(household.monthlyIncomeBdt)
                : 'Enter the total household income'}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="app-housing">Housing condition</Label>
          <FormSelect
            id="app-housing"
            value={household?.housingCondition ?? ''}
            onValueChange={(value) =>
              setValue(
                'household.housingCondition',
                value as ApplicationFormValues['household']['housingCondition'],
                { shouldDirty: true, shouldValidate: true },
              )
            }
            options={HOUSING_CONDITIONS.map((value) => ({
              value,
              label: HOUSING_CONDITION_LABELS[value],
            }))}
          />
          <FieldError message={errors.household?.housingCondition?.message} />
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Children plus elderly members cannot exceed the household size besides the head. Persons with
        disabilities can overlap with other categories.
      </p>
    </SectionPanel>
  )
}
