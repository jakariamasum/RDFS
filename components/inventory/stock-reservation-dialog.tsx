'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import { getErrorMessage, inventoryService } from '@/lib/services'
import type { InventoryItemRow } from '@/lib/types'
import { formatNumber } from '@/lib/utils/format'

export type ReservationMode = 'RESERVE' | 'RELEASE'

interface StockReservationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InventoryItemRow | null
  mode: ReservationMode
  onDone?: () => void | Promise<void>
}

function parseNumberInput(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value)
}

export function StockReservationDialog({
  open,
  onOpenChange,
  item,
  mode,
  onDone,
}: StockReservationDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const [quantity, setQuantity] = useState('')
  const [reference, setReference] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setQuantity('')
    setReference('')
    setReason('')
    setError(null)
    setSubmitting(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.item.id, mode])

  if (!item) return null
  const unitLabel = INVENTORY_UNIT_LABELS[item.item.unit]
  const reserved = item.item.quantityReserved
  const available = item.availableQuantity
  const usable =
    item.stockState === 'EXPIRED' || item.stockState === 'INACTIVE' ? 0 : available
  const maxQuantity = mode === 'RESERVE' ? usable : reserved
  const isReserve = mode === 'RESERVE'
  const parsedQuantity = parseNumberInput(quantity)
  const quantityValid = Number.isInteger(parsedQuantity) && parsedQuantity > 0

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !item) return
    if (isReserve && usable <= 0) {
      setError('This item has no usable available stock to reserve.')
      return
    }
    if (!isReserve && reserved <= 0) {
      setError('This item has no reserved stock to release.')
      return
    }
    if (!quantityValid) {
      setError('Enter a whole-number quantity greater than zero.')
      return
    }
    if (parsedQuantity > maxQuantity) {
      setError(
        isReserve
          ? `Only ${formatNumber(maxQuantity)} ${unitLabel} of ${item.item.name} is usable and available to reserve.`
          : `Only ${formatNumber(maxQuantity)} ${unitLabel} of ${item.item.name} is currently reserved.`,
      )
      return
    }
    if (reason.trim().length < 3) {
      setError('Enter a reason of at least 3 characters.')
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      const payload = {
        quantity: parsedQuantity,
        reference: reference.trim() || undefined,
        reason: reason.trim(),
      }
      const result = isReserve
        ? await inventoryService.reserveStock(actor, item.item.id, payload)
        : await inventoryService.releaseStock(actor, item.item.id, payload)
      toast.success(isReserve ? 'Stock reserved' : 'Reservation released', {
        description: `${result.transaction.code} · available stock ${formatNumber(result.transaction.previousQuantity)} → ${formatNumber(result.transaction.newQuantity)} ${unitLabel}.`,
      })
      await refreshIntake()
      await onDone?.()
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error(isReserve ? 'Could not reserve stock' : 'Could not release the reservation', {
        description: message,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title={isReserve ? 'Reserve stock' : 'Release reserved stock'}
      description={`${item.item.name} (${item.item.sku}) at ${item.item.warehouse}`}
      onSubmit={handleSubmit}
      submitLabel={isReserve ? 'Reserve stock' : 'Release reservation'}
      submittingLabel="Recording…"
      submitting={submitting}
      size="md"
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-center">
          <div>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">On hand</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {formatNumber(item.item.quantityOnHand)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">Reserved</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {formatNumber(reserved)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">Available</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {formatNumber(available)}
            </dd>
          </div>
        </dl>

        {isReserve && item.stockState === 'EXPIRED' && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs leading-relaxed text-destructive">
            This batch is expired, so its quantity cannot be reserved. Record a stock adjustment to
            write off the expired stock first.
          </p>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="reservation-quantity">
            {isReserve ? `Quantity to reserve (${unitLabel})` : `Quantity to release (${unitLabel})`}
          </Label>
          <Input
            id="reservation-quantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={maxQuantity}
            step={1}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="0"
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
          {quantityValid && parsedQuantity <= maxQuantity && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              After this operation:{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(isReserve ? reserved + parsedQuantity : reserved - parsedQuantity)}{' '}
                {unitLabel} reserved
              </span>{' '}
              ·{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(isReserve ? available - parsedQuantity : available + parsedQuantity)}{' '}
                {unitLabel} available
              </span>
              .
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reservation-reference">Reference</Label>
          <Input
            id="reservation-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder={isReserve ? 'e.g. campaign dispatch plan no.' : 'e.g. release note no.'}
            maxLength={60}
            disabled={submitting}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Optional — a reference is generated automatically when left blank.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reservation-reason">Reason</Label>
          <Input
            id="reservation-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={
              isReserve
                ? 'e.g. Reserved for the Emergency Food Package distribution'
                : 'e.g. Campaign schedule changed — stock released back to available'
            }
            maxLength={240}
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  )
}
