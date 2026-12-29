import { LoadingSkeleton } from '@/components/shared/loading-skeleton'

interface TableSkeletonProps {
  rows?: number
  columns?: number
}

/** @deprecated Use `LoadingSkeleton` with `variant="table"`. */
export function TableSkeleton({ rows = 6, columns = 5 }: TableSkeletonProps) {
  return <LoadingSkeleton variant="table" rows={rows} columns={columns} label="Loading table" />
}
