'use client'

import { Plus } from 'lucide-react'
import { useId, useState } from 'react'

import { FormSelect } from '@/components/shared/form-select'
import { Button } from '@/components/ui/button'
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
import { cn } from '@/lib/utils'

export interface CampaignLocationValue {
  division: string
  district: string
  upazila: string
  union: string
}

export interface CampaignLocationErrors {
  division?: string
  district?: string
  upazila?: string
  union?: string
  affectedWards?: string
  affectedVillages?: string
}

interface CampaignLocationFieldsProps {
  value: CampaignLocationValue
  affectedWards: string[]
  affectedVillages: string[]
  onLocationChange: (next: CampaignLocationValue) => void
  onWardsChange: (wards: string[]) => void
  onVillagesChange: (villages: string[]) => void
  errors?: CampaignLocationErrors
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  )
}

export function CampaignLocationFields({
  value,
  affectedWards,
  affectedVillages,
  onLocationChange,
  onWardsChange,
  onVillagesChange,
  errors = {},
}: CampaignLocationFieldsProps) {
  const uid = useId()
  const fieldId = (name: string) => `${uid}-${name}`
  const [customVillage, setCustomVillage] = useState('')

  const districts = getDistricts(value.division)
  const upazilas = getUpazilas(value.division, value.district)
  const unions = getUnions(value.division, value.district, value.upazila)
  const villageOptions = Array.from(new Set([...VILLAGES, ...affectedVillages]))

  function handleDivision(division: string) {
    const firstDistrict = getDistricts(division)[0]
    const firstUpazila = firstDistrict ? getUpazilas(division, firstDistrict.name)[0] : undefined
    const firstUnion =
      firstDistrict && firstUpazila
        ? (getUnions(division, firstDistrict.name, firstUpazila.name)[0] ?? '')
        : ''
    onLocationChange({
      division,
      district: firstDistrict?.name ?? '',
      upazila: firstUpazila?.name ?? '',
      union: firstUnion,
    })
  }

  function handleDistrict(district: string) {
    const firstUpazila = getUpazilas(value.division, district)[0]
    const firstUnion = firstUpazila
      ? (getUnions(value.division, district, firstUpazila.name)[0] ?? '')
      : ''
    onLocationChange({
      ...value,
      district,
      upazila: firstUpazila?.name ?? '',
      union: firstUnion,
    })
  }

  function handleUpazila(upazila: string) {
    const firstUnion = getUnions(value.division, value.district, upazila)[0] ?? ''
    onLocationChange({ ...value, upazila, union: firstUnion })
  }

  function toggleWard(ward: string) {
    onWardsChange(
      affectedWards.includes(ward)
        ? affectedWards.filter((item) => item !== ward)
        : [...affectedWards, ward].sort((a, b) => a.localeCompare(b)),
    )
  }

  function toggleVillage(village: string) {
    onVillagesChange(
      affectedVillages.includes(village)
        ? affectedVillages.filter((item) => item !== village)
        : [...affectedVillages, village],
    )
  }

  function addCustomVillage() {
    const next = customVillage.trim()
    if (next.length < 2) return
    if (!affectedVillages.includes(next)) {
      onVillagesChange([...affectedVillages, next])
    }
    setCustomVillage('')
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
            onValueChange={(union) => onLocationChange({ ...value, union })}
            options={unions.map((name) => ({ value: name, label: name }))}
            placeholder="Select union"
            disabled={unions.length === 0}
            invalid={Boolean(errors.union)}
          />
          <FieldError id={fieldId('union-error')} message={errors.union} />
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Affected wards</legend>
        <p id={fieldId('wards-hint')} className="text-xs text-muted-foreground">
          Select every ward in {value.union || 'the selected union'} that this campaign covers.
          {affectedWards.length > 0 && ` ${affectedWards.length} selected.`}
        </p>
        <div className="flex flex-wrap gap-1.5 pt-0.5" aria-describedby={fieldId('wards-hint')}>
          {WARDS.map((ward) => {
            const selected = affectedWards.includes(ward)
            return (
              <button
                key={ward}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleWard(ward)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground',
                )}
              >
                Ward {ward}
              </button>
            )
          })}
        </div>
        <FieldError id={fieldId('wards-error')} message={errors.affectedWards} />
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Affected villages / paras</legend>
        <p id={fieldId('villages-hint')} className="text-xs text-muted-foreground">
          Choose villages from the list or add a local name.
          {affectedVillages.length > 0 && ` ${affectedVillages.length} selected.`}
        </p>
        <div
          className="flex flex-wrap gap-1.5 pt-0.5"
          aria-describedby={fieldId('villages-hint')}
        >
          {villageOptions.map((village) => {
            const selected = affectedVillages.includes(village)
            return (
              <button
                key={village}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleVillage(village)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  selected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground',
                )}
              >
                {village}
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <Label htmlFor={fieldId('custom-village')} className="sr-only">
            Add a village or para
          </Label>
          <Input
            id={fieldId('custom-village')}
            value={customVillage}
            onChange={(event) => setCustomVillage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              if (event.nativeEvent.isComposing || event.keyCode === 229) return
              event.preventDefault()
              addCustomVillage()
            }}
            placeholder="Add another village or para…"
            maxLength={80}
            className="sm:max-w-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addCustomVillage}
            disabled={customVillage.trim().length < 2}
            className="sm:self-center"
          >
            <Plus aria-hidden="true" />
            Add village
          </Button>
        </div>
        <FieldError id={fieldId('villages-error')} message={errors.affectedVillages} />
      </fieldset>
    </div>
  )
}
