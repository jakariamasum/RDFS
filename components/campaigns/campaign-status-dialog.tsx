'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useCampaignRefresh } from '@/hooks/use-campaign-refresh'
import { CAMPAIGN_STATUS_TRANSITIONS } from '@/lib/constants/campaigns'
import { CAMPAIGN_STATUS_META } from '@/lib/constants/labels'
import { campaignService, getErrorMessage } from '@/lib/services'
import type { Campaign, CampaignStatus } from '@/lib/types'

interface CampaignStatusDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  campaign: Campaign | null
  nextStatus: CampaignStatus | null
  onUpdated?: (campaign: Campaign) => void
}

function dialogCopy(
  campaign: Campaign,
  nextStatus: CampaignStatus,
): { title: string; description: string; confirmLabel: string } {
  if (nextStatus === 'CANCELLED') {
    return {
      title: `Cancel ${campaign.code}?`,
      description: `"${campaign.title}" will stop immediately, pending distributions will be cancelled, and the campaign record will be preserved for audit. The coordinator and assigned officers will be notified.`,
      confirmLabel: 'Cancel campaign',
    }
  }
  if (nextStatus === 'PAUSED') {
    return {
      title: `Pause ${campaign.code}?`,
      description: `"${campaign.title}" will be put on hold. Field activities stop and no new distributions can be scheduled until the campaign is resumed.`,
      confirmLabel: 'Pause campaign',
    }
  }
  if (nextStatus === 'COMPLETED') {
    return {
      title: `Mark ${campaign.code} as completed?`,
      description: `"${campaign.title}" will be closed as completed. Completed campaigns are locked, keep their historical record, and cannot receive new distributions.`,
      confirmLabel: 'Mark as completed',
    }
  }
  return campaign.status === 'PAUSED'
    ? {
        title: `Resume ${campaign.code}?`,
        description: `"${campaign.title}" will return to active status and resume field operations.`,
        confirmLabel: 'Resume campaign',
      }
    : {
        title: `Activate ${campaign.code}?`,
        description: `"${campaign.title}" will move from draft to active and become operational for field officers.`,
        confirmLabel: 'Activate campaign',
      }
}

export function CampaignStatusDialog({
  open,
  onOpenChange,
  campaign,
  nextStatus,
  onUpdated,
}: CampaignStatusDialogProps) {
  const { actor } = useAuth()
  const refreshCampaigns = useCampaignRefresh()
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setReason('')
      setReasonError(null)
      setSubmitting(false)
    }
  }, [open, campaign?.id, nextStatus])

  if (!campaign || !nextStatus) return null

  const isCancel = nextStatus === 'CANCELLED'
  const copy = dialogCopy(campaign, nextStatus)
  const validTransition = CAMPAIGN_STATUS_TRANSITIONS[campaign.status].includes(nextStatus)

  async function handleConfirm() {
    if (!actor || !campaign || !nextStatus) return
    if (isCancel && reason.trim().length < 5) {
      setReasonError('Provide a reason of at least 5 characters.')
      return
    }
    setSubmitting(true)
    try {
      const updated =
        nextStatus === 'CANCELLED'
          ? await campaignService.cancel(campaign.id, reason, actor)
          : await campaignService.changeStatus(campaign.id, nextStatus, actor)
      const label = CAMPAIGN_STATUS_META[nextStatus].label.toLowerCase()
      toast.success('Campaign status updated', {
        description: `"${updated.title}" is now ${label}.`,
      })
      await refreshCampaigns()
      onUpdated?.(updated)
      onOpenChange(false)
    } catch (error) {
      toast.error('Could not update campaign status', { description: getErrorMessage(error) })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription className="leading-relaxed">{copy.description}</DialogDescription>
        </DialogHeader>

        {isCancel && (
          <div className="space-y-1.5">
            <Label htmlFor="campaign-cancellation-reason">Cancellation reason</Label>
            <Textarea
              id="campaign-cancellation-reason"
              rows={3}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                if (reasonError) setReasonError(null)
              }}
              placeholder="Explain why this campaign is being cancelled…"
              aria-invalid={Boolean(reasonError) || undefined}
              aria-describedby={reasonError ? 'campaign-cancellation-reason-error' : undefined}
              disabled={submitting}
            />
            {reasonError ? (
              <p id="campaign-cancellation-reason-error" className="text-xs text-destructive">
                {reasonError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Recorded in the audit trail and shared with the campaign team.
              </p>
            )}
          </div>
        )}

        {!validTransition && (
          <p className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            This status change is not allowed from {CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()}.
          </p>
        )}

        <DialogFooter className="mx-0 mt-0 mb-0 rounded-b-xl border-t border-border bg-muted/40 px-4 py-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Keep campaign
          </Button>
          <Button
            type="button"
            variant={isCancel ? 'destructive' : 'default'}
            onClick={handleConfirm}
            disabled={submitting || !validTransition}
          >
            {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
            {copy.confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
