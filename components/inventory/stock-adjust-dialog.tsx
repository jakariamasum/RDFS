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
import type { InventoryItemRow, StockAdjustmentInput } from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/utils/format'

interface StockAdjustDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InventoryItemRow | null
  onDone?: () => void | Promise<void>
}

type AdjustMode = StockAdjustmentInput['mode']

const MODES: Array<{ value: AdjustMode; label: string; hint: string }> = [
  { value: 'INCREASE', label: 'Increase', hint: 'Adds the quantity to stock on hand.' },
  { value: 'DECREASE', label: 'Decrease', hint: 'Removes quantity from available stock.' },
  { value: 'SET', label: 'Set count', hint: 'Overwrites stock on hand with a physical count.' },
]

function parseNumberInput(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value)
}

export function StockAdjustDialog({ open, onOpenChange, item, onDone }: StockAdjustDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const [mode, setMode] = useState<AdjustMode>('INCREASE')
  const [quantity, setQuantity] = useState('')
  const [reference, setReference] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setMode('INCREASE')
    setQuantity('')
    setReference('')
    setReason('')
    setError(null)
    setSubmitting(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.item.id])

  if (!item) return null
  const unitLabel = INVENTORY_UNIT_LABELS[item.item.unit]
  const onHand = item.item.quantityOnHand
  const reserved = item.item.quantityReserved
  const available = item.availableQuantity
  const parsedQuantity = parseNumberInput(quantity)
  const quantityValid =
    Number.isInteger(parsedQuantity) && (mode === 'SET' ? parsedQuantity >= 0 : parsedQuantity > 0)

  let preview: { onHand: number; available: number } | null = null
  if (quantityValid) {
    if (mode === 'INCREASE') {
      preview = { onHand: onHand + parsedQuantity, available: available + parsedQuantity }
    } else if (mode === 'DECREASE') {
      preview = {
        onHand: Math.max(0, onHand - parsedQuantity),
        available: Math.max(0, available - parsedQuantity),
      }
    } else {
      preview = { onHand: parsedQuantity, available: parsedQuantity - reserved }
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor || !item) return
    if (!quantityValid || Number.isNaN(parsedQuantity)) {
      setError(
        mode === 'SET'
          ? 'Enter the new stock on hand as a whole number of zero or more.'
          : 'Enter a whole-number quantity greater than zero.',
      )
      return
    }
    if (mode === 'DECREASE' && parsedQuantity > available) {
      setError(
        `Insufficient available stock. Only ${formatNumber(available)} ${unitLabel} can be reduced — reserved stock cannot be adjusted.`,
      )
      return
    }
    if (mode === 'SET' && parsedQuantity < reserved) {
      setError(
        `Stock on hand cannot be set below the reserved quantity (${formatNumber(reserved)} ${unitLabel}). Release the reservation first.`,
      )
      return
    }
    if (mode === 'SET' && parsedQuantity === onHand) {
      setError('The new quantity matches the current stock on hand — no adjustment is needed.')
      return
    }
    if (reason.trim().length < 3) {
      setError('Enter a reason of at least 3 characters for this adjustment.')
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      const result = await inventoryService.adjustStock(actor, item.item.id, {
        mode,
        quantity: parsedQuantity,
        reference: reference.trim() || undefined,
        reason: reason.trim(),
      })
      toast.success('Stock adjustment recorded', {
        description: `${result.transaction.code} · available stock ${formatNumber(result.transaction.previousQuantity)} → ${formatNumber(result.transaction.newQuantity)} ${unitLabel}.`,
      })
      await refreshIntake()
      await onDone?.()
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error('Could not record the adjustment', { description: message })
    } finally {
      setSubmitting(false)
    }
  }

  const selectedMode = MODES.find((entry) => entry.value === mode)

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !submitting && onOpenChange(next)}
      title="Stock adjustment"
      description={`${item.item.name} (${item.item.sku}) at ${item.item.warehouse}`}
      onSubmit={handleSubmit}
      submitLabel="Record adjustment"
      submittingLabel="Recording…"
      submitting={submitting}
      size="md"
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-center">
          <div>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">On hand</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">{formatNumber(onHand)}</dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">Reserved</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">{formatNumber(reserved)}</dd>
          </div>
          <div>
            <dt className="text-[10px] tracking-wide text-muted-foreground uppercase">Available</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">{formatNumber(available)}</dd>
          </div>
        </dl>

        <div className="space-y-2">
          <Label id="adjust-mode-label">Adjustment type</Label>
          <div
            role="group"
            aria-labelledby="adjust-mode-label"
            className="grid grid-cols-3 gap-1.5 rounded-lg border border-border bg-muted/40 p-1"
          >
            {MODES.map((entry) => (
              <button
                key={entry.value}
                type="button"
                aria-pressed={mode === entry.value}
                onClick={() => {
                  setMode(entry.value)
                  setError(null)
                }}
                disabled={submitting}
                className={cn(
                  'rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  mode === entry.value
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {entry.label}
              </button>
            ))}
          </div>
          {selectedMode && (
            <p className="text-xs leading-relaxed text-muted-foreground">{selectedMode.hint}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adjust-quantity">
            {mode === 'SET' ? `New stock on hand (${unitLabel})` : `Adjustment quantity (${unitLabel})`}
          </Label>
          <Input
            id="adjust-quantity"
            type="number"
            inputMode="numeric"
            min={mode === 'SET' ? 0 : 1}
            step={1}
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder={mode === 'SET' ? String(onHand) : '0'}
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
          {preview && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              After adjustment:{' '}
              <span className="font-medium text-foreground tabular-nums">
                {formatNumber(preview.onHand)} {unitLabel} on hand
              </span>{' '}
              ·{' '}
              <span
                className={cn(
                  'font-medium tabular-nums',
                  preview.available < 0 ? 'text-destructive' : 'text-foreground',
                )}
              >
                {formatNumber(preview.available)} {unitLabel} available
              </span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adjust-reference">Reference</Label>
          <Input
            id="adjust-reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="e.g. ADJ-2026-0007 or inspection note no."
            maxLength={60}
            disabled={submitting}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Optional — an adjustment reference is generated automatically when left blank.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adjust-reason">Reason</Label>
          <Input
            id="adjust-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. Damaged bags written off after warehouse inspection"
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
