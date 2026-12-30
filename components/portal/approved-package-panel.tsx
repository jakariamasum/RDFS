import { Package } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import {
  DISTRIBUTION_STATUS_META,
  INVENTORY_UNIT_LABELS,
  PACKAGE_STATUS_META,
} from '@/lib/constants/labels'
import type { ApprovedReliefPackage } from '@/lib/types'
import { formatBdt, formatBdtCompact, formatDate, formatNumber } from '@/lib/utils/format'

export function ApprovedPackagePanel({ reliefPackage }: { reliefPackage: ApprovedReliefPackage | null }) {
  const meta = reliefPackage ? PACKAGE_STATUS_META[reliefPackage.status] : null

  return (
    <SectionPanel
      id="package"
      title="Approved relief package"
      description="Relief items allocated to your household's latest approved application."
      action={
        meta ? <StatusBadge label={meta.label} tone={meta.tone} className="shrink-0" /> : undefined
      }
      className="h-full"
    >
      {!reliefPackage ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Package className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">No approved package yet</p>
          <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
            Once an application is approved, the approved relief package and its items will appear
            here.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-lg bg-muted/50 px-3.5 py-3">
            <p className="text-sm font-medium text-foreground text-pretty">
              {reliefPackage.campaignTitle}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              <span className="font-mono">{reliefPackage.applicationCode}</span> · Approved{' '}
              {formatDate(reliefPackage.approvedAt)}
            </p>
          </div>

          {reliefPackage.items.length === 0 ? (
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground text-pretty">
              Your package is approved. Distribution items will be scheduled at your local
              distribution point.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {reliefPackage.items.map((item) => {
                const itemMeta = DISTRIBUTION_STATUS_META[item.status]
                return (
                  <li
                    key={`${item.distributionId}-${item.inventoryItemId}`}
                    className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{item.name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatNumber(item.quantity)} {INVENTORY_UNIT_LABELS[item.unit]} ·{' '}
                        {formatBdtCompact(item.valueBdt)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                        {item.deliveredAt
                          ? `Delivered ${formatDate(item.deliveredAt)}`
                          : `Scheduled ${formatDate(item.scheduledAt)}`}
                      </p>
                    </div>
                    <StatusBadge label={itemMeta.label} tone={itemMeta.tone} className="shrink-0" />
                  </li>
                )
              })}
            </ul>
          )}

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            <span className="text-muted-foreground">Package value</span>
            <span className="font-semibold text-foreground tabular-nums">
              {formatBdt(reliefPackage.totalValueBdt)}
            </span>
          </div>
        </>
      )}
    </SectionPanel>
  )
}
