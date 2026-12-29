'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Save } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { BeneficiaryPhotoField } from '@/components/beneficiaries/beneficiary-photo-field'
import { FormSelect } from '@/components/shared/form-select'
import { LocationFields } from '@/components/shared/location-fields'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import {
  DAMAGE_CATEGORY_META,
  DISPLACEMENT_STATUS_META,
  DISASTER_TYPE_LABELS,
  GENDER_LABELS,
  HOUSE_DAMAGE_LABELS,
  HOUSING_CONDITION_LABELS,
  LIVELIHOOD_DAMAGE_LABELS,
} from '@/lib/constants/labels'
import { beneficiaryService, getErrorMessage } from '@/lib/services'
import {
  DAMAGE_CATEGORIES,
  DAMAGE_LEVELS,
  DISASTER_TYPES,
  DISPLACEMENT_STATUSES,
  GENDERS,
  HOUSING_CONDITIONS,
  type Beneficiary,
} from '@/lib/types'
import { formatBdt } from '@/lib/utils/format'
import { beneficiaryToFormValues } from '@/lib/utils/intake'
import {
  beneficiaryFormSchema,
  emptyBeneficiaryFormValues,
  type BeneficiaryFormValues,
} from '@/lib/validations/beneficiary'
import type { LocationFormValues } from '@/lib/validations/common'

interface BeneficiaryFormProps {
  beneficiary: Beneficiary | null
  onSaved: (beneficiary: Beneficiary) => void
  onCancel: () => void
}

function buildDefaults(beneficiary: Beneficiary | null): BeneficiaryFormValues {
  return beneficiary ? beneficiaryToFormValues(beneficiary) : emptyBeneficiaryFormValues()
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-xs text-destructive">{message}</p>
}

