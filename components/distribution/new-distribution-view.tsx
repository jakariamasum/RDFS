'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Loader2,
  PlusCircle,
  ShieldCheck,
  TriangleAlert,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import {
  ConfirmationMethodLabel,
  DistributionStatusBadge,
  EntitlementStatusBadge,
  SimulatedFeatureNotice,
} from '@/components/distribution/distribution-status'
import { PackageAvailabilityBadge } from '@/components/relief-packages/relief-package-status'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  CONFIRMATION_METHOD_META,
  DEFAULT_CONFIRMATION_METHOD,
  DISTRIBUTION_LOCATION_MAX_LENGTH,
  DISTRIBUTION_NOTES_MAX_LENGTH,
  MAX_PACKAGE_COUNT,
} from '@/lib/constants/distributions'
import {
  BENEFICIARY_STATUS_META,
  CAMPAIGN_STATUS_META,
  INVENTORY_UNIT_LABELS,
} from '@/lib/constants/labels'
import { formatLocation } from '@/lib/constants/locations'
import { distributionService, getErrorMessage } from '@/lib/services'
import {
  DISTRIBUTION_CONFIRMATION_METHODS,
  type DistributionCandidateData,
  type DistributionConfirmationMethod,
  type DistributionFormOptions,
  type EligibleBeneficiaryListData,
  type EligibleBeneficiaryQuery,
  type EligibleBeneficiaryRow,
  type ReliefPackageRow,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatNumber, toDateInputValue } from '@/lib/utils/format'

interface NewDistributionViewProps {
  initialCampaignId?: string
  initialBeneficiaryId?: string
}

const STEPS = [
  { number: 1, label: 'Campaign & household' },
  { number: 2, label: 'Review eligibility' },
  { number: 3, label: 'Package & stock' },
  { number: 4, label: 'Location & confirmation' },
]

function defaultScheduleDate(): string {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return toDateInputValue(date.toISOString())
}

function todayInputValue(): string {
  return toDateInputValue(new Date().toISOString())
}

