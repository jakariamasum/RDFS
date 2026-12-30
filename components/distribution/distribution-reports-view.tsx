'use client'

import Link from 'next/link'
import {
  Ban,
  CheckCircle2,
  ChartColumn,
  Clock,
  Flag,
  Printer,
  RefreshCw,
  Wallet,
} from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatCard } from '@/components/shared/stat-card'
import { Button } from '@/components/ui/button'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import {
  DistributionStatusBadge,
} from '@/components/distribution/distribution-status'
import { useServiceQuery } from '@/hooks/use-service-query'
import { CAMPAIGN_STATUS_META, DISTRIBUTION_STATUS_META } from '@/lib/constants/labels'
import { distributionService } from '@/lib/services'
import type { DistributionReportData } from '@/lib/types'
import { formatBdt, formatBdtCompact, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'

export function DistributionReportsView() {
  const { actor } = useAuth()

  const { data, error, isLoading, mutate } = useServiceQuery<DistributionReportData>(
    actor ? ['distribution-reports', actor.id] : null,
    () => distributionService.getReports(actor!),
  )

  return (
    <div className="space-y-6">
      <DistributionSubnav />

      <PageHeader
        icon={ChartColumn}
        title="Distribution reports"
        description="Coverage, value, cancellation and review reporting across every distribution in scope. Values use the estimated package value captured when each distribution was confirmed."
        meta={
          data ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
              <RefreshCw className="size-3" aria-hidden="true" />
              Generated {formatDateTime(data.generatedAt)}
            </span>
          ) : undefined
        }
        actions={
          <>
            <Button variant="outline" onClick={() => mutate()}>
              <RefreshCw aria-hidden="true" />
              Refresh
            </Button>
            <Button onClick={() => window.print()}>
              <Printer aria-hidden="true" />
              Print report
            </Button>
          </>
        }
      />

      {isLoading ? (
        <LoadingSkeleton variant="page" />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => mutate()} />
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Completed"
              value={data.totals.completed}
              icon={CheckCircle2}
              tone={data.totals.completed > 0 ? 'success' : 'default'}
              hint={`${data.totals.completedHouseholds} households served`}
            />
            <StatCard
              label="Completed value"
              value={formatBdtCompact(data.totals.completedValueBdt)}
              icon={Wallet}
              hint="Estimated value handed over"
            />
            <StatCard
              label="Open commitments"
              value={data.totals.pending + data.totals.confirmed}
              icon={Clock}
              tone={data.totals.pending + data.totals.confirmed > 0 ? 'info' : 'default'}
              hint={`${formatBdtCompact(data.totals.committedValueBdt)} committed`}
            />
            <StatCard
              label="Reserved stock"
              value={formatNumber(data.totals.confirmed)}
              icon={Wallet}
              hint={`${formatBdtCompact(data.totals.reservedValueBdt)} held for handover`}
            />
            <StatCard
              label="Requires review"
              value={data.totals.requiresReview}
              icon={Flag}
              tone={data.totals.requiresReview > 0 ? 'warning' : 'default'}
              hint="Awaiting administrator decision"
            />
            <StatCard
              label="Cancelled"
              value={data.totals.cancelled}
              icon={Ban}
              tone={data.totals.cancelled > 0 ? 'danger' : 'default'}
              hint="Reasons recorded on every record"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionPanel
              title="Outcome by status"
              description="Every distribution record grouped by its current workflow status."
              bodyClassName="px-0 pb-0 pt-2"
            >
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th scope="col" className="px-5 py-2 font-medium">Status</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Records</th>
                    <th scope="col" className="px-5 py-2 text-right font-medium">Estimated value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.statusRows.map((row) => (
                    <tr key={row.status}>
                      <td className="px-5 py-2.5">
                        <DistributionStatusBadge status={row.status} />
                      </td>
                      <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                        {formatNumber(row.count)}
                      </td>
                      <td className="px-5 py-2.5 text-right text-sm text-foreground tabular-nums">
                        {formatBdt(row.valueBdt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SectionPanel>

            <SectionPanel
              title="Monthly completions"
              description="Completed handovers and value over the last six months."
              bodyClassName="px-0 pb-0 pt-2"
            >
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th scope="col" className="px-5 py-2 font-medium">Month</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Completed</th>
                    <th scope="col" className="px-5 py-2 text-right font-medium">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.monthlyRows.map((row) => (
                    <tr key={row.month}>
                      <td className="px-5 py-2.5 text-sm text-foreground">{row.label}</td>
                      <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                        {formatNumber(row.completed)}
                      </td>
                      <td className="px-5 py-2.5 text-right text-sm text-foreground tabular-nums">
                        {formatBdt(row.valueBdt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SectionPanel>
          </div>

          <SectionPanel
            title="By campaign"
            description="Distribution outcomes and value per campaign."
            bodyClassName="px-0 pb-0 pt-2"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th scope="col" className="min-w-[220px] px-5 py-2 font-medium">Campaign</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Completed</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Open</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Review</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Cancelled</th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">Households</th>
                    <th scope="col" className="px-5 py-2 text-right font-medium">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.campaignRows
                    .filter((row) => row.completed + row.pending + row.requiresReview + row.cancelled > 0)
                    .map((row) => (
                      <tr key={row.campaignId}>
                        <td className="px-5 py-2.5">
                          <Link
                            href={`/campaigns/${row.campaignId}`}
                            className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {row.title}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            <span className="font-mono">{row.code}</span> · {CAMPAIGN_STATUS_META[row.status].label}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.completed)}</td>
                        <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.pending)}</td>
                        <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.requiresReview)}</td>
                        <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.cancelled)}</td>
                        <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.households)}</td>
                        <td className="px-5 py-2.5 text-right text-sm tabular-nums">{formatBdt(row.valueBdt)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </SectionPanel>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionPanel
              title="By relief package"
              description="Which packages are distributed most and what they delivered."
              bodyClassName="px-0 pb-0 pt-2"
            >
              {data.packageRows.length === 0 ? (
                <EmptyState icon={ChartColumn} title="No package data yet" description="Package outcomes appear once a distribution is recorded." compact />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th scope="col" className="min-w-[160px] px-5 py-2 font-medium">Package</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Completed</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Open</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Cancelled</th>
                        <th scope="col" className="px-5 py-2 text-right font-medium">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.packageRows.map((row) => (
                        <tr key={row.packageId}>
                          <td className="px-5 py-2.5">
                            <Link
                              href={`/relief-packages/${row.packageId}`}
                              className="text-sm text-foreground hover:text-primary hover:underline"
                            >
                              {row.name}
                            </Link>
                            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{row.code}</p>
                          </td>
                          <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.completed)}</td>
                          <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.pending)}</td>
                          <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.cancelled)}</td>
                          <td className="px-5 py-2.5 text-right text-sm tabular-nums">{formatBdt(row.valueBdt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionPanel>

            <SectionPanel
              title="By field officer"
              description="Handover volume and value recorded by each officer."
              bodyClassName="px-0 pb-0 pt-2"
            >
              {data.officerRows.length === 0 ? (
                <EmptyState icon={ChartColumn} title="No officer data yet" description="Officer outcomes appear once a distribution is recorded." compact />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-left text-xs text-muted-foreground">
                        <th scope="col" className="min-w-[160px] px-5 py-2 font-medium">Officer</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Completed</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Open</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Households</th>
                        <th scope="col" className="px-5 py-2 text-right font-medium">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data.officerRows.map((row) => (
                        <tr key={row.officerId}>
                          <td className="px-5 py-2.5 text-sm text-foreground">{row.name}</td>
                          <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.completed)}</td>
                          <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.pending)}</td>
                          <td className="px-3 py-2.5 text-right text-sm tabular-nums">{formatNumber(row.households)}</td>
                          <td className="px-5 py-2.5 text-right text-sm tabular-nums">{formatBdt(row.valueBdt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionPanel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionPanel
              title="Review queue"
              description="Distributions flagged for administrator review. Reserved stock remains held until resolved."
              bodyClassName="px-0 pb-0 pt-2"
            >
              {data.reviewQueue.length === 0 ? (
                <EmptyState icon={Flag} title="No records awaiting review" description="Flagged distributions appear here for an administrator decision." compact />
              ) : (
                <ul className="divide-y divide-border">
                  {data.reviewQueue.map((distribution) => (
                    <li key={distribution.id} className="px-5 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/distribution/${distribution.id}`}
                          className="font-mono text-xs text-foreground hover:text-primary hover:underline"
                        >
                          {distribution.code}
                        </Link>
                        <span className="text-xs font-medium text-foreground tabular-nums">
                          {formatBdt(distribution.estimatedValueBdt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {distribution.packageName} × {distribution.packageCount} · {distribution.officerName}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-warning-foreground dark:text-warning">
                        {distribution.reason ?? 'Flagged for review'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </SectionPanel>

            <SectionPanel
              title="Cancellations"
              description="Cancelled distributions with the reason recorded by the actor."
              bodyClassName="px-0 pb-0 pt-2"
            >
              {data.cancellations.length === 0 ? (
                <EmptyState icon={Ban} title="No cancellations recorded" description="Cancelled distributions and their reasons will appear here." compact />
              ) : (
                <ul className="divide-y divide-border">
                  {data.cancellations.map((distribution) => (
                    <li key={distribution.id} className="px-5 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/distribution/${distribution.id}`}
                          className="font-mono text-xs text-foreground hover:text-primary hover:underline"
                        >
                          {distribution.code}
                        </Link>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {formatDate(distribution.cancelledAt ?? distribution.updatedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {distribution.packageName} × {distribution.packageCount} · {distribution.officerName} ·{' '}
                        {DISTRIBUTION_STATUS_META[distribution.previousStatus ?? 'PENDING'].label} → Cancelled
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-destructive">
                        {distribution.reason ?? 'No reason recorded'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </SectionPanel>
          </div>
        </>
      ) : null}
    </div>
  )
}
