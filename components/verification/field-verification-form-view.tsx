'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BadgeCheck,
  FileImage,
  Inbox,
  Loader2,
  Lock,
  MapPin,
  Plus,
  Send,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { VerificationSubnav } from '@/components/verification/verification-subnav'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { HOUSE_DAMAGE_LABELS, VERIFICATION_EVIDENCE_KIND_LABELS } from '@/lib/constants/labels'
import {
  DEMO_GPS_SITES,
  REPORT_OUTCOME_DESCRIPTIONS,
  REPORT_OUTCOME_LABELS,
  VERIFICATION_EVIDENCE_TEMPLATES,
  evidenceTemplateForKind,
} from '@/lib/constants/verification'
import { getErrorMessage, verificationService } from '@/lib/services'
import type {
  DamageLevel,
  VerificationCaseDetailData,
  VerificationEvidenceKind,
  VerificationReportOutcome,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, toDateInputValue } from '@/lib/utils/format'
import { documentPreviewPath } from '@/lib/utils/intake'

interface EvidenceDraft {
  tempId: string
  kind: VerificationEvidenceKind
  label: string
  fileName: string
  attachmentKey: string
}

interface FormState {
  outcome: VerificationReportOutcome
  verificationDate: string
  identity: { nidSighted: boolean; nameMatches: boolean; photoMatches: boolean; notes: string }
  household: {
    verifiedMemberCount: string
    childrenCount: string
    elderlyCount: string
    disabilityCount: string
    matchesDeclared: boolean
    notes: string
  }
  address: {
    matchesDeclared: boolean
    landmark: string
    latitude: string
    longitude: string
    notes: string
  }
  disaster: { houseDamage: DamageLevel; matchesDeclared: boolean; notes: string }
  income: { verifiedMonthlyIncomeBdt: string; matchesDeclared: boolean; notes: string }
  remarks: string
}

function initialForm(data: VerificationCaseDetailData): FormState {
  const application = data.application
  return {
    outcome: 'VERIFIED',
    verificationDate: toDateInputValue(new Date().toISOString()),
    identity: { nidSighted: false, nameMatches: false, photoMatches: false, notes: '' },
    household: {
      verifiedMemberCount: String(application.household.householdSize),
      childrenCount: String(application.household.childrenCount),
      elderlyCount: String(application.household.elderlyCount),
      disabilityCount: String(application.household.disabilityCount),
      matchesDeclared: false,
      notes: '',
    },
    address: { matchesDeclared: false, landmark: '', latitude: '', longitude: '', notes: '' },
    disaster: {
      houseDamage: application.disaster.houseDamage,
      matchesDeclared: false,
      notes: '',
    },
    income: {
      verifiedMonthlyIncomeBdt: String(application.household.monthlyIncomeBdt),
      matchesDeclared: false,
      notes: '',
    },
    remarks: '',
  }
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
}: {
  id: string
  label: string
  description?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-muted/30 px-3.5 py-3">
      <div className="min-w-0 space-y-0.5">
        <Label htmlFor={id} className="text-sm font-medium">
          {label}
        </Label>
        {description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={label}
      />
    </div>
  )
}

