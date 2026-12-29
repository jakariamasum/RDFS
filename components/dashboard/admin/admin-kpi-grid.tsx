import {
  AlertTriangle,
  BadgeCheck,
  Banknote,
  Boxes,
  CircleCheck,
  ClipboardList,
  FileText,
  MessageSquareWarning,
  PackageCheck,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react'

import { StatCard } from '@/components/shared/stat-card'
import type { AdminDashboardStats, DashboardFilterState } from '@/lib/types'
import { formatBdt, formatBdtCompact, formatNumber } from '@/lib/utils/format'

interface AdminKpiGridProps {
  stats: AdminDashboardStats
  filter: DashboardFilterState
}

export function AdminKpiGrid({ stats, filter }: AdminKpiGridProps) {
  const hasDateFilter = Boolean(filter.from || filter.to)
  const periodNote = hasDateFilter ? ' in the selected period' : ''
  const coverage =
    stats.registeredBeneficiaries > 0
      ? Math.round((stats.verifiedBeneficiaries / stats.registeredBeneficiaries) * 100)
      : 0

  return (
    <section aria-label="Programme indicators" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Total campaigns"
        value={formatNumber(stats.totalCampaigns)}
        hint={`${stats.activeCampaigns} active · ${Math.max(0, stats.totalCampaigns - stats.activeCampaigns)} in other statuses`}
        icon={ClipboardList}
        href="/campaigns"
        linkLabel="Open campaigns"
      />
      <StatCard
        label="Active campaigns"
        value={formatNumber(stats.activeCampaigns)}
        hint={
          filter.campaignId
            ? 'Currently running for the selected campaign'
            : 'Currently running across the portfolio'
        }
        icon={CircleCheck}
        tone="success"
        href="/campaigns"
        linkLabel="Open active campaigns"
      />
      <StatCard
        label="Registered beneficiaries"
        value={formatNumber(stats.registeredBeneficiaries)}
        hint={
          hasDateFilter
            ? `${formatNumber(stats.registeredInPeriod)} registered${periodNote}`
            : 'Households in the registry for this scope'
        }
        icon={Users}
        href="/beneficiaries"
        linkLabel="Open beneficiary registry"
      />
      <StatCard
        label="Pending applications"
        value={formatNumber(stats.pendingApplications)}
        hint={
          hasDateFilter
            ? `${formatNumber(stats.pendingApplicationsInPeriod)} submitted${periodNote}`
            : 'Submitted or under review, awaiting a decision'
        }
        icon={FileText}
        tone={stats.pendingApplications > 0 ? 'warning' : 'default'}
        href="/applications"
        linkLabel="Review applications"
      />
      <StatCard
        label="Verified beneficiaries"
        value={formatNumber(stats.verifiedBeneficiaries)}
        hint={
          hasDateFilter
            ? `${formatNumber(stats.verifiedInPeriod)} verified${periodNote} · ${coverage}% coverage`
            : `${coverage}% of registered households are verified`
        }
        icon={UserCheck}
        tone="success"
        href="/beneficiaries"
        linkLabel="Open verified households"
      />
      <StatCard
        label="Eligible beneficiaries"
        value={formatNumber(stats.eligibleBeneficiaries)}
        hint={`${formatNumber(stats.pendingEligibility)} ${stats.pendingEligibility === 1 ? 'household' : 'households'} awaiting eligibility confirmation`}
        icon={BadgeCheck}
        tone="navy"
        href="/eligibility"
        linkLabel="Open eligibility"
      />
      <StatCard
        label="Distributed relief packages"
        value={formatNumber(stats.distributedPackages)}
        hint={
          hasDateFilter
            ? `${formatNumber(stats.deliveredHouseholds)} ${stats.deliveredHouseholds === 1 ? 'household' : 'households'} reached${periodNote}`
            : `${formatNumber(stats.deliveredHouseholds)} ${stats.deliveredHouseholds === 1 ? 'household' : 'households'} received relief items`
        }
        icon={PackageCheck}
        href="/distribution"
        linkLabel="Open distributions"
      />
      <StatCard
        label="Distribution value (BDT)"
        value={formatBdtCompact(stats.distributionValueBdt)}
        hint={`${formatBdt(stats.distributionValueBdt)} in relief value${hasDateFilter ? periodNote : ' delivered to date'}`}
        icon={Banknote}
        tone="navy"
        href="/distribution"
        linkLabel="Open distribution value"
      />
      <StatCard
        label="Inventory value on hand"
        value={formatBdtCompact(stats.inventoryValueBdt)}
        hint={`${stats.inventorySkus} SKUs · ${stats.lowStockItems} below reorder level`}
        icon={Boxes}
        tone={stats.lowStockItems > 0 ? 'warning' : 'info'}
        href="/inventory"
        linkLabel="Open inventory"
      />
      <StatCard
        label="Open fraud alerts"
        value={formatNumber(stats.openFraudAlerts)}
        hint={
          stats.openFraudAlerts > 0
            ? `${stats.criticalAlerts} critical ${stats.criticalAlerts === 1 ? 'alert needs' : 'alerts need'} immediate review`
            : 'No open fraud alerts in this scope'
        }
        icon={ShieldAlert}
        tone={stats.openFraudAlerts > 0 ? 'danger' : 'success'}
        href="/fraud-monitoring"
        linkLabel="Open fraud monitoring"
      />
      <StatCard
        label="Critical alerts"
        value={formatNumber(stats.criticalAlerts)}
        hint={
          stats.criticalAlerts > 0
            ? 'Critical fraud cases still open or under investigation'
            : 'No critical fraud cases require triage'
        }
        icon={AlertTriangle}
        tone={stats.criticalAlerts > 0 ? 'danger' : 'success'}
        href="/fraud-monitoring"
        linkLabel="Review critical alerts"
      />
      <StatCard
        label="Pending complaints"
        value={formatNumber(stats.pendingComplaints)}
        hint="Grievances open, in review or escalated"
        icon={MessageSquareWarning}
        tone={stats.pendingComplaints > 0 ? 'warning' : 'success'}
        href="/complaints"
        linkLabel="Open complaints"
      />
    </section>
  )
}
