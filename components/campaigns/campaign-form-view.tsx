'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ClipboardList, Lock } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { CampaignForm } from '@/components/campaigns/campaign-form'
import { CampaignsSubnav } from '@/components/campaigns/campaigns-subnav'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { buttonVariants } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { isCampaignClosed } from '@/lib/constants/campaigns'
import { CAMPAIGN_STATUS_META } from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { campaignService, userService } from '@/lib/services'
import type { Campaign, User } from '@/lib/types'
import { cn } from '@/lib/utils'

interface CampaignFormViewProps {
  campaignId?: string
}

export function CampaignFormView({ campaignId }: CampaignFormViewProps) {
  const { actor, user } = useAuth()
  const router = useRouter()
  const editing = Boolean(campaignId)
  const canManage = Boolean(user && hasPermission(user.role, 'campaigns.manage'))

  const staffQuery = useServiceQuery<User[]>(
    actor && canManage ? ['staff', actor.id] : null,
    () => userService.listStaff(actor!),
  )
  const campaignQuery = useServiceQuery<Campaign | null>(
    campaignId && actor && canManage ? ['campaign-edit', actor.id, campaignId] : null,
    () => campaignService.getById(campaignId!, actor!),
  )

  const backHref = campaignId ? `/campaigns/${campaignId}` : '/campaigns/list'

  if (!canManage) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader
          icon={ClipboardList}
          title={editing ? 'Edit campaign' : 'Create campaign'}
          description="Campaign planning is restricted to authorised administrators."
        />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={Lock}
            title="You cannot manage campaigns"
            description="Creating and editing campaigns requires the campaign management permission. You can still review the campaigns assigned to you."
            action={
              <Link href="/campaigns/list" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
                <ArrowLeft aria-hidden="true" />
                Back to campaigns
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const loading = staffQuery.isLoading || (editing && campaignQuery.isLoading)

  if (loading) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader
          icon={ClipboardList}
          title={editing ? 'Edit campaign' : 'Create campaign'}
          description="Loading campaign details…"
        />
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading campaign form" />
        </div>
      </div>
    )
  }

  const error = campaignQuery.error ?? staffQuery.error
  if (error) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader
          icon={ClipboardList}
          title={editing ? 'Edit campaign' : 'Create campaign'}
        />
        <div className="rounded-xl border border-border bg-card p-4">
          <ErrorState
            error={error}
            onRetry={() => {
              void campaignQuery.mutate()
              void staffQuery.mutate()
            }}
          />
        </div>
      </div>
    )
  }

  const campaign = campaignId ? (campaignQuery.data ?? null) : null

  if (editing && !campaign) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader icon={ClipboardList} title="Edit campaign" />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={ClipboardList}
            title="Campaign not found"
            description="This campaign no longer exists or is outside your assignment scope."
            action={
              <Link href="/campaigns/list" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
                <ArrowLeft aria-hidden="true" />
                Back to campaigns
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  if (campaign && isCampaignClosed(campaign.status)) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader
          icon={ClipboardList}
          title="Edit campaign"
          description={`${campaign.code} · ${campaign.title}`}
        />
        <div className="rounded-xl border border-border bg-card">
          <EmptyState
            icon={Lock}
            title={`This campaign is ${CAMPAIGN_STATUS_META[campaign.status].label.toLowerCase()}`}
            description="Completed and cancelled campaigns are locked to preserve their historical records. Review the campaign page for its audit trail and outcomes."
            action={
              <Link
                href={`/campaigns/${campaign.id}`}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                <ArrowLeft aria-hidden="true" />
                Back to campaign
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CampaignsSubnav />
      <PageHeader
        icon={ClipboardList}
        title={editing ? 'Edit campaign' : 'Create campaign'}
        description={
          editing && campaign
            ? `Update the plan, coverage, staffing and eligibility rules for ${campaign.code}.`
            : 'Plan a new relief drive with its coverage area, budget, staffing and eligibility rules.'
        }
        actions={
          <Link href={backHref} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
            <ArrowLeft aria-hidden="true" />
            {editing ? 'Back to campaign' : 'All campaigns'}
          </Link>
        }
      />

      <CampaignForm
        campaign={campaign}
        staff={staffQuery.data ?? []}
        onSaved={(saved) => router.push(`/campaigns/${saved.id}`)}
        onCancel={() => router.push(backHref)}
      />
    </div>
  )
}
