'use client'

import { useMemo, useState } from 'react'
import { Truck } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { DISTRIBUTION_STATUS_META, INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import type { BeneficiaryPortalData } from '@/lib/types'
import { formatDateTime, formatNumber } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

type DeliveryFilter = 'ALL' | 'DELIVERED' | 'UPCOMING'

interface DistributionHistoryPanelProps {
  distributions: BeneficiaryPortalData['distributions']
  summary: BeneficiaryPortalData['summary']
}

export function DistributionHistoryPanel({
  distributions,
  summary,
}: DistributionHistoryPanelProps) {
  const [filter, setFilter] = useState<DeliveryFilter>('ALL')

  const tabs = useMemo(
    () => [
      { key: 'ALL' as const, label: 'All', count: distributions.length },
      { key: 'DELIVERED' as const, label: 'Delivered', count: summary.deliveredPackages },
      { key: 'UPCOMING' as const, label: 'Upcoming', count: summary.upcomingDeliveries },
    ],
    [distributions.length, summary.deliveredPackages, summary.upcomingDeliveries],
  )

  const filtered = useMemo(() => {
    if (filter === 'DELIVERED') {
      return distributions.filter((entry) => entry.distribution.status === 'DELIVERED')
    }
    if (filter === 'UPCOMING') {
      return distributions.filter((entry) =>
        ['PLANNED', 'IN_TRANSIT'].includes(entry.distribution.status),
      )
    }
    return distributions
  }, [distributions, filter])

  return (
    <SectionPanel
      id="deliveries"
      title="Distribution history"
      description="Relief items scheduled or already handed over to your household."
      className="h-full"
    >
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter distribution history">
        {tabs.map((tab) => {
          const active = filter === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(tab.key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground',
              )}
            >
              {tab.label}
              <span className="text-[10px] tabular-nums opacity-80">{tab.count}</span>
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Truck className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">
            {distributions.length === 0 ? 'No distributions yet' : 'Nothing in this filter'}
          </p>
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
            {distributions.length === 0
              ? 'Relief deliveries for your household will appear here once scheduled.'
              : 'Try another filter to see the rest of your distribution history.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {filtered.map(({ distribution, campaignTitle, itemName, itemUnit }) => {
            const meta = DISTRIBUTION_STATUS_META[distribution.status]
            return (
              <li
                key={distribution.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {itemName}
                    <span className="font-normal text-muted-foreground tabular-nums">
                      {' '}
                      · {formatNumber(distribution.quantity)}{' '}
                      {INVENTORY_UNIT_LABELS[itemUnit] ?? INVENTORY_UNIT_LABELS[distribution.unit]}
                    </span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {campaignTitle}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {distribution.deliveredAt
                      ? `Delivered ${formatDateTime(distribution.deliveredAt)}`
                      : `Scheduled ${formatDateTime(distribution.scheduledAt)}`}{' '}
                    · <span className="font-mono text-[11px]">{distribution.code}</span>
                  </p>
                </div>
                <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" />
              </li>
            )
          })}
        </ul>
      )}
    </SectionPanel>
  )
}
