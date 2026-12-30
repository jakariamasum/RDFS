'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { WORK_STATUS_META } from '@/lib/constants/labels'
import { getDistricts, getDivisionNames, getUpazilas } from '@/lib/constants/locations'
import { fieldOfficerService, getErrorMessage } from '@/lib/services'
import {
  WORK_STATUSES,
  type FieldOfficerRow,
  type WorkStatus,
} from '@/lib/types'

interface FieldOfficerAssignmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  officer: FieldOfficerRow | null
  campaigns: Array<{ id: string; code: string; title: string }>
  onSaved: () => void
}

export function FieldOfficerAssignmentDialog({
  open,
  onOpenChange,
  officer,
  campaigns,
  onSaved,
}: FieldOfficerAssignmentDialogProps) {
  const { actor } = useAuth()
  const [division, setDivision] = useState('')
  const [district, setDistrict] = useState('')
  const [upazila, setUpazila] = useState('')
  const [workStatus, setWorkStatus] = useState<WorkStatus>('ACTIVE')
  const [selectedCampaignIds, setSelectedCampaignIds] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const lockedCampaignIds = useMemo(
    () => new Set((officer?.campaigns ?? []).filter((campaign) => campaign.isCoordinator).map((campaign) => campaign.id)),
    [officer],
  )

  useEffect(() => {
    if (!open || !officer) return
    setError(null)
    setDivision(officer.division ?? '')
    setDistrict(officer.district ?? '')
    setUpazila(officer.upazila ?? '')
    setWorkStatus(officer.workStatus)
    setSelectedCampaignIds(new Set(officer.campaigns.map((campaign) => campaign.id)))
  }, [open, officer])

  function handleDivision(nextDivision: string) {
    const nextDistrict = getDistricts(nextDivision)[0]?.name ?? ''
    const nextUpazila = getUpazilas(nextDivision, nextDistrict)[0]?.name ?? ''
    setDivision(nextDivision)
    setDistrict(nextDistrict)
    setUpazila(nextUpazila)
  }

  function handleDistrict(nextDistrict: string) {
    const nextUpazila = getUpazilas(division, nextDistrict)[0]?.name ?? ''
    setDistrict(nextDistrict)
    setUpazila(nextUpazila)
  }

  function toggleCampaign(campaignId: string, checked: boolean) {
    if (lockedCampaignIds.has(campaignId)) return
    setSelectedCampaignIds((current) => {
      const next = new Set(current)
      if (checked) next.add(campaignId)
      else next.delete(campaignId)
      return next
    })
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !officer) return
    setError(null)
    if (!division || !district || !upazila) {
      setError('Select the officer’s assigned division, district and upazila.')
      return
    }
    setSubmitting(true)
    try {
      await fieldOfficerService.updateFieldOfficer(
        officer.id,
        {
          assignedDivision: division,
          assignedDistrict: district,
          assignedUpazila: upazila,
          workStatus,
          assignedCampaignIds: [...selectedCampaignIds],
        },
        actor,
      )
      toast.success('Field officer updated', {
        description: `${officer.name}’s coverage, work status and campaign assignments were saved.`,
      })
      onOpenChange(false)
      onSaved()
    } catch (submitError) {
      setError(getErrorMessage(submitError))
    } finally {
      setSubmitting(false)
    }
  }

  const districtOptions = getDistricts(division).map((entry) => ({ value: entry.name, label: entry.name }))
  const upazilaOptions = getUpazilas(division, district).map((entry) => ({
    value: entry.name,
    label: entry.name,
  }))

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={officer ? `Manage assignment — ${officer.name}` : 'Manage assignment'}
      description="Set the officer’s assigned area, work status and campaign assignments. Coordinator campaigns stay locked to the officer."
      onSubmit={handleSubmit}
      submitLabel="Save assignment"
      submittingLabel="Saving…"
      submitting={submitting}
      size="lg"
    >
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-foreground">Assigned coverage</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="officer-division">Division</Label>
            <FormSelect
              id="officer-division"
              value={division}
              onValueChange={handleDivision}
              options={getDivisionNames().map((name) => ({ value: name, label: name }))}
              placeholder="Select division"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="officer-district">District</Label>
            <FormSelect
              id="officer-district"
              value={district}
              onValueChange={handleDistrict}
              options={districtOptions}
              placeholder="Select district"
              disabled={!division}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="officer-upazila">Upazila</Label>
            <FormSelect
              id="officer-upazila"
              value={upazila}
              onValueChange={setUpazila}
              options={upazilaOptions}
              placeholder="Select upazila"
              disabled={!district}
            />
          </div>
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="officer-work-status">Work status</Label>
        <FormSelect
          id="officer-work-status"
          value={workStatus}
          onValueChange={(value) => setWorkStatus(value as WorkStatus)}
          options={WORK_STATUSES.map((status) => ({
            value: status,
            label: WORK_STATUS_META[status].label,
          }))}
          className="max-w-sm"
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-foreground">
          Assigned campaigns · {selectedCampaignIds.size} selected
        </legend>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Changes update the campaign staffing list as well as this officer’s record.
        </p>
        <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
          {campaigns.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted-foreground">No campaigns are available.</p>
          ) : (
            campaigns.map((campaign) => {
              const locked = lockedCampaignIds.has(campaign.id)
              const checked = selectedCampaignIds.has(campaign.id)
              const checkboxId = `officer-campaign-${campaign.id}`
              return (
                <div
                  key={campaign.id}
                  className="flex items-start gap-2.5 rounded-md px-2.5 py-2 transition-colors hover:bg-muted/60"
                >
                  <Checkbox
                    id={checkboxId}
                    checked={checked}
                    onCheckedChange={(value) => toggleCampaign(campaign.id, Boolean(value))}
                    disabled={locked}
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor={checkboxId}
                    className="min-w-0 flex-1 cursor-pointer font-normal"
                  >
                    <span className="block text-sm leading-snug text-foreground">
                      {campaign.title}
                    </span>
                    <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">
                      {campaign.code}
                      {locked ? ' · Coordinator (locked)' : ''}
                    </span>
                  </Label>
                  {checked && (
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      Assigned
                    </span>
                  )}
                </div>
              )
            })
          )}
        </div>
      </fieldset>
    </FormDialog>
  )
}