export function BeneficiaryForm({ beneficiary, onSaved, onCancel }: BeneficiaryFormProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const editing = Boolean(beneficiary)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BeneficiaryFormValues>({
    resolver: zodResolver(beneficiaryFormSchema),
    defaultValues: buildDefaults(beneficiary),
  })

  useEffect(() => {
    reset(buildDefaults(beneficiary))
    // Re-seed the form only when switching to a different record.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beneficiary?.id])

  const location = watch('location')
  const photographUrl = watch('photographUrl')
  const income = watch('monthlyIncomeBdt')

  const locationErrors: Partial<Record<keyof LocationFormValues, string>> = {
    division: errors.location?.division?.message,
    district: errors.location?.district?.message,
    upazila: errors.location?.upazila?.message,
    union: errors.location?.union?.message,
    ward: errors.location?.ward?.message,
    village: errors.location?.village?.message,
  }

  const onSubmit = handleSubmit(async (values) => {
    if (!actor) return
    try {
      const saved = beneficiary
        ? await beneficiaryService.update(beneficiary.id, values, actor)
        : await beneficiaryService.create(values, actor)
      toast.success(beneficiary ? 'Beneficiary profile updated' : 'Beneficiary registered', {
        description: beneficiary
          ? `${saved.fullName} (${saved.code}) was saved.`
          : `${saved.fullName} is registered as ${saved.code} and awaits verification.`,
      })
      await refreshIntake()
      onSaved(saved)
    } catch (error) {
      toast.error(beneficiary ? 'Could not update beneficiary' : 'Could not register beneficiary', {
        description: getErrorMessage(error),
      })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <SectionPanel
        title="Personal information"
        description="Identity details exactly as shown on the national ID or birth registration certificate."
      >
        <div className="space-y-5">
          <BeneficiaryPhotoField
            name="photographUrl"
            value={photographUrl}
            onChange={(value) =>
              setValue('photographUrl', value, { shouldDirty: true, shouldValidate: true })
            }
            disabled={isSubmitting}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="beneficiary-full-name">Full name</Label>
              <Input
                id="beneficiary-full-name"
                placeholder="As shown on the national ID"
                aria-invalid={Boolean(errors.fullName) || undefined}
                {...register('fullName')}
              />
              <FieldError message={errors.fullName?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beneficiary-father-name">Father&apos;s name</Label>
              <Input
                id="beneficiary-father-name"
                placeholder="Father's full name"
                aria-invalid={Boolean(errors.fatherName) || undefined}
                {...register('fatherName')}
              />
              <FieldError message={errors.fatherName?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beneficiary-mother-name">Mother&apos;s name</Label>
              <Input
                id="beneficiary-mother-name"
                placeholder="Mother's full name"
                aria-invalid={Boolean(errors.motherName) || undefined}
                {...register('motherName')}
              />
              <FieldError message={errors.motherName?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beneficiary-nid">National ID (NID)</Label>
              <Input
                id="beneficiary-nid"
                inputMode="numeric"
                placeholder="10, 13 or 17 digits"
                aria-invalid={Boolean(errors.nid) || undefined}
                {...register('nid')}
              />
              <FieldError message={errors.nid?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beneficiary-brn">Birth registration number</Label>
              <Input
                id="beneficiary-brn"
                inputMode="numeric"
                placeholder="17-digit birth registration number"
                aria-invalid={Boolean(errors.birthRegistrationNumber) || undefined}
                {...register('birthRegistrationNumber')}
              />
              <FieldError message={errors.birthRegistrationNumber?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beneficiary-phone">Mobile number</Label>
              <Input
                id="beneficiary-phone"
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                aria-invalid={Boolean(errors.phone) || undefined}
                {...register('phone')}
              />
              <FieldError message={errors.phone?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beneficiary-gender">Gender</Label>
              <FormSelect
                id="beneficiary-gender"
                value={watch('gender')}
                onValueChange={(value) =>
                  setValue('gender', value as BeneficiaryFormValues['gender'], {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                options={GENDERS.map((value) => ({ value, label: GENDER_LABELS[value] }))}
              />
              <FieldError message={errors.gender?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beneficiary-dob">Date of birth</Label>
              <Input
                id="beneficiary-dob"
                type="date"
                aria-invalid={Boolean(errors.dateOfBirth) || undefined}
                {...register('dateOfBirth')}
              />
              <FieldError message={errors.dateOfBirth?.message} />
            </div>
          </div>
        </div>
      </SectionPanel>

      <SectionPanel
        title="Household information"
        description="Composition, livelihood and housing condition of the household."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-household-size">Household size</Label>
            <Input
              id="beneficiary-household-size"
              type="number"
              min={1}
              max={30}
              step={1}
              inputMode="numeric"
              aria-invalid={Boolean(errors.householdSize) || undefined}
              {...register('householdSize', { valueAsNumber: true })}
            />
            <FieldError message={errors.householdSize?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-children">Number of children</Label>
            <Input
              id="beneficiary-children"
              type="number"
              min={0}
              max={30}
              step={1}
              inputMode="numeric"
              aria-invalid={Boolean(errors.childrenCount) || undefined}
              {...register('childrenCount', { valueAsNumber: true })}
            />
            <FieldError message={errors.childrenCount?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-elderly">Elderly members</Label>
            <Input
              id="beneficiary-elderly"
              type="number"
              min={0}
              max={20}
              step={1}
              inputMode="numeric"
              aria-invalid={Boolean(errors.elderlyCount) || undefined}
              {...register('elderlyCount', { valueAsNumber: true })}
            />
            <FieldError message={errors.elderlyCount?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-disability">Persons with disabilities</Label>
            <Input
              id="beneficiary-disability"
              type="number"
              min={0}
              max={20}
              step={1}
              inputMode="numeric"
              aria-invalid={Boolean(errors.disabilityCount) || undefined}
              {...register('disabilityCount', { valueAsNumber: true })}
            />
            <FieldError message={errors.disabilityCount?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-occupation">Occupation</Label>
            <Input
              id="beneficiary-occupation"
              placeholder="e.g. Day labourer, Homemaker, Fisherman"
              aria-invalid={Boolean(errors.occupation) || undefined}
              {...register('occupation')}
            />
            <FieldError message={errors.occupation?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-income">Monthly income (BDT)</Label>
            <Input
              id="beneficiary-income"
              type="number"
              min={0}
              step={100}
              inputMode="numeric"
              aria-invalid={Boolean(errors.monthlyIncomeBdt) || undefined}
              {...register('monthlyIncomeBdt', { valueAsNumber: true })}
            />
            {errors.monthlyIncomeBdt ? (
              <FieldError message={errors.monthlyIncomeBdt.message} />
            ) : (
              <p className="text-xs text-muted-foreground tabular-nums">
                {Number.isFinite(income) ? formatBdt(income) : 'Enter the total household income'}
              </p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor="beneficiary-housing">Housing condition</Label>
            <FormSelect
              id="beneficiary-housing"
              value={watch('housingCondition')}
              onValueChange={(value) =>
                setValue('housingCondition', value as BeneficiaryFormValues['housingCondition'], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              options={HOUSING_CONDITIONS.map((value) => ({
                value,
                label: HOUSING_CONDITION_LABELS[value],
              }))}
            />
            <FieldError message={errors.housingCondition?.message} />
          </div>
        </div>
      </SectionPanel>

      <SectionPanel
        title="Address"
        description="Administrative location and the detailed house, road or landmark."
      >
        <div className="space-y-4">
          <LocationFields
            value={location}
            onChange={(next) =>
              setValue('location', next, { shouldDirty: true, shouldValidate: true })
            }
            errors={locationErrors}
          />
          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-detailed-address">Detailed address</Label>
            <Textarea
              id="beneficiary-detailed-address"
              rows={2}
              placeholder="House or holding number, road, landmark, or shelter location"
              aria-invalid={Boolean(errors.detailedAddress) || undefined}
              {...register('detailedAddress')}
            />
            <FieldError message={errors.detailedAddress?.message} />
          </div>
        </div>
      </SectionPanel>

      <SectionPanel
        title="Disaster information"
        description="How the disaster affected the household's shelter and livelihood."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-disaster-type">Disaster type</Label>
            <FormSelect
              id="beneficiary-disaster-type"
              value={watch('disasterType')}
              onValueChange={(value) =>
                setValue('disasterType', value as BeneficiaryFormValues['disasterType'], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              options={DISASTER_TYPES.map((value) => ({ value, label: DISASTER_TYPE_LABELS[value] }))}
            />
            <FieldError message={errors.disasterType?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-damage-category">Damage category</Label>
            <FormSelect
              id="beneficiary-damage-category"
              value={watch('damageCategory')}
              onValueChange={(value) =>
                setValue('damageCategory', value as BeneficiaryFormValues['damageCategory'], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              options={DAMAGE_CATEGORIES.map((value) => ({
                value,
                label: DAMAGE_CATEGORY_META[value].label,
              }))}
            />
            <FieldError message={errors.damageCategory?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-displacement">Displacement status</Label>
            <FormSelect
              id="beneficiary-displacement"
              value={watch('displacementStatus')}
              onValueChange={(value) =>
                setValue('displacementStatus', value as BeneficiaryFormValues['displacementStatus'], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              options={DISPLACEMENT_STATUSES.map((value) => ({
                value,
                label: DISPLACEMENT_STATUS_META[value].label,
              }))}
            />
            <FieldError message={errors.displacementStatus?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-house-damage">House damage</Label>
            <FormSelect
              id="beneficiary-house-damage"
              value={watch('houseDamage')}
              onValueChange={(value) =>
                setValue('houseDamage', value as BeneficiaryFormValues['houseDamage'], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              options={DAMAGE_LEVELS.map((value) => ({ value, label: HOUSE_DAMAGE_LABELS[value] }))}
            />
            <FieldError message={errors.houseDamage?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="beneficiary-livelihood-damage">Livelihood damage</Label>
            <FormSelect
              id="beneficiary-livelihood-damage"
              value={watch('livelihoodDamage')}
              onValueChange={(value) =>
                setValue('livelihoodDamage', value as BeneficiaryFormValues['livelihoodDamage'], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              options={DAMAGE_LEVELS.map((value) => ({
                value,
                label: LIVELIHOOD_DAMAGE_LABELS[value],
              }))}
            />
            <FieldError message={errors.livelihoodDamage?.message} />
          </div>
        </div>

        <div className="mt-4 space-y-1.5">
          <Label htmlFor="beneficiary-disaster-description">Disaster description</Label>
          <Textarea
            id="beneficiary-disaster-description"
            rows={3}
            placeholder="Describe the damage, losses and current shelter situation of the household."
            aria-invalid={Boolean(errors.disasterDescription) || undefined}
            {...register('disasterDescription')}
          />
          <FieldError message={errors.disasterDescription?.message} />
        </div>
      </SectionPanel>

      <SectionPanel
        title="Field notes"
        description="Optional observations for verification officers and reviewers."
      >
        <div className="space-y-1.5">
          <Label htmlFor="beneficiary-notes">Field notes</Label>
          <Textarea
            id="beneficiary-notes"
            rows={2}
            placeholder="e.g. Referred by ward member; house visited during union outreach camp."
            aria-invalid={Boolean(errors.notes) || undefined}
            {...register('notes')}
          />
          <FieldError message={errors.notes?.message} />
        </div>
      </SectionPanel>

      <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/85 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {editing
            ? 'Changes are recorded in the audit trail and reflected in linked applications.'
            : 'New households start as pending verification. You can attach documents and submit an application next.'}
        </p>
        <div className="flex shrink-0 items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {isSubmitting ? 'Saving…' : editing ? 'Save changes' : 'Register beneficiary'}
          </Button>
        </div>
      </div>
    </form>
  )
}
