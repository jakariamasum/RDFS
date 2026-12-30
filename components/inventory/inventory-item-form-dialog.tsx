'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/auth/auth-provider'
import { FormDialog } from '@/components/shared/form-dialog'
import { FormSelect } from '@/components/shared/form-select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useIntakeRefresh } from '@/hooks/use-intake-refresh'
import { INVENTORY_LOCATIONS } from '@/lib/constants/inventory'
import {
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_ITEM_STATUS_META,
  INVENTORY_UNIT_LABELS,
} from '@/lib/constants/labels'
import { getErrorMessage, inventoryService } from '@/lib/services'
import {
  INVENTORY_CATEGORIES,
  INVENTORY_ITEM_STATUSES,
  INVENTORY_UNITS,
  type InventoryCategory,
  type InventoryItem,
  type InventoryItemRow,
  type InventoryItemStatus,
  type InventoryUnit,
} from '@/lib/types'
import { toDateInputValue } from '@/lib/utils/format'

interface InventoryItemFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When present the dialog edits this item; otherwise it creates a new one. */
  row?: InventoryItemRow | null
  onSaved?: (item: InventoryItem) => void | Promise<void>
}

const CATEGORY_OPTIONS = INVENTORY_CATEGORIES.map((value) => ({
  value,
  label: INVENTORY_CATEGORY_LABELS[value],
}))
const UNIT_OPTIONS = INVENTORY_UNITS.map((value) => ({
  value,
  label: INVENTORY_UNIT_LABELS[value],
}))
const STATUS_OPTIONS = INVENTORY_ITEM_STATUSES.map((value) => ({
  value,
  label: INVENTORY_ITEM_STATUS_META[value].label,
}))
const LOCATION_OPTIONS = INVENTORY_LOCATIONS.map((value) => ({ value, label: value }))

function parseNumberInput(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value)
}

