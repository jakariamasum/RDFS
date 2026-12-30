'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Columns3,
  Download,
  FileDown,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'

import { DateRangePicker, EMPTY_DATE_RANGE, type DateRange } from '@/components/shared/date-range-picker'
import { EmptyState } from '@/components/shared/empty-state'
import { Pagination } from '@/components/shared/pagination'
import { SearchInput } from '@/components/shared/search-input'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDebouncedValue } from '@/hooks/use-debounce'
import { DEFAULT_PAGE_SIZE } from '@/lib/constants/app'
import type {
  ReportCategoryView,
  ReportColumn,
  ReportRow,
  ReportSummaryItem,
  ReportingActiveFilter,
  SortDirection,
} from '@/lib/types'
import { cn } from '@/lib/utils'
import { formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'
import {
  downloadReportCsv,
  downloadReportPdf,
  formatReportCell,
  formatReportValue,
  type ReportExportInput,
} from '@/lib/utils/report-export'

interface SortState {
  key: string
  direction: SortDirection
}

interface ReportTableProps {
  report: ReportCategoryView
  periodLabel: string
  scopeLabel: string
  generatedAt: string
  activeFilters: ReportingActiveFilter[]
  isUpdating?: boolean
}

const SUMMARY_VALUE_TONE: Record<NonNullable<ReportSummaryItem['tone']>, string> = {
  default: 'text-foreground',
  success: 'text-success',
  warning: 'text-warning-foreground dark:text-warning',
  danger: 'text-destructive',
  info: 'text-info',
}

function isNumericColumn(column: ReportColumn): boolean {
  return column.type === 'number' || column.type === 'currency' || column.type === 'percent'
}

function isRightAligned(column: ReportColumn): boolean {
  return column.align === 'right' || isNumericColumn(column)
}

function rowInDateRange(date: string | null, range: DateRange): boolean {
  if (!range.from && !range.to) return true
  if (!date) return false
  const time = new Date(date).getTime()
  if (Number.isNaN(time)) return false
  if (range.from) {
    const fromMs = new Date(`${range.from}T00:00:00`).getTime()
    if (time < fromMs) return false
  }
  if (range.to) {
    const toMs = new Date(`${range.to}T23:59:59.999`).getTime()
    if (time > toMs) return false
  }
  return true
}

function formatRowDateRange(range: DateRange): string | null {
  if (range.from && range.to) {
    return `${formatDate(range.from, 'd MMM yyyy')} – ${formatDate(range.to, 'd MMM yyyy')}`
  }
  if (range.from) return `From ${formatDate(range.from, 'd MMM yyyy')}`
  if (range.to) return `Until ${formatDate(range.to, 'd MMM yyyy')}`
  return null
}

function compareRows(a: ReportRow, b: ReportRow, column: ReportColumn, direction: SortDirection): number {
  const aRaw = a.cells[column.key] ?? null
  const bRaw = b.cells[column.key] ?? null
  if (aRaw === null && bRaw === null) return 0
  // Missing values always sort to the bottom regardless of direction.
  if (aRaw === null) return 1
  if (bRaw === null) return -1
  let result: number
  if (isNumericColumn(column)) {
    result = Number(aRaw) - Number(bRaw)
  } else if (column.type === 'date') {
    result = new Date(String(aRaw)).getTime() - new Date(String(bRaw)).getTime()
  } else {
    result = String(aRaw).localeCompare(String(bRaw), undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  }
  return direction === 'asc' ? result : -result
}

function SortIcon({ active, direction }: { active: boolean; direction?: SortDirection }) {
  const Icon = !active ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown
  return (
    <Icon
      aria-hidden="true"
      className={cn('size-3.5 shrink-0', active ? 'text-primary' : 'text-muted-foreground/50')}
    />
  )
}

export function ReportTable({
  report,
  periodLabel,
  scopeLabel,
  generatedAt,
  activeFilters,
  isUpdating,
}: ReportTableProps) {
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 200)
  const [tableDateRange, setTableDateRange] = useState<DateRange>(EMPTY_DATE_RANGE)
  const [sort, setSort] = useState<SortState | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    () => new Set(report.columns.filter((column) => column.defaultVisible).map((column) => column.key)),
  )
  const [pdfBusy, setPdfBusy] = useState(false)

  const visible = useMemo(
    () => report.columns.filter((column) => visibleColumns.has(column.key)),
    [report.columns, visibleColumns],
  )

  const searchableRows = useMemo(
    () =>
      report.rows.map((row) => ({
        row,
        haystack: report.columns
          .map((column) => formatReportCell(column, row.cells[column.key] ?? null))
          .join(' ')
          .toLowerCase(),
      })),
    [report.columns, report.rows],
  )

  const filteredRows = useMemo(() => {
    const needle = search.toLowerCase()
    return searchableRows
      .filter(({ row, haystack }) => {
        if (!rowInDateRange(row.date, tableDateRange)) return false
        if (needle && !haystack.includes(needle)) return false
        return true
      })
      .map(({ row }) => row)
  }, [searchableRows, search, tableDateRange])

  const sortedRows = useMemo(() => {
    if (!sort) return filteredRows
    const column = report.columns.find((entry) => entry.key === sort.key)
    if (!column) return filteredRows
    return [...filteredRows].sort((a, b) => compareRows(a, b, column, sort.direction))
  }, [filteredRows, report.columns, sort])

  const totalRows = sortedRows.length
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageRows = sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize)

  useEffect(() => {
    setPage(1)
  }, [search, tableDateRange.from, tableDateRange.to, sort, pageSize, visibleColumns])

  const rowDateLabel = formatRowDateRange(tableDateRange)
  const hasTableFilters = Boolean(search) || Boolean(rowDateLabel)
  const sortColumn = sort ? report.columns.find((column) => column.key === sort.key) : null

  function handleSort(columnKey: string) {
    setSort((current) => {
      if (!current || current.key !== columnKey) return { key: columnKey, direction: 'asc' }
      if (current.direction === 'asc') return { key: columnKey, direction: 'desc' }
      return null
    })
  }

  function toggleColumn(columnKey: string, checked: boolean) {
    setVisibleColumns((current) => {
      const next = new Set(current)
      if (checked) {
        next.add(columnKey)
      } else if (next.size > 1) {
        next.delete(columnKey)
      }
      return next
    })
  }

  function resetColumns() {
    setVisibleColumns(
      new Set(report.columns.filter((column) => column.defaultVisible).map((column) => column.key)),
    )
  }

  function clearTableFilters() {
    setSearchInput('')
    setTableDateRange(EMPTY_DATE_RANGE)
  }

  function buildExportInput(): ReportExportInput {
    const tableFilters: Array<{ label: string; value: string }> = []
    if (search) tableFilters.push({ label: 'Search', value: search })
    if (rowDateLabel) tableFilters.push({ label: 'Row date', value: rowDateLabel })
    if (sort && sortColumn) {
      tableFilters.push({
        label: 'Sorted by',
        value: `${sortColumn.label} (${sort.direction === 'asc' ? 'ascending' : 'descending'})`,
      })
    }
    return {
      reportId: report.id,
      reportLabel: report.label,
      reportDescription: report.description,
      periodLabel,
      scopeLabel,
      generatedAt,
      activeFilters: [
        ...activeFilters.map((filter) => ({ label: filter.label, value: filter.value })),
        ...tableFilters,
      ],
      summary: report.summary,
      columns: visible,
      rows: sortedRows,
    }
  }

  function handleCsvExport() {
    try {
      downloadReportCsv(buildExportInput())
      toast.success('CSV exported', {
        description: `${formatNumber(sortedRows.length)} rows with the selected filters and columns.`,
      })
    } catch {
      toast.error('Could not export CSV. Try again.')
    }
  }

  async function handlePdfExport() {
    const input = buildExportInput()
    setPdfBusy(true)
    try {
      await downloadReportPdf(input)
      toast.success('PDF exported', {
        description: `${formatNumber(sortedRows.length)} rows with the selected filters and columns.`,
      })
    } catch {
      toast.error('Could not generate the PDF. Use Print to save a PDF layout instead.')
    } finally {
      setPdfBusy(false)
    }
  }

  const exportDisabled = totalRows === 0 || visible.length === 0

  return (
    <>
      <div
        id="active-report-panel"
        role="tabpanel"
        aria-labelledby={`report-tab-${report.id}`}
        className="space-y-4 print:hidden"
      >
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h2 id="active-report-heading" className="text-base font-semibold text-foreground">
              {report.label}
            </h2>
            <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
              {report.description}
            </p>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {formatNumber(report.rows.length)} rows after scope filters
            {isUpdating ? ' · updating…' : ''}
          </p>
        </div>

        {report.summary.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            {report.summary.map((item) => (
              <div key={item.key} className="rounded-xl border border-border bg-card px-4 py-3">
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p
                  className={cn(
                    'mt-1 text-xl leading-tight font-semibold tracking-tight tabular-nums',
                    SUMMARY_VALUE_TONE[item.tone ?? 'default'],
                  )}
                >
                  {formatReportValue(item.format, item.value)}
                </p>
                {item.hint && (
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{item.hint}</p>
                )}
              </div>
            ))}
          </div>
        )}

        <section
          aria-label={`${report.label} report table`}
          className="overflow-hidden rounded-xl border border-border bg-card"
        >
          <div className="flex flex-col gap-3 border-b border-border px-4 py-3.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <SearchInput
                value={searchInput}
                onChange={setSearchInput}
                ariaLabel={`Search ${report.label} rows`}
                placeholder="Search report rows…"
                containerClassName="w-full sm:w-60"
                className="h-8"
              />
              <DateRangePicker
                value={tableDateRange}
                onChange={setTableDateRange}
                ariaLabel={`Filter rows by ${report.dateLabel.toLowerCase()}`}
                placeholder={`Any ${report.dateLabel.toLowerCase()}`}
                align="start"
              />
              {hasTableFilters && (
                <Button variant="ghost" size="sm" onClick={clearTableFilters}>
                  Clear table filters
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Choose visible report columns"
                  className="inline-flex h-7 items-center gap-1.5 rounded-[min(var(--radius-md),12px)] border border-input bg-transparent px-2.5 text-[0.8rem] font-medium whitespace-nowrap transition-colors outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50"
                >
                  <Columns3 className="size-3.5" aria-hidden="true" />
                  Columns
                  <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground tabular-nums">
                    {visible.length}/{report.columns.length}
                  </span>
                  <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
                    {report.columns.map((column) => {
                      const checked = visibleColumns.has(column.key)
                      const lastVisible = checked && visibleColumns.size === 1
                      return (
                        <DropdownMenuCheckboxItem
                          key={column.key}
                          checked={checked}
                          disabled={lastVisible}
                          closeOnClick={false}
                          onCheckedChange={(nextChecked) =>
                            toggleColumn(column.key, Boolean(nextChecked))
                          }
                        >
                          <span className="truncate">{column.label}</span>
                        </DropdownMenuCheckboxItem>
                      )
                    })}
                  </DropdownMenuGroup>
                  <div className="mt-1 border-t border-border pt-1">
                    <DropdownMenuItem
                      onClick={resetColumns}
                      className="gap-1.5 text-xs font-medium text-muted-foreground"
                    >
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      Reset columns
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                variant="outline"
                size="sm"
                onClick={handleCsvExport}
                disabled={exportDisabled}
              >
                <Download aria-hidden="true" />
                Export CSV
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePdfExport}
                disabled={exportDisabled || pdfBusy}
              >
                <FileDown aria-hidden="true" />
                {pdfBusy ? 'Preparing PDF…' : 'Export PDF'}
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer aria-hidden="true" />
                Print
              </Button>
            </div>
          </div>

          {totalRows === 0 ? (
            <EmptyState
              icon={Search}
              title={
                report.rows.length === 0
                  ? 'No records in the selected scope'
                  : 'No rows match the table filters'
              }
              description={
                report.rows.length === 0
                  ? 'No records fall inside the selected date, campaign, location and officer filters. Adjust the filters above to widen the report scope.'
                  : 'Try a different search term or widen the row date range. Global filters are applied before this table filter.'
              }
              action={
                report.rows.length > 0 ? (
                  <Button variant="outline" size="sm" onClick={clearTableFilters}>
                    Clear table filters
                  </Button>
                ) : undefined
              }
              compact
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <caption className="sr-only">
                    {report.label} report. {formatNumber(totalRows)} rows match the current filters,
                    sorted by{' '}
                    {sort && sortColumn
                      ? `${sortColumn.label} ${sort.direction === 'asc' ? 'ascending' : 'descending'}`
                      : 'default order'}
                    .
                  </caption>
                  <TableHeader>
                    <TableRow>
                      {visible.map((column) => {
                        const active = sort?.key === column.key
                        const alignment = isRightAligned(column)
                        return (
                          <TableHead
                            key={column.key}
                            scope="col"
                            aria-sort={
                              active
                                ? sort?.direction === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                            }
                            className={cn('whitespace-nowrap', alignment ? 'text-right' : 'text-left')}
                          >
                            <button
                              type="button"
                              onClick={() => handleSort(column.key)}
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-sm text-xs font-medium transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                                active ? 'text-foreground' : 'text-muted-foreground',
                                alignment && 'flex-row-reverse',
                              )}
                              title={`Sort by ${column.label}`}
                            >
                              {column.label}
                              <SortIcon active={active} direction={sort?.direction} />
                            </button>
                          </TableHead>
                        )
                      })}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((row) => (
                      <TableRow key={row.id}>
                        {visible.map((column) => {
                          const raw = row.cells[column.key] ?? null
                          const alignment = isRightAligned(column)
                          return (
                            <TableCell
                              key={column.key}
                              className={cn(
                                'align-top text-sm',
                                alignment ? 'text-right tabular-nums' : 'text-left',
                              )}
                            >
                              {column.type === 'status' ? (
                                <StatusBadge
                                  label={raw === null ? '—' : String(raw)}
                                  tone={row.statusTone ?? 'neutral'}
                                />
                              ) : column.primary && row.href ? (
                                <Link
                                  href={row.href}
                                  className="font-medium text-foreground hover:text-primary hover:underline"
                                >
                                  {raw === null ? '—' : String(raw)}
                                </Link>
                              ) : (
                                <span className={column.primary ? 'font-medium text-foreground' : undefined}>
                                  {formatReportCell(column, raw)}
                                </span>
                              )}
                            </TableCell>
                          )
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                page={safePage}
                pageSize={pageSize}
                total={totalRows}
                totalPages={totalPages}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                itemLabel="rows"
              />
            </>
          )}
        </section>
      </div>

      <PrintSheet
        report={report}
        columns={visible}
        rows={sortedRows}
        periodLabel={periodLabel}
        scopeLabel={scopeLabel}
        generatedAt={generatedAt}
        activeFilters={activeFilters}
        search={search}
        rowDateLabel={rowDateLabel}
        sortLabel={
          sort && sortColumn
            ? `${sortColumn.label} (${sort.direction === 'asc' ? 'ascending' : 'descending'})`
            : null
        }
      />
    </>
  )
}

interface PrintSheetProps {
  report: ReportCategoryView
  columns: ReportColumn[]
  rows: ReportRow[]
  periodLabel: string
  scopeLabel: string
  generatedAt: string
  activeFilters: ReportingActiveFilter[]
  search: string
  rowDateLabel: string | null
  sortLabel: string | null
}

function PrintSheet({
  report,
  columns,
  rows,
  periodLabel,
  scopeLabel,
  generatedAt,
  activeFilters,
  search,
  rowDateLabel,
  sortLabel,
}: PrintSheetProps) {
  const printFilters = [
    ...activeFilters.map((filter) => `${filter.label}: ${filter.value}`),
    ...(search ? [`Search: ${search}`] : []),
    ...(rowDateLabel ? [`Row date: ${rowDateLabel}`] : []),
  ]

  return (
    <div className="report-print-sheet hidden print:block">
      <header className="flex items-start justify-between gap-6 border-b border-border pb-3">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            ReliefCare · Reporting &amp; Analytics
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">{report.label}</h1>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
            {report.description}
          </p>
        </div>
        <div className="shrink-0 text-right text-[10px] leading-relaxed text-muted-foreground">
          <p>Generated {formatDateTime(generatedAt)}</p>
          <p>Period: {periodLabel}</p>
          <p>Scope: {scopeLabel}</p>
          <p>Rows: {formatNumber(rows.length)}</p>
        </div>
      </header>

      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
        {printFilters.length > 0
          ? `Filters — ${printFilters.join(' · ')}`
          : 'Filters — none (all data in scope)'}
        {sortLabel ? ` · Sorted by ${sortLabel}` : ''}
      </p>

      {report.summary.length > 0 && (
        <section className="mt-3 flex flex-wrap gap-2">
          {report.summary.map((item) => (
            <div key={item.key} className="min-w-[118px] flex-1 rounded border border-border px-2.5 py-1.5">
              <p className="text-[9px] text-muted-foreground">{item.label}</p>
              <p className="mt-0.5 text-sm font-semibold text-foreground tabular-nums">
                {formatReportValue(item.format, item.value)}
              </p>
            </div>
          ))}
        </section>
      )}

      {rows.length === 0 ? (
        <p className="mt-4 border border-dashed border-border px-3 py-6 text-center text-[11px] text-muted-foreground">
          No rows match the selected table filters.
        </p>
      ) : (
        <table className="mt-4 w-full border-collapse text-[10px]">
          <caption className="sr-only">
            {report.label} printable report with {rows.length} rows.
          </caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    'border border-border bg-muted px-1.5 py-1 font-semibold text-foreground',
                    isRightAligned(column) ? 'text-right' : 'text-left',
                  )}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      'border border-border px-1.5 py-1 text-foreground align-top',
                      isRightAligned(column) ? 'text-right tabular-nums' : 'text-left',
                    )}
                  >
                    {formatReportCell(column, row.cells[column.key] ?? null)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <footer className="mt-3 flex justify-between gap-4 border-t border-border pt-2 text-[9px] text-muted-foreground">
        <span>ReliefCare demonstration data — internal reporting use.</span>
        <span>
          {formatNumber(rows.length)} rows · {report.label}
        </span>
      </footer>
    </div>
  )
}
