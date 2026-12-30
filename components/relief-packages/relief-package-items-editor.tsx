'use client'

import { useMemo } from 'react'
import { CheckCircle2, Plus, Trash2, TriangleAlert } from 'lucide-react'

import { FormSelect } from '@/components/shared/form-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MAX_PACKAGE_LINES, MAX_PACKAGE_LINE_QUANTITY } from '@/lib/constants/inventory'
import { INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import type {
  InventoryItemRow,
  PackageAvailabilityState,
} from '@/lib/types'
import { formatBdt, formatNumber } from '@/lib/utils/format'

export interface PackageLineDraft {
  /** Stable client key for React rendering. */
  key: string
  inventoryItemId: string
  quantity: string
}

export interface PackageDraftSummary {
  itemCount: number
  totalUnits: number
  estimatedValueBdt: number
  buildablePackages: number
  availability: PackageAvailabilityState
  shortages: Array<{
    itemId: string
    name: string
    unit: string
    required: number
    usable: number
    shortfall: number
  }>
}

/** Usable stock excludes expired and disabled stock, matching the service rules. */
export function usableQuantityOf(row: InventoryItemRow): number {
  if (row.stockState === 'EXPIRED' || row.stockState === 'INACTIVE') return 0
  return row.availableQuantity
}

export function draftLineQuantity(value: string): number | null {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > MAX_PACKAGE_LINE_QUANTITY) return null
  return parsed
}

export function summarisePackageDraft(
  lines: PackageLineDraft[],
  itemById: Map<string, InventoryItemRow>,
): PackageDraftSummary {
  let itemCount = 0
  let totalUnits = 0
  let estimatedValueBdt = 0
  const buildableCandidates: number[] = []
  const shortages: PackageDraftSummary['shortages'] = []
  let sufficientLines = 0

  lines.forEach((line) => {
    const row = line.inventoryItemId ? itemById.get(line.inventoryItemId) : undefined
    const quantity = draftLineQuantity(line.quantity)
    if (!row || quantity === null) return
    itemCount += 1
    totalUnits += quantity
    estimatedValueBdt += quantity * row.item.unitCostBdt
    const usable = usableQuantityOf(row)
    const maxBuildable = Math.floor(usable / quantity)
    buildableCandidates.push(maxBuildable)
    if (usable >= quantity) {
      sufficientLines += 1
    } else {
      shortages.push({
        itemId: row.item.id,
        name: row.item.name,
        unit: INVENTORY_UNIT_LABELS[row.item.unit],
        required: quantity,
        usable,
        shortfall: quantity - usable,
      })
    }
  })

  const availability: PackageAvailabilityState =
    itemCount === 0
      ? 'UNAVAILABLE'
      : sufficientLines === itemCount
        ? 'AVAILABLE'
        : sufficientLines > 0
          ? 'PARTIAL'
          : 'UNAVAILABLE'

  return {
    itemCount,
    totalUnits,
    estimatedValueBdt,
    buildablePackages: buildableCandidates.length ? Math.min(...buildableCandidates) : 0,
    availability,
    shortages,
  }
}

export function createEmptyLine(): PackageLineDraft {
  return {
    key: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    inventoryItemId: '',
    quantity: '1',
  }
}

interface ReliefPackageItemsEditorProps {
  items: InventoryItemRow[]
  lines: PackageLineDraft[]
  onChange: (lines: PackageLineDraft[]) => void
  disabled?: boolean
}

