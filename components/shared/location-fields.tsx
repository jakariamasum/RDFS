'use client'

import { useId } from 'react'

import { FormSelect } from '@/components/shared/form-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  VILLAGES,
  WARDS,
  getDistricts,
  getDivisionNames,
  getUnions,
  getUpazilas,
} from '@/lib/constants/locations'
import type { LocationFormValues } from '@/lib/validations/common'

interface LocationFieldsProps {
  value: LocationFormValues
  onChange: (next: LocationFormValues) => void
  errors?: Partial<Record<keyof LocationFormValues, string>>
}

function FieldError({ message, id }: { message?: string; id: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  )
}

export function LocationFields({ value, onChange, errors = {} }: LocationFieldsProps) {
  const uid = useId()
  const fieldId = (name: string) => `${uid}-${name}`

  const districts = getDistricts(value.division)
  const upazilas = getUpazilas(value.division, value.district)
  const unions = getUnions(value.division, value.district, value.upazila)

  function handleDivision(division: string) {
    const firstDistrict = getDistricts(division)[0]
    const firstUpazila = firstDistrict ? getUpazilas(division, firstDistrict.name)[0] : undefined
    const firstUnion =
      firstDistrict && firstUpazila
        ? getUnions(division, firstDistrict.name, firstUpazila.name)[0] ?? ''
        : ''
    onChange({
      ...value,
      division,
      district: firstDistrict?.name ?? '',
      upazila: firstUpazila?.name ?? '',
      union: firstUnion,
    })
  }

  function handleDistrict(district: string) {
    const firstUpazila = getUpazilas(value.division, district)[0]
    const firstUnion = firstUpazila ? getUnions(value.division, district, firstUpazila.name)[0] ?? '' : ''
    onChange({ ...value, district, upazila: firstUpazila?.name ?? '', union: firstUnion })
  }

  function handleUpazila(upazila: string) {
    const firstUnion = getUnions(value.division, value.district, upazila)[0] ?? ''
    onChange({ ...value, upazila, union: firstUnion })
  }

  return (
    <fieldset className="space-y-4">
      <legend className="text-sm font-semibold text-foreground">Geographic coverage</legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={fieldId('division')}>Division</Label>
          <FormSelect
            id={fieldId('division')}
            value={value.division}
            onValueChange={handleDivision}
            options={getDivisionNames().map((name) => ({ value: name, label: name }))}
            placeholder="Select division"
            invalid={Boolean(errors.division)}
          />
          <FieldError id={fieldId('division-error')} message={errors.division} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={fieldId('district')}>District</Label>
          <FormSelect
            id={fieldId('district')}
            value={value.district}
            onValueChange={handleDistrict}
            options={districts.map((node) => ({ value: node.name, label: node.name }))}
            placeholder="Select district"
            disabled={districts.length === 0}
            invalid={Boolean(errors.district)}
          />
          <FieldError id={fieldId('district-error')} message={errors.district} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={fieldId('upazila')}>Upazila</Label>
          <FormSelect
            id={fieldId('upazila')}
            value={value.upazila}
            onValueChange={handleUpazila}
            options={upazilas.map((node) => ({ value: node.name, label: node.name }))}
            placeholder="Select upazila"
            disabled={upazilas.length === 0}
            invalid={Boolean(errors.upazila)}
          />
          <FieldError id={fieldId('upazila-error')} message={errors.upazila} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={fieldId('union')}>Union</Label>
          <FormSelect
            id={fieldId('union')}
            value={value.union}
            onValueChange={(union) => onChange({ ...value, union })}
            options={unions.map((name) => ({ value: name, label: name }))}
            placeholder="Select union"
            disabled={unions.length === 0}
            invalid={Boolean(errors.union)}
          />
          <FieldError id={fieldId('union-error')} message={errors.union} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={fieldId('ward')}>Ward</Label>
          <FormSelect
            id={fieldId('ward')}
            value={value.ward}
            onValueChange={(ward) => onChange({ ...value, ward })}
            options={WARDS.map((ward) => ({ value: ward, label: `Ward ${ward}` }))}
            placeholder="Select ward"
            invalid={Boolean(errors.ward)}
          />
          <FieldError id={fieldId('ward-error')} message={errors.ward} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={fieldId('village')}>Village / Para</Label>
          <Input
            id={fieldId('village')}
            list={`${uid}-villages`}
            value={value.village}
            onChange={(event) => onChange({ ...value, village: event.target.value })}
            placeholder="e.g. Char Para"
            aria-invalid={Boolean(errors.village) || undefined}
          />
          <datalist id={`${uid}-villages`}>
            {VILLAGES.map((village) => (
              <option key={village} value={village} />
            ))}
          </datalist>
          <FieldError id={fieldId('village-error')} message={errors.village} />
        </div>
      </div>
    </fieldset>
  )
}
