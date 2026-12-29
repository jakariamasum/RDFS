'use client'

import Link from 'next/link'
import {
  ArrowLeft,
  Ban,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  History,
  LayoutDashboard,
  MapPin,
  PauseCircle,
  Pencil,
  PlayCircle,
  Scale,
  Target,
  Truck,
  UserCog,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'

import { useAuth } from '@/components/auth/auth-provider'
import { CampaignActivityTab } from '@/components/campaigns/campaign-activity-tab'
import { CampaignApplicationsTab } from '@/components/campaigns/campaign-applications-tab'
import { CampaignBeneficiariesPanel } from '@/components/campaigns/campaign-beneficiaries-panel'
import { CampaignDistributionTab } from '@/components/campaigns/campaign-distribution-tab'
import { CampaignEligibilityTab } from '@/components/campaigns/campaign-eligibility-tab'
import { CampaignInventoryTab } from '@/components/campaigns/campaign-inventory-tab'
import { CampaignLocationsTab } from '@/components/campaigns/campaign-locations-tab'
import { CampaignOfficersPanel } from '@/components/campaigns/campaign-officers-panel'
import { CampaignOverviewTab } from '@/components/campaigns/campaign-overview-tab'
import { CampaignStatusDialog } from '@/components/campaigns/campaign-status-dialog'
import { CampaignsSubnav } from '@/components/campaigns/campaigns-subnav'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { StatCard } from '@/components/shared/stat-card'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  campaignTransitionLabel,
  getPermittedCampaignTransitions,
  isCampaignClosed,
} from '@/lib/constants/campaigns'
import {
  CAMPAIGN_CATEGORY_LABELS,
  CAMPAIGN_STATUS_META,
  DISASTER_TYPE_LABELS,
  PRIORITY_META,
} from '@/lib/constants/labels'
import { hasPermission } from '@/lib/constants/permissions'
import { campaignService } from '@/lib/services'
import type { CampaignDetailData, CampaignStatus } from '@/lib/types'
import { formatBdtCompact, formatDate, formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

const TABS = [
  { value: 'overview', label: 'Overview', icon: LayoutDashboard },
  { value: 'locations', label: 'Locations', icon: MapPin },
  { value: 'officers', label: 'Officers', icon: UserCog },
  { value: 'beneficiaries', label: 'Beneficiaries', icon: Users },
  { value: 'applications', label: 'Applications', icon: FileText },
  { value: 'eligibility', label: 'Eligibility', icon: Scale },
  { value: 'distribution', label: 'Distribution', icon: Truck },
  { value: 'inventory', label: 'Inventory', icon: Boxes },
  { value: 'activity', label: 'Activity', icon: History },
] as const

const TRANSITION_ICONS: Record<CampaignStatus, typeof PlayCircle> = {
  DRAFT: Pencil,
  ACTIVE: PlayCircle,
  PAUSED: PauseCircle,
  COMPLETED: CheckCircle2,
  CANCELLED: XCircle,
}

export function CampaignDetailView({ campaignId }: { campaignId: string }) {
  const { actor, user } = useAuth()
  const [statusTarget, setStatusTarget] = useState<CampaignStatus | null>(null)

  const { data, error, isLoading, mutate } = useServiceQuery<CampaignDetailData>(
    actor ? ['campaign-detail', actor.id, campaignId] : null,
    () => campaignService.getDetail(campaignId, actor!),
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader icon={ClipboardList} title="Campaign details" description="Loading campaign…" />
        <div className="rounded-xl border border-border bg-card p-4">
          <LoadingSkeleton variant="page" label="Loading campaign details" />
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <CampaignsSubnav />
        <PageHeader icon={ClipboardList} title="Campaign details" />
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

  const { campaign, stats, budget } = data
  const statusMeta = CAMPAIGN_STATUS_META[campaign.status]
  const priorityMeta = PRIORITY_META[campaign.priority]
  const closed = isCampaignClosed(campaign.status)
  const canManage = Boolean(user && hasPermission(user.role, 'campaigns.manage'))
  const transitions = getPermittedCampaignTransitions(user?.role, campaign.status)

  return (
    <div className="space-y-6">
      <CampaignsSubnav />

      <PageHeader
        icon={ClipboardList}
        title={campaign.title}
        description={`${campaign.code} · ${DISASTER_TYPE_LABELS[campaign.disasterType]} response in ${campaign.location.upazila}, ${campaign.location.district}.`}
        meta={
          <>
            <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
            <StatusBadge label={`${priorityMeta.label} priority`} tone={priorityMeta.tone} />
            <StatusBadge
              label={DISASTER_TYPE_LABELS[campaign.disasterType]}
              tone="info"
              withDot={false}
            />
            <StatusBadge
              label={CAMPAIGN_CATEGORY_LABELS[campaign.category]}
              tone="neutral"
              withDot={false}
            />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/campaigns/${campaign.id}/analytics`}
          className={cn(buttonVariants({ variant: 'outline' }))}
        >
          <BarChart3 aria-hidden="true" />
          Analytics
        </Link>
        {canManage && !closed && (
          <Link
            href={`/campaigns/${campaign.id}/edit`}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            <Pencil aria-hidden="true" />
            Edit campaign
          </Link>
        )}
        {transitions.map((target) => {
          const Icon = TRANSITION_ICONS[target]
          return (
            <Button
              key={target}
              variant={
                target === 'CANCELLED'
                  ? 'destructive'
                  : target === 'ACTIVE'
                    ? 'default'
                    : 'outline'
              }
              onClick={() => setStatusTarget(target)}
            >
              <Icon aria-hidden="true" />
              {campaignTransitionLabel(campaign.status, target)}
            </Button>
          )
        })}
      </div>

      {campaign.status === 'COMPLETED' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-info/25 bg-info/10 px-3.5 py-3 text-xs leading-relaxed text-info">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Campaign completed.</span> This record is locked to
            preserve history and cannot receive new distributions.
          </span>
        </p>
      )}
      {campaign.status === 'CANCELLED' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-destructive">
          <Ban className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Campaign cancelled.</span> Record locked for audit and
            new distributions are blocked.
            {campaign.cancelledAt ? ` Cancelled on ${formatDate(campaign.cancelledAt)}.` : ''}
            {campaign.cancellationReason ? ` Reason: ${campaign.cancellationReason}` : ''}
          </span>
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Target households"
          value={formatNumber(stats.targetHouseholds)}
          icon={Target}
          hint={`${formatNumber(stats.registeredHouseholds)} households registered`}
        />
        <StatCard
          label="Eligible households"
          value={formatNumber(stats.eligibleHouseholds)}
          icon={Scale}
          tone="navy"
          hint={`${stats.pendingEligibility} pending eligibility`}
        />
        <StatCard
          label="Approved applications"
          value={formatNumber(stats.approvedApplications)}
          icon={ClipboardCheck}
          tone="success"
          hint={`${stats.pendingApplications} pending review · ${stats.rejectedApplications} rejected`}
        />
        <StatCard
          label="Delivered households"
          value={formatNumber(stats.deliveredHouseholds)}
          icon={Truck}
          tone="info"
          hint={`${stats.deliveredPackages} packages delivered · ${stats.pendingDistributions} pending`}
        />
        <StatCard
          label="Budget spent"
          value={formatBdtCompact(budget.spentBdt)}
          icon={Wallet}
          tone="warning"
          hint={`of ${formatBdtCompact(budget.allocatedBdt)} allocated · ${budget.utilizationPercent}% utilised`}
        />
        <StatCard
          label="Progress toward target"
          value={`${stats.progressPercent}%`}
          icon={ClipboardList}
          tone="default"
          hint={`${stats.assignedOfficers} field officer${stats.assignedOfficers === 1 ? '' : 's'} assigned`}
        />
      </div>

      <Tabs defaultValue="overview" className="gap-4">
        <TabsList
          variant="line"
          className="w-full justify-start overflow-x-auto border-b border-border pb-0"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="flex-none gap-1.5 px-2 text-xs sm:px-2.5 sm:text-sm"
              >
                <Icon className="hidden size-3.5 xl:block" aria-hidden="true" />
                {tab.label}
              </TabsTrigger>
            )
          })}
        </TabsList>

        <TabsContent value="overview" className="pt-1">
          <CampaignOverviewTab data={data} />
        </TabsContent>
        <TabsContent value="locations" className="pt-1">
          <CampaignLocationsTab data={data} />
        </TabsContent>
        <TabsContent value="officers" className="pt-1">
          <CampaignOfficersPanel data={data} showPageLink />
        </TabsContent>
        <TabsContent value="beneficiaries" className="pt-1">
          <CampaignBeneficiariesPanel data={data} showPageLink />
        </TabsContent>
        <TabsContent value="applications" className="pt-1">
          <CampaignApplicationsTab data={data} />
        </TabsContent>
        <TabsContent value="eligibility" className="pt-1">
          <CampaignEligibilityTab data={data} />
        </TabsContent>
        <TabsContent value="distribution" className="pt-1">
          <CampaignDistributionTab data={data} />
        </TabsContent>
        <TabsContent value="inventory" className="pt-1">
          <CampaignInventoryTab data={data} />
        </TabsContent>
        <TabsContent value="activity" className="pt-1">
          <CampaignActivityTab data={data} />
        </TabsContent>
      </Tabs>

      <CampaignStatusDialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null)
        }}
        campaign={campaign}
        nextStatus={statusTarget}
        onUpdated={() => {
          void mutate()
        }}
      />
    </div>
  )
}
