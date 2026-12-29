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

import type { MonthlyDistributionPoint } from '@/lib/types'
import { ChartEmpty } from './chart-empty'
import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from './chart-theme'

export function MonthlyDistributionChart({ data }: { data: MonthlyDistributionPoint[] }) {
  const hasActivity = data.some((point) => point.delivered > 0 || point.scheduled > 0)
  if (!hasActivity) {
    return <ChartEmpty label="No distribution activity in this period." />
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Monthly distribution trend:{' '}
        {data
          .map(
            (point) =>
              `${point.label}, ${point.delivered} packages delivered, ${point.scheduled} scheduled`,
          )
          .join('; ')}
        .
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-1" />
          Delivered packages
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-chart-2" />
          Scheduled distributions
        </span>
      </div>
      <div className="h-[250px] w-full">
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
                `${value} packages`,
                name === 'delivered' ? 'Delivered' : 'Scheduled',
              ]}
            />
            <Bar
              dataKey="delivered"
              fill="var(--chart-1)"
              radius={[4, 4, 0, 0]}
              maxBarSize={26}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="scheduled"
              stroke="var(--chart-2)"
              strokeWidth={2}
              dot={{ r: 2.5, fill: 'var(--chart-2)', strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
