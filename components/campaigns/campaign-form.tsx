'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import {
  CampaignEligibilityFields,
  type EligibilityRulesFieldErrors,
} from '@/components/campaigns/campaign-eligibility-fields'
import { CampaignLocationFields } from '@/components/campaigns/campaign-location-fields'
import { FormSelect } from '@/components/shared/form-select'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useCampaignRefresh } from '@/hooks/use-campaign-refresh'
import { DEFAULT_CAMPAIGN_ELIGIBILITY_RULES } from '@/lib/constants/campaigns'
import {
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  DISASTER_TYPE_LABELS,
  PRIORITY_META,
  ROLE_LABELS,
} from '@/lib/constants/labels'
import { campaignService, getErrorMessage } from '@/lib/services'
import {
  CAMPAIGN_CATEGORIES,
  DISASTER_TYPES,
  PRIORITIES,
  type Campaign,
  type User,
} from '@/lib/types'
import { formatBdt, toDateInputValue } from '@/lib/utils/format'
import {
  campaignFormSchema,
  type CampaignFormValues,
  type EligibilityRulesFormValues,
} from '@/lib/validations/campaign'

interface CampaignFormProps {
  campaign: Campaign | null
  staff: User[]
  onSaved: (campaign: Campaign) => void
  onCancel: () => void
}

function dateInput(offsetDays = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  return toDateInputValue(date.toISOString())
}

function buildDefaults(
  campaign: Campaign | null,
  staff: User[],
  actorId: string | undefined,
): CampaignFormValues {
  if (campaign) {
    return {
      title: campaign.title,
      description: campaign.description,
      disasterType: campaign.disasterType,
      category: campaign.category,
      priority: campaign.priority,
      startDate: toDateInputValue(campaign.startDate),
      endDate: toDateInputValue(campaign.endDate),
      targetBeneficiaries: campaign.targetBeneficiaries,
      budgetBdt: campaign.budgetBdt,
      coordinatorId: campaign.coordinatorId,
      assignedOfficerIds: [...campaign.assignedOfficerIds],
      location: {
        division: campaign.location.division,
        district: campaign.location.district,
        upazila: campaign.location.upazila,
        union: campaign.location.union,
      },
      affectedWards: [...campaign.affectedWards],
      affectedVillages: [...campaign.affectedVillages],
      eligibilityRules: { ...campaign.eligibilityRules },
    }
  }

  const defaultCoordinator =
    staff.find((member) => member.id === actorId) ??
    staff.find((member) => member.role === 'ADMIN') ??
    staff[0]

  return {
    title: '',
    description: '',
    disasterType: 'FLOOD',
    category: 'FOOD_SECURITY',
    priority: 'MEDIUM',
    startDate: dateInput(0),
    endDate: dateInput(30),
    targetBeneficiaries: 100,
    budgetBdt: 500_000,
    coordinatorId: defaultCoordinator?.id ?? '',
    assignedOfficerIds: [],
    location: {
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Savar',
      union: 'Savar',
    },
    affectedWards: ['01'],
    affectedVillages: ['Uttar Para'],
    eligibilityRules: { ...DEFAULT_CAMPAIGN_ELIGIBILITY_RULES },
  }
}

function collectError(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined
  const record = error as Record<string, unknown>
  if (typeof record.message === 'string') return record.message
  const root = record.root as { message?: string } | undefined
  if (root && typeof root.message === 'string') return root.message
  for (const value of Object.values(record)) {
    const nested = collectError(value)
    if (nested) return nested
  }
  return undefined
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  )
}

