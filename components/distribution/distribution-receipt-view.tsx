'use client'

import Link from 'next/link'
import { ArrowLeft, CheckCircle2, FileText, Printer, QrCode, ShieldAlert } from 'lucide-react'

import { useAuth } from '@/components/auth/auth-provider'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { Button, buttonVariants } from '@/components/ui/button'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import { ConfirmationMethodLabel } from '@/components/distribution/distribution-status'
import { useServiceQuery } from '@/hooks/use-service-query'
import { APP_ORGANIZATION } from '@/lib/constants/app'
import { SIMULATED_FEATURE_NOTICE } from '@/lib/constants/distributions'
import { DISTRIBUTION_STATUS_META, INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import { distributionService } from '@/lib/services'
import type { DistributionReceipt } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatNumber } from '@/lib/utils/format'

export function DistributionReceiptView({ distributionId }: { distributionId: string }) {
  const { actor } = useAuth()

  const { data: receipt, error, isLoading, mutate } = useServiceQuery<DistributionReceipt>(
    actor ? ['distribution-receipt', actor.id, distributionId] : null,
    () => distributionService.getReceipt(actor!, distributionId),
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <DistributionSubnav />
        <LoadingSkeleton variant="page" />
      </div>
    )
  }

  if (error && !receipt) {
    return (
      <div className="space-y-6">
        <DistributionSubnav />
        <ErrorState error={error} onRetry={() => mutate()} />
      </div>
    )
  }

  if (!receipt) return null

  const completed = receipt.status === 'COMPLETED'
  const cancelled = receipt.status === 'CANCELLED'
  const statusMeta = DISTRIBUTION_STATUS_META[receipt.status]

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          aside, header.topbar-print-hide, nav, .no-print { display: none !important; }
          main { padding: 0 !important; }
          .receipt-sheet { box-shadow: none !important; border-color: #000 !important; }
        }
      `}</style>

      <div className="no-print space-y-6">
        <DistributionSubnav />
      </div>

      <div className="no-print">
        <PageHeader
          icon={FileText}
          title="Receipt preview"
          description="Household entitlement receipt generated from the distribution record. Receipts issued with simulated confirmation channels are clearly marked as simulated."
          meta={
            <span className="font-mono text-xs text-muted-foreground">{receipt.receiptCode}</span>
          }
          actions={
            <>
              <Link
                href={`/distribution/${distributionId}`}
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                <ArrowLeft aria-hidden="true" />
                Distribution details
              </Link>
              <Button type="button" onClick={() => window.print()}>
                <Printer aria-hidden="true" />
                Print receipt
              </Button>
            </>
          }
        />
      </div>

      <article className="receipt-sheet mx-auto max-w-3xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-9">
        {/* Voucher header */}
        <header className="flex flex-col gap-4 border-b-2 border-dashed border-border pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              {APP_ORGANIZATION}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              Relief Entitlement Receipt
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              One household · one campaign · one relief package
            </p>
          </div>
          <div className="shrink-0 rounded-xl border border-border bg-muted/40 px-4 py-3 sm:text-right">
            <p className="text-[10px] tracking-[0.14em] text-muted-foreground uppercase">Receipt no.</p>
            <p className="font-mono text-base font-semibold tracking-tight text-foreground">
              {receipt.receiptCode}
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">{receipt.distributionCode}</p>
          </div>
        </header>

        {/* Status strip */}
        <div
          className={cn(
            'mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3',
            completed
              ? 'border-success/40 bg-success/10'
              : cancelled
                ? 'border-destructive/40 bg-destructive/10'
                : 'border-info/30 bg-info/10',
          )}
        >
          <span className="flex items-center gap-2.5">
            {completed ? (
              <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <ShieldAlert
                className={cn(
                  'size-5 shrink-0',
                  cancelled ? 'text-destructive' : 'text-info',
                )}
                aria-hidden="true"
              />
            )}
            <span>
              <span className="block text-sm font-semibold text-foreground">
                {completed
                  ? 'Handover completed — household entitlement consumed'
                  : cancelled
                    ? 'Distribution cancelled — entitlement released'
                    : `Provisional receipt — ${statusMeta.label.toLowerCase()}, handover not yet completed`}
              </span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                {completed && receipt.completedAt
                  ? `Completed ${formatDate(receipt.completedAt)} · ${receipt.locationLabel}`
                  : `Scheduled ${formatDate(receipt.distributionDate)} · ${receipt.locationLabel}`}
              </span>
            </span>
          </span>
          <span className="rounded-md border border-border bg-card px-3 py-1.5 text-center">
            <span className="block text-[9px] tracking-[0.16em] text-muted-foreground uppercase">Status</span>
            <span className="block text-xs font-semibold tracking-wide text-foreground">
              {statusMeta.label.toUpperCase()}
            </span>
          </span>
        </div>

        {/* Parties */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <ReceiptBlock title="Household">
            <dl className="space-y-1.5 text-xs">
              <ReceiptRow label="Name" value={receipt.beneficiaryName} strong />
              <ReceiptRow label="Beneficiary code" value={receipt.beneficiaryCode} mono />
              <ReceiptRow label="Mobile" value={receipt.beneficiaryPhone} />
              <ReceiptRow label="Household size" value={`${receipt.householdSize} members`} />
              <ReceiptRow label="Address" value={receipt.addressLabel} />
            </dl>
          </ReceiptBlock>
          <ReceiptBlock title="Allocation">
            <dl className="space-y-1.5 text-xs">
              <ReceiptRow label="Campaign" value={receipt.campaignTitle} strong />
              <ReceiptRow label="Campaign code" value={receipt.campaignCode} mono />
              <ReceiptRow
                label="Relief package"
                value={`${receipt.packageName} × ${receipt.packageCount}`}
              />
              <ReceiptRow label="Package code" value={receipt.packageCode} mono />
              <ReceiptRow label="Distribution point" value={receipt.locationLabel} />
            </dl>
          </ReceiptBlock>
        </div>

        {/* Items */}
        <div className="mt-6">
          <h2 className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            Items issued
          </h2>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-muted/40">
                <tr className="text-left text-muted-foreground">
                  <th scope="col" className="px-3 py-2 font-medium">Item</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Per package</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Quantity</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Unit cost</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {receipt.items.map((item) => (
                  <tr key={item.sku}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-foreground">{item.name}</p>
                      <p className="font-mono text-[10px] text-muted-foreground">{item.sku}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right text-muted-foreground tabular-nums">
                      {formatNumber(item.quantityPerPackage)} {INVENTORY_UNIT_LABELS[item.unit]}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-foreground tabular-nums">
                      {formatNumber(item.quantity)} {INVENTORY_UNIT_LABELS[item.unit]}
                    </td>
                    <td className="px-3 py-2.5 text-right text-muted-foreground tabular-nums">
                      {formatBdt(item.unitCostBdt)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-foreground tabular-nums">
                      {formatBdt(item.lineValueBdt)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-border bg-muted/20">
                <tr>
                  <td colSpan={3} className="px-3 py-2.5 text-xs font-medium text-foreground">
                    Total quantity {formatNumber(receipt.totalQuantity)} units · {receipt.items.length} item line
                    {receipt.items.length === 1 ? '' : 's'}
                  </td>
                  <td className="px-3 py-2.5 text-right text-xs text-muted-foreground">Estimated value</td>
                  <td className="px-3 py-2.5 text-right text-sm font-semibold text-foreground tabular-nums">
                    {formatBdt(receipt.estimatedValueBdt)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Confirmation & verification */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <ReceiptBlock title="Handover confirmation">
            <dl className="space-y-1.5 text-xs">
              <ReceiptRow
                label="Method"
                value={<ConfirmationMethodLabel method={receipt.confirmationMethod} />}
              />
              <ReceiptRow
                label="Reference"
                value={receipt.confirmationReference ?? 'Captured when handover is completed'}
                mono={Boolean(receipt.confirmationReference)}
              />
              <ReceiptRow label="Field officer" value={receipt.officerName} />
              <ReceiptRow
                label="Handover date"
                value={completed && receipt.completedAt ? formatDate(receipt.completedAt) : formatDate(receipt.distributionDate)}
              />
            </dl>
          </ReceiptBlock>
          <ReceiptBlock title="Entitlement verification">
            <div className="flex items-start gap-3">
              <span
                className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-muted/40 text-muted-foreground"
                aria-hidden="true"
              >
                <QrCode className="size-8" />
              </span>
              <dl className="min-w-0 flex-1 space-y-1.5 text-xs">
                <ReceiptRow
                  label="Entitlement key"
                  value={receipt.entitlementKey}
                  mono
                />
                <ReceiptRow label="Receipt issued" value={formatDate(receipt.issuedAt)} />
                <ReceiptRow
                  label="QR verification"
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      Simulation placeholder
                      <span className="rounded-full border border-warning/40 bg-warning/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-warning-foreground uppercase dark:text-warning">
                        Simulated
                      </span>
                    </span>
                  }
                />
              </dl>
            </div>
          </ReceiptBlock>
        </div>

        {receipt.notes && (
          <div className="mt-6 rounded-xl border border-border bg-muted/30 px-4 py-3">
            <p className="text-[10px] tracking-[0.14em] text-muted-foreground uppercase">Notes</p>
            <p className="mt-1 text-xs leading-relaxed text-foreground text-pretty">{receipt.notes}</p>
          </div>
        )}

        {/* Signature strip */}
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="h-10 border-b border-dashed border-border" aria-hidden="true" />
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Household representative signature / thumb impression (simulated)
            </p>
          </div>
          <div>
            <div className="h-10 border-b border-dashed border-border" aria-hidden="true" />
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {receipt.officerName} · distributing field officer
            </p>
          </div>
        </div>

        <footer className="mt-8 border-t-2 border-dashed border-border pt-4">
          <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-semibold text-foreground">Simulated document.</span> {SIMULATED_FEATURE_NOTICE}{' '}
              This receipt is a demonstration artefact stored in browser-local demo data — it is not a legal
              entitlement document.
            </span>
          </p>
          <p className="mt-3 font-mono text-[10px] text-muted-foreground">
            {receipt.receiptCode} · {receipt.distributionCode} · {receipt.entitlementKey}
          </p>
        </footer>
      </article>
    </div>
  )
}

function ReceiptBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-background/40 px-4 py-3.5">
      <h2 className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {title}
      </h2>
      <div className="mt-2.5">{children}</div>
    </section>
  )
}

function ReceiptRow({
  label,
  value,
  mono,
  strong,
}: {
  label: string
  value: React.ReactNode
  mono?: boolean
  strong?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'min-w-0 text-right break-words text-foreground',
          mono && 'font-mono text-[11px]',
          strong && 'font-medium',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