export function ReliefPackageItemsEditor({
  items,
  lines,
  onChange,
  disabled = false,
}: ReliefPackageItemsEditorProps) {
  const itemById = useMemo(
    () => new Map(items.map((row) => [row.item.id, row])),
    [items],
  )
  const selectedIds = useMemo(
    () => new Set(lines.map((line) => line.inventoryItemId).filter(Boolean)),
    [lines],
  )
  const allSelected = items.length > 0 && selectedIds.size >= items.length

  function updateLine(key: string, patch: Partial<PackageLineDraft>) {
    onChange(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  function removeLine(key: string) {
    onChange(lines.filter((line) => line.key !== key))
  }

  return (
    <div className="space-y-4">
      {lines.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
          <p className="text-sm font-medium text-foreground">No items in this package yet</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Add inventory items and set how much of each one a household receives in one package.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="hidden gap-3 border-b border-border bg-muted/40 px-4 py-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase sm:grid sm:grid-cols-[minmax(0,1fr)_130px_120px_36px]">
            <span>Inventory item</span>
            <span>Quantity per package</span>
            <span className="text-right">Line value</span>
            <span className="sr-only">Remove</span>
          </div>
          <ul className="divide-y divide-border">
            {lines.map((line) => {
              const row = line.inventoryItemId ? itemById.get(line.inventoryItemId) : undefined
              const options = items
                .filter((entry) => entry.item.id === line.inventoryItemId || !selectedIds.has(entry.item.id))
                .map((entry) => ({
                  value: entry.item.id,
                  label: `${entry.item.name} (${entry.item.sku}) — ${formatNumber(usableQuantityOf(entry))} ${INVENTORY_UNIT_LABELS[entry.item.unit]} usable`,
                }))
              const quantity = draftLineQuantity(line.quantity)
              const usable = row ? usableQuantityOf(row) : 0
              const sufficient = row && quantity !== null ? usable >= quantity : null
              const lineValue = row && quantity !== null ? quantity * row.item.unitCostBdt : 0
              const shortfall =
                row && quantity !== null && usable < quantity ? quantity - usable : 0
              const unitLabel = row ? INVENTORY_UNIT_LABELS[row.item.unit] : ''

              return (
                <li
                  key={line.key}
                  className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_130px_120px_36px] sm:items-start"
                >
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor={`line-item-${line.key}`} className="sm:sr-only">
                      Inventory item
                    </Label>
                    <FormSelect
                      id={`line-item-${line.key}`}
                      value={line.inventoryItemId}
                      onValueChange={(value) => updateLine(line.key, { inventoryItemId: value })}
                      options={options}
                      placeholder={items.length === 0 ? 'No inventory items available' : 'Select an item'}
                      disabled={disabled || items.length === 0}
                      invalid={Boolean(shortfall)}
                      size="default"
                    />
                    {row && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                        <span className="tabular-nums">
                          Usable {formatNumber(usable)} {unitLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {formatBdt(row.item.unitCostBdt)} / {unitLabel}
                        </span>
                        {row.stockState === 'EXPIRED' && (
                          <span className="font-medium text-destructive">Batch expired</span>
                        )}
                        {row.stockState === 'INACTIVE' && (
                          <span className="font-medium text-destructive">Item disabled</span>
                        )}
                      </div>
                    )}
                    {sufficient === false && (
                      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed font-medium text-destructive">
                        <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                        Insufficient stock — short by {formatNumber(shortfall)} {unitLabel} for one
                        package.
                      </p>
                    )}
                    {sufficient === true && (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-success">
                        <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
                        Enough usable stock for one package.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor={`line-qty-${line.key}`} className="sm:sr-only">
                      Quantity per package
                    </Label>
                    <div className="relative">
                      <Input
                        id={`line-qty-${line.key}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_PACKAGE_LINE_QUANTITY}
                        step={1}
                        value={line.quantity}
                        onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                        disabled={disabled}
                        aria-invalid={quantity === null && line.quantity.trim() !== '' ? true : undefined}
                        className="pr-12 tabular-nums"
                        aria-describedby={row ? `line-unit-${line.key}` : undefined}
                      />
                      <span
                        id={`line-unit-${line.key}`}
                        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-muted-foreground"
                      >
                        {unitLabel || 'qty'}
                      </span>
                    </div>
                    {quantity === null && line.quantity.trim() !== '' && (
                      <p className="text-[11px] text-destructive">
                        Enter a whole number from 1 to {formatNumber(MAX_PACKAGE_LINE_QUANTITY)}.
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <span className="text-[11px] text-muted-foreground uppercase sm:sr-only">
                      Line value
                    </span>
                    <p className="text-sm font-medium text-foreground tabular-nums sm:pt-2">
                      {row ? formatBdt(lineValue) : '—'}
                    </p>
                  </div>

                  <div className="sm:pt-0.5 sm:text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => removeLine(line.key)}
                      disabled={disabled}
                      aria-label={row ? `Remove ${row.item.name} from the package` : 'Remove empty item line'}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...lines, createEmptyLine()])}
          disabled={disabled || allSelected || lines.length >= MAX_PACKAGE_LINES}
        >
          <Plus aria-hidden="true" />
          Add item
        </Button>
        <p className="text-xs text-muted-foreground tabular-nums">
          {lines.length} of {MAX_PACKAGE_LINES} item lines
          {allSelected ? ' · all inventory items added' : ''}
        </p>
      </div>
    </div>
  )
}
