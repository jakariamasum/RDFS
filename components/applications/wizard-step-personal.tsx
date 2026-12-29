'use client'

import { UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useFormContext } from 'react-hook-form'

import { BeneficiaryAvatar } from '@/components/beneficiaries/beneficiary-summary'
import { BeneficiaryPhotoField } from '@/components/beneficiaries/beneficiary-photo-field'
import { FormSelect } from '@/components/shared/form-select'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BENEFICIARY_STATUS_META, GENDER_LABELS } from '@/lib/constants/labels'
import { GENDERS, type Beneficiary } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, maskNid, toDateInputValue } from '@/lib/utils/format'
import {
  addressFromBeneficiary,
  disasterFromBeneficiary,
  householdFromBeneficiary,
  personalFromBeneficiary,
} from '@/lib/utils/intake'
import type { ApplicationFormValues } from '@/lib/validations/application'

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return <p className="text-xs text-destructive">{message}</p>
}

export function WizardStepPersonal({ beneficiaries }: { beneficiaries: Beneficiary[] }) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<ApplicationFormValues>()

  const mode = watch('beneficiaryMode')
  const beneficiaryId = watch('beneficiaryId')
  const photographUrl = watch('personal.photographUrl')
  const selectedBeneficiary = beneficiaries.find((beneficiary) => beneficiary.id === beneficiaryId) ?? null
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return beneficiaries
    return beneficiaries.filter((beneficiary) =>
      [beneficiary.fullName, beneficiary.code, beneficiary.nid, beneficiary.phone, beneficiary.location.village, beneficiary.location.upazila]
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  }, [beneficiaries, search])

  function selectBeneficiary(beneficiary: Beneficiary) {
    setValue('beneficiaryId', beneficiary.id, { shouldDirty: true, shouldValidate: true })
    setValue(
      'personal',
      {
        ...personalFromBeneficiary(beneficiary),
        dateOfBirth: toDateInputValue(beneficiary.dateOfBirth),
      },
      { shouldDirty: true, shouldValidate: true },
    )
    setValue('household', householdFromBeneficiary(beneficiary), {
      shouldDirty: true,
      shouldValidate: true,
    })
    setValue('address', addressFromBeneficiary(beneficiary), {
      shouldDirty: true,
      shouldValidate: true,
    })
    const currentCampaignId = watch('disaster.campaignId')
    setValue('disaster', { campaignId: currentCampaignId, ...disasterFromBeneficiary(beneficiary) }, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  function switchMode(next: 'new' | 'existing') {
    setValue('beneficiaryMode', next, { shouldDirty: true })
    if (next === 'new') {
      setValue('beneficiaryId', '', { shouldDirty: true })
    }
  }

  return (
    <SectionPanel
      title="Personal details"
      description="Applicant identity details as they appear on the national ID or birth registration certificate."
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-medium text-foreground">Who is applying?</p>
          <div role="group" aria-label="Applicant type" className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={mode === 'new'}
              onClick={() => switchMode('new')}
              className={cn(
                'flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                mode === 'new'
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-card hover:border-primary/30 hover:bg-muted/40',
              )}
            >
              <UserPlus className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">New applicant</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  A new beneficiary profile is registered when the application is saved.
                </span>
              </span>
            </button>
            <button
              type="button"
              aria-pressed={mode === 'existing'}
              onClick={() => switchMode('existing')}
              className={cn(
                'flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                mode === 'existing'
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-card hover:border-primary/30 hover:bg-muted/40',
              )}
            >
              <Users className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-foreground">
                  Existing beneficiary
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  Pick a registered household and prefill the application from its profile.
                </span>
              </span>
            </button>
          </div>
        </div>

        {mode === 'existing' && (
          <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-medium text-foreground">
                Select an existing beneficiary
              </p>
              {selectedBeneficiary && (
                <p className="text-xs text-muted-foreground">
                  Selected:{' '}
                  <span className="font-medium text-foreground">
                    {selectedBeneficiary.fullName} ({selectedBeneficiary.code})
                  </span>
                </p>
              )}
            </div>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, code, NID, phone or village…"
              aria-label="Search existing beneficiaries"
            />
            <ul className="max-h-60 space-y-1.5 overflow-y-auto pr-1" aria-label="Existing beneficiaries">
              {filtered.length === 0 ? (
                <li className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                  No beneficiaries match this search.
                </li>
              ) : (
                filtered.map((beneficiary) => {
                  const selected = beneficiary.id === beneficiaryId
                  const statusMeta = BENEFICIARY_STATUS_META[beneficiary.status]
                  return (
                    <li key={beneficiary.id}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => selectBeneficiary(beneficiary)}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                          selected
                            ? 'border-primary bg-primary/5'
                            : 'border-border bg-card hover:border-primary/30 hover:bg-muted/50',
                        )}
                      >
                        <BeneficiaryAvatar
                          name={beneficiary.fullName}
                          photoUrl={beneficiary.photographUrl}
                          className="size-9"
                          textClassName="text-xs"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-sm font-medium text-foreground">
                              {beneficiary.fullName}
                            </span>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              {beneficiary.code}
                            </span>
                            <StatusBadge
                              label={statusMeta.label}
                              tone={statusMeta.tone}
                              withDot={false}
                            />
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            NID {maskNid(beneficiary.nid)} · {beneficiary.location.upazila},{' '}
                            {beneficiary.location.district} · Registered{' '}
                            {formatDate(beneficiary.registeredAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
            <FieldError message={errors.beneficiaryId?.message} />
            {selectedBeneficiary && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Fields below are prefilled from the registry. Changes here update only this
                application snapshot; edit the beneficiary profile separately to correct the
                registry.
              </p>
            )}
          </div>
        )}

        {mode === 'new' && (
          <p className="rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Fill in the applicant&apos;s personal details. A beneficiary record is created
            automatically with status pending verification when you save or submit.
          </p>
        )}

        <BeneficiaryPhotoField
          name="personal.photographUrl"
          value={photographUrl}
          onChange={(value) =>
            setValue('personal.photographUrl', value, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="app-full-name">Full name</Label>
            <Input
              id="app-full-name"
              placeholder="As shown on the national ID"
              aria-invalid={Boolean(errors.personal?.fullName) || undefined}
              {...register('personal.fullName')}
            />
            <FieldError message={errors.personal?.fullName?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-father-name">Father&apos;s name</Label>
            <Input
              id="app-father-name"
              placeholder="Father's full name"
              aria-invalid={Boolean(errors.personal?.fatherName) || undefined}
              {...register('personal.fatherName')}
            />
            <FieldError message={errors.personal?.fatherName?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-mother-name">Mother&apos;s name</Label>
            <Input
              id="app-mother-name"
              placeholder="Mother's full name"
              aria-invalid={Boolean(errors.personal?.motherName) || undefined}
              {...register('personal.motherName')}
            />
            <FieldError message={errors.personal?.motherName?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-nid">National ID (NID)</Label>
            <Input
              id="app-nid"
              inputMode="numeric"
              placeholder="10, 13 or 17 digits"
              aria-invalid={Boolean(errors.personal?.nid) || undefined}
              {...register('personal.nid')}
            />
            <FieldError message={errors.personal?.nid?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-brn">Birth registration number</Label>
            <Input
              id="app-brn"
              inputMode="numeric"
              placeholder="17-digit birth registration number"
              aria-invalid={Boolean(errors.personal?.birthRegistrationNumber) || undefined}
              {...register('personal.birthRegistrationNumber')}
            />
            <FieldError message={errors.personal?.birthRegistrationNumber?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-phone">Mobile number</Label>
            <Input
              id="app-phone"
              inputMode="tel"
              placeholder="01XXXXXXXXX"
              aria-invalid={Boolean(errors.personal?.phone) || undefined}
              {...register('personal.phone')}
            />
            <FieldError message={errors.personal?.phone?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-gender">Gender</Label>
            <FormSelect
              id="app-gender"
              value={watch('personal.gender')}
              onValueChange={(value) =>
                setValue('personal.gender', value as ApplicationFormValues['personal']['gender'], {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
              options={GENDERS.map((value) => ({ value, label: GENDER_LABELS[value] }))}
            />
            <FieldError message={errors.personal?.gender?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="app-dob">Date of birth</Label>
            <Input
              id="app-dob"
              type="date"
              aria-invalid={Boolean(errors.personal?.dateOfBirth) || undefined}
              {...register('personal.dateOfBirth')}
            />
            <FieldError message={errors.personal?.dateOfBirth?.message} />
          </div>
        </div>
      </div>
    </SectionPanel>
  )
}
