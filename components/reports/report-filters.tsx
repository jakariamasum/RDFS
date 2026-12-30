'use client'

import { RotateCcw, SlidersHorizontal, X } from 'lucide-react'

import { DateRangePicker, type DateRange } from '@/components/shared/date-range-picker'
import { FormSelect, type SelectOption } from '@/components/shared/form-select'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import type { ReportingActiveFilter, ReportingCenterData } from '@/lib/types'

export interface ReportFilterState {
  dateRange: DateRange
  campaignId: string
  division: string
  district: string
  upazila: string
  union: string
  officerId: string
  status: string
  category: string
}

interface ReportFiltersProps {
  data: ReportingCenterData
  values: ReportFilterState
  onChange: (patch: Partial<ReportFilterState>) => void
  onReset: () => void
  onClearFilter: (filter: ReportingActiveFilter) => void
  isUpdating?: boolean
}

function withAll(allLabel: string, values: string[]): SelectOption[] {
  return [{ value: 'ALL', label: allLabel }, ...values.map((value) => ({ value, label: value }))]
}

export function ReportFilters({
  data,
  values,
  onChange,
  onReset,
  onClearFilter,
  isUpdating,
}: ReportFiltersProps) {
  const { filters, activeReport } = data

  const campaignOptions: SelectOption[] = [
    { value: 'ALL', label: 'All campaigns' },
    ...filters.campaigns.map((campaign) => ({
      value: campaign.value,
      label: `${campaign.code} · ${campaign.label}`,
    })),
  ]
  const officerOptions: SelectOption[] = [
    { value: 'ALL', label: 'All field officers' },
    ...filters.officers.map((officer) => ({ value: officer.value, label: officer.label })),
  ]
  const statusOptions: SelectOption[] = [
    { value: 'ALL', label: 'All statuses' },
    ...activeReport.statusOptions.map((option) => ({ value: option.value, label: option.label })),
  ]
  const categoryOptions: SelectOption[] = [
    { value: 'ALL', label: 'All categories' },
    ...activeReport.categoryOptions.map((option) => ({ value: option.value, label: option.label })),
  ]

  return (
    <section
      aria-labelledby="reporting-filters-heading"
      className="rounded-xl border border-border bg-card"
    >
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <SlidersHorizontal className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="reporting-filters-heading" className="text-sm font-semibold text-foreground">
              Filters
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Date, campaign, location and officer filters scope every metric, chart and report.
              Status and category refine the selected report.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {isUpdating && (
            <span className="text-xs text-muted-foreground" role="status">
              Updating…
            </span>
          )}
          <Button variant="outline" size="sm" onClick={onReset} disabled={!data.isFiltered}>
            <RotateCcw aria-hidden="true" />
            Reset filters
          </Button>
        </div>
      </div>

      <div className="grid gap-x-4 gap-y-3 px-5 py-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <div className="min-w-0 space-y-1.5">
          <span className="block text-xs font-medium text-muted-foreground">Date range</span>
          <DateRangePicker
            value={values.dateRange}
            onChange={(range) => onChange({ dateRange: range })}
            ariaLabel="Filter reports by date range"
            placeholder="All time"
            className="h-8 w-full"
            align="start"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-campaign" className="text-xs font-medium text-muted-foreground">
            Campaign
          </Label>
          <FormSelect
            id="report-filter-campaign"
            value={values.campaignId}
            onValueChange={(value) => onChange({ campaignId: value })}
            options={campaignOptions}
            size="sm"
            ariaLabel="Filter by campaign"
            className="h-8"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-division" className="text-xs font-medium text-muted-foreground">
            Division
          </Label>
          <FormSelect
            id="report-filter-division"
            value={values.division}
            onValueChange={(value) =>
              onChange({
                division: value,
                district: 'ALL',
                upazila: 'ALL',
                union: 'ALL',
              })
            }
            options={withAll('All divisions', filters.divisions)}
            size="sm"
            ariaLabel="Filter by division"
            className="h-8"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-district" className="text-xs font-medium text-muted-foreground">
            District
          </Label>
          <FormSelect
            id="report-filter-district"
            value={values.district}
            onValueChange={(value) =>
              onChange({ district: value, upazila: 'ALL', union: 'ALL' })
            }
            options={withAll('All districts', filters.districts)}
            size="sm"
            disabled={values.division === 'ALL' || filters.districts.length === 0}
            ariaLabel="Filter by district"
            className="h-8"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-upazila" className="text-xs font-medium text-muted-foreground">
            Upazila
          </Label>
          <FormSelect
            id="report-filter-upazila"
            value={values.upazila}
            onValueChange={(value) => onChange({ upazila: value, union: 'ALL' })}
            options={withAll('All upazilas', filters.upazilas)}
            size="sm"
            disabled={values.district === 'ALL' || filters.upazilas.length === 0}
            ariaLabel="Filter by upazila"
            className="h-8"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-union" className="text-xs font-medium text-muted-foreground">
            Union
          </Label>
          <FormSelect
            id="report-filter-union"
            value={values.union}
            onValueChange={(value) => onChange({ union: value })}
            options={withAll('All unions', filters.unions)}
            size="sm"
            disabled={values.upazila === 'ALL' || filters.unions.length === 0}
            ariaLabel="Filter by union"
            className="h-8"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-officer" className="text-xs font-medium text-muted-foreground">
            Field officer
          </Label>
          <FormSelect
            id="report-filter-officer"
            value={values.officerId}
            onValueChange={(value) => onChange({ officerId: value })}
            options={officerOptions}
            size="sm"
            disabled={filters.officers.length === 0}
            ariaLabel="Filter by field officer"
            className="h-8"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-status" className="text-xs font-medium text-muted-foreground">
            {activeReport.statusLabel}
          </Label>
          <FormSelect
            id="report-filter-status"
            value={values.status}
            onValueChange={(value) => onChange({ status: value })}
            options={statusOptions}
            size="sm"
            disabled={activeReport.statusOptions.length === 0}
            ariaLabel={`Filter report by ${activeReport.statusLabel.toLowerCase()}`}
            className="h-8"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="report-filter-category" className="text-xs font-medium text-muted-foreground">
            {activeReport.categoryLabel}
          </Label>
          <FormSelect
            id="report-filter-category"
            value={values.category}
            onValueChange={(value) => onChange({ category: value })}
            options={categoryOptions}
            size="sm"
            disabled={activeReport.categoryOptions.length === 0}
            ariaLabel={`Filter report by ${activeReport.categoryLabel.toLowerCase()}`}
            className="h-8"
          />
        </div>
      </div>

      {data.activeFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border px-5 py-3">
          <span className="mr-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Active
          </span>
          {data.activeFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => onClearFilter(filter)}
              aria-label={`Remove filter — ${filter.label}: ${filter.value}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 py-1 pr-2 pl-2.5 text-[11px] text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span className="text-muted-foreground">{filter.label}:</span>
              <span className="max-w-[200px] truncate font-medium">{filter.value}</span>
              <X className="size-3 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
