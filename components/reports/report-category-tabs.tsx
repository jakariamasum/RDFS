'use client'

import { cn } from '@/lib/utils'
import { REPORT_CATEGORY_CATALOG } from '@/lib/constants/reports'
import type { ReportCategoryId, ReportCategoryOption } from '@/lib/types'

interface ReportCategoryTabsProps {
  reports: ReportCategoryOption[]
  activeId: ReportCategoryId
  onSelect: (id: ReportCategoryId) => void
}

const ICONS = new Map(REPORT_CATEGORY_CATALOG.map((entry) => [entry.id, entry.icon]))

export function ReportCategoryTabs({ reports, activeId, onSelect }: ReportCategoryTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Report categories"
      className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5"
    >
      {reports.map((report) => {
        const Icon = ICONS.get(report.id)
        const active = report.id === activeId
        return (
          <button
            key={report.id}
            type="button"
            role="tab"
            id={`report-tab-${report.id}`}
            aria-selected={active}
            aria-controls="active-report-panel"
            title={report.description}
            onClick={() => onSelect(report.id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              active
                ? 'bg-primary/10 text-primary ring-1 ring-primary/25'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {Icon && <Icon className="size-3.5 shrink-0" aria-hidden="true" />}
            {report.label}
          </button>
        )
      })}
    </div>
  )
}
