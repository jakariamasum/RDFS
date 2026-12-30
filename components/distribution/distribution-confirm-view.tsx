'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { ErrorState } from '@/components/shared/error-state'
import { FormSelect } from '@/components/shared/form-select'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import { PageHeader } from '@/components/shared/page-header'
import { SectionPanel } from '@/components/shared/section-panel'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { DistributionSubnav } from '@/components/distribution/distribution-subnav'
import { DistributionReasonDialog } from '@/components/distribution/distribution-reason-dialog'
import {
  ConfirmationMethodLabel,
  DistributionStatusBadge,
  EntitlementStatusBadge,
  SimulatedFeatureNotice,
  SimulatedTag,
} from '@/components/distribution/distribution-status'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { useServiceQuery } from '@/hooks/use-service-query'
import {
  CONFIRMATION_METHOD_META,
  DISTRIBUTION_NOTES_MAX_LENGTH,
  SIMULATED_FEATURE_NOTICE,
} from '@/lib/constants/distributions'
import { INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import { distributionService, getErrorMessage } from '@/lib/services'
import {
  DISTRIBUTION_CONFIRMATION_METHODS,
  type DistributionConfirmationMethod,
  type DistributionDetailData,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatBdt, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'

export function DistributionConfirmView({ distributionId }: { distributionId: string }) {
  const router = useRouter()
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()

  const { data, error, isLoading, mutate } = useServiceQuery<DistributionDetailData>(
    actor ? ['distribution-detail', actor.id, distributionId] : null,
    () => distributionService.getDetail(actor!, distributionId),
  )

  const [busy, setBusy] = useState<'confirm' | 'complete' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [receivedByName, setReceivedByName] = useState('')
  const [method, setMethod] = useState<DistributionConfirmationMethod | null>(null)
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState<string | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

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

  const { distribution, campaign, beneficiary, officer, package: pkg, entitlement, receipt, actions } = data
  const effectiveMethod = method ?? distribution.confirmationMethod
  const methodMeta = CONFIRMATION_METHOD_META[effectiveMethod]
  const effectiveNotes = notes ?? distribution.notes

  async function handleConfirmPending() {
    if (!actor) return
    setBusy('confirm')
    setActionError(null)
    try {
      const updated = await distributionService.confirmDistribution(actor, distributionId)
      toast.success('Distribution confirmed and stock reserved', {
        description: `${updated.code} · ${updated.packageName} · receipt ${updated.receiptCode}`,
      })
      await refreshIntake()
      await mutate()
    } catch (failure) {
      const message = getErrorMessage(failure)
      setActionError(message)
      toast.error('Could not confirm the distribution', { description: message })
    } finally {
      setBusy(null)
    }
  }

  async function handleComplete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return
    if (effectiveMethod !== 'MANUAL' && reference.trim().length === 0 && methodMeta.simulated) {
      // A simulated verification reference is generated automatically; nothing to block on.
    }
    setBusy('complete')
    setActionError(null)
    try {
      const updated = await distributionService.completeDistribution(actor, distributionId, {
        confirmationMethod: effectiveMethod,
        confirmationReference: reference.trim() || null,
        receivedByName: receivedByName.trim(),
        notes: effectiveNotes.trim(),
      })
      toast.success('Handover completed and receipt issued', {
        description: `${updated.code} · receipt ${updated.receiptCode} for ${beneficiary?.fullName ?? 'household'}`,
      })
      await refreshIntake()
      router.push(`/distribution/${distributionId}/receipt`)
    } catch (failure) {
      const message = getErrorMessage(failure)
      setActionError(message)
      toast.error('Could not complete the handover', { description: message })
    } finally {
      setBusy(null)
    }
  }

  async function handleCancel(reason: string) {
    if (!actor) return
    setBusy(null)
    setCancelError(null)
    try {
      await distributionService.cancelDistribution(actor, distributionId, reason)
      toast.success('Distribution cancelled', {
        description: 'The entitlement is available again and any reserved stock was released.',
      })
      await refreshIntake()
      await mutate()
      setCancelOpen(false)
    } catch (failure) {
      setCancelError(getErrorMessage(failure))
    }
  }

  return (
    <div className="space-y-6">
      <DistributionSubnav />

      <PageHeader
        icon={ClipboardCheck}
        title={distribution.status === 'PENDING' ? 'Confirm distribution' : 'Distribution confirmation'}
        description={
          distribution.status === 'PENDING'
            ? 'Confirm the allocation to reserve stock from inventory, hold the household entitlement and issue the receipt.'
            : distribution.status === 'CONFIRMED'
              ? 'Record the handover at the distribution point. Completing the handover deducts the reserved stock and finalises the receipt.'
              : 'This distribution is no longer awaiting confirmation.'
        }
        meta={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">{distribution.code}</span>
            <DistributionStatusBadge status={distribution.status} />
          </span>
        }
        actions={
          <Link
            href={`/distribution/${distributionId}`}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            <ArrowLeft aria-hidden="true" />
            Distribution details
          </Link>
        }
      />

      {(distribution.status === 'COMPLETED' ||
        distribution.status === 'CANCELLED' ||
        distribution.status === 'REQUIRES_REVIEW') && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm',
            distribution.status === 'COMPLETED'
              ? 'border-success/30 bg-success/10 text-foreground'
              : distribution.status === 'CANCELLED'
                ? 'border-destructive/30 bg-destructive/10 text-foreground'
                : 'border-warning/40 bg-warning/10 text-foreground',
          )}
        >
          <span className="flex items-start gap-2.5">
            {distribution.status === 'COMPLETED' ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning-foreground dark:text-warning" aria-hidden="true" />
            )}
            <span>
              <span className="font-semibold">
                {distribution.status === 'COMPLETED'
                  ? 'Handover completed.'
                  : distribution.status === 'CANCELLED'
                    ? 'Distribution cancelled.'
                    : 'Awaiting administrator review.'}
              </span>{' '}
              {distribution.status === 'COMPLETED'
                ? `Receipt ${distribution.receiptCode} was issued${distribution.completedAt ? ` on ${formatDate(distribution.completedAt)}` : ''}.`
                : distribution.reason ?? 'See the distribution record for details.'}
            </span>
          </span>
          <Link
            href={
              distribution.status === 'COMPLETED'
                ? `/distribution/${distributionId}/receipt`
                : `/distribution/${distributionId}`
            }
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <FileText aria-hidden="true" />
            {distribution.status === 'COMPLETED' ? 'View receipt' : 'Open distribution'}
          </Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SectionPanel
            title="Allocation"
            description="The relief package, household and campaign recorded on this distribution."
          >
            <dl className="grid gap-x-4 gap-y-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Household</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {beneficiary?.fullName ?? 'Unknown household'}
                  <span className="ml-1.5 font-mono text-[11px] font-normal text-muted-foreground">
                    {beneficiary?.code ?? '—'}
                  </span>
                </dd>
                <dd className="mt-0.5 text-muted-foreground">
                  {beneficiary ? `${beneficiary.householdSize} members · ${beneficiary.phone}` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Campaign</dt>
                <dd className="mt-0.5 font-medium text-foreground">{campaign?.title ?? 'Unknown campaign'}</dd>
                <dd className="mt-0.5 font-mono text-[11px] text-muted-foreground">{campaign?.code ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Relief package</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {distribution.packageName} × {distribution.packageCount}
                </dd>
                <dd className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  {distribution.packageCode}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Field officer</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {officer?.name ?? distribution.officerName}
                </dd>
                <dd className="mt-0.5 text-muted-foreground">{officer?.designation ?? 'Field officer'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Distribution point</dt>
                <dd className="mt-0.5 font-medium text-foreground">{distribution.locationLabel}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Handover date</dt>
                <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                  {formatDate(distribution.distributionDate)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Entitlement</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] text-foreground">
                    {entitlement?.code ?? distribution.entitlementKey}
                  </span>
                  <EntitlementStatusBadge status={entitlement?.status ?? (distribution.status === 'COMPLETED' ? 'CONSUMED' : 'RESERVED')} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Receipt</dt>
                <dd className="mt-0.5 font-mono text-[11px] text-foreground">{distribution.receiptCode}</dd>
              </div>
            </dl>
          </SectionPanel>

          <SectionPanel
            title="Distribution items"
            description={`${distribution.items.length} item line${distribution.items.length === 1 ? '' : 's'} · ${formatNumber(distribution.totalQuantity)} units · estimated ${formatBdt(distribution.estimatedValueBdt)}`}
            bodyClassName="px-0 pb-0 pt-2"
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[180px] pl-5">Item</TableHead>
                    <TableHead className="text-right">Per package</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="text-right">Unit cost</TableHead>
                    <TableHead className="min-w-[100px] pr-5 text-right">Line value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {distribution.items.map((line) => (
                    <TableRow key={line.inventoryItemId}>
                      <TableCell className="pl-5 whitespace-normal">
                        <p className="text-sm text-foreground">{line.name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                          {line.sku} · {line.warehouse}
                        </p>
                      </TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground tabular-nums">
                        {formatNumber(line.quantityPerPackage)} {INVENTORY_UNIT_LABELS[line.unit]}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground tabular-nums">
                        {formatNumber(line.quantity)} {INVENTORY_UNIT_LABELS[line.unit]}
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
        </div>

        <div className="space-y-4">
          {distribution.status === 'PENDING' && (
            <SectionPanel
              title="Confirm the allocation"
              description="Confirming reserves the package from usable stock, holds the entitlement, generates the receipt and writes an audit entry in one transaction."
              bodyClassName="space-y-4"
            >
              <ol className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground">1.</span>
                  Re-check campaign, household and eligibility status.
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground">2.</span>
                  Reserve every item line ({formatNumber(distribution.totalQuantity)} units) from inventory.
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-foreground">3.</span>
                  Hold the household entitlement and issue receipt{' '}
                  <span className="font-mono">{distribution.receiptCode}</span>.
                </li>
              </ol>
              {actionError && (
                <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive">
                  {actionError}
                </p>
              )}
              <Button
                type="button"
                onClick={handleConfirmPending}
                disabled={busy !== null || !actions.canConfirm}
                className="w-full"
              >
                {busy === 'confirm' ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Confirming…
                  </>
                ) : (
                  <>
                    <ShieldCheck aria-hidden="true" />
                    Confirm distribution & reserve stock
                  </>
                )}
              </Button>
              {!actions.canConfirm && (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  You do not have permission to confirm this distribution.
                </p>
              )}
            </SectionPanel>
          )}

          {distribution.status === 'CONFIRMED' && (
            <SectionPanel
              title="Handover confirmation"
              description={`Reserved stock: ${distribution.items.length} item line${distribution.items.length === 1 ? '' : 's'} worth ${formatBdt(distribution.estimatedValueBdt)}.`}
              bodyClassName="space-y-0"
            >
              <form onSubmit={handleComplete} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="received-by">Received by (optional)</Label>
                  <Input
                    id="received-by"
                    value={receivedByName}
                    onChange={(event) => setReceivedByName(event.target.value)}
                    placeholder={beneficiary?.fullName ?? 'Household representative'}
                    maxLength={80}
                    disabled={busy !== null}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="handover-method">Confirmation method</Label>
                  <FormSelect
                    id="handover-method"
                    value={effectiveMethod}
                    onValueChange={(value) => setMethod(value as DistributionConfirmationMethod)}
                    options={DISTRIBUTION_CONFIRMATION_METHODS.map((entry) => ({
                      value: entry,
                      label: CONFIRMATION_METHOD_META[entry].label,
                    }))}
                    disabled={busy !== null}
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">{methodMeta.description}</p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="confirmation-reference">Confirmation reference (optional)</Label>
                    {methodMeta.simulated && <SimulatedTag />}
                  </div>
                  <Input
                    id="confirmation-reference"
                    value={reference}
                    onChange={(event) => setReference(event.target.value)}
                    placeholder={
                      methodMeta.simulated
                        ? 'Generated automatically when left blank'
                        : 'e.g. thumb impression witnessed by ward member'
                    }
                    maxLength={60}
                    disabled={busy !== null}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="handover-notes">Handover notes</Label>
                  <Textarea
                    id="handover-notes"
                    value={effectiveNotes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={3}
                    maxLength={DISTRIBUTION_NOTES_MAX_LENGTH}
                    disabled={busy !== null}
                  />
                </div>

                {methodMeta.simulated && <SimulatedFeatureNotice />}

                {actionError && (
                  <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive">
                    {actionError}
                  </p>
                )}

                <Button type="submit" disabled={busy !== null || !actions.canComplete} className="w-full">
                  {busy === 'complete' ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Completing…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 aria-hidden="true" />
                      Complete handover & issue receipt
                    </>
                  )}
                </Button>
                {!actions.canComplete && (
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    You do not have permission to complete this handover.
                  </p>
                )}
              </form>
            </SectionPanel>
          )}

          <SectionPanel title="Recorded confirmation" description="What was agreed when the distribution was confirmed." bodyClassName="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Method</span>
              <span className="text-right font-medium text-foreground">
                <ConfirmationMethodLabel method={distribution.confirmationMethod} />
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Scheduled</span>
              <span className="text-right font-medium text-foreground tabular-nums">
                {formatDateTime(distribution.distributionDate)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Receipt</span>
              <span className="text-right font-mono text-[11px] text-foreground">
                {receipt.receiptCode}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Package</span>
              <span className="text-right font-medium text-foreground">{pkg?.code ?? distribution.packageCode}</span>
            </div>
            <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              {SIMULATED_FEATURE_NOTICE}
            </p>
          </SectionPanel>

          {actions.canCancel && (
            <SectionPanel title="Cancel this distribution" description="Cancelling releases any reserved stock and frees the household entitlement. A reason is required.">
              <Button
                type="button"
                variant="outline"
                className="w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  setCancelError(null)
                  setCancelOpen(true)
                }}
                disabled={busy !== null}
              >
                Cancel distribution…
              </Button>
            </SectionPanel>
          )}
        </div>
      </div>

      <DistributionReasonDialog
        open={cancelOpen}
        onOpenChange={(open) => {
          if (!open) setCancelError(null)
          setCancelOpen(open)
        }}
        title={`Cancel ${distribution.code}?`}
        description={
          distribution.status === 'CONFIRMED'
            ? 'Reserved stock will be released back to inventory and the household entitlement will become available again. The cancelled record stays in the history for audit.'
            : 'The record will be marked cancelled with your reason and kept in the history for audit. No stock is reserved by a pending distribution.'
        }
        fieldLabel="Cancellation reason"
        placeholder="e.g. Household could not attend — rescheduling for next week"
        submitLabel="Cancel distribution"
        submittingLabel="Cancelling…"
        destructive
        error={cancelError}
        onSubmit={handleCancel}
      />
    </div>
  )
}