export function InventoryItemFormDialog({
  open,
  onOpenChange,
  row,
  onSaved,
}: InventoryItemFormDialogProps) {
  const { actor } = useAuth()
  const refreshIntake = useIntakeRefresh()
  const isEdit = Boolean(row)

  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [category, setCategory] = useState<InventoryCategory>('FOOD')
  const [unit, setUnit] = useState<InventoryUnit>('PIECE')
  const [description, setDescription] = useState('')
  const [initialQuantity, setInitialQuantity] = useState('0')
  const [reorderLevel, setReorderLevel] = useState('50')
  const [warehouse, setWarehouse] = useState('')
  const [unitCostBdt, setUnitCostBdt] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [status, setStatus] = useState<InventoryItemStatus>('ACTIVE')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setError(null)
    setSubmitting(false)
    if (row) {
      setName(row.item.name)
      setSku(row.item.sku)
      setCategory(row.item.category)
      setUnit(row.item.unit)
      setDescription(row.item.description)
      setInitialQuantity('0')
      setReorderLevel(String(row.item.reorderLevel))
      setWarehouse(row.item.warehouse)
      setUnitCostBdt(String(row.item.unitCostBdt))
      setExpiryDate(toDateInputValue(row.item.expiryDate))
      setStatus(row.item.status)
    } else {
      setName('')
      setSku('')
      setCategory('FOOD')
      setUnit('PIECE')
      setDescription('')
      setInitialQuantity('0')
      setReorderLevel('50')
      setWarehouse('')
      setUnitCostBdt('')
      setExpiryDate('')
      setStatus('ACTIVE')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, row?.item.id])

  const hasStockOnHand = Boolean(row && row.item.quantityOnHand > 0)
  const hasReserved = Boolean(row && row.item.quantityReserved > 0)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actor) return

    const trimmedName = name.trim()
    if (trimmedName.length < 2) {
      setError('Enter an item name of at least 2 characters.')
      return
    }
    if (!warehouse) {
      setError('Select the storage location for this item.')
      return
    }
    const parsedUnitCost = parseNumberInput(unitCostBdt)
    if (!Number.isFinite(parsedUnitCost) || parsedUnitCost <= 0) {
      setError('Enter a unit cost greater than zero.')
      return
    }
    const parsedReorder = parseNumberInput(reorderLevel)
    if (!Number.isInteger(parsedReorder) || parsedReorder < 0) {
      setError('Minimum stock must be a whole number of zero or more.')
      return
    }
    const parsedInitial = parseNumberInput(initialQuantity)
    if (!isEdit && (!Number.isInteger(parsedInitial) || parsedInitial < 0)) {
      setError('Opening quantity must be a whole number of zero or more.')
      return
    }

    setError(null)
    setSubmitting(true)
    try {
      if (isEdit && row) {
        const updated = await inventoryService.updateItem(actor, row.item.id, {
          name: trimmedName,
          category,
          description: description.trim(),
          unit,
          reorderLevel: parsedReorder,
          warehouse,
          unitCostBdt: parsedUnitCost,
          expiryDate: expiryDate || null,
          status,
        })
        toast.success('Inventory item updated', {
          description: `${updated.name} (${updated.sku}) saved.`,
        })
        await refreshIntake()
        await onSaved?.(updated)
      } else {
        const result = await inventoryService.createItem(actor, {
          sku: sku.trim() || undefined,
          name: trimmedName,
          category,
          description: description.trim(),
          unit,
          initialQuantity: parsedInitial,
          reorderLevel: parsedReorder,
          warehouse,
          unitCostBdt: parsedUnitCost,
          expiryDate: expiryDate || null,
          status,
        })
        toast.success('Inventory item created', {
          description:
            result.transaction === null
              ? `${result.item.name} added with item code ${result.item.sku} and no opening stock.`
              : `${result.item.name} (${result.item.sku}) added · opening stock ${result.item.quantityOnHand} ${INVENTORY_UNIT_LABELS[result.item.unit]} recorded.`,
        })
        await refreshIntake()
        await onSaved?.(result.item)
      }
      onOpenChange(false)
    } catch (submitError) {
      const message = getErrorMessage(submitError)
      setError(message)
      toast.error(isEdit ? 'Could not update the item' : 'Could not create the item', {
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
      title={isEdit ? 'Edit inventory item' : 'Add inventory item'}
      description={
        isEdit
          ? `Update the catalogue details for ${row?.item.name}. Stock levels change only through stock transactions.`
          : 'Register a new relief item. Opening stock is recorded as a STOCK_RECEIVED transaction.'
      }
      onSubmit={handleSubmit}
      submitLabel={isEdit ? 'Save changes' : 'Add item'}
      submittingLabel="Saving…"
      submitting={submitting}
      size="lg"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="item-name">Item name</Label>
          <Input
            id="item-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Rice (Miniket)"
            maxLength={80}
            disabled={submitting}
            aria-invalid={Boolean(error) || undefined}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="item-sku">Item code</Label>
          <Input
            id="item-sku"
            value={sku}
            onChange={(event) => setSku(event.target.value.toUpperCase())}
            placeholder="Auto-generated (e.g. FD-RICE-50)"
            maxLength={24}
            disabled={submitting || isEdit}
            className="font-mono"
            aria-describedby="item-sku-hint"
          />
          <p id="item-sku-hint" className="text-xs leading-relaxed text-muted-foreground">
            {isEdit
              ? 'Item codes are permanent and used across the stock ledger.'
              : 'Leave blank to auto-generate a unique code from the category and name.'}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="item-category">Category</Label>
          <FormSelect
            id="item-category"
            value={category}
            onValueChange={(value) => setCategory(value as InventoryCategory)}
            options={CATEGORY_OPTIONS}
            disabled={submitting}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="item-unit">Unit of measure</Label>
          <FormSelect
            id="item-unit"
            value={unit}
            onValueChange={(value) => setUnit(value as InventoryUnit)}
            options={UNIT_OPTIONS}
            disabled={submitting}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="item-status">Item status</Label>
          <FormSelect
            id="item-status"
            value={status}
            onValueChange={(value) => setStatus(value as InventoryItemStatus)}
            options={STATUS_OPTIONS}
            disabled={submitting}
          />
          {hasReserved && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {row?.item.quantityReserved} {INVENTORY_UNIT_LABELS[row!.item.unit]} is reserved —
              release it before disabling this item.
            </p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="item-description">Description</Label>
          <Textarea
            id="item-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this item used for and how is it packed?"
            rows={3}
            maxLength={300}
            disabled={submitting}
          />
        </div>

        {!isEdit && (
          <div className="space-y-1.5">
            <Label htmlFor="item-initial">Opening quantity</Label>
            <Input
              id="item-initial"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={initialQuantity}
              onChange={(event) => setInitialQuantity(event.target.value)}
              disabled={submitting}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Recorded in the stock ledger as STOCK_RECEIVED. Use 0 to add the item without stock.
            </p>
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="item-reorder">Minimum stock</Label>
          <Input
            id="item-reorder"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={reorderLevel}
            onChange={(event) => setReorderLevel(event.target.value)}
            disabled={submitting}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Low-stock alerts trigger when available stock reaches this level.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="item-cost">Unit cost (BDT)</Label>
          <Input
            id="item-cost"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={unitCostBdt}
            onChange={(event) => setUnitCostBdt(event.target.value)}
            placeholder="0.00"
            disabled={submitting}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="item-expiry">Expiry date</Label>
          <Input
            id="item-expiry"
            type="date"
            value={expiryDate}
            onChange={(event) => setExpiryDate(event.target.value)}
            disabled={submitting}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Leave blank for non-perishable items.
          </p>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="item-warehouse">Storage location</Label>
          <FormSelect
            id="item-warehouse"
            value={warehouse}
            onValueChange={setWarehouse}
            options={LOCATION_OPTIONS}
            placeholder="Select a warehouse or depot"
            disabled={submitting || hasStockOnHand}
            invalid={Boolean(error) && !warehouse}
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {hasStockOnHand
              ? 'This lot holds stock, so its location is locked. Use "Transfer stock" on the item page to move quantity to another location.'
              : 'Where this stock is physically stored.'}
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </FormDialog>
  )
}