export function FieldVerificationFormView({ caseId }: { caseId: string }) {
  const { actor, user } = useAuth()
  const router = useRouter()
  const refreshIntake = useIntakeRefresh()
  const uid = useId()
  const fieldId = (name: string) => `${uid}-${name}`

  const { data, error, isLoading, mutate } = useServiceQuery<VerificationCaseDetailData>(
    actor ? ['verification-case', actor.id, caseId] : null,
    () => verificationService.getDetail(caseId, actor!),
  )

  const [form, setForm] = useState<FormState | null>(null)
  const [evidence, setEvidence] = useState<EvidenceDraft[]>([])
  const [evidenceKind, setEvidenceKind] = useState<VerificationEvidenceKind>('DISASTER_DAMAGE')
  const [evidenceLabel, setEvidenceLabel] = useState('')
  const [evidenceFileName, setEvidenceFileName] = useState('')
  const [gpsIndex, setGpsIndex] = useState(0)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!data) return
    setForm(initialForm(data))
    setEvidence([])
    setEvidenceKind('DISASTER_DAMAGE')
    setEvidenceLabel('')
    setEvidenceFileName('')
    setErrorMessage(null)
    // Reset only when the loaded case changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.verificationCase.id])

  const evidenceKindOptions = useMemo(
    () =>
      VERIFICATION_EVIDENCE_TEMPLATES.map((template) => ({
        value: template.kind,
        label: VERIFICATION_EVIDENCE_KIND_LABELS[template.kind],
      })),
    [],
  )

  const houseDamageOptions = useMemo(
    () => (Object.keys(HOUSE_DAMAGE_LABELS) as DamageLevel[]).map((level) => ({
      value: level,
      label: HOUSE_DAMAGE_LABELS[level],
    })),
    [],
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <VerificationSubnav />
        <LoadingSkeleton variant="form" rows={10} />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <VerificationSubnav />
        <ErrorState error={error} onRetry={() => mutate()} />
      </div>
    )
  }

  if (!data) return null

  const { verificationCase, application, beneficiary, campaign, canSubmitReport } = data

  if (!canSubmitReport) {
    const reason = verificationCase.assignedOfficerId !== user?.id
      ? 'Only the field officer assigned to this case can complete and submit the verification report.'
      : verificationCase.status === 'VERIFIED' || verificationCase.status === 'REJECTED'
        ? `This case is already ${verificationCase.status === 'VERIFIED' ? 'verified' : 'rejected'}. An administrator must return the report before a new field report can be submitted.`
        : 'This verification case does not currently accept a field report.'
    return (
      <div className="space-y-6">
        <VerificationSubnav />
        <PageHeader
          icon={BadgeCheck}
          title={`Field verification — ${verificationCase.code}`}
          description="Identity, household, address, disaster damage and income verification captured during the household visit."
        />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={Lock}
            title="This case is not open for a field report"
            description={reason}
            action={
              <Link
                href={`/verification/${verificationCase.id}`}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                <ArrowLeft aria-hidden="true" />
                Back to case
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  if (!form) return null

  const setIdentity = (patch: Partial<FormState['identity']>) =>
    setForm({ ...form, identity: { ...form.identity, ...patch } })
  const setHousehold = (patch: Partial<FormState['household']>) =>
    setForm({ ...form, household: { ...form.household, ...patch } })
  const setAddress = (patch: Partial<FormState['address']>) =>
    setForm({ ...form, address: { ...form.address, ...patch } })
  const setDisaster = (patch: Partial<FormState['disaster']>) =>
    setForm({ ...form, disaster: { ...form.disaster, ...patch } })
  const setIncome = (patch: Partial<FormState['income']>) =>
    setForm({ ...form, income: { ...form.income, ...patch } })

  function applyDemoGps() {
    const site = DEMO_GPS_SITES[gpsIndex % DEMO_GPS_SITES.length]
    setAddress({ latitude: site.latitude, longitude: site.longitude })
    setGpsIndex((current) => current + 1)
  }

  function addEvidence() {
    const template = evidenceTemplateForKind(evidenceKind)
    const label = evidenceLabel.trim() || template.label
    setEvidence((current) => [
      ...current,
      {
        tempId: `${Date.now()}-${current.length}`,
        kind: evidenceKind,
        label,
        fileName: evidenceFileName || template.fileName,
        attachmentKey: template.attachmentKey,
      },
    ])
    setEvidenceLabel('')
    setEvidenceFileName('')
    setErrorMessage(null)
  }

  function removeEvidence(tempId: string) {
    setEvidence((current) => current.filter((item) => item.tempId !== tempId))
  }

  const numeric = (value: string) => (value.trim() === '' ? Number.NaN : Number(value))

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !form) return
    setErrorMessage(null)

    if (form.outcome === 'VERIFIED') {
      const confirmed =
        form.identity.nidSighted &&
        form.identity.nameMatches &&
        form.household.matchesDeclared &&
        form.address.matchesDeclared &&
        form.disaster.matchesDeclared &&
        form.income.matchesDeclared
      if (!confirmed) {
        setErrorMessage(
          'A verified outcome requires identity, household, address, disaster damage and income to be confirmed. Turn on each check, or choose "Requires investigation" or "Rejected".',
        )
        return
      }
    }
    if (evidence.length === 0) {
      setErrorMessage('Add at least one piece of supporting evidence before submitting the report.')
      return
    }
    if (form.remarks.trim().length < 10) {
      setErrorMessage('Add officer remarks of at least 10 characters describing the visit.')
      return
    }

    setSubmitting(true)
    try {
      const result = await verificationService.submitReport(
        verificationCase.id,
        {
          outcome: form.outcome,
          verificationDate: form.verificationDate,
          identity: { ...form.identity },
          household: {
            verifiedMemberCount: numeric(form.household.verifiedMemberCount),
            childrenCount: numeric(form.household.childrenCount),
            elderlyCount: numeric(form.household.elderlyCount),
            disabilityCount: numeric(form.household.disabilityCount),
            matchesDeclared: form.household.matchesDeclared,
            notes: form.household.notes,
          },
          address: { ...form.address },
          disaster: { ...form.disaster },
          income: {
            verifiedMonthlyIncomeBdt: numeric(form.income.verifiedMonthlyIncomeBdt),
            matchesDeclared: form.income.matchesDeclared,
            notes: form.income.notes,
          },
          evidence: evidence.map((item) => ({
            kind: item.kind,
            label: item.label,
            fileName: item.fileName,
            attachmentKey: item.attachmentKey,
          })),
          remarks: form.remarks,
        },
        actor,
      )

      const assessment = result.assessment
      toast.success('Verification report submitted', {
        description: assessment
          ? `Automatic eligibility assessment ${assessment.code}: ${assessment.result.replace('_', ' ').toLowerCase()}.`
          : `${verificationCase.code} was recorded as ${REPORT_OUTCOME_LABELS[form.outcome].toLowerCase()}.`,
      })
      await refreshIntake()
      router.push(`/verification/${verificationCase.id}`)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setErrorMessage(message)
      toast.error('Could not submit the verification report', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  const caseClosed = verificationCase.status === 'REQUIRES_INVESTIGATION'

  return (
    <div className="space-y-6">
      <VerificationSubnav />

      <PageHeader
        icon={BadgeCheck}
        title={`Field verification — ${verificationCase.code}`}
        description={`Record the household visit outcome for ${application.code} (${beneficiary?.fullName ?? application.personal.fullName}). Fields marked with a confirmation switch must be set from what you observed on site.`}
        meta={
          <>
            <StatusBadge
              label={campaign?.title ?? 'Unknown campaign'}
              tone="navy"
              withDot={false}
            />
            {verificationCase.deadline && (
              <span className="text-xs text-muted-foreground">
                Deadline {formatDate(verificationCase.deadline)}
              </span>
            )}
            {caseClosed && (
              <StatusBadge label="Follow-up visit" tone="warning" withDot={false} />
            )}
          </>
        }
        actions={
          <Link
            href={`/verification/${verificationCase.id}`}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            <ArrowLeft aria-hidden="true" />
            Back to case
          </Link>
        }
      />

      <div className="rounded-xl border border-info/30 bg-info/10 px-4 py-3 text-xs leading-relaxed text-foreground">
        Demonstration form: GPS coordinates are typed or filled from demo points, and uploaded
        evidence files stay in your browser as metadata only. Nothing is transmitted to a real
        beneficiary database.
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <SectionPanel
          title="Visit details"
          description="Who visited, which household, and when the visit took place."
          bodyClassName="space-y-4 pt-4"
        >
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Field officer</dt>
              <dd className="mt-0.5 font-medium text-foreground">{actor?.name ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Household</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {beneficiary?.fullName ?? application.personal.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Declared household size</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {application.household.householdSize} members
              </dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">Declared monthly income</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {formatBdt(application.household.monthlyIncomeBdt)}
              </dd>
            </div>
          </dl>
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor={fieldId('verification-date')}>Verification date</Label>
            <Input
              id={fieldId('verification-date')}
              type="date"
              max={toDateInputValue(new Date().toISOString())}
              value={form.verificationDate}
              onChange={(event) => setForm({ ...form, verificationDate: event.target.value })}
              disabled={submitting}
              required
            />
          </div>
        </SectionPanel>

        <SectionPanel
          title="1. Identity verification"
          description={`Application declares NID ${application.personal.nid} for ${application.personal.fullName}.`}
          bodyClassName="space-y-3 pt-4"
        >
          <div className="grid gap-2.5 lg:grid-cols-3">
            <ToggleRow
              id={fieldId('nid-sighted')}
              label="National ID sighted"
              description="Original NID card was shown during the visit."
              checked={form.identity.nidSighted}
              onCheckedChange={(checked) => setIdentity({ nidSighted: checked })}
              disabled={submitting}
            />
            <ToggleRow
              id={fieldId('name-matches')}
              label="Name matches"
              description="Name on the identity document matches the application."
              checked={form.identity.nameMatches}
              onCheckedChange={(checked) => setIdentity({ nameMatches: checked })}
              disabled={submitting}
            />
            <ToggleRow
              id={fieldId('photo-matches')}
              label="Photograph matches"
              description="Person present matches the photograph on file."
              checked={form.identity.photoMatches}
              onCheckedChange={(checked) => setIdentity({ photoMatches: checked })}
              disabled={submitting}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={fieldId('identity-notes')}>Identity notes</Label>
            <Textarea
              id={fieldId('identity-notes')}
              rows={2}
              value={form.identity.notes}
              onChange={(event) => setIdentity({ notes: event.target.value })}
              placeholder="e.g. NID card shown by the household head; photo matched."
              disabled={submitting}
            />
          </div>
        </SectionPanel>

        <SectionPanel
          title="2. Household verification"
          description="Count the members actually living in the household and compare with the application."
          bodyClassName="space-y-4 pt-4"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor={fieldId('verified-members')}>Verified members</Label>
              <Input
                id={fieldId('verified-members')}
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={form.household.verifiedMemberCount}
                onChange={(event) => setHousehold({ verifiedMemberCount: event.target.value })}
                disabled={submitting}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId('children')}>Children</Label>
              <Input
                id={fieldId('children')}
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={form.household.childrenCount}
                onChange={(event) => setHousehold({ childrenCount: event.target.value })}
                disabled={submitting}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId('elderly')}>Elderly members</Label>
              <Input
                id={fieldId('elderly')}
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={form.household.elderlyCount}
                onChange={(event) => setHousehold({ elderlyCount: event.target.value })}
                disabled={submitting}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId('disability')}>Members with disability</Label>
              <Input
                id={fieldId('disability')}
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                value={form.household.disabilityCount}
                onChange={(event) => setHousehold({ disabilityCount: event.target.value })}
                disabled={submitting}
              />
            </div>
          </div>
          <ToggleRow
            id={fieldId('household-matches')}
            label="Household details match the application"
            description={`Application declares ${application.household.householdSize} members. Turn off if the visit found a different household composition.`}
            checked={form.household.matchesDeclared}
            onCheckedChange={(checked) => setHousehold({ matchesDeclared: checked })}
            disabled={submitting}
          />
          <div className="space-y-1.5">
            <Label htmlFor={fieldId('household-notes')}>Household notes</Label>
            <Textarea
              id={fieldId('household-notes')}
              rows={2}
              value={form.household.notes}
              onChange={(event) => setHousehold({ notes: event.target.value })}
              placeholder="e.g. All members were present; composition matched the application."
              disabled={submitting}
            />
          </div>
        </SectionPanel>

        <SectionPanel
          title="3. Address verification"
          description={`Declared address: ${application.address.detailedAddress}, ${application.address.village}, ward ${application.address.ward}, ${application.address.union}, ${application.address.upazila}.`}
          bodyClassName="space-y-4 pt-4"
        >
          <ToggleRow
            id={fieldId('address-matches')}
            label="Household found at the declared address"
            description="The homestead visited matches the address on the application."
            checked={form.address.matchesDeclared}
            onCheckedChange={(checked) => setAddress({ matchesDeclared: checked })}
            disabled={submitting}
          />
          <div className="space-y-1.5">
            <Label htmlFor={fieldId('landmark')}>Landmark / directions</Label>
            <Input
              id={fieldId('landmark')}
              value={form.address.landmark}
              onChange={(event) => setAddress({ landmark: event.target.value })}
              placeholder="e.g. Beside the cyclone shelter, second lane from the mosque"
              disabled={submitting}
            />
          </div>
          <div className="rounded-lg border border-border bg-muted/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="size-4 text-primary" aria-hidden="true" />
                <p className="text-sm font-medium text-foreground">GPS location (demonstration only)</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={applyDemoGps}
                disabled={submitting}
              >
                <MapPin aria-hidden="true" />
                Use a demo GPS point
              </Button>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={fieldId('latitude')}>Latitude</Label>
                <Input
                  id={fieldId('latitude')}
                  inputMode="decimal"
                  value={form.address.latitude}
                  onChange={(event) => setAddress({ latitude: event.target.value })}
                  placeholder="e.g. 21.2854"
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={fieldId('longitude')}>Longitude</Label>
                <Input
                  id={fieldId('longitude')}
                  inputMode="decimal"
                  value={form.address.longitude}
                  onChange={(event) => setAddress({ longitude: event.target.value })}
                  placeholder="e.g. 92.1196"
                  disabled={submitting}
                />
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Coordinates are stored with the report for demonstration only. No device location is
              requested.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={fieldId('address-notes')}>Address notes</Label>
            <Textarea
              id={fieldId('address-notes')}
              rows={2}
              value={form.address.notes}
              onChange={(event) => setAddress({ notes: event.target.value })}
              placeholder="e.g. Homestead located with the ward member; matches the declared address."
              disabled={submitting}
            />
          </div>
        </SectionPanel>

        <SectionPanel
          title="4. Disaster damage verification"
          description={`Application declares ${HOUSE_DAMAGE_LABELS[application.disaster.houseDamage].toLowerCase()} with ${application.disaster.damageCategory.toLowerCase()} overall damage.`}
          bodyClassName="space-y-4 pt-4"
        >
          <div className="max-w-sm space-y-1.5">
            <Label htmlFor={fieldId('house-damage')}>Observed house damage</Label>
            <FormSelect
              id={fieldId('house-damage')}
              value={form.disaster.houseDamage}
              onValueChange={(value) => setDisaster({ houseDamage: value as DamageLevel })}
              options={houseDamageOptions}
              disabled={submitting}
            />
          </div>
          <ToggleRow
            id={fieldId('disaster-matches')}
            label="Observed damage matches the application"
            description="Damage to the house seen on site matches the declared damage level."
            checked={form.disaster.matchesDeclared}
            onCheckedChange={(checked) => setDisaster({ matchesDeclared: checked })}
            disabled={submitting}
          />
          <div className="space-y-1.5">
            <Label htmlFor={fieldId('disaster-notes')}>Disaster damage notes</Label>
            <Textarea
              id={fieldId('disaster-notes')}
              rows={2}
              value={form.disaster.notes}
              onChange={(event) => setDisaster({ notes: event.target.value })}
              placeholder="e.g. Roof and two walls damaged by flood water; photos attached."
              disabled={submitting}
            />
          </div>
        </SectionPanel>

        <SectionPanel
          title="5. Income verification"
          description={`Declared household income is ${formatBdt(application.household.monthlyIncomeBdt)} per month.`}
          bodyClassName="space-y-4 pt-4"
        >
          <div className="max-w-sm space-y-1.5">
            <Label htmlFor={fieldId('verified-income')}>Verified monthly income (BDT)</Label>
            <Input
              id={fieldId('verified-income')}
              type="number"
              min={0}
              step={100}
              inputMode="numeric"
              value={form.income.verifiedMonthlyIncomeBdt}
              onChange={(event) => setIncome({ verifiedMonthlyIncomeBdt: event.target.value })}
              disabled={submitting}
            />
          </div>
          <ToggleRow
            id={fieldId('income-matches')}
            label="Income matches the application"
            description="Earnings confirmed with the household and local sources match the declared income."
            checked={form.income.matchesDeclared}
            onCheckedChange={(checked) => setIncome({ matchesDeclared: checked })}
            disabled={submitting}
          />
          <div className="space-y-1.5">
            <Label htmlFor={fieldId('income-notes')}>Income notes</Label>
            <Textarea
              id={fieldId('income-notes')}
              rows={2}
              value={form.income.notes}
              onChange={(event) => setIncome({ notes: event.target.value })}
              placeholder="e.g. Confirmed with the ward member and the household's employer."
              disabled={submitting}
            />
          </div>
        </SectionPanel>

        <SectionPanel
          title="6. Supporting evidence"
          description="Attach evidence collected during the visit. At least one item is required before the report can be submitted."
          bodyClassName="space-y-4 pt-4"
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-end">
            <div className="space-y-1.5">
              <Label htmlFor={fieldId('evidence-kind')}>Evidence type</Label>
              <FormSelect
                id={fieldId('evidence-kind')}
                value={evidenceKind}
                onValueChange={(value) => setEvidenceKind(value as VerificationEvidenceKind)}
                options={evidenceKindOptions}
                disabled={submitting}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={fieldId('evidence-label')}>Label</Label>
              <Input
                id={fieldId('evidence-label')}
                value={evidenceLabel}
                onChange={(event) => setEvidenceLabel(event.target.value)}
                placeholder={evidenceTemplateForKind(evidenceKind).label}
                disabled={submitting}
              />
            </div>
            <Button type="button" variant="outline" onClick={addEvidence} disabled={submitting}>
              <Plus aria-hidden="true" />
              Add evidence
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={fieldId('evidence-file')}>Attach a file (optional — metadata only)</Label>
            <Input
              id={fieldId('evidence-file')}
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              onChange={(event) => setEvidenceFileName(event.target.files?.[0]?.name ?? '')}
              disabled={submitting}
              className="max-w-md file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-muted file:px-2.5 file:py-1 file:text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Demonstration only: the file stays in your browser. A safe preview or file placeholder
              is recorded with the evidence label.
            </p>
          </div>

          {evidence.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Inbox className="size-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-foreground">No evidence added yet</p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                Choose an evidence type, give it a short label and select &ldquo;Add evidence&rdquo; to
                attach it to this report.
              </p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {evidence.map((item) => {
                const preview = documentPreviewPath(item.attachmentKey)
                return (
                  <li
                    key={item.tempId}
                    className="flex items-start gap-3 rounded-lg border border-border bg-muted/20 p-3"
                  >
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-card">
                      {preview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={preview}
                          alt={`${item.label} preview`}
                          className="size-full object-cover"
                        />
                      ) : (
                        <FileImage className="size-5 text-muted-foreground" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                        {VERIFICATION_EVIDENCE_KIND_LABELS[item.kind]}
                      </p>
                      <p className="truncate text-sm font-medium text-foreground">{item.label}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{item.fileName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeEvidence(item.tempId)}
                      aria-label={`Remove evidence ${item.label}`}
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </SectionPanel>

        <SectionPanel
          title="7. Officer remarks & outcome"
          description="Summarise the visit and select the outcome that reflects what you observed."
          bodyClassName="space-y-4 pt-4"
        >
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">Verification outcome</legend>
            <div className="grid gap-2.5 lg:grid-cols-3">
              {(['VERIFIED', 'REQUIRES_INVESTIGATION', 'REJECTED'] as const).map((outcome) => {
                const selected = form.outcome === outcome
                const tone =
                  outcome === 'VERIFIED'
                    ? 'border-success bg-success/5'
                    : outcome === 'REQUIRES_INVESTIGATION'
                      ? 'border-warning bg-warning/10'
                      : 'border-destructive bg-destructive/5'
                return (
                  <label
                    key={outcome}
                    className={cn(
                      'flex cursor-pointer items-start gap-2.5 rounded-lg border px-3.5 py-3 transition-colors',
                      selected ? tone : 'border-border hover:border-primary/30 hover:bg-muted/40',
                    )}
                  >
                    <input
                      type="radio"
                      name="verification-outcome"
                      value={outcome}
                      checked={selected}
                      onChange={() => setForm({ ...form, outcome })}
                      disabled={submitting}
                      className="mt-1 size-4 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">
                        {REPORT_OUTCOME_LABELS[outcome]}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {REPORT_OUTCOME_DESCRIPTIONS[outcome]}
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor={fieldId('remarks')}>Officer remarks</Label>
            <Textarea
              id={fieldId('remarks')}
              rows={4}
              value={form.remarks}
              onChange={(event) => setForm({ ...form, remarks: event.target.value })}
              placeholder="Describe the visit: who was present, what was verified, and anything that supports the outcome."
              disabled={submitting}
              aria-describedby={fieldId('remarks-hint')}
            />
            <p id={fieldId('remarks-hint')} className="text-xs text-muted-foreground">
              Minimum 10 characters. Submitted remarks appear on the verification case and on the
              application timeline.
            </p>
          </div>
        </SectionPanel>

        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Submitting the report records your findings, updates the application and — for a
                verified outcome — runs the eligibility assessment automatically.
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/verification/${verificationCase.id}`}
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              Cancel
            </Link>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Send aria-hidden="true" />
              )}
              {submitting ? 'Submitting report…' : 'Submit verification report'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
