import { MapPin } from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import {
  DAMAGE_CATEGORY_META,
  DISPLACEMENT_STATUS_META,
  DISASTER_TYPE_LABELS,
  GENDER_LABELS,
  HOUSE_DAMAGE_LABELS,
  HOUSING_CONDITION_LABELS,
  LIVELIHOOD_DAMAGE_LABELS,
} from '@/lib/constants/labels'
import { formatLocation } from '@/lib/constants/locations'
import type {
  ApplicationAddressInfo,
  ApplicationDisasterInfo,
  ApplicationHouseholdInfo,
  ApplicationPersonalInfo,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import {
  calculateAge,
  formatBdt,
  formatDate,
  formatNumber,
  initials,
} from '@/lib/utils/format'

interface BeneficiaryAvatarProps {
  name: string
  photoUrl: string | null | undefined
  className?: string
  textClassName?: string
}

/** Photograph with an initials fallback when no photo is recorded. */
export function BeneficiaryAvatar({
  name,
  photoUrl,
  className,
  textClassName,
}: BeneficiaryAvatarProps) {
  const hasImage = Boolean(photoUrl && (photoUrl.startsWith('/') || photoUrl.startsWith('data:')))
  return (
    <span
      className={cn(
        'relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-primary/10 font-semibold text-primary',
        className,
      )}
    >
      {hasImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl ?? ''}
          alt={`Photograph of ${name}`}
          className="size-full object-cover"
          loading="lazy"
        />
      ) : (
        <span aria-hidden="true" className={cn('text-sm', textClassName)}>
          {initials(name) || '?'}
        </span>
      )}
    </span>
  )
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="text-sm break-words text-foreground">{value}</dd>
    </div>
  )
}

export function PersonalDetails({
  personal,
  className,
}: {
  personal: ApplicationPersonalInfo
  className?: string
}) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2', className)}>
      <div className="sm:col-span-2">
        <InfoRow label="Full name" value={personal.fullName} />
      </div>
      <InfoRow label="Father's name" value={personal.fatherName} />
      <InfoRow label="Mother's name" value={personal.motherName} />
      <InfoRow
        label="Date of birth"
        value={
          <span className="tabular-nums">
            {formatDate(personal.dateOfBirth)} · {calculateAge(personal.dateOfBirth)} yrs
          </span>
        }
      />
      <InfoRow label="Gender" value={GENDER_LABELS[personal.gender]} />
      <InfoRow
        label="Mobile number"
        value={<span className="font-mono text-[13px]">{personal.phone}</span>}
      />
      <InfoRow
        label="National ID (NID)"
        value={<span className="font-mono text-[13px]">{personal.nid}</span>}
      />
      <InfoRow
        label="Birth registration number"
        value={<span className="font-mono text-[13px]">{personal.birthRegistrationNumber}</span>}
      />
    </dl>
  )
}

export function HouseholdDetails({
  household,
  className,
}: {
  household: ApplicationHouseholdInfo
  className?: string
}) {
  return (
    <dl className={cn('grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3', className)}>
      <InfoRow
        label="Household size"
        value={<span className="tabular-nums">{formatNumber(household.householdSize)} members</span>}
      />
      <InfoRow
        label="Children"
        value={<span className="tabular-nums">{formatNumber(household.childrenCount)}</span>}
      />
      <InfoRow
        label="Elderly members"
        value={<span className="tabular-nums">{formatNumber(household.elderlyCount)}</span>}
      />
      <InfoRow
        label="Persons with disabilities"
        value={<span className="tabular-nums">{formatNumber(household.disabilityCount)}</span>}
      />
      <InfoRow
        label="Monthly income"
        value={<span className="tabular-nums">{formatBdt(household.monthlyIncomeBdt)}</span>}
      />
      <InfoRow label="Occupation" value={household.occupation} />
      <div className="col-span-2 sm:col-span-3">
        <InfoRow label="Housing condition" value={HOUSING_CONDITION_LABELS[household.housingCondition]} />
      </div>
    </dl>
  )
}

export function AddressDetails({
  address,
  className,
}: {
  address: ApplicationAddressInfo
  className?: string
}) {
  return (
    <div className={cn('space-y-3.5', className)}>
      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2.5">
        <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm leading-relaxed text-foreground">
            {formatLocation(address)}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">{address.detailedAddress}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <InfoRow label="Division" value={address.division} />
        <InfoRow label="District" value={address.district} />
        <InfoRow label="Upazila" value={address.upazila} />
        <InfoRow label="Union" value={address.union} />
        <InfoRow label="Ward" value={`Ward ${address.ward}`} />
        <InfoRow label="Village / Para" value={address.village} />
      </dl>
    </div>
  )
}

export function DisasterImpactDetails({
  disaster,
  className,
}: {
  disaster: ApplicationDisasterInfo
  className?: string
}) {
  const damageMeta = DAMAGE_CATEGORY_META[disaster.damageCategory]
  const displacementMeta = DISPLACEMENT_STATUS_META[disaster.displacementStatus]
  return (
    <div className={cn('space-y-4', className)}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-3">
        <InfoRow label="Disaster type" value={DISASTER_TYPE_LABELS[disaster.disasterType]} />
        <InfoRow
          label="Damage category"
          value={<StatusBadge label={damageMeta.label} tone={damageMeta.tone} />}
        />
        <InfoRow
          label="Displacement status"
          value={<StatusBadge label={displacementMeta.label} tone={displacementMeta.tone} />}
        />
        <InfoRow label="House damage" value={HOUSE_DAMAGE_LABELS[disaster.houseDamage]} />
        <InfoRow label="Livelihood damage" value={LIVELIHOOD_DAMAGE_LABELS[disaster.livelihoodDamage]} />
      </dl>
      <div className="space-y-1">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          Household account of the disaster
        </p>
        <p className="text-sm leading-relaxed text-foreground whitespace-pre-line text-pretty">
          {disaster.description}
        </p>
      </div>
    </div>
  )
}
