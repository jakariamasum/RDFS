'use client'

import { useFormContext } from 'react-hook-form'

import { LocationFields } from '@/components/shared/location-fields'
import { SectionPanel } from '@/components/shared/section-panel'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { ApplicationFormValues } from '@/lib/validations/application'
import type { LocationFormValues } from '@/lib/validations/common'

export function WizardStepAddress() {
  const {
    register,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<ApplicationFormValues>()

  const address = watch('address')

  const locationErrors: Partial<Record<keyof LocationFormValues, string>> = {
    division: errors.address?.division?.message,
    district: errors.address?.district?.message,
    upazila: errors.address?.upazila?.message,
    union: errors.address?.union?.message,
    ward: errors.address?.ward?.message,
    village: errors.address?.village?.message,
  }

  function handleLocationChange(next: LocationFormValues) {
    setValue(
      'address',
      { ...next, detailedAddress: getValues('address.detailedAddress') ?? '' },
      { shouldDirty: true, shouldValidate: true },
    )
  }

  return (
    <SectionPanel
      title="Address"
      description="Administrative location, ward and detailed address of the household."
    >
      <div className="space-y-4">
        <LocationFields
          value={{
            division: address?.division ?? '',
            district: address?.district ?? '',
            upazila: address?.upazila ?? '',
            union: address?.union ?? '',
            ward: address?.ward ?? '',
            village: address?.village ?? '',
          }}
          onChange={handleLocationChange}
          errors={locationErrors}
        />
        <div className="space-y-1.5">
          <Label htmlFor="app-detailed-address">Detailed address</Label>
          <Textarea
            id="app-detailed-address"
            rows={3}
            placeholder="House or holding number, road, landmark, or current shelter location"
            aria-invalid={Boolean(errors.address?.detailedAddress) || undefined}
            {...register('address.detailedAddress')}
          />
          {errors.address?.detailedAddress?.message && (
            <p className="text-xs text-destructive">{errors.address.detailedAddress.message}</p>
          )}
        </div>
      </div>
    </SectionPanel>
  )
}
