import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export type LoadingSkeletonVariant = 'page' | 'table' | 'cards' | 'list' | 'form' | 'detail'

interface LoadingSkeletonProps {
  variant?: LoadingSkeletonVariant
  /** Row, card or field count depending on the variant. */
  rows?: number
  columns?: number
  className?: string
  label?: string
}

/**
 * Shared loading state for every module. Mirrors the shape of the content that
 * is about to appear so layout does not jump when data resolves.
 */
export function LoadingSkeleton({
  variant = 'cards',
  rows = 5,
  columns = 4,
  className,
  label = 'Loading content',
}: LoadingSkeletonProps) {
  return (
    <div role="status" aria-live="polite" className={cn('w-full', className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">
        {variant === 'page' && (
          <div className="space-y-6">
            <div className="space-y-2">
              <Skeleton className="h-7 w-56" />
              <Skeleton className="h-4 w-full max-w-md" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-[124px] rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-[74px] rounded-xl" />
            <div className="grid gap-4 lg:grid-cols-3">
              <Skeleton className="h-[340px] rounded-xl lg:col-span-2" />
              <Skeleton className="h-[340px] rounded-xl" />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <Skeleton className="h-[320px] rounded-xl lg:col-span-2" />
              <Skeleton className="h-[320px] rounded-xl" />
            </div>
          </div>
        )}

        {variant === 'table' && (
          <div className="divide-y divide-border">
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <div key={rowIndex} className="flex items-center gap-6 px-4 py-3.5">
                {Array.from({ length: columns }).map((__, columnIndex) => (
                  <Skeleton
                    key={columnIndex}
                    className={columnIndex === 0 ? 'h-4 w-44' : 'h-4 flex-1'}
                  />
                ))}
              </div>
            ))}
          </div>
        )}

        {variant === 'cards' && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: rows }).map((_, index) => (
              <Skeleton key={index} className="h-[124px] rounded-xl" />
            ))}
          </div>
        )}

        {variant === 'list' && (
          <div className="space-y-3.5">
            {Array.from({ length: rows }).map((_, index) => (
              <div key={index} className="space-y-1.5">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3 w-full max-w-sm" />
              </div>
            ))}
          </div>
        )}

        {variant === 'form' && (
          <div className="grid gap-5 sm:grid-cols-2">
            {Array.from({ length: rows }).map((_, index) => (
              <div key={index} className={cn('space-y-2', index === 0 && 'sm:col-span-2')}>
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-8 w-full rounded-lg" />
              </div>
            ))}
          </div>
        )}

        {variant === 'detail' && (
          <div className="space-y-5">
            <Skeleton className="h-5 w-40" />
            <div className="grid grid-cols-2 gap-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="space-y-1.5">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-28" />
                </div>
              ))}
            </div>
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        )}
      </div>
    </div>
  )
}
