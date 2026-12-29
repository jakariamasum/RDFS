import { BrandMark } from '@/components/layout/brand'

export function AppLoader({ label = 'Preparing your workspace…' }: { label?: string }) {
  return (
    <div
      className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background"
      role="status"
      aria-live="polite"
    >
      <BrandMark className="size-11" />
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-3.5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary"
        />
        {label}
      </div>
    </div>
  )
}
