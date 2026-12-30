'use client'

import { Ban, CheckCircle2, PauseCircle, Truck } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { SectionPanel } from '@/components/shared/section-panel'
import { StatusBadge } from '@/components/shared/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import Link from 'next/link'

import { DISTRIBUTION_STATUS_META } from '@/lib/constants/labels'
import type { CampaignDetailData } from '@/lib/types'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3.5 py-3">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-lg leading-none font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
    </div>
  )
}

export function CampaignDistributionTab({ data }: { data: CampaignDetailData }) {
  const { campaign, distributions } = data
  const delivered = distributions.filter((row) => row.status === 'COMPLETED')
  const pending = distributions.filter((row) =>
    ['PENDING', 'CONFIRMED', 'REQUIRES_REVIEW'].includes(row.status),
  )
  const deliveredHouseholds = new Set(delivered.map((row) => row.beneficiaryId)).size
  const deliveredValue = delivered.reduce((total, row) => total + row.valueBdt, 0)

  return (
    <div className="space-y-4">
      {campaign.status === 'COMPLETED' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-info/25 bg-info/10 px-3.5 py-3 text-xs leading-relaxed text-info">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Campaign completed.</span> New distributions are
            blocked. This campaign is locked and its delivery history is preserved for audit.
          </span>
        </p>
      )}
      {campaign.status === 'CANCELLED' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-destructive">
          <Ban className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Campaign cancelled.</span> New distributions are
            blocked and any pending distributions were cancelled.
            {campaign.cancellationReason && (
              <>
                {' '}
                Reason: {campaign.cancellationReason}
                {campaign.cancelledAt ? ` (${formatDate(campaign.cancelledAt)})` : ''}
              </>
            )}
          </span>
        </p>
      )}
      {campaign.status === 'PAUSED' && (
        <p className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/15 px-3.5 py-3 text-xs leading-relaxed text-warning-foreground dark:text-warning">
          <PauseCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Campaign paused.</span> New distribution scheduling is
            on hold until the campaign is resumed.
          </span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile label="Delivered households" value={formatNumber(deliveredHouseholds)} />
        <SummaryTile label="Delivered packages" value={formatNumber(delivered.length)} />
        <SummaryTile label="Pending distributions" value={formatNumber(pending.length)} />
        <SummaryTile label="Delivered value" value={formatBdt(deliveredValue)} />
      </div>

      <SectionPanel
        title="Distribution records"
        description="Relief packages handed over or scheduled for households in this campaign."
        action={
          <Link
            href="/distribution/history"
            className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-primary transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Distribution history
          </Link>
        }
        bodyClassName="px-0 pb-0 pt-2"
      >
        {distributions.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No distributions yet"
            description={
              data.canReceiveDistributions
                ? 'Scheduled and delivered relief packages for this campaign will appear here.'
                : 'No distribution records exist for this campaign.'
            }
            compact
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px] pl-5">Distribution</TableHead>
                  <TableHead className="min-w-[170px]">Household</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="min-w-[120px]">Handover date</TableHead>
                  <TableHead className="min-w-[110px]">Completed</TableHead>
                  <TableHead className="min-w-[140px] pr-5">Officer</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {distributions.map((row) => {
                  const meta = DISTRIBUTION_STATUS_META[row.status]
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="align-top whitespace-normal pl-5">
                        <Link
                          href={`/distribution/${row.id}`}
                          className="font-mono text-xs text-foreground hover:text-primary hover:underline"
                        >
                          {row.code}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">{row.packageName}</p>
                      </TableCell>
                      <TableCell className="align-top whitespace-normal">
                        <p className="text-sm text-foreground">{row.beneficiaryName}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          {row.beneficiaryCode}
                        </p>
                      </TableCell>
                      <TableCell className="align-top text-sm whitespace-nowrap text-foreground tabular-nums">
                        {row.itemCount} line{row.itemCount === 1 ? '' : 's'} ·{' '}
                        {formatNumber(row.totalQuantity)} units
                      </TableCell>
                      <TableCell className="align-top text-sm whitespace-nowrap text-foreground tabular-nums">
                        {formatBdt(row.valueBdt)}
                      </TableCell>
                      <TableCell className="align-top">
                        <StatusBadge label={meta.label} tone={meta.tone} />
                      </TableCell>
                      <TableCell className="align-top text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatDate(row.scheduledAt)}
                      </TableCell>
                      <TableCell className="align-top text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {row.deliveredAt ? formatDate(row.deliveredAt) : '—'}
                      </TableCell>
                      <TableCell className="align-top pr-5 text-sm whitespace-normal text-foreground">
                        {row.officerName}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionPanel>
    </div>
  )
}
