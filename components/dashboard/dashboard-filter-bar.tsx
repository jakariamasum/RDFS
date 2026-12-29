'use client'

import { FilterX, RotateCw, SlidersHorizontal } from 'lucide-react'

import { DateRangePicker, type DateRange } from '@/components/shared/date-range-picker'
import { FormSelect } from '@/components/shared/form-select'
import { Button } from '@/components/ui/button'
import type { DashboardCampaignOption } from '@/lib/types'
import { cn } from '@/lib/utils'

interface DashboardFilterBarProps {
  campaignId: string
  campaignOptions: DashboardCampaignOption[]
  onCampaignChange: (value: string) => void
  dateRange: DateRange
  onDateRangeChange: (range: DateRange) => void
  onClear: () => void
  periodLabel: string
  isFiltered: boolean
  isValidating: boolean
  onRefresh: () => void
  allCampaignsLabel?: string
  hint: string
}

export function DashboardFilterBar({
  campaignId,
  campaignOptions,
  onCampaignChange,
  dateRange,
  onDateRangeChange,
  onClear,
  periodLabel,
  isFiltered,
  isValidating,
  onRefresh,
  allCampaignsLabel = 'All campaigns',
  hint,
}: DashboardFilterBarProps) {
  const options = [
    { value: 'ALL', label: allCampaignsLabel },
    ...campaignOptions.map((campaign) => ({
      value: campaign.id,
      label: `${campaign.code} · ${campaign.title}`,
    })),
  ]

  return (
    <section
      aria-label="Dashboard filters"
      className="rounded-xl border border-border bg-card px-4 py-3.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-semibold text-foreground">
          <SlidersHorizontal className="size-3.5 text-muted-foreground" aria-hidden="true" />
          Filters
        </span>

        <FormSelect
          value={campaignId}
          onValueChange={onCampaignChange}
          options={options}
          size="sm"
          className="w-full sm:w-[250px]"
          ariaLabel="Filter dashboard by campaign"
        />

        <DateRangePicker
          value={dateRange}
          onChange={onDateRangeChange}
          ariaLabel="Filter dashboard by date range"
          placeholder="Any date"
        />

        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            <FilterX aria-hidden="true" />
            Clear
          </Button>
        )}

        <div className="ml-auto flex items-center gap-2.5">
          <span className="text-xs text-muted-foreground">
            Period: <span className="font-medium text-foreground">{periodLabel}</span>
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isValidating}
            aria-label="Refresh dashboard"
          >
            <RotateCw className={cn(isValidating && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>
    </section>
  )
}