export function CampaignForm({ campaign, staff, onSaved, onCancel }: CampaignFormProps) {
  const { actor } = useAuth()
  const refreshCampaigns = useCampaignRefresh()
  const editing = Boolean(campaign)
  const fieldOfficers = staff.filter((member) => member.role === 'FIELD_OFFICER')

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CampaignFormValues>({
    resolver: zodResolver(campaignFormSchema),
    defaultValues: buildDefaults(campaign, staff, actor?.id),
  })

  useEffect(() => {
    reset(buildDefaults(campaign, staff, actor?.id))
    // Re-seed the form only when the route switches to a different campaign.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.id])

  const location = watch('location')
  const affectedWards = watch('affectedWards')
  const affectedVillages = watch('affectedVillages')
  const eligibilityRules = watch('eligibilityRules')
  const assignedOfficerIds = watch('assignedOfficerIds')
  const budget = watch('budgetBdt')
  const coordinatorId = watch('coordinatorId')

  const locationErrors = {
    division: errors.location?.division?.message,
    district: errors.location?.district?.message,
    upazila: errors.location?.upazila?.message,
    union: errors.location?.union?.message,
    affectedWards: collectError(errors.affectedWards),
    affectedVillages: collectError(errors.affectedVillages),
  }

  const eligibilityErrors: EligibilityRulesFieldErrors = {
    maxMonthlyIncomeBdt: errors.eligibilityRules?.maxMonthlyIncomeBdt?.message,
    minHouseholdSize: errors.eligibilityRules?.minHouseholdSize?.message,
    maxHouseholdSize: errors.eligibilityRules?.maxHouseholdSize?.message,
    requireVerifiedHousehold: collectError(errors.eligibilityRules?.requireVerifiedHousehold),
    requireApprovedApplication: collectError(errors.eligibilityRules?.requireApprovedApplication),
    excludeOpenFraudAlerts: collectError(errors.eligibilityRules?.excludeOpenFraudAlerts),
  }

  function toggleOfficer(officerId: string, checked: boolean) {
    const current = watch('assignedOfficerIds')
    const next = checked
      ? Array.from(new Set([...current, officerId]))
      : current.filter((id) => id !== officerId)
    setValue('assignedOfficerIds', next, { shouldDirty: true })
  }

  const onSubmit = handleSubmit(async (values) => {
    if (!actor) return
    try {
      const saved = campaign
        ? await campaignService.update(campaign.id, values, actor)
        : await campaignService.create(values, actor)
      toast.success(campaign ? 'Campaign updated' : 'Campaign created', {
        description: campaign
          ? `"${saved.title}" was saved.`
          : `${saved.code} · "${saved.title}" is ready for activation.`,
      })
      await refreshCampaigns()
      onSaved(saved)
    } catch (error) {
      toast.error(campaign ? 'Could not update campaign' : 'Could not create campaign', {
        description: getErrorMessage(error),
      })
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <SectionPanel
        title="Campaign information"
        description={
          editing && campaign
            ? `Status: ${CAMPAIGN_STATUS_META[campaign.status].label}. Use the lifecycle controls on the campaign page to activate, pause, complete or cancel.`
            : 'New campaigns start as drafts. Activate the campaign after saving to allow field operations and distributions.'
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="campaign-title">Campaign name</Label>
            <Input
              id="campaign-title"
              placeholder="e.g. Winter Relief Drive — Char Communities of Kurigram"
              aria-invalid={Boolean(errors.title) || undefined}
              aria-describedby={errors.title ? 'campaign-title-error' : undefined}
              {...register('title')}
            />
            <FieldError id="campaign-title-error" message={errors.title?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="campaign-description">Description &amp; objective</Label>
            <Textarea
              id="campaign-description"
              rows={3}
              placeholder="What will be distributed, to whom, and in which upazilas?"
              aria-invalid={Boolean(errors.description) || undefined}
              aria-describedby={errors.description ? 'campaign-description-error' : undefined}
              {...register('description')}
            />
            <FieldError id="campaign-description-error" message={errors.description?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="campaign-disaster">Disaster type</Label>
              <FormSelect
                id="campaign-disaster"
                value={watch('disasterType')}
                onValueChange={(value) =>
                  setValue('disasterType', value as CampaignFormValues['disasterType'], {
                    shouldValidate: true,
                  })
                }
                options={DISASTER_TYPES.map((value) => ({
                  value,
                  label: DISASTER_TYPE_LABELS[value],
                }))}
                invalid={Boolean(errors.disasterType)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="campaign-category">Relief category</Label>
              <FormSelect
                id="campaign-category"
                value={watch('category')}
                onValueChange={(value) =>
                  setValue('category', value as CampaignFormValues['category'], {
                    shouldValidate: true,
                  })
                }
                options={CAMPAIGN_CATEGORIES.map((value) => ({
                  value,
                  label: CAMPAIGN_CATEGORY_LABELS[value],
                }))}
                invalid={Boolean(errors.category)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="campaign-priority">Priority</Label>
              <FormSelect
                id="campaign-priority"
                value={watch('priority')}
                onValueChange={(value) =>
                  setValue('priority', value as CampaignFormValues['priority'], {
                    shouldValidate: true,
                  })
                }
                options={PRIORITIES.map((value) => ({ value, label: PRIORITY_META[value].label }))}
                invalid={Boolean(errors.priority)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="campaign-start">Start date</Label>
              <Input
                id="campaign-start"
                type="date"
                aria-invalid={Boolean(errors.startDate) || undefined}
                aria-describedby={errors.startDate ? 'campaign-start-error' : undefined}
                {...register('startDate')}
              />
              <FieldError id="campaign-start-error" message={errors.startDate?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="campaign-end">End date</Label>
              <Input
                id="campaign-end"
                type="date"
                aria-invalid={Boolean(errors.endDate) || undefined}
                aria-describedby={errors.endDate ? 'campaign-end-error' : undefined}
                {...register('endDate')}
              />
              <FieldError id="campaign-end-error" message={errors.endDate?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="campaign-target">Target households</Label>
              <Input
                id="campaign-target"
                type="number"
                min={10}
                step={1}
                inputMode="numeric"
                aria-invalid={Boolean(errors.targetBeneficiaries) || undefined}
                aria-describedby={errors.targetBeneficiaries ? 'campaign-target-error' : undefined}
                {...register('targetBeneficiaries', { valueAsNumber: true })}
              />
              <FieldError id="campaign-target-error" message={errors.targetBeneficiaries?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="campaign-budget">Budget (BDT)</Label>
              <Input
                id="campaign-budget"
                type="number"
                min={10000}
                step={1000}
                inputMode="numeric"
                aria-invalid={Boolean(errors.budgetBdt) || undefined}
                aria-describedby="campaign-budget-hint"
                {...register('budgetBdt', { valueAsNumber: true })}
              />
              {errors.budgetBdt ? (
                <p id="campaign-budget-hint" className="text-xs text-destructive">
                  {errors.budgetBdt.message}
                </p>
              ) : (
                <p id="campaign-budget-hint" className="text-xs text-muted-foreground tabular-nums">
                  {Number.isFinite(budget) ? formatBdt(budget) : 'Enter an amount in taka'}
                </p>
              )}
            </div>
          </div>
        </div>
      </SectionPanel>

      <SectionPanel
        title="Geographical selection"
        description="Set the administrative area, then select every affected ward and village covered by this campaign."
      >
        <CampaignLocationFields
          value={location}
          affectedWards={affectedWards}
          affectedVillages={affectedVillages}
          onLocationChange={(next) =>
            setValue('location', next, { shouldDirty: true, shouldValidate: true })
          }
          onWardsChange={(next) =>
            setValue('affectedWards', next, { shouldDirty: true, shouldValidate: true })
          }
          onVillagesChange={(next) =>
            setValue('affectedVillages', next, { shouldDirty: true, shouldValidate: true })
          }
          errors={locationErrors}
        />
      </SectionPanel>

      <SectionPanel
        title="Staffing & assignments"
        description="Nominate the campaign coordinator and assign the field officers responsible for delivery."
      >
        <div className="space-y-4">
          <div className="space-y-1.5 sm:max-w-sm">
            <Label htmlFor="campaign-coordinator">Campaign coordinator</Label>
            <FormSelect
              id="campaign-coordinator"
              value={coordinatorId}
              onValueChange={(value) =>
                setValue('coordinatorId', value, { shouldValidate: true, shouldDirty: true })
              }
              options={staff.map((member) => ({
                value: member.id,
                label: `${member.name} — ${ROLE_LABELS[member.role]}`,
              }))}
              placeholder="Select coordinator"
              invalid={Boolean(errors.coordinatorId)}
            />
            <FieldError id="campaign-coordinator-error" message={errors.coordinatorId?.message} />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">Assigned field officers</legend>
            <p id="campaign-officers-hint" className="text-xs text-muted-foreground">
              Field officers only see campaigns they are assigned to. You can assign or change
              officers later from the campaign officers page.
            </p>
            {fieldOfficers.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
                No active field officer accounts are available.
              </p>
            ) : (
              <div
                className="grid gap-2 sm:grid-cols-2"
                aria-describedby="campaign-officers-hint"
              >
                {fieldOfficers.map((officer) => {
                  const id = `campaign-officer-${officer.id}`
                  const selected = assignedOfficerIds.includes(officer.id)
                  return (
                    <label
                      key={officer.id}
                      htmlFor={id}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/30 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
                    >
                      <input
                        id={id}
                        type="checkbox"
                        checked={selected}
                        onChange={(event) => toggleOfficer(officer.id, event.target.checked)}
                        className="mt-0.5 size-4 shrink-0 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">
                          {officer.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {officer.designation} · {officer.organization}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            )}
          </fieldset>
        </div>
      </SectionPanel>

      <SectionPanel
        title="Eligibility rule configuration"
        description="These criteria are evaluated against every household linked to this campaign."
      >
        <CampaignEligibilityFields
          value={eligibilityRules}
          onChange={(next) =>
            setValue('eligibilityRules', next as EligibilityRulesFormValues, {
              shouldDirty: true,
              shouldValidate: true,
            })
          }
          errors={eligibilityErrors}
        />
      </SectionPanel>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          {editing ? 'Save changes' : 'Create campaign'}
        </Button>
      </div>
    </form>
  )
}
