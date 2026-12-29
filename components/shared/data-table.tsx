'use client'

import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorState } from '@/components/shared/error-state'
import { LoadingSkeleton } from '@/components/shared/loading-skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { SortDirection } from '@/lib/types'
import { cn } from '@/lib/utils'

export interface DataTableColumn<T> {
  id: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  /** Enables server-side sorting for this column when `onSortChange` is supplied. */
  sortKey?: string
  align?: 'left' | 'center' | 'right'
  className?: string
  headerClassName?: string
}

export interface DataTableSort {
  key: string
  direction: SortDirection
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  rows: T[]
  getRowId: (row: T) => string
  caption?: string
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
  /** Rendered in place of rows when the result set is empty. */
  empty?: React.ReactNode
  loadingRows?: number
  sort?: DataTableSort | null
  onSortChange?: (sortKey: string) => void
  /** Typically a `Pagination` element. */
  footer?: React.ReactNode
  className?: string
  rowClassName?: string | ((row: T) => string)
}

const ALIGN_CLASSES = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
} as const

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  caption,
  isLoading,
  error,
  onRetry,
  empty,
  loadingRows = 6,
  sort,
  onSortChange,
  footer,
  className,
  rowClassName,
}: DataTableProps<T>) {
  if (isLoading) {
    return (
      <div className={className}>
        <LoadingSkeleton variant="table" rows={loadingRows} columns={columns.length} label="Loading table" />
      </div>
    )
  }

  if (error && rows.length === 0) {
    return (
      <div className={cn('p-4', className)}>
        <ErrorState error={error} onRetry={onRetry} />
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className={className}>
        {empty ?? (
          <EmptyState
            icon={Inbox}
            title="No records to display"
            description="There is nothing here yet. Adjust your filters or check back once new records are added."
          />
        )}
      </div>
    )
  }

  return (
    <div className={className}>
      <div className="overflow-x-auto">
        <Table>
          {caption && <caption className="sr-only">{caption}</caption>}
          <TableHeader>
            <TableRow>
              {columns.map((column) => {
                const sortable = Boolean(column.sortKey && onSortChange)
                const active = Boolean(sort && column.sortKey && sort.key === column.sortKey)
                const alignClass = ALIGN_CLASSES[column.align ?? 'left']
                return (
                  <TableHead
                    key={column.id}
                    aria-sort={
                      sortable && active
                        ? sort?.direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : sortable
                          ? 'none'
                          : undefined
                    }
                    className={cn(alignClass, column.headerClassName)}
                  >
                    {sortable && column.sortKey ? (
                      <button
                        type="button"
                        onClick={() => onSortChange?.(column.sortKey as string)}
                        className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {column.header}
                        <SortIcon active={active} direction={sort?.direction} />
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-muted-foreground">
                        {column.header}
                      </span>
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={getRowId(row)}
                className={cn(
                  typeof rowClassName === 'function' ? rowClassName(row) : rowClassName,
                )}
              >
                {columns.map((column) => (
                  <TableCell
                    key={column.id}
                    className={cn('align-top', ALIGN_CLASSES[column.align ?? 'left'], column.className)}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {footer}
    </div>
  )
}

function SortIcon({ active, direction }: { active: boolean; direction?: SortDirection }) {
  const Icon = !active ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown
  return (
    <Icon
      aria-hidden="true"
      className={cn('size-3.5', active ? 'text-primary' : 'text-muted-foreground/50')}
    />
  )
}
