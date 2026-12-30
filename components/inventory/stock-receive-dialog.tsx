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
import { formatDate, formatNumber } from '@/lib/utils/format'

interface StockReceiveDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InventoryItemRow | null
  onDone?: () => void | Promise<void>
}

function parseNumberInput(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value)
}

export function StockReceiveDialog({ open, onOpenChange, item, onDone }: StockReceiveDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const [quantity, setQuantity] = useState('')
  const [reference, setReference] = useState('')
  const [reason, setReason] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setQuantity('')
    setReference('')
    setReason('')
    setExpiryDate('')
    setError(null)
    setSubmitting(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.item.id])

  if (!item) return null
  const unitLabel = INVENTORY_UNIT_LABELS[item.item.unit]
  const parsedQuantity = parseNumberInput(quantity)
  const quantityValid = Number.isInteger(parsedQuantity) && parsedQuantity > 0
  const projectedAvailable = quantityValid ? item.availableQuantity + parsedQuantity : null

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !item) return
    if (!quantityValid) {
      setError('Enter a whole-number quantity greater than zero.')
      return
    }
    if (reason.trim().length < 3) {
      setError('Enter a reason of at least 3 characters (for example, the supplier challan or donation).')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const result = await inventoryService.receiveStock(actor, item.item.id, {
        quantity: parsedQuantity,
        reference: reference.trim() || undefined,
        reason: reason.trim(),
        expiryDate: expiryDate ? expiryDate : undefined,
      })
      toast.success('Stock received', {
        description: `${formatNumber(result.transaction.quantity)} ${unitLabel} added to ${result.item.name} · ${result.transaction.code} · available ${formatNumber(result.transaction.previousQuantity)} → ${formatNumber(result.transaction.newQuantity)}.`,
      })
      await refreshIntake()
      await onDone?.()
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error('Could not receive stock', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title="Receive stock"
      description={`${item.item.name} (${item.item.sku}) at ${item.item.warehouse}`}
      onSubmit={handleSubmit}
      submitLabel="Receive stock"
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
              {formatNumber(item.item.quantityReserved)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">Available</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {formatNumber(item.availableQuantity)}
            </dd>
          </div>
        </dl>

        <div className="space-y-1.5">
          <Label htmlFor="receive-quantity">Quantity received ({unitLabel})</Label>
          <Input
            id="receive-quantity"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="0"
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
          {projectedAvailable !== null && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Available stock after receiving:{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(projectedAvailable)} {unitLabel}
              </span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="receive-reference">Reference</Label>
          <Input
            id="receive-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="e.g. GRN-2026-0142 or donation letter no."
            maxLength={60}
            disabled={submitting}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Optional — a GRN reference is generated automatically when left blank.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="receive-expiry">New expiry date (optional)</Label>
          <Input
            id="receive-expiry"
            type="date"
            value={expiryDate}
            onChange={(event) => setExpiryDate(event.target.value)}
            disabled={submitting}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Current expiry:{' '}
            {item.item.expiryDate ? formatDate(item.item.expiryDate) : 'no expiry date'}. Enter a date
            only if this consignment replaces the recorded batch expiry.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="receive-reason">Reason</Label>
          <Input
            id="receive-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Quarterly replenishment from central procurement"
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
