'use client'

import Link from 'next/link'
import { ArrowLeft, BarChart3, ClipboardList, UserCog, Users } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { CampaignAnalyticsPanel } from '@/components/campaigns/campaign-analytics-panel'
import { CampaignBeneficiariesPanel } from '@/components/campaigns/campaign-beneficiaries-panel'
import { CampaignOfficersPanel } from '@/components/campaigns/campaign-officers-panel'
import { CampaignsSubnav } from '@/components/campaigns/campaigns-subnav'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { buttonVariants } from '@/components/ui/button'
import { useServiceQuery } from '@/hooks/use-service-query'
import { CAMPAIGN_STATUS_META, PRIORITY_META } from '@/lib/constants/labels'
import { campaignService } from '@/lib/services'
import type { CampaignDetailData } from '@/lib/types'
import { formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

type CampaignSection = 'beneficiaries' | 'officers' | 'analytics'

const SECTION_CONFIG: Record<
  CampaignSection,
  { title: string; icon: typeof Users; description: string }
> = {
  beneficiaries: {
    title: 'Campaign beneficiaries',
    icon: Users,
    description: 'Households linked to this campaign with their verification, application and eligibility status.',
  },
  officers: {
    title: 'Campaign officers',
    icon: UserCog,
    description: 'Coordinator and assigned field officers with their workload for this campaign.',
  },
  analytics: {
    title: 'Campaign analytics',
    icon: BarChart3,
    description: 'Coverage, eligibility, budget and distribution performance for this campaign.',
  },
}

interface CampaignSectionViewProps {
  campaignId: string
  section: CampaignSection
}

export function CampaignSectionView({ campaignId, section }: CampaignSectionViewProps) {
  const { actor } = useAuth()
  const config = SECTION_CONFIG[section]
  const Icon = config.icon

  const { data, error, isLoading, mutate } = useServiceQuery<CampaignDetailData>(
    actor ? ['campaign-detail', actor.id, campaignId] : null,
    () => campaignService.getDetail(campaignId, actor!),
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader icon={Icon} title={config.title} description="Loading campaign…" />
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading campaign section" />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader icon={Icon} title={config.title} />
        <div className="rounded-xl border border-border bg-card p-4">
          {error ? (
            <ErrorState error={error} onRetry={() => mutate()} />
          ) : (
            <p className="text-sm text-muted-foreground">Campaign not found.</p>
          )}
        </div>
        <Link
          href="/campaigns/list"
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          <ArrowLeft aria-hidden="true" />
          Back to campaigns
        </Link>
      </div>
    )
  }

  const { campaign, stats } = data
  const statusMeta = CAMPAIGN_STATUS_META[campaign.status]
  const priorityMeta = PRIORITY_META[campaign.priority]

  return (
    <div className="space-y-6">
      <CampaignsSubnav />

      <div>
        <Link
          href={`/campaigns/${campaign.id}`}
          className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to campaign
        </Link>
      </div>

      <PageHeader
        icon={Icon}
        title={config.title}
        description={`${campaign.code} · ${campaign.title}. ${config.description}`}
        meta={
          <>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            <StatusBadge label={`${priorityMeta.label} priority`} tone={priorityMeta.tone} />
          </>
        }
        actions={
          <Link
            href={`/campaigns/${campaign.id}`}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            <ClipboardList aria-hidden="true" />
            Campaign details
          </Link>
        }
      />

      {section === 'beneficiaries' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Registered households"
              value={formatNumber(stats.registeredHouseholds)}
              icon={Users}
              hint={`of ${formatNumber(stats.targetHouseholds)} target households`}
            />
            <StatCard
              label="Eligible households"
              value={formatNumber(stats.eligibleHouseholds)}
              icon={Users}
              tone="success"
              hint={`${stats.pendingEligibility} pending eligibility`}
            />
            <StatCard
              label="Verified households"
              value={formatNumber(stats.verifiedHouseholds)}
              icon={Users}
              tone="info"
              hint={`${stats.registeredHouseholds - stats.verifiedHouseholds} not yet verified`}
            />
            <StatCard
              label="Delivered packages"
              value={formatNumber(stats.deliveredPackages)}
              icon={Users}
              tone="navy"
              hint={`${stats.deliveredHouseholds} households received relief`}
            />
          </div>
          <CampaignBeneficiariesPanel data={data} />
        </>
      )}

      {section === 'officers' && (
        <CampaignOfficersPanel data={data} />
      )}

      {section === 'analytics' && <CampaignAnalyticsPanel data={data} />}
    </div>
  )
}
