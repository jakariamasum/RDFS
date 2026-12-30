'use client'

import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { INVENTORY_LOCATIONS } from '@/lib/constants/inventory'
import { INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import { getErrorMessage, inventoryService } from '@/lib/services'
import type { InventoryItemRow } from '@/lib/types'
import { formatNumber } from '@/lib/utils/format'

interface StockTransferDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InventoryItemRow | null
  onDone?: () => void | Promise<void>
}

function parseNumberInput(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value)
}

export function StockTransferDialog({ open, onOpenChange, item, onDone }: StockTransferDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const [destination, setDestination] = useState('')
  const [quantity, setQuantity] = useState('')
  const [reference, setReference] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setDestination('')
    setQuantity('')
    setReference('')
    setReason('')
    setError(null)
    setSubmitting(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.item.id])

  const destinationOptions = useMemo(
    () =>
      INVENTORY_LOCATIONS.filter((location) => location !== item?.item.warehouse).map((value) => ({
        value,
        label: value,
      })),
    [item?.item.warehouse],
  )

  if (!item) return null
  const unitLabel = INVENTORY_UNIT_LABELS[item.item.unit]
  const available = item.availableQuantity
  const parsedQuantity = parseNumberInput(quantity)
  const quantityValid = Number.isInteger(parsedQuantity) && parsedQuantity > 0

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !item) return
    if (!destination) {
      setError('Select the destination warehouse or depot.')
      return
    }
    if (!quantityValid) {
      setError('Enter a whole-number quantity greater than zero.')
      return
    }
    if (parsedQuantity > available) {
      setError(
        `Insufficient available stock. Only ${formatNumber(available)} ${unitLabel} of ${item.item.name} can be transferred from ${item.item.warehouse} — reserved stock cannot be moved.`,
      )
      return
    }
    if (reason.trim().length < 3) {
      setError('Enter a reason of at least 3 characters for this transfer.')
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      const result = await inventoryService.transferStock(actor, item.item.id, {
        destinationLocation: destination,
        quantity: parsedQuantity,
        reference: reference.trim() || undefined,
        reason: reason.trim(),
      })
      toast.success('Stock transfer recorded', {
        description: `${formatNumber(parsedQuantity)} ${unitLabel} moved from ${result.source.warehouse} to ${result.destination.warehouse} · ${result.transactions[0].reference}`,
      })
      await refreshIntake()
      await onDone?.()
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error('Could not record the transfer', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title="Transfer stock between locations"
      description={`${item.item.name} (${item.item.sku}) · currently at ${item.item.warehouse}`}
      onSubmit={handleSubmit}
      submitLabel="Record transfer"
      submittingLabel="Recording…"
      submitting={submitting}
      size="md"
    >
      <div className="space-y-4">
        <p className="rounded-lg border border-border bg-muted/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
          Available to transfer from {item.item.warehouse}:{' '}
          <span className="font-semibold text-foreground tabular-nums">
            {formatNumber(available)} {unitLabel}
          </span>{' '}
          ({formatNumber(item.item.quantityReserved)} {unitLabel} reserved). A paired
          STOCK_TRANSFER entry is written to both locations under one reference.
        </p>

        <div className="space-y-1.5">
          <Label htmlFor="transfer-destination">Destination location</Label>
          <FormSelect
            id="transfer-destination"
            value={destination}
            onValueChange={setDestination}
            options={destinationOptions}
            placeholder="Select a warehouse or depot"
            disabled={submitting}
            invalid={Boolean(error) && !destination}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="transfer-quantity">Quantity to transfer ({unitLabel})</Label>
          <Input
            id="transfer-quantity"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            max={available}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="0"
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
          {quantityValid && destination && parsedQuantity <= available && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {formatNumber(parsedQuantity)} {unitLabel} will leave {item.item.warehouse} and appear at{' '}
              {destination}. Remaining available stock at {item.item.warehouse}:{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(available - parsedQuantity)} {unitLabel}
              </span>
              .
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="transfer-reference">Reference</Label>
          <Input
            id="transfer-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="e.g. TRF-2026-0003 or transport challan no."
            maxLength={60}
            disabled={submitting}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Optional — a shared transfer reference is generated automatically when left blank.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="transfer-reason">Reason</Label>
          <Input
            id="transfer-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Pre-positioning stock at Ukhia ahead of the monsoon"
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
