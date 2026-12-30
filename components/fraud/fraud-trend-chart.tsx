'use client'

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from '@/components/dashboard/charts/chart-theme'
import type { FraudAlertTrendPoint } from '@/lib/types'

export function FraudTrendChart({ data }: { data: FraudAlertTrendPoint[] }) {
  const hasAlerts = data.some((point) => point.total > 0)
  if (!hasAlerts) {
    return (
      <div className="flex h-[230px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
        No alerts were detected in the last six months.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Fraud alerts detected per month:{' '}
        {data
          .map(
            (point) =>
              `${point.label}, ${point.total} detected, ${point.critical} critical, ${point.resolved} resolved`,
          )
          .join('; ')}
        .
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-4" />
          Alerts detected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-destructive" />
          Critical
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-success" />
          Resolved
        </span>
      </div>
      <div className="h-[230px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={CHART_GRID_STROKE} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: CHART_GRID_STROKE }}
              dy={6}
            />
            <YAxis
              allowDecimals={false}
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              formatter={(value, name) => [
                `${value} alert${Number(value) === 1 ? '' : 's'}`,
                name === 'total'
                  ? 'Detected'
                  : name === 'critical'
                    ? 'Critical'
                    : 'Resolved',
              ]}
            />
            <Bar
              dataKey="total"
              fill="var(--chart-4)"
              radius={[4, 4, 0, 0]}
              maxBarSize={26}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="critical"
              stroke="var(--destructive)"
              strokeWidth={2}
              dot={{ r: 2.5, fill: 'var(--destructive)', strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="resolved"
              stroke="var(--success)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={{ r: 2.5, fill: 'var(--success)', strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
