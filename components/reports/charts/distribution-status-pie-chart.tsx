'use client'

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import { ChartEmpty } from '@/components/dashboard/charts/chart-empty'
import {
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from '@/components/dashboard/charts/chart-theme'
import type { ReportingStatusSlice } from '@/lib/types'
import { formatNumber } from '@/lib/utils/format'

const SLICE_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

export function DistributionStatusPieChart({ data }: { data: ReportingStatusSlice[] }) {
  const total = data.reduce((sum, slice) => sum + slice.count, 0)
  if (data.length === 0 || total === 0) {
    return <ChartEmpty label="No distribution records in this scope." height={260} />
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Distribution records by status:{' '}
        {data.map((slice) => `${slice.label} ${slice.count}`).join('; ')}. Total {total}.
      </p>
      <div className="relative mx-auto h-[220px] w-full max-w-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="label"
              innerRadius={56}
              outerRadius={84}
              paddingAngle={2}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {data.map((slice, index) => (
                <Cell key={slice.status} fill={SLICE_COLORS[index % SLICE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              formatter={(value, name) => [
                `${formatNumber(Number(value))} records`,
                String(name),
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums">
            {formatNumber(total)}
          </span>
          <span className="mt-1 text-[11px] text-muted-foreground">distributions</span>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
        {data.map((slice, index) => (
          <li key={slice.status} className="flex items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: SLICE_COLORS[index % SLICE_COLORS.length] }}
              />
              <span className="truncate">{slice.label}</span>
            </span>
            <span className="shrink-0 font-medium text-foreground tabular-nums">
              {formatNumber(slice.count)}
              <span className="ml-1 font-normal text-muted-foreground">
                {Math.round((slice.count / total) * 100)}%
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
