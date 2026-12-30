'use client'

import {
  Area,
  AreaChart,
  CartesianGrid,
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
import { formatBdt, formatBdtCompact } from '@/lib/utils/format'

export function DistributionValueChart({ data }: { data: ReportingTrendPoint[] }) {
  const hasValue = data.some((point) => point.valueBdt > 0)
  if (!hasValue) {
    return (
      <ChartEmpty
        label="No completed distribution value was recorded in this period."
        height={260}
      />
    )
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Completed distribution value per month:{' '}
        {data.map((point) => `${point.label} ${formatBdt(point.valueBdt)}`).join('; ')}.
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-1" />
          Estimated value handed over
        </span>
      </div>
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 14, left: -4, bottom: 0 }}>
            <defs>
              <linearGradient id="reportValueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART_GRID_STROKE} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: CHART_GRID_STROKE }}
              minTickGap={12}
            />
            <YAxis
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={68}
              tickFormatter={(value) => formatBdtCompact(Number(value))}
            />
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              formatter={(value) => [formatBdt(Number(value)), 'Distribution value']}
            />
            <Area
              type="monotone"
              dataKey="valueBdt"
              name="Distribution value"
              stroke="var(--chart-1)"
              strokeWidth={2}
              fill="url(#reportValueFill)"
              activeDot={{ r: 4, strokeWidth: 0 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
