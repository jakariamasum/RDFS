'use client'

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { ChartEmpty } from '@/components/dashboard/charts/chart-empty'
import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from '@/components/dashboard/charts/chart-theme'
import type { ReportingTrendPoint } from '@/lib/types'
import { formatNumber } from '@/lib/utils/format'

const SERIES = [
  { key: 'registrations', label: 'Registrations', color: 'var(--chart-2)' },
  { key: 'applications', label: 'Applications', color: 'var(--chart-3)' },
  { key: 'distributions', label: 'Completed distributions', color: 'var(--chart-1)' },
] as const

export function ActivityTrendChart({ data }: { data: ReportingTrendPoint[] }) {
  const hasActivity = data.some(
    (point) => point.registrations + point.applications + point.distributions > 0,
  )
  if (!hasActivity) {
    return (
      <ChartEmpty
        label="No registrations, applications or distributions were recorded in this period."
        height={260}
      />
    )
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Monthly activity trend:{' '}
        {data
          .map(
            (point) =>
              `${point.label}, ${point.registrations} registrations, ${point.applications} applications, ${point.distributions} completed distributions`,
          )
          .join('; ')}
        .
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((series) => (
          <span key={series.key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-0.5 w-4 rounded-full"
              style={{ backgroundColor: series.color }}
            />
            {series.label}
          </span>
        ))}
      </div>
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 14, left: -18, bottom: 0 }}>
            <CartesianGrid stroke={CHART_GRID_STROKE} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: CHART_GRID_STROKE }}
              minTickGap={12}
            />
            <YAxis
              allowDecimals={false}
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={42}
            />
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              formatter={(value, name) => [formatNumber(Number(value)), String(name)]}
            />
            {SERIES.map((series) => (
              <Line
                key={series.key}
                type="monotone"
                dataKey={series.key}
                name={series.label}
                stroke={series.color}
                strokeWidth={2}
                dot={{ r: 2.5, strokeWidth: 0, fill: series.color }}
                activeDot={{ r: 4, strokeWidth: 0 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
