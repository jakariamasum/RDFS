'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormSelect } from '@/components/shared/form-select'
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
import { useCampaignRefresh } from '@/hooks/use-campaign-refresh'
import { ROLE_LABELS } from '@/lib/constants/labels'
import { campaignService, getErrorMessage } from '@/lib/services'
import type { Campaign, User } from '@/lib/types'

interface CampaignOfficersDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  campaign: Campaign
  staff: User[]
  onUpdated?: (campaign: Campaign) => void
}

export function CampaignOfficersDialog({
  open,
  onOpenChange,
  campaign,
  staff,
  onUpdated,
}: CampaignOfficersDialogProps) {
  const { actor } = useAuth()
  const refreshCampaigns = useCampaignRefresh()
  const [coordinatorId, setCoordinatorId] = useState(campaign.coordinatorId)
  const [assignedIds, setAssignedIds] = useState<string[]>([...campaign.assignedOfficerIds])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setCoordinatorId(campaign.coordinatorId)
      setAssignedIds([...campaign.assignedOfficerIds])
      setSubmitting(false)
    }
  }, [open, campaign.id, campaign.coordinatorId, campaign.assignedOfficerIds])

  const fieldOfficers = staff.filter((member) => member.role === 'FIELD_OFFICER')

  function toggleOfficer(officerId: string, checked: boolean) {
    setAssignedIds((current) =>
      checked
        ? Array.from(new Set([...current, officerId]))
        : current.filter((id) => id !== officerId),
    )
  }

  async function handleSave() {
    if (!actor) return
    if (!coordinatorId) {
      toast.error('Select a campaign coordinator')
      return
    }
    setSubmitting(true)
    try {
      const updated = await campaignService.assignOfficers(
        campaign.id,
        { coordinatorId, assignedOfficerIds: assignedIds },
        actor,
      )
      toast.success('Campaign assignments updated', {
        description: `${updated.code} has a coordinator and ${assignedIds.length} assigned field officer${assignedIds.length === 1 ? '' : 's'}.`,
      })
      await refreshCampaigns()
      onUpdated?.(updated)
      onOpenChange(false)
    } catch (error) {
      toast.error('Could not update assignments', { description: getErrorMessage(error) })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !submitting && onOpenChange(next)}>
      <DialogContent className="flex max-h-[92svh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border px-5 py-4 pr-12">
          <DialogTitle>Assign campaign officers</DialogTitle>
          <DialogDescription className="leading-relaxed">
            Choose who coordinates {campaign.code} and which field officers can access it.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="space-y-1.5">
            <Label htmlFor="campaign-dialog-coordinator">Campaign coordinator</Label>
            <FormSelect
              id="campaign-dialog-coordinator"
              value={coordinatorId}
              onValueChange={setCoordinatorId}
              options={staff.map((member) => ({
                value: member.id,
                label: `${member.name} — ${ROLE_LABELS[member.role]}`,
              }))}
              placeholder="Select coordinator"
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">Assigned field officers</legend>
            <p id="dialog-officers-hint" className="text-xs text-muted-foreground">
              Field officers only see campaigns they are assigned to. Uncheck an officer to remove
              their access.
            </p>
            {fieldOfficers.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
                No active field officer accounts are available.
              </p>
            ) : (
              <div className="grid gap-2" aria-describedby="dialog-officers-hint">
                {fieldOfficers.map((officer) => {
                  const id = `dialog-officer-${officer.id}`
                  const selected = assignedIds.includes(officer.id)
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

        <DialogFooter className="mx-0 mt-0 mb-0 rounded-b-xl border-t border-border bg-muted/40 px-5 py-3.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={submitting}>
            {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
            Save assignments
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
