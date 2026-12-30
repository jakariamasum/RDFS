'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  FileText,
  Flag,
  MapPin,
  Package,
  RotateCcw,
  ShieldCheck,
  Truck,
  User,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button, buttonVariants } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import { DistributionReasonDialog } from '@/components/distribution/distribution-reason-dialog'
import {
  ConfirmationMethodLabel,
  DistributionStatusBadge,
  EntitlementStatusBadge,
} from '@/components/distribution/distribution-status'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import { CAMPAIGN_STATUS_META, DISTRIBUTION_STATUS_META, INVENTORY_TRANSACTION_TYPE_META } from '@/lib/constants/labels'
import { formatLocation } from '@/lib/constants/locations'
import { distributionService, getErrorMessage } from '@/lib/services'
import type { DistributionDetailData } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'

type DialogKind = 'CANCEL' | 'FLAG' | 'RESUME' | null

export function DistributionDetailView({ distributionId }: { distributionId: string }) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [dialogBusy, setDialogBusy] = useState(false)

  const { data, error, isLoading, mutate } = useServiceQuery<DistributionDetailData>(
    actor ? ['distribution-detail', actor.id, distributionId] : null,
    () => distributionService.getDetail(actor!, distributionId),
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <DistributionSubnav />
        <LoadingSkeleton variant="page" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <DistributionSubnav />
        <ErrorState error={error} onRetry={() => mutate()} />
      </div>
    )
  }

  if (!data) return null

  const { distribution, campaign, beneficiary, package: pkg, officer, entitlement, stockTransactions, receipt, actions } = data

  function openDialog(kind: DialogKind) {
    setDialogError(null)
    setDialog(kind)
  }

  async function runAction(reason: string) {
    if (!actor || !dialog) return
    setDialogBusy(true)
    setDialogError(null)
    try {
      if (dialog === 'CANCEL') {
        await distributionService.cancelDistribution(actor, distributionId, reason)
        toast.success('Distribution cancelled', {
          description: 'Reserved stock was released and the entitlement is available again.',
        })
      } else if (dialog === 'FLAG') {
        await distributionService.flagForReview(actor, distributionId, reason)
        toast.success('Distribution flagged for review', {
          description: 'Stock stays reserved until an administrator returns or cancels the record.',
        })
      } else {
        await distributionService.resumeFromReview(actor, distributionId, reason)
        toast.success('Distribution returned to the workflow', { description: reason })
      }
      await refreshIntake()
      await mutate()
      setDialog(null)
    } catch (failure) {
      setDialogError(getErrorMessage(failure))
    } finally {
      setDialogBusy(false)
    }
  }

  const nextStepHref =
    distribution.status === 'PENDING' || distribution.status === 'CONFIRMED'
      ? `/distribution/${distribution.id}/confirm`
      : null

  return (
    <div className="space-y-6">
      <DistributionSubnav />

      <PageHeader
        icon={Truck}
        title={`Distribution ${distribution.code}`}
        description="Full distribution record — allocation, items, stock ledger movements, entitlement and audit history."
        meta={
          <span className="flex flex-wrap items-center gap-2">
            <DistributionStatusBadge status={distribution.status} />
            {entitlement && <EntitlementStatusBadge status={entitlement.status} />}
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatDate(distribution.distributionDate)}
            </span>
          </span>
        }
        actions={
          <>
            <Link href="/distribution/history" className={cn(buttonVariants({ variant: 'outline' }))}>
              <ArrowLeft aria-hidden="true" />
              History
            </Link>
            <Link
              href={`/distribution/${distribution.id}/receipt`}
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              <FileText aria-hidden="true" />
              Receipt
            </Link>
            {nextStepHref && actions.canComplete && (
              <Link href={nextStepHref} className={cn(buttonVariants({ variant: 'default' }))}>
                <CheckCircle2 aria-hidden="true" />
                {distribution.status === 'PENDING' ? 'Confirm distribution' : 'Complete handover'}
              </Link>
            )}
          </>
        }
      />

      {/* Status banner */}
      {distribution.status === 'PENDING' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span>
            <span className="font-semibold text-foreground">Pending confirmation.</span> No stock is
            reserved yet and receipt {distribution.receiptCode} is issued when the distribution is confirmed.
          </span>
        </div>
      )}
      {distribution.status === 'CONFIRMED' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-info/25 bg-info/10 px-4 py-3 text-xs leading-relaxed text-info">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Confirmed and reserved.</span> {distribution.items.length} item line
            {distribution.items.length === 1 ? '' : 's'} ({formatNumber(distribution.totalQuantity)} units) are
            reserved from usable stock. Complete the handover at the distribution point to issue the stock.
          </span>
        </div>
      )}
      {distribution.status === 'COMPLETED' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-xs leading-relaxed text-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Completed.</span> Handover recorded
            {distribution.completedAt ? ` on ${formatDateTime(distribution.completedAt)}` : ''}. Receipt{' '}
            <span className="font-mono">{distribution.receiptCode}</span> issued; the household entitlement is consumed.
          </span>
        </div>
      )}
      {distribution.status === 'CANCELLED' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs leading-relaxed text-destructive">
          <Ban className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Cancelled.</span> {distribution.reason ?? 'No reason was recorded.'}
            {distribution.previousStatus
              ? ` (was ${DISTRIBUTION_STATUS_META[distribution.previousStatus].label.toLowerCase()})`
              : ''}
          </span>
        </div>
      )}
      {distribution.status === 'REQUIRES_REVIEW' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-xs leading-relaxed text-warning-foreground dark:text-warning">
          <Flag className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-semibold">Requires review.</span> {distribution.reason ?? 'Flagged for administrator review.'}{' '}
            Reserved stock remains held until an administrator returns the record to the workflow or cancels it.
          </span>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={Package}
          label="Relief package"
          value={`${distribution.packageName} × ${distribution.packageCount}`}
          detail={`${distribution.items.length} item line${distribution.items.length === 1 ? '' : 's'} · ${formatNumber(distribution.totalQuantity)} units`}
          href={pkg ? `/relief-packages/${pkg.id}` : undefined}
        />
        <SummaryCard
          icon={Wallet}
          label="Estimated value"
          value={formatBdt(distribution.estimatedValueBdt)}
          detail="Valued at unit cost when confirmed"
        />
        <SummaryCard
          icon={User}
          label="Household"
          value={beneficiary?.fullName ?? 'Unknown household'}
          detail={`${beneficiary?.code ?? '—'} · ${beneficiary?.householdSize ?? 0} members`}
          href={beneficiary ? `/beneficiaries/${beneficiary.id}` : undefined}
        />
        <SummaryCard
          icon={MapPin}
          label="Distribution point"
          value={distribution.locationLabel}
          detail={formatLocation(distribution.location)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionPanel
            title="Distribution record"
            description="Core identifiers recorded for this distribution."
          >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-xs sm:grid-cols-3">
              <Detail label="Distribution ID" value={<span className="font-mono">{distribution.code}</span>} />
              <Detail label="Receipt code" value={<span className="font-mono">{distribution.receiptCode}</span>} />
              <Detail
                label="Campaign"
                value={
                  campaign ? (
                    <Link href={`/campaigns/${campaign.id}`} className="hover:text-primary hover:underline">
                      {campaign.title}
                    </Link>
                  ) : (
                    'Unknown campaign'
                  )
                }
                secondary={campaign ? `${campaign.code} · ${CAMPAIGN_STATUS_META[campaign.status].label}` : undefined}
              />
              <Detail
                label="Beneficiary ID"
                value={beneficiary?.fullName ?? 'Unknown household'}
                secondary={beneficiary?.code}
              />
              <Detail
                label="Package"
                value={pkg ? pkg.name : distribution.packageName}
                secondary={`${distribution.packageCode} · ${distribution.packageCount} package${distribution.packageCount === 1 ? '' : 's'}`}
              />
              <Detail
                label="Field officer"
                value={officer?.name ?? distribution.officerName}
                secondary={officer?.designation}
              />
              <Detail
                label="Distribution date"
                value={formatDate(distribution.distributionDate)}
                secondary={distribution.confirmedAt ? `Confirmed ${formatDateTime(distribution.confirmedAt)}` : 'Not confirmed yet'}
              />
              <Detail
                label="Confirmation method"
                value={<ConfirmationMethodLabel method={distribution.confirmationMethod} />}
                secondary={
                  distribution.confirmationReference
                    ? `Reference ${distribution.confirmationReference}`
                    : 'Reference captured at handover'
                }
              />
              <Detail
                label="Entitlement"
                value={
                  <span className="font-mono text-[11px]">
                    {entitlement?.code ?? '—'}
                  </span>
                }
                secondary={entitlement ? `Key ${entitlement.key}` : `Key ${distribution.entitlementKey}`}
              />
              <Detail
                label="Recorded by"
                value={distribution.createdByName}
                secondary={`Created ${formatDateTime(distribution.createdAt)}`}
              />
              <Detail
                label="Completed"
                value={distribution.completedAt ? formatDateTime(distribution.completedAt) : '—'}
              />
              <Detail
                label="Cancelled"
                value={distribution.cancelledAt ? formatDateTime(distribution.cancelledAt) : '—'}
              />
            </dl>
            {distribution.notes && (
              <div className="mt-4 rounded-lg border border-border bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-foreground">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">Notes</p>
                <p className="mt-1 text-pretty">{distribution.notes}</p>
              </div>
            )}
          </SectionPanel>

          <SectionPanel
            title="Distribution items"
            description="Quantities and estimated value per inventory line."
            bodyClassName="px-0 pb-0 pt-2"
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[180px] pl-5">Item</TableHead>
                    <TableHead className="min-w-[140px]">Warehouse</TableHead>
                    <TableHead className="text-right">Per package</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="text-right">Unit cost</TableHead>
                    <TableHead className="pr-5 text-right">Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {distribution.items.map((line) => (
                    <TableRow key={line.inventoryItemId}>
                      <TableCell className="pl-5 whitespace-normal">
                        <Link
                          href={`/inventory/items/${line.inventoryItemId}`}
                          className="text-sm text-foreground hover:text-primary hover:underline"
                        >
                          {line.name}
                        </Link>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{line.sku}</p>
                      </TableCell>
                      <TableCell className="text-xs whitespace-normal text-muted-foreground">
                        {line.warehouse}
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                        {formatNumber(line.quantityPerPackage)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground tabular-nums">
                        {formatNumber(line.quantity)}{' '}
                        <span className="text-[11px] font-normal text-muted-foreground">{line.unit}</span>
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground tabular-nums">
                        {formatBdt(line.unitCostBdt)}
                      </TableCell>
                      <TableCell className="pr-5 text-right text-sm font-medium text-foreground tabular-nums">
                        {formatBdt(line.lineValueBdt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </SectionPanel>

          <SectionPanel
            title="Stock ledger movements"
            description="Inventory transactions written by this distribution (reservations, releases and issues)."
            action={
              <Link
                href="/inventory/transactions"
                className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                All transactions
              </Link>
            }
            bodyClassName="px-0 pb-0 pt-2"
          >
            {stockTransactions.length === 0 ? (
              <p className="px-5 py-4 text-xs text-muted-foreground">
                No stock ledger entries yet. Confirming this distribution will write a reservation entry for
                each item line.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[130px] pl-5">Transaction</TableHead>
                      <TableHead className="min-w-[150px]">Item</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Available</TableHead>
                      <TableHead className="min-w-[130px] pr-5">Recorded</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stockTransactions.map((entry) => {
                      const meta = INVENTORY_TRANSACTION_TYPE_META[entry.type]
                      return (
                        <TableRow key={entry.id}>
                          <TableCell className="pl-5 font-mono text-[11px] whitespace-nowrap text-muted-foreground">
                            {entry.code}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <p className="text-xs text-foreground">{entry.itemName}</p>
                            <p className="font-mono text-[10px] text-muted-foreground">{entry.itemCode}</p>
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                            {meta?.label ?? entry.type}
                            <span className="block font-mono text-[10px]">{entry.location}</span>
                          </TableCell>
                          <TableCell className="text-right text-xs text-foreground tabular-nums">
                            {entry.direction === 'IN' ? '+' : '−'}
                            {formatNumber(entry.quantity)}
                          </TableCell>
                          <TableCell className="text-right text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatNumber(entry.previousQuantity)} → {formatNumber(entry.newQuantity)}
                          </TableCell>
                          <TableCell className="pr-5 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums">
                            {formatDateTime(entry.createdAt)}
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

        <div className="space-y-4">
          <SectionPanel title="Record history" description="Every status change recorded on this distribution." bodyClassName="px-0 pb-0 pt-2">
            <ol className="relative ml-5 space-y-0 border-l border-border pl-4">
              {[...distribution.history].reverse().map((event, index) => (
                <li key={event.id} className={cn('relative pb-5', index === distribution.history.length - 1 ? 'pb-4' : '')}>
                  <span
                    className={cn(
                      'absolute top-1 -left-[1.4rem] size-2.5 rounded-full border-2 border-card',
                      event.status === 'COMPLETED'
                        ? 'bg-success'
                        : event.status === 'CANCELLED'
                          ? 'bg-destructive'
                          : event.status === 'REQUIRES_REVIEW'
                            ? 'bg-warning'
                            : event.kind === 'CONFIRMED'
                              ? 'bg-info'
                              : 'bg-muted-foreground/50',
                    )}
                    aria-hidden="true"
                  />
                  <p className="text-xs font-medium text-foreground">{event.title}</p>
                  {event.description && (
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground text-pretty">
                      {event.description}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                    {formatDateTime(event.at)} · {event.byName}
                  </p>
                </li>
              ))}
            </ol>
          </SectionPanel>

          <SectionPanel title="Actions" description="Available actions for this record and your role." bodyClassName="space-y-2">
            {nextStepHref && actions.canComplete && (
              <Link href={nextStepHref} className={cn(buttonVariants({ variant: 'default' }), 'w-full')}>
                <CheckCircle2 aria-hidden="true" />
                {distribution.status === 'PENDING' ? 'Confirm distribution' : 'Complete handover'}
              </Link>
            )}
            <Link
              href={`/distribution/${distribution.id}/receipt`}
              className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}
            >
              <FileText aria-hidden="true" />
              Preview receipt
            </Link>
            {actions.canFlag && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => openDialog('FLAG')}
              >
                <Flag aria-hidden="true" />
                Flag for review…
              </Button>
            )}
            {actions.canResume && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => openDialog('RESUME')}
              >
                <RotateCcw aria-hidden="true" />
                Return to workflow…
              </Button>
            )}
            {actions.canCancel && (
              <Button
                type="button"
                variant="outline"
                className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => openDialog('CANCEL')}
              >
                <Ban aria-hidden="true" />
                Cancel distribution…
              </Button>
            )}
            {!actions.canFlag && !actions.canResume && !actions.canCancel && !nextStepHref && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                This record is closed and kept as a historical record. Receipt {receipt.receiptCode} remains available for preview.
              </p>
            )}
          </SectionPanel>
        </div>
      </div>

      <DistributionReasonDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open && !dialogBusy) {
            setDialog(null)
            setDialogError(null)
          }
        }}
        title={
          dialog === 'CANCEL'
            ? `Cancel ${distribution.code}?`
            : dialog === 'FLAG'
              ? `Flag ${distribution.code} for review?`
              : `Return ${distribution.code} to the workflow?`
        }
        description={
          dialog === 'CANCEL'
            ? 'Cancelling keeps the record in the history for audit. Any reserved stock is released back to inventory and the entitlement becomes available again.'
            : dialog === 'FLAG'
              ? 'The distribution moves to Requires review and keeps its reserved stock until an administrator resolves it.'
              : `The distribution returns to ${DISTRIBUTION_STATUS_META[distribution.previousStatus ?? 'PENDING'].label.toLowerCase()}. Record the correction reason.`
        }
        fieldLabel={
          dialog === 'CANCEL'
            ? 'Cancellation reason'
            : dialog === 'FLAG'
              ? 'Review reason'
              : 'Correction reason'
        }
        placeholder={
          dialog === 'CANCEL'
            ? 'e.g. Household relocated — entitlement released for rescheduling'
            : dialog === 'FLAG'
              ? 'e.g. Simulated OTP could not be confirmed at the distribution point'
              : 'e.g. Household attended after the scheduled time — identity confirmed by ward member'
        }
        submitLabel={
          dialog === 'CANCEL'
            ? 'Cancel distribution'
            : dialog === 'FLAG'
              ? 'Flag for review'
              : 'Return to workflow'
        }
        submittingLabel="Saving…"
        destructive={dialog === 'CANCEL'}
        submitting={dialogBusy}
        error={dialogError}
        onSubmit={runAction}
      />
    </div>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  detail,
  href,
}: {
  icon: typeof Truck
  label: string
  value: string
  detail?: string
  href?: string
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        {label}
      </div>
      <p className="mt-2.5 text-base font-semibold tracking-tight text-foreground text-pretty">
        {href ? (
          <Link href={href} className="hover:text-primary hover:underline">
            {value}
          </Link>
        ) : (
          value
        )}
      </p>
      {detail && <p className="mt-1 text-xs text-muted-foreground text-pretty">{detail}</p>}
    </div>
  )
}

function Detail({
  label,
  value,
  secondary,
}: {
  label: string
  value: React.ReactNode
  secondary?: string
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-foreground">{value}</dd>
      {secondary && <dd className="mt-0.5 text-[11px] break-words text-muted-foreground">{secondary}</dd>}
    </div>
  )
}
