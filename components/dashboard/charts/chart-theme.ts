import type { CSSProperties } from 'react'

export const CHART_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--popover-foreground)',
  boxShadow: '0 4px 12px oklch(0.2 0.03 258 / 0.12)',
}

export const CHART_TOOLTIP_LABEL_STYLE: CSSProperties = {
  color: 'var(--popover-foreground)',
  fontWeight: 600,
  marginBottom: 4,
}

export const CHART_AXIS_TICK = { fill: 'var(--muted-foreground)', fontSize: 11 }

export const CHART_GRID_STROKE = 'var(--border)'
