'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import {
  CampaignEligibilityFields,
  type EligibilityRulesFieldErrors,
} from '@/components/campaigns/campaign-eligibility-fields'
import { FormDialog } from '@/components/shared/form-dialog'
import { useCampaignRefresh } from '@/hooks/use-campaign-refresh'
import { campaignService, getErrorMessage } from '@/lib/services'
import type { Campaign } from '@/lib/types'
import {
  eligibilityRulesFormSchema,
  type EligibilityRulesFormValues,
} from '@/lib/validations/campaign'

interface CampaignEligibilityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  campaign: Campaign
  onUpdated?: (campaign: Campaign) => void
}

function toFieldErrors(error: {
  fieldErrors: Record<string, string[] | undefined>
}): EligibilityRulesFieldErrors {
  return {
    maxMonthlyIncomeBdt: error.fieldErrors.maxMonthlyIncomeBdt?.[0],
    minHouseholdSize: error.fieldErrors.minHouseholdSize?.[0],
    maxHouseholdSize: error.fieldErrors.maxHouseholdSize?.[0],
    requireVerifiedHousehold: error.fieldErrors.requireVerifiedHousehold?.[0],
    requireApprovedApplication: error.fieldErrors.requireApprovedApplication?.[0],
    excludeOpenFraudAlerts: error.fieldErrors.excludeOpenFraudAlerts?.[0],
    requireAffectedArea: error.fieldErrors.requireAffectedArea?.[0],
    requireVerifiedApplication: error.fieldErrors.requireVerifiedApplication?.[0],
    requireRequiredDocuments: error.fieldErrors.requireRequiredDocuments?.[0],
    requireNoConfirmedDuplicate: error.fieldErrors.requireNoConfirmedDuplicate?.[0],
  }
}

export function CampaignEligibilityDialog({
  open,
  onOpenChange,
  campaign,
  onUpdated,
}: CampaignEligibilityDialogProps) {
  const { actor } = useAuth()
  const refreshCampaigns = useCampaignRefresh()
  const [values, setValues] = useState<EligibilityRulesFormValues>({
    ...campaign.eligibilityRules,
  })
  const [errors, setErrors] = useState<EligibilityRulesFieldErrors>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setValues({ ...campaign.eligibilityRules })
      setErrors({})
      setSubmitting(false)
    }
  }, [open, campaign.id, campaign.eligibilityRules])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return

    const parsed = eligibilityRulesFormSchema.safeParse(values)
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error.flatten()))
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      const updated = await campaignService.updateEligibilityRules(
        campaign.id,
        parsed.data,
        actor,
      )
      toast.success('Eligibility rules updated', {
        description: `Households linked to ${updated.code} were re-evaluated against the new rules.`,
      })
      await refreshCampaigns()
      onUpdated?.(updated)
      onOpenChange(false)
    } catch (error) {
      toast.error('Could not update eligibility rules', {
        description: getErrorMessage(error),
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title="Configure eligibility rules"
      description={`Set the criteria used to evaluate households linked to ${campaign.code}.`}
      onSubmit={handleSubmit}
      submitLabel="Save eligibility rules"
      submittingLabel="Saving rules…"
      submitting={submitting}
      size="lg"
    >
      <CampaignEligibilityFields
        value={values}
        onChange={setValues}
        errors={errors}
        disabled={submitting}
      />
    </FormDialog>
  )
}
