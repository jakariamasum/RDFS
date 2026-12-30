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

import { ChartEmpty } from '@/components/dashboard/charts/chart-empty'
import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from '@/components/dashboard/charts/chart-theme'
import type { ReportingDivisionPoint } from '@/lib/types'
import { formatBdt, formatNumber } from '@/lib/utils/format'

export function DivisionBarChart({ data }: { data: ReportingDivisionPoint[] }) {
  const chartData = data.slice(0, 10)
  const hasActivity = chartData.some((point) => point.householdsAssisted > 0 || point.beneficiaries > 0)
  if (!hasActivity) {
    return <ChartEmpty label="No household locations recorded in this scope." height={260} />
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Households assisted by division:{' '}
        {chartData
          .map((point) => `${point.division} ${point.householdsAssisted} households, ${point.beneficiaries} registered`)
          .join('; ')}
        .
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-2" />
          Households assisted
        </span>
      </div>
      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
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
              width={88}
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              formatter={(value) => [`${formatNumber(Number(value))} households`, 'Households assisted']}
            />
            <Bar
              dataKey="householdsAssisted"
              fill="var(--chart-2)"
              radius={[0, 4, 4, 0]}
              maxBarSize={16}
              isAnimationActive={false}
              label={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Total value assisted across divisions:{' '}
        <span className="font-medium text-foreground tabular-nums">
          {formatBdt(data.reduce((total, point) => total + point.valueBdt, 0))}
        </span>
      </p>
    </div>
  )
}
