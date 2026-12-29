'use client'

import { ChevronDown, FilterX, SlidersHorizontal } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'

export interface FilterOption {
  value: string
  label: string
}

export interface FilterField {
  key: string
  label: string
  value: string
  options: FilterOption[]
  onChange: (value: string) => void
  /** Value treated as "no filter applied". Defaults to `ALL`. */
  defaultValue?: string
}

export interface FilterPopoverProps {
  filters: FilterField[]
  onClear?: () => void
  activeCount?: number
  title?: string
  triggerLabel?: string
  align?: 'start' | 'center' | 'end'
  className?: string
  /** Extra controls such as a `DateRangePicker` or entity select. */
  children?: React.ReactNode
}

function isActive(field: FilterField, value: string) {
  const neutral = field.defaultValue ?? 'ALL'
  return value !== neutral && value !== ''
}

export function FilterPopover({
  filters,
  onClear,
  activeCount,
  title = 'Filters',
  triggerLabel = 'Filters',
  align = 'start',
  className,
  children,
}: FilterPopoverProps) {
  const computedCount =
    activeCount ?? filters.filter((field) => isActive(field, field.value)).length

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn(
              'h-8 gap-1.5',
              computedCount > 0 && 'border-primary/40 bg-primary/5 text-foreground',
              className,
            )}
          />
        }
      >
        <SlidersHorizontal aria-hidden="true" />
        {triggerLabel}
        {computedCount > 0 && (
          <span className="flex size-4.5 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
            {computedCount}
          </span>
        )}
        <ChevronDown className="text-muted-foreground" aria-hidden="true" />
      </PopoverTrigger>

      <PopoverContent align={align} className="w-[min(23rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="min-w-0">
            <PopoverTitle className="text-sm font-semibold text-foreground">{title}</PopoverTitle>
            <PopoverDescription className="text-xs text-muted-foreground">
              Options apply as soon as you select them.
            </PopoverDescription>
          </div>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              disabled={computedCount === 0}
              className="inline-flex shrink-0 items-center gap-1 rounded-sm text-xs font-medium text-primary transition-colors hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
            >
              <FilterX className="size-3.5" aria-hidden="true" />
              Clear all
            </button>
          )}
        </div>

        <div className="max-h-[min(26rem,65svh)] space-y-4 overflow-y-auto px-4 py-4">
          {filters.map((field) => (
            <div key={field.key} role="group" aria-label={field.label} className="space-y-2">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                {field.label}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {field.options.map((option) => {
                  const selected = field.value === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => field.onChange(option.value)}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-muted-foreground hover:border-primary/30 hover:bg-muted hover:text-foreground',
                      )}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {children}
        </div>
      </PopoverContent>
    </Popover>
  )
}
