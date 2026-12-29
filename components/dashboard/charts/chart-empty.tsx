export function ChartEmpty({ label, height = 260 }: { label: string; height?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-lg border border-dashed border-border bg-muted/25 px-4 text-center text-xs leading-relaxed text-muted-foreground"
      style={{ height }}
    >
      {label}
    </div>
  )
}
