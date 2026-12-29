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

import type { RegistrationTrendPoint } from '@/lib/types'
import { ChartEmpty } from './chart-empty'
import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from './chart-theme'

export function RegistrationTrendChart({ data }: { data: RegistrationTrendPoint[] }) {
  const hasActivity = data.some((point) => point.registered > 0 || point.verified > 0)
  if (!hasActivity) {
    return <ChartEmpty label="No household registrations in this period." />
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Household registration trend:{' '}
        {data
          .map(
            (point) =>
              `${point.label}, ${point.registered} registered, ${point.verified} verified`,
          )
          .join('; ')}
        .
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-1" />
          Households registered
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-2" />
          Households verified
        </span>
      </div>
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="registration-area-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.32} />
                <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="verification-area-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.22} />
                <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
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
              cursor={{ stroke: CHART_GRID_STROKE, strokeWidth: 1 }}
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              formatter={(value, name) => [
                `${value} households`,
                name === 'registered' ? 'Registered' : 'Verified',
              ]}
            />
            <Area
              type="monotone"
              dataKey="registered"
              stroke="var(--chart-1)"
              strokeWidth={2}
              fill="url(#registration-area-fill)"
              activeDot={{ r: 3.5 }}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="verified"
              stroke="var(--chart-2)"
              strokeWidth={2}
              fill="url(#verification-area-fill)"
              activeDot={{ r: 3.5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
