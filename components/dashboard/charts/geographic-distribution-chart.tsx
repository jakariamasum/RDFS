'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { GeographicDistributionPoint } from '@/lib/types'
import { ChartEmpty } from './chart-empty'
import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from './chart-theme'

export function GeographicDistributionChart({
  data,
}: {
  data: GeographicDistributionPoint[]
}) {
  if (data.length === 0) {
    return <ChartEmpty label="No household locations recorded in this scope." height={250} />
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Registered households by division:{' '}
        {data.map((point) => `${point.division} ${point.count}`).join(', ')}.
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-2" />
          Registered households by division
        </span>
      </div>
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
            barCategoryGap={8}
          >
            <CartesianGrid stroke={CHART_GRID_STROKE} strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: CHART_GRID_STROKE }}
            />
            <YAxis
              type="category"
              dataKey="division"
              width={82}
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              formatter={(value) => [`${value} households`, 'Registered']}
            />
            <Bar
              dataKey="count"
              fill="var(--chart-2)"
              radius={[0, 4, 4, 0]}
              maxBarSize={16}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