export function NewDistributionView({
  initialCampaignId,
  initialBeneficiaryId,
}: NewDistributionViewProps) {
  const router = useRouter()
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()

  const [step, setStep] = useState(initialBeneficiaryId ? 2 : 1)
  const [campaignId, setCampaignId] = useState(initialCampaignId ?? '')
  const [beneficiaryId, setBeneficiaryId] = useState(initialBeneficiaryId ?? '')
  const [beneficiarySearchInput, setBeneficiarySearchInput] = useState('')
  const beneficiarySearch = useDebouncedValue(beneficiarySearchInput.trim(), 300)

  const [packageId, setPackageId] = useState('')
  const [packageCountInput, setPackageCountInput] = useState('1')
  const [officerId, setOfficerId] = useState('')
  const [distributionDate, setDistributionDate] = useState(defaultScheduleDate)
  const [locationLabel, setLocationLabel] = useState('')
  const [confirmationMethod, setConfirmationMethod] = useState<DistributionConfirmationMethod>(
    DEFAULT_CONFIRMATION_METHOD,
  )
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState<'confirm' | 'pending' | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const {
    data: options,
    error: optionsError,
    isLoading: optionsLoading,
    mutate: mutateOptions,
  } = useServiceQuery<DistributionFormOptions>(
    actor ? ['distribution-options', actor.id] : null,
    () => distributionService.getFormOptions(actor!),
  )

  const eligibleQuery = useMemo<EligibleBeneficiaryQuery>(
    () => ({
      page: 1,
      pageSize: 40,
      campaignId: campaignId || 'ALL',
      search: beneficiarySearch || undefined,
      readiness: 'ALL',
      sortBy: 'beneficiaryName',
      sortDirection: 'asc',
    }),
    [campaignId, beneficiarySearch],
  )

  const {
    data: eligible,
    error: eligibleError,
    isLoading: eligibleLoading,
    mutate: mutateEligible,
  } = useServiceQuery<EligibleBeneficiaryListData>(
    actor && campaignId && step === 1
      ? ['eligible-beneficiaries', actor.id, eligibleQuery]
      : null,
    () => distributionService.listEligibleBeneficiaries(actor!, eligibleQuery),
  )

  const {
    data: candidate,
    error: candidateError,
    isLoading: candidateLoading,
    mutate: mutateCandidate,
  } = useServiceQuery<DistributionCandidateData>(
    actor && campaignId && beneficiaryId
      ? ['distribution-candidate', actor.id, campaignId, beneficiaryId]
      : null,
    () => distributionService.getCandidate(actor!, campaignId, beneficiaryId),
  )

  useEffect(() => {
    if (!candidate || officerId) return
    const firstOfficer = candidate.officers[0]
    if (firstOfficer) setOfficerId(firstOfficer.id)
  }, [candidate, officerId])

  useEffect(() => {
    if (!candidate || locationLabel) return
    setLocationLabel(`${candidate.beneficiary.location.union} Union Parishad field point`)
  }, [candidate, locationLabel])

  const campaignOptions = useMemo(
    () =>
      (options?.campaigns ?? []).map((campaign) => ({
        value: campaign.id,
        label: `${campaign.code} · ${campaign.title} (${CAMPAIGN_STATUS_META[campaign.status].label})`,
      })),
    [options],
  )

  const selectedCampaign = options?.campaigns.find((campaign) => campaign.id === campaignId) ?? null
  const selectedPackage: ReliefPackageRow | null =
    candidate?.packages.find((row) => row.pkg.id === packageId) ?? null

  const packageCount = Number(packageCountInput)
  const packageCountValid =
    Number.isInteger(packageCount) && packageCount >= 1 && packageCount <= MAX_PACKAGE_COUNT
  const stockFeasible = Boolean(
    selectedPackage && packageCountValid && selectedPackage.buildablePackages >= packageCount,
  )
  const selectedMethodMeta = CONFIRMATION_METHOD_META[confirmationMethod]
  const officerOptions = useMemo(
    () =>
      (candidate?.officers ?? []).map((officer) => ({
        value: officer.id,
        label: `${officer.name} · ${officer.designation}`,
      })),
    [candidate],
  )
  const selectedOfficer = candidate?.officers.find((officer) => officer.id === officerId) ?? null

  const blockers = candidate?.blockers ?? []
  const canContinueFromReview = Boolean(candidate && blockers.length === 0 && officerId)
  const canContinueFromPackage = Boolean(
    selectedPackage &&
      selectedPackage.pkg.status === 'ACTIVE' &&
      selectedPackage.availability === 'AVAILABLE' &&
      packageCountValid &&
      stockFeasible,
  )
  const estimatedValue = selectedPackage ? selectedPackage.estimatedValueBdt * (packageCountValid ? packageCount : 1) : 0
  const totalUnits = selectedPackage ? selectedPackage.totalUnits * (packageCountValid ? packageCount : 1) : 0

  function handleSelectCampaign(nextCampaignId: string) {
    setCampaignId(nextCampaignId)
    setBeneficiaryId('')
    setBeneficiarySearchInput('')
    setPackageId('')
    setPackageCountInput('1')
    setOfficerId('')
    setLocationLabel('')
    setSubmitError(null)
  }

  function handleSelectBeneficiary(row: EligibleBeneficiaryRow) {
    setBeneficiaryId(row.beneficiaryId)
    setPackageId('')
    setPackageCountInput('1')
    setOfficerId('')
    setLocationLabel('')
    setDistributionDate(defaultScheduleDate())
    setConfirmationMethod(DEFAULT_CONFIRMATION_METHOD)
    setNotes('')
    setSubmitError(null)
    setStep(2)
  }

  async function handleSubmit(saveAsPending: boolean) {
    if (!actor || !candidate || !selectedPackage || !selectedOfficer) return
    if (blockers.length > 0) {
      setSubmitError(blockers[0])
      return
    }
    if (!packageCountValid) {
      setSubmitError(`Number of packages must be a whole number between 1 and ${MAX_PACKAGE_COUNT}.`)
      return
    }
    if (!stockFeasible) {
      setSubmitError(
        `Only ${selectedPackage.buildablePackages} package${selectedPackage.buildablePackages === 1 ? '' : 's'} of ${selectedPackage.pkg.name} can be built from usable stock.`,
      )
      return
    }
    if (locationLabel.trim().length < 3) {
      setSubmitError('Enter the distribution location or distribution point.')
      return
    }
    if (!distributionDate) {
      setSubmitError('Choose a distribution date.')
      return
    }
    if (distributionDate < todayInputValue()) {
      setSubmitError('The distribution date cannot be in the past.')
      return
    }
    setSubmitting(saveAsPending ? 'pending' : 'confirm')
    setSubmitError(null)
    try {
      const result = await distributionService.createDistribution(actor, {
        campaignId,
        beneficiaryId,
        packageId: selectedPackage.pkg.id,
        packageCount,
        officerId,
        distributionDate,
        locationLabel: locationLabel.trim(),
        confirmationMethod,
        notes: notes.trim(),
        saveAsPending,
      })
      toast.success(
        saveAsPending ? 'Distribution saved as pending' : 'Distribution confirmed and stock reserved',
        {
          description: `${result.code} · ${result.packageName} for ${candidate.beneficiary.fullName} · receipt ${result.receiptCode}`,
        },
      )
      await refreshIntake()
      router.push(`/distribution/${result.id}`)
    } catch (submitFailure) {
      const message = getErrorMessage(submitFailure)
      setSubmitError(message)
      toast.error('Could not record the distribution', { description: message })
    } finally {
      setSubmitting(null)
    }
  }

  return (
    <div className="space-y-6">
      <DistributionSubnav />

      <PageHeader
        icon={PlusCircle}
        title="New distribution"
        description="Confirm a household's campaign entitlement, reserve the relief package from inventory and issue a distribution receipt. Every step runs as one all-or-nothing transaction."
        actions={
          <Link href="/distribution" className={cn(buttonVariants({ variant: 'outline' }))}>
            <ArrowLeft aria-hidden="true" />
            Distribution overview
          </Link>
        }
      />

      <ol className="grid gap-2 sm:grid-cols-4" aria-label="Distribution steps">
        {STEPS.map((entry) => {
          const state = entry.number === step ? 'current' : entry.number < step ? 'complete' : 'upcoming'
          return (
            <li
              key={entry.number}
              aria-current={state === 'current' ? 'step' : undefined}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium',
                state === 'current'
                  ? 'border-primary/40 bg-primary/5 text-foreground'
                  : state === 'complete'
                    ? 'border-border bg-card text-foreground'
                    : 'border-border bg-muted/30 text-muted-foreground',
              )}
            >
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums',
                  state === 'current'
                    ? 'bg-primary text-primary-foreground'
                    : state === 'complete'
                      ? 'bg-success/15 text-success'
                      : 'bg-muted text-muted-foreground',
                )}
              >
                {state === 'complete' ? <Check className="size-3.5" aria-hidden="true" /> : entry.number}
              </span>
              {entry.label}
            </li>
          )
        })}
      </ol>

      {optionsLoading ? (
        <LoadingSkeleton variant="page" />
      ) : optionsError && !options ? (
        <ErrorState error={optionsError} onRetry={() => mutateOptions()} />
      ) : (
        <>
          {step === 1 && (
            <div className="space-y-4">
              <SectionPanel
                title="1 · Select campaign"
                description="Only active campaigns can distribute relief. Completed, cancelled and paused campaigns are shown for context but cannot receive new distributions."
              >
                <div className="max-w-xl space-y-1.5">
                  <Label htmlFor="distribution-campaign">Campaign</Label>
                  <FormSelect
                    id="distribution-campaign"
                    value={campaignId}
                    onValueChange={handleSelectCampaign}
                    options={campaignOptions}
                    placeholder="Select a campaign…"
                  />
                  {selectedCampaign && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {selectedCampaign.eligibleCount} eligible household
                      {selectedCampaign.eligibleCount === 1 ? '' : 's'} ·{' '}
                      {selectedCampaign.distributableCount} ready to distribute now.
                      {selectedCampaign.status !== 'ACTIVE' && (
                        <span className="block text-destructive">
                          This campaign is {CAMPAIGN_STATUS_META[selectedCampaign.status].label.toLowerCase()} — distributions cannot be confirmed until it is active.
                        </span>
                      )}
                    </p>
                  )}
                </div>
              </SectionPanel>

              {campaignId && (
                <SectionPanel
                  title="2 · Select eligible household"
                  description="Households whose eligibility assessment is ELIGIBLE with a verified beneficiary record."
                  bodyClassName="px-0 pb-0 pt-2"
                >
                  <div className="border-b border-border px-5 pb-4">
                    <Input
                      value={beneficiarySearchInput}
                      onChange={(event) => setBeneficiarySearchInput(event.target.value)}
                      placeholder="Search household name, code, phone…"
                      aria-label="Search eligible households"
                      className="max-w-sm"
                    />
                  </div>
                  {eligibleLoading ? (
                    <div className="p-4">
                      <LoadingSkeleton variant="table" rows={4} />
                    </div>
                  ) : eligibleError && !eligible ? (
                    <div className="p-4">
                      <ErrorState error={eligibleError} onRetry={() => mutateEligible()} />
                    </div>
                  ) : (eligible?.rows.length ?? 0) === 0 ? (
                    <EmptyState
                      icon={UserCheck}
                      title="No eligible households for this campaign"
                      description="Households appear here once their application is verified and assessed ELIGIBLE. Try another campaign or clear the search."
                      compact
                    />
                  ) : (
                    <ul className="divide-y divide-border">
                      {(eligible?.rows ?? []).map((row) => (
                        <li
                          key={row.entitlementKey}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">
                              {row.beneficiaryName}
                              <span className="ml-1.5 font-mono text-[11px] font-normal text-muted-foreground">
                                {row.beneficiaryCode}
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {row.householdSize} members · {row.locationLabel} · {row.beneficiaryPhone}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <EntitlementStatusBadge status={row.entitlementStatus} />
                              {row.previousDistributionCode && row.previousDistributionStatus && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                  <span className="font-mono">{row.previousDistributionCode}</span>
                                  <DistributionStatusBadge status={row.previousDistributionStatus} />
                                </span>
                              )}
                            </div>
                            {row.blockers.length > 0 && (
                              <p className="mt-1.5 max-w-xl text-[11px] leading-relaxed text-destructive">
                                {row.blockers[0]}
                              </p>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant={row.distributable ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => handleSelectBeneficiary(row)}
                          >
                            {row.distributable ? 'Select household' : 'Review record'}
                            <ArrowRight aria-hidden="true" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </SectionPanel>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {candidateLoading ? (
                <LoadingSkeleton variant="detail" />
              ) : candidateError && !candidate ? (
                <ErrorState error={candidateError} onRetry={() => mutateCandidate()} />
              ) : candidate ? (
                <>
                  <div className="grid gap-4 lg:grid-cols-3">
                    <SectionPanel
                      title="Household profile"
                      className="lg:col-span-2"
                      description="Verify the household identity before releasing relief."
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-lg font-semibold tracking-tight text-foreground">
                            {candidate.beneficiary.fullName}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                            {candidate.beneficiary.code}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
                          <ShieldCheck className="size-3.5" aria-hidden="true" />
                          {BENEFICIARY_STATUS_META[candidate.beneficiary.status].label}
                        </span>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-3">
                        <div>
                          <dt className="text-muted-foreground">Phone</dt>
                          <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                            {candidate.beneficiary.phone}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Household size</dt>
                          <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                            {candidate.beneficiary.householdSize} members
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Monthly income</dt>
                          <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                            {formatBdt(candidate.beneficiary.monthlyIncomeBdt)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Occupation</dt>
                          <dd className="mt-0.5 font-medium text-foreground">
                            {candidate.beneficiary.occupation}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Children / elderly</dt>
                          <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                            {candidate.beneficiary.childrenCount} / {candidate.beneficiary.elderlyCount}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Housing</dt>
                          <dd className="mt-0.5 font-medium text-foreground">
                            {candidate.beneficiary.housingCondition.replaceAll('_', ' ').toLowerCase()}
                          </dd>
                        </div>
                        <div className="col-span-2 sm:col-span-3">
                          <dt className="text-muted-foreground">Address</dt>
                          <dd className="mt-0.5 leading-relaxed text-foreground">
                            {formatLocation(candidate.beneficiary.location)} · {candidate.beneficiary.detailedAddress}
                          </dd>
                        </div>
                      </dl>
                    </SectionPanel>

                    <SectionPanel title="Campaign & entitlement" description="The household's single entitlement for this campaign.">
                      <div className="space-y-3 text-xs">
                        <div>
                          <p className="text-muted-foreground">Campaign</p>
                          <p className="mt-0.5 text-sm font-medium text-foreground">{candidate.campaign.title}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                            {candidate.campaign.code} · {CAMPAIGN_STATUS_META[candidate.campaign.status].label}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Eligibility assessment</p>
                          {candidate.assessment ? (
                            <>
                              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-foreground">
                                <span className="font-mono text-[11px]">{candidate.assessment.code}</span>
                                <span className="rounded-full border border-success/30 bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
                                  {candidate.assessment.result}
                                </span>
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                Assessed {formatDate(candidate.assessment.assessedAt)}
                              </p>
                            </>
                          ) : (
                            <p className="mt-0.5 text-destructive">Not assessed as eligible</p>
                          )}
                        </div>
                        <div>
                          <p className="text-muted-foreground">Entitlement</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-foreground">
                              {candidate.entitlement?.code ?? 'Not issued yet'}
                            </span>
                            <EntitlementStatusBadge status={candidate.entitlement?.status ?? 'AVAILABLE'} />
                          </div>
                          <p className="mt-1 font-mono text-[10px] break-all text-muted-foreground">
                            {candidate.campaign.id}:{candidate.beneficiary.id}
                          </p>
                        </div>
                      </div>
                    </SectionPanel>
                  </div>

                  <SectionPanel
                    title="Eligibility checks"
                    description="All eight checks must pass before a distribution can be confirmed."
                    bodyClassName="space-y-4"
                  >
                    {blockers.length > 0 ? (
                      <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3">
                        <p className="flex items-center gap-2 text-xs font-semibold text-destructive">
                          <CircleAlert className="size-4" aria-hidden="true" />
                          This household cannot receive a distribution right now
                        </p>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-destructive">
                          {blockers.map((blocker) => (
                            <li key={blocker}>{blocker}</li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs leading-relaxed text-success">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        Campaign is active, household is verified and assessed eligible, and no previous distribution exists for this campaign. Package availability and officer authority are checked in the next steps.
                      </p>
                    )}

                    {candidate.previousDistributions.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-foreground">Previous distribution records</p>
                        <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
                          {candidate.previousDistributions.map((previous) => (
                            <li
                              key={previous.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                            >
                              <span>
                                <span className="font-mono">{previous.code}</span> · {previous.packageName} ·{' '}
                                {formatDate(previous.distributionDate)}
                              </span>
                              <DistributionStatusBadge status={previous.status} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="max-w-xl space-y-1.5">
                      <Label htmlFor="distribution-officer">Distributing field officer</Label>
                      {officerOptions.length === 0 ? (
                        <p className="rounded-lg border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-warning-foreground dark:text-warning">
                          No active field officer is assigned to this campaign. Assign an officer to the campaign before distributing relief.
                        </p>
                      ) : (
                        <FormSelect
                          id="distribution-officer"
                          value={officerId}
                          onValueChange={setOfficerId}
                          options={officerOptions}
                          placeholder="Select a field officer…"
                        />
                      )}
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Only field officers assigned to this campaign are authorised to distribute its relief.
                      </p>
                    </div>
                  </SectionPanel>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep(1)}>
                      <ArrowLeft aria-hidden="true" />
                      Back to household
                    </Button>
                    <Button type="button" disabled={!canContinueFromReview} onClick={() => setStep(3)}>
                      Continue to package
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {step === 3 && candidate && (
            <div className="space-y-4">
              <SectionPanel
                title="3 · Select relief package"
                description="Only enabled packages with enough usable stock for every item line can be distributed. Expired, inactive and reserved stock never counts."
              >
                {candidate.packages.length === 0 ? (
                  <EmptyState
                    icon={PlusCircle}
                    title="No relief packages available"
                    description="Create and enable a relief package linked to this campaign before recording a distribution."
                    compact
                  />
                ) : (
                  <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {candidate.packages.map((row) => {
                      const { pkg } = row
                      const active = pkg.status === 'ACTIVE'
                      const selectable = active && row.availability === 'AVAILABLE'
                      const selected = pkg.id === packageId
                      return (
                        <li key={pkg.id}>
                          <button
                            type="button"
                            disabled={!selectable}
                            aria-pressed={selected}
                            onClick={() => {
                              setPackageId(pkg.id)
                              setPackageCountInput('1')
                            }}
                            className={cn(
                              'flex h-full w-full flex-col rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                              selected
                                ? 'border-primary bg-primary/5 ring-1 ring-primary/40'
                                : 'border-border bg-card hover:border-primary/30',
                              !selectable && 'cursor-not-allowed opacity-70 hover:border-border',
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[11px] text-muted-foreground">
                                  <span className="font-mono">{pkg.code}</span>
                                  {!pkg.campaignIds.includes(campaignId) && ' · not linked to campaign'}
                                </p>
                                <p className="mt-0.5 text-sm font-semibold text-foreground">{pkg.name}</p>
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-1">
                                <PackageAvailabilityBadge availability={row.availability} />
                                {!active && (
                                  <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                    Disabled
                                  </span>
                                )}
                              </div>
                            </div>
                            <ul className="mt-3 flex-1 space-y-1">
                              {row.itemPreview.slice(0, 5).map((item) => (
                                <li
                                  key={item.inventoryItemId}
                                  className="flex items-baseline justify-between gap-2 text-[11px]"
                                >
                                  <span className={cn('min-w-0 truncate', item.sufficient ? 'text-foreground' : 'text-destructive')}>
                                    {item.name}
                                  </span>
                                  <span className="shrink-0 text-muted-foreground tabular-nums">
                                    {formatNumber(item.quantity)}{' '}
                                    {item.unit ? INVENTORY_UNIT_LABELS[item.unit] : ''}
                                  </span>
                                </li>
                              ))}
                              {row.itemPreview.length > 5 && (
                                <li className="text-[11px] text-muted-foreground">
                                  +{row.itemPreview.length - 5} more item
                                  {row.itemPreview.length - 5 === 1 ? '' : 's'}
                                </li>
                              )}
                            </ul>
                            <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[11px]">
                              <span className="text-muted-foreground">
                                {formatBdt(row.estimatedValueBdt)} · {row.itemCount} item
                                {row.itemCount === 1 ? '' : 's'}
                              </span>
                              <span className="font-medium text-foreground tabular-nums">
                                {row.buildablePackages} buildable
                              </span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </SectionPanel>

              {selectedPackage && (
                <div className="grid gap-4 lg:grid-cols-3">
                  <SectionPanel
                    title="Stock check"
                    description={`${selectedPackage.pkg.name} × ${packageCountValid ? packageCount : 1} — usable stock against required quantity.`}
                    className="lg:col-span-2"
                    bodyClassName="space-y-4"
                  >
                    <div className="max-w-[12rem] space-y-1.5">
                      <Label htmlFor="distribution-package-count">Number of packages</Label>
                      <Input
                        id="distribution-package-count"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_PACKAGE_COUNT}
                        step={1}
                        value={packageCountInput}
                        onChange={(event) => setPackageCountInput(event.target.value)}
                        aria-invalid={!packageCountValid || !stockFeasible || undefined}
                      />
                      <p className="text-xs text-muted-foreground">
                        Max buildable from stock: {selectedPackage.buildablePackages}
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-border text-left text-muted-foreground">
                            <th scope="col" className="py-2 pr-3 font-medium">Item</th>
                            <th scope="col" className="px-3 py-2 text-right font-medium">Required</th>
                            <th scope="col" className="px-3 py-2 text-right font-medium">Usable</th>
                            <th scope="col" className="py-2 pl-3 text-right font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {selectedPackage.itemPreview.map((item) => {
                            const required = item.quantity * (packageCountValid ? packageCount : 1)
                            const sufficient = item.usableQuantity >= required
                            return (
                              <tr key={item.inventoryItemId}>
                                <td className="py-2 pr-3 text-foreground">{item.name}</td>
                                <td className="px-3 py-2 text-right text-foreground tabular-nums">
                                  {formatNumber(required)} {item.unit ? INVENTORY_UNIT_LABELS[item.unit] : ''}
                                </td>
                                <td className="px-3 py-2 text-right text-foreground tabular-nums">
                                  {formatNumber(item.usableQuantity)}
                                </td>
                                <td className="py-2 pl-3 text-right">
                                  {sufficient ? (
                                    <span className="font-medium text-success">Sufficient</span>
                                  ) : (
                                    <span className="font-medium text-destructive">
                                      Short {formatNumber(required - item.usableQuantity)}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                    {!packageCountValid ? (
                      <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        Enter a whole number between 1 and {MAX_PACKAGE_COUNT}.
                      </p>
                    ) : !stockFeasible ? (
                      <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        Usable inventory can build {selectedPackage.buildablePackages} package
                        {selectedPackage.buildablePackages === 1 ? '' : 's'} of {selectedPackage.pkg.name}. Reduce the count, restock, or choose another package. Inventory can never go negative.
                      </p>
                    ) : (
                      <p className="flex items-start gap-2 rounded-lg border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs leading-relaxed text-success">
                        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        Usable stock covers every item line. Confirming will reserve {formatNumber(totalUnits)} units worth {formatBdt(estimatedValue)}.
                      </p>
                    )}
                  </SectionPanel>

                  <SectionPanel title="Distribution preview" description="Values based on the current package and count.">
                    <dl className="space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Package</dt>
                        <dd className="text-right font-medium text-foreground">{selectedPackage.pkg.name}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Packages</dt>
                        <dd className="text-right font-medium text-foreground tabular-nums">
                          {packageCountValid ? packageCount : '—'}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Item lines</dt>
                        <dd className="text-right font-medium text-foreground tabular-nums">
                          {selectedPackage.itemCount}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-muted-foreground">Total units</dt>
                        <dd className="text-right font-medium text-foreground tabular-nums">
                          {formatNumber(totalUnits)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                        <dt className="text-muted-foreground">Estimated value</dt>
                        <dd className="text-right text-sm font-semibold text-foreground tabular-nums">
                          {formatBdt(estimatedValue)}
                        </dd>
                      </div>
                    </dl>
                  </SectionPanel>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="button" variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft aria-hidden="true" />
                  Back to eligibility
                </Button>
                <Button type="button" disabled={!canContinueFromPackage} onClick={() => setStep(4)}>
                  Continue to location
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {step === 4 && candidate && selectedPackage && selectedOfficer && (
            <div className="grid gap-4 lg:grid-cols-3">
              <SectionPanel
                title="4 · Distribution location & confirmation"
                description="Confirm where and when the household will receive the package, and how receipt will be acknowledged."
                className="lg:col-span-2"
                bodyClassName="space-y-5"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="distribution-date">Distribution date</Label>
                    <Input
                      id="distribution-date"
                      type="date"
                      min={todayInputValue()}
                      value={distributionDate}
                      onChange={(event) => setDistributionDate(event.target.value)}
                      disabled={submitting !== null}
                    />
                    <p className="text-xs text-muted-foreground">
                      Handover is scheduled for this date. Confirming reserves the stock immediately.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="distribution-method">Handover confirmation method</Label>
                    <FormSelect
                      id="distribution-method"
                      value={confirmationMethod}
                      onValueChange={(value) =>
                        setConfirmationMethod(value as DistributionConfirmationMethod)
                      }
                      options={DISTRIBUTION_CONFIRMATION_METHODS.map((method) => ({
                        value: method,
                        label: CONFIRMATION_METHOD_META[method].label,
                      }))}
                      disabled={submitting !== null}
                    />
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {selectedMethodMeta.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="distribution-location">Distribution point</Label>
                  <Input
                    id="distribution-location"
                    value={locationLabel}
                    onChange={(event) => setLocationLabel(event.target.value)}
                    maxLength={DISTRIBUTION_LOCATION_MAX_LENGTH}
                    placeholder="e.g. Palongkhali Union Parishad field point"
                    disabled={submitting !== null}
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Household address: {formatLocation(candidate.beneficiary.location)} ·{' '}
                    {candidate.beneficiary.detailedAddress}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="distribution-notes">Notes (optional)</Label>
                  <Textarea
                    id="distribution-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={3}
                    maxLength={DISTRIBUTION_NOTES_MAX_LENGTH}
                    placeholder="Any handover instruction or household request to record with this distribution."
                    disabled={submitting !== null}
                  />
                  <p className="text-right text-[11px] text-muted-foreground tabular-nums">
                    {notes.length}/{DISTRIBUTION_NOTES_MAX_LENGTH}
                  </p>
                </div>

                {selectedMethodMeta.simulated && <SimulatedFeatureNotice />}

                {submitError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive"
                  >
                    {submitError}
                  </p>
                )}
              </SectionPanel>

              <div className="space-y-4">
                <SectionPanel title="Confirm distribution" description="Review the full allocation before it is recorded." bodyClassName="space-y-3 text-xs">
                  <dl className="space-y-2.5">
                    <div>
                      <dt className="text-muted-foreground">Campaign</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{candidate.campaign.title}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Household</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {candidate.beneficiary.fullName} · <span className="font-mono text-[11px]">{candidate.beneficiary.code}</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Package</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {selectedPackage.pkg.name} × {packageCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Field officer</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{selectedOfficer.name}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Distribution point</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{locationLabel || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Handover date</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{formatDate(distributionDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Confirmation method</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        <ConfirmationMethodLabel method={confirmationMethod} />
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                      <dt className="text-muted-foreground">Estimated value</dt>
                      <dd className="text-sm font-semibold text-foreground tabular-nums">
                        {formatBdt(estimatedValue)}
                      </dd>
                    </div>
                  </dl>
                  <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground">All-or-nothing.</span> The distribution record, stock reservation, household entitlement and audit entry are committed together. If any check fails, nothing is saved.
                  </p>
                </SectionPanel>

                <div className="flex flex-col gap-2">
                  <Button
                    type="button"
                    onClick={() => handleSubmit(false)}
                    disabled={submitting !== null || !canContinueFromPackage || blockers.length > 0}
                  >
                    {submitting === 'confirm' ? (
                      <>
                        <Loader2 className="animate-spin" aria-hidden="true" />
                        Confirming…
                      </>
                    ) : (
                      <>
                        <ShieldCheck aria-hidden="true" />
                        Confirm distribution & reserve stock
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSubmit(true)}
                    disabled={submitting !== null || blockers.length > 0}
                  >
                    {submitting === 'pending' ? (
                      <>
                        <Loader2 className="animate-spin" aria-hidden="true" />
                        Saving…
                      </>
                    ) : (
                      'Save as pending (no stock reserved)'
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setStep(3)}
                    disabled={submitting !== null}
                  >
                    <ArrowLeft aria-hidden="true" />
                    Back to package
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
