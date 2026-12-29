'use client'

import { Lock, Mail, Phone, UserCog, Users } from 'lucide-react'
import { useState } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { CampaignOfficersDialog } from '@/components/campaigns/campaign-officers-dialog'
import { SectionPanel, SectionPanelLink } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { isCampaignClosed } from '@/lib/constants/campaigns'
import { hasPermission } from '@/lib/constants/permissions'
import { userService } from '@/lib/services'
import type { CampaignDetailData, User } from '@/lib/types'
import { initials } from '@/lib/utils/format'

interface CampaignOfficersPanelProps {
  data: CampaignDetailData
  showPageLink?: boolean
}

export function CampaignOfficersPanel({
  data,
  showPageLink = false,
}: CampaignOfficersPanelProps) {
  const { actor, user } = useAuth()
  const [dialogOpen, setDialogOpen] = useState(false)
  const closed = isCampaignClosed(data.campaign.status)
  const canManage = Boolean(user && hasPermission(user.role, 'campaigns.manage')) && !closed

  const { data: staff = [] } = useServiceQuery<User[]>(
    canManage && actor ? ['staff', actor.id] : null,
    () => userService.listStaff(actor!),
  )

  return (
    <>
      <SectionPanel
        title="Campaign officers"
        description={`Coordinator and field officers responsible for ${data.campaign.code}.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {showPageLink && (
              <SectionPanelLink href={`/campaigns/${data.campaign.id}/officers`}>
                Open officers page
              </SectionPanelLink>
            )}
            {canManage && (
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                <UserCog aria-hidden="true" />
                Manage assignments
              </Button>
            )}
          </div>
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {data.officers.map((officer) => (
            <article
              key={officer.id}
              className="rounded-lg border border-border bg-card p-4"
              aria-label={`${officer.name}${officer.isCoordinator ? ', campaign coordinator' : ', field officer'}`}
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
                >
                  {initials(officer.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold text-foreground">{officer.name}</p>
                    {officer.isCoordinator && (
                      <StatusBadge label="Coordinator" tone="navy" withDot={false} />
                    )}
                    {!officer.isCoordinator && (
                      <StatusBadge label="Field officer" tone="info" withDot={false} />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {officer.designation} · {officer.organization}
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5">
                  <Mail className="size-3.5 shrink-0" aria-hidden="true" />
                  <a
                    href={`mailto:${officer.email}`}
                    className="truncate transition-colors hover:text-foreground"
                  >
                    {officer.email}
                  </a>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="size-3.5 shrink-0" aria-hidden="true" />
                  <a href={`tel:${officer.phone}`} className="transition-colors hover:text-foreground">
                    {officer.phone}
                  </a>
                </p>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-3 text-xs">
                <div>
                  <dt className="text-muted-foreground">Portfolio assignments</dt>
                  <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                    {officer.portfolioAssignments}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Deliveries recorded</dt>
                  <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                    {officer.deliveredDistributions}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Completed verifications</dt>
                  <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                    {officer.completedVerifications}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Pending verifications</dt>
                  <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                    {officer.pendingVerifications}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>

        {data.assignedOfficers.length === 0 && (
          <p className="mt-4 flex items-start gap-2 rounded-lg border border-dashed border-border px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
            <Users className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              No field officers are assigned to this campaign yet. Field officers only see campaigns
              they coordinate or are assigned to.
            </span>
          </p>
        )}

        {closed && (
          <p className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Assignments are locked because this campaign is closed and preserved for audit.
            </span>
          </p>
        )}
      </SectionPanel>

      {canManage && (
        <CampaignOfficersDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          campaign={data.campaign}
          staff={staff}
        />
      )}
    </>
  )
}
