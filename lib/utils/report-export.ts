import { format } from 'date-fns'

import type {
  ReportColumn,
  ReportRow,
  ReportSummaryFormat,
  ReportSummaryItem,
  ReportingMetric,
} from '@/lib/types'
import { formatBdt, formatDate, formatDateTime, formatNumber } from '@/lib/utils/format'

export interface ReportExportInput {
  reportId: string
  reportLabel: string
  reportDescription: string
  periodLabel: string
  scopeLabel: string
  generatedAt: string
  activeFilters: Array<{ label: string; value: string }>
  summary: ReportSummaryItem[]
  columns: ReportColumn[]
  rows: ReportRow[]
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/

function formatPercentValue(value: number): string {
  return `${value.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`
}

/** Consistent display formatting shared by tables, summary tiles, print and PDF. */
export function formatReportValue(
  formatType: ReportSummaryFormat | ReportingMetric['format'],
  value: number | string | null,
): string {
  if (value === null || value === undefined) return '—'
  if (formatType === 'text') return String(value)
  const numeric = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(numeric)) return '—'
  if (formatType === 'currency') return formatBdt(numeric)
  if (formatType === 'percent') return formatPercentValue(numeric)
  return formatNumber(numeric)
}

export function formatReportCell(column: ReportColumn, value: string | number | null): string {
  if (value === null || value === undefined || value === '') return '—'
  switch (column.type) {
    case 'number':
      return formatNumber(Number(value))
    case 'currency':
      return formatBdt(Number(value))
    case 'percent':
      return formatPercentValue(Number(value))
    case 'date':
      return formatDate(String(value))
    case 'text':
    case 'status':
    case 'category':
    default:
      return String(value)
  }
}

function csvCell(column: ReportColumn, value: string | number | null): string {
  if (value === null || value === undefined) return ''
  switch (column.type) {
    case 'number':
      return String(Math.round(Number(value) * 100) / 100)
    case 'currency':
      return String(Math.round(Number(value) * 100) / 100)
    case 'percent':
      return String(Math.round(Number(value) * 10) / 10)
    case 'date':
      return formatDate(String(value), 'yyyy-MM-dd')
    case 'text':
    case 'status':
    case 'category':
    default: {
      const text = String(value)
      // Neutralise spreadsheet formula injection in free-text cells.
      return CSV_FORMULA_PREFIX.test(text) ? `'${text}` : text
    }
  }
}

function escapeCsvField(field: string): string {
  if (/[",\r\n]/.test(field)) {
    return `"${field.replace(/"/g, '""')}"`
  }
  return field
}

export function buildReportCsv(columns: ReportColumn[], rows: ReportRow[]): string {
  const header = columns.map((column) => escapeCsvField(column.label))
  const body = rows.map((row) =>
    columns.map((column) => escapeCsvField(csvCell(column, row.cells[column.key] ?? null))),
  )
  const lines = [header, ...body].map((line) => line.join(','))
  // BOM keeps BDT amounts and Bengali names readable when opened in Excel.
  return `\uFEFF${lines.join('\r\n')}`
}

function timestampFragment(date = new Date()): string {
  return format(date, 'yyyyMMdd-HHmm')
}

function triggerDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadReportCsv(input: ReportExportInput): void {
  const csv = buildReportCsv(input.columns, input.rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  triggerDownload(`reliefcare-${input.reportId}-${timestampFragment()}.csv`, blob)
}

type JsPdfDocument = InstanceType<typeof import('jspdf').jsPDF>

function pageFooter(doc: JsPdfDocument, input: ReportExportInput) {
  const pageCount = doc.getNumberOfPages()
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(110, 118, 129)
    doc.text(
      `ReliefCare — ${input.reportLabel} · Demonstration data`,
      14,
      pageHeight - 6,
    )
    doc.text(
      `Page ${page} of ${pageCount} · Generated ${formatDateTime(input.generatedAt)}`,
      pageWidth - 14,
      pageHeight - 6,
      { align: 'right' },
    )
  }
}

export async function downloadReportPdf(input: ReportExportInput): Promise<void> {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])
  const autoTable = autoTableModule.default

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const marginX = 14
  const contentWidth = pageWidth - marginX * 2

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.setTextColor(17, 24, 39)
  doc.text('ReliefCare — Reporting & Analytics', marginX, 14)

  doc.setFontSize(11)
  doc.setTextColor(24, 52, 82)
  doc.text(input.reportLabel, marginX, 21)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(90, 98, 110)
  let cursorY = 26
  const descriptionLines = doc.splitTextToSize(input.reportDescription, contentWidth) as string[]
  doc.text(descriptionLines, marginX, cursorY)
  cursorY += descriptionLines.length * 4 + 1

  doc.setTextColor(31, 41, 55)
  doc.text(
    `Period: ${input.periodLabel}   ·   Scope: ${input.scopeLabel}   ·   Rows: ${input.rows.length}   ·   Generated: ${formatDateTime(input.generatedAt)}`,
    marginX,
    cursorY,
  )
  cursorY += 5

  const filterLine =
    input.activeFilters.length > 0
      ? `Filters: ${input.activeFilters.map((filter) => `${filter.label}: ${filter.value}`).join('  ·  ')}`
      : 'Filters: none (all data in scope)'
  const filterLines = doc.splitTextToSize(filterLine, contentWidth) as string[]
  doc.text(filterLines, marginX, cursorY)
  cursorY += filterLines.length * 4 + 3

  if (input.summary.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      head: [input.summary.map((item) => item.label)],
      body: [input.summary.map((item) => formatReportValue(item.format, item.value))],
      theme: 'grid',
      margin: { left: marginX, right: marginX },
      styles: { fontSize: 7.4, cellPadding: 1.8, textColor: [31, 41, 55] },
      headStyles: {
        fillColor: [238, 242, 246],
        textColor: [55, 65, 81],
        fontSize: 6.8,
        fontStyle: 'bold',
      },
      bodyStyles: { fontStyle: 'bold', fontSize: 8.2 },
    })
    const summaryEnd = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY
    cursorY = (summaryEnd ?? cursorY) + 6
  }

  if (input.columns.length > 0) {
    const columnStyles: Record<number, { halign?: 'left' | 'right' | 'center' }> = {}
    input.columns.forEach((column, index) => {
      if (column.align === 'right' || ['number', 'currency', 'percent'].includes(column.type)) {
        columnStyles[index] = { halign: 'right' }
      }
    })
    autoTable(doc, {
      startY: cursorY,
      head: [input.columns.map((column) => column.label)],
      body: input.rows.map((row) =>
        input.columns.map((column) => formatReportCell(column, row.cells[column.key] ?? null)),
      ),
      theme: 'grid',
      margin: { left: marginX, right: marginX, bottom: 14 },
      styles: {
        fontSize: 7,
        cellPadding: 1.5,
        overflow: 'linebreak',
        valign: 'middle',
        textColor: [31, 41, 55],
        lineColor: [214, 219, 226],
        lineWidth: 0.1,
      },
      headStyles: {
        fillColor: [24, 52, 82],
        textColor: [255, 255, 255],
        fontSize: 6.8,
        fontStyle: 'bold',
        lineColor: [24, 52, 82],
      },
      alternateRowStyles: { fillColor: [247, 249, 251] },
      columnStyles,
      showHead: 'everyPage',
    })
  } else {
    doc.setFontSize(9)
    doc.setTextColor(90, 98, 110)
    doc.text('No columns are selected for this export.', marginX, cursorY + 4)
  }

  pageFooter(doc, input)
  doc.save(`reliefcare-${input.reportId}-${timestampFragment()}.pdf`)
}
