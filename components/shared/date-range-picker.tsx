'use client'

import { CalendarDays, X } from 'lucide-react'
import { endOfMonth, format, startOfMonth, subDays, subMonths } from 'date-fns'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { formatDate } from '@/lib/utils/format'
import { cn } from '@/lib/utils'

export interface DateRange {
  /** ISO date (yyyy-MM-dd) or null when unbounded. */
  from: string | null
  to: string | null
}

export const EMPTY_DATE_RANGE: DateRange = { from: null, to: null }

interface DateRangePickerProps {
  value: DateRange
  onChange: (range: DateRange) => void
  ariaLabel?: string
  placeholder?: string
  className?: string
  disabled?: boolean
  align?: 'start' | 'center' | 'end'
}

function toInput(date: Date) {
  return format(date, 'yyyy-MM-dd')
}

function presetRange(daysBack: number): DateRange {
  const today = new Date()
  return { from: toInput(subDays(today, daysBack)), to: toInput(today) }
}

function presetMonths(monthsBack: number): DateRange {
  const today = new Date()
  return { from: toInput(subMonths(today, monthsBack)), to: toInput(today) }
}

const PRESETS: Array<{ label: string; getRange: () => DateRange }> = [
  { label: 'Last 30 days', getRange: () => presetRange(29) },
  { label: 'Last 90 days', getRange: () => presetRange(89) },
  { label: 'Last 6 months', getRange: () => presetMonths(6) },
  { label: 'Last 12 months', getRange: () => presetMonths(12) },
  {
    label: 'This month',
    getRange: () => {
      const now = new Date()
      return { from: toInput(startOfMonth(now)), to: toInput(endOfMonth(now)) }
    },
  },
  {
    label: 'Last month',
    getRange: () => {
      const previous = subMonths(new Date(), 1)
      return { from: toInput(startOfMonth(previous)), to: toInput(endOfMonth(previous)) }
    },
  },
  { label: 'Last 7 days', getRange: () => presetRange(6) },
  { label: 'Today', getRange: () => presetRange(0) },
]

function rangesEqual(a: DateRange, b: DateRange) {
  return a.from === b.from && a.to === b.to
}

function formatRangeLabel(range: DateRange): string | null {
  if (!range.from && !range.to) return null
  if (range.from && range.to) {
    const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4)
    return `${formatDate(range.from, sameYear ? 'dd MMM' : 'dd MMM yyyy')} – ${formatDate(range.to, 'dd MMM yyyy')}`
  }
  return range.from ? `From ${formatDate(range.from)}` : `Until ${formatDate(range.to)}`
}

/** Preset-driven date range filter with start/end inputs for custom windows. */
export function DateRangePicker({
  value,
  onChange,
  ariaLabel = 'Filter by date range',
  placeholder = 'Any date',
  className,
  disabled,
  align = 'start',
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<DateRange>(value)

  const label = formatRangeLabel(value)
  const invalid = Boolean(draft.from && draft.to && draft.from > draft.to)

  function handleOpenChange(next: boolean) {
    if (next) setDraft(value)
    setOpen(next)
  }

  function applyPreset(range: DateRange) {
    onChange(range)
    setOpen(false)
  }

  function applyDraft() {
    if (invalid) return
    onChange(draft)
    setOpen(false)
  }

  function clear() {
    onChange(EMPTY_DATE_RANGE)
    setDraft(EMPTY_DATE_RANGE)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        disabled={disabled}
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={`${ariaLabel}: ${label ?? placeholder}`}
            className={cn(
              'h-8 max-w-full justify-start gap-1.5 font-normal',
              label && 'border-primary/40 bg-primary/5',
              className,
            )}
          />
        }
      >
        <CalendarDays className="text-muted-foreground" aria-hidden="true" />
        <span className="truncate text-xs sm:text-[0.8rem]">{label ?? placeholder}</span>
        {label && !disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date range"
            onClick={(event) => {
              event.stopPropagation()
              clear()
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.stopPropagation()
                event.preventDefault()
                clear()
              }
            }}
            className="ml-0.5 rounded-sm p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3" aria-hidden="true" />
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent align={align} className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Date range</p>
          <p className="text-xs text-muted-foreground">Choose a preset or enter custom dates.</p>
        </div>

        <div className="space-y-4 px-4 py-4">
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((preset) => {
              const range = preset.getRange()
              const active = rangesEqual(value, range)
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyPreset(range)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground',
                  )}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="date-range-from" className="text-xs">
                  From
                </Label>
                <Input
                  id="date-range-from"
                  type="date"
                  value={draft.from ?? ''}
                  max={draft.to ?? undefined}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, from: event.target.value || null }))
                  }
                  className={cn('h-8', invalid && 'border-destructive')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="date-range-to" className="text-xs">
                  To
                </Label>
                <Input
                  id="date-range-to"
                  type="date"
                  value={draft.to ?? ''}
                  min={draft.from ?? undefined}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, to: event.target.value || null }))
                  }
                  className={cn('h-8', invalid && 'border-destructive')}
                />
              </div>
            </div>
            {invalid && (
              <p role="alert" className="text-xs text-destructive">
                The start date must be on or before the end date.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/40 px-4 py-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={clear}
            disabled={!value.from && !value.to}
          >
            Clear
          </Button>
          <Button size="sm" onClick={applyDraft} disabled={invalid}>
            Apply range
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
