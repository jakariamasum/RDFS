'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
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
import { APPLICATION_STATUS_META } from '@/lib/constants/labels'
import type { ApplicationStatus } from '@/lib/types'

const APPLICATION_COLORS: Record<ApplicationStatus, string> = {
  DRAFT: 'var(--muted-foreground)',
  SUBMITTED: 'var(--chart-5)',
  UNDER_REVIEW: 'var(--chart-3)',
  PENDING_VERIFICATION: 'var(--chart-3)',
  VERIFIED: 'var(--chart-2)',
  ELIGIBLE: 'var(--chart-1)',
  INELIGIBLE: 'var(--chart-4)',
  REJECTED: 'var(--chart-4)',
}

export interface ApplicationChartDatum {
  status: ApplicationStatus
  label: string
  count: number
}

export function CampaignApplicationsChart({ data }: { data: ApplicationChartDatum[] }) {
  const total = data.reduce((sum, item) => sum + item.count, 0)
  if (total === 0) {
    return <ChartEmpty label="No applications recorded for this campaign." height={220} />
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Applications by status:{' '}
        {data.map((item) => `${item.label} ${item.count}`).join(', ')}.
      </p>
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
              formatter={(value, _name, item) => [
                `${value} application${value === 1 ? '' : 's'}`,
                APPLICATION_STATUS_META[(item.payload as ApplicationChartDatum).status]?.label ??
                  'Applications',
              ]}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false}>
              {data.map((item) => (
                <Cell key={item.status} fill={APPLICATION_COLORS[item.status]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export interface EligibilityChartDatum {
  key: 'eligible' | 'pending' | 'notEligible'
  label: string
  value: number
  color: string
}

export function CampaignEligibilityChart({ data }: { data: EligibilityChartDatum[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0)
  if (total === 0) {
    return <ChartEmpty label="No households linked for eligibility evaluation." height={220} />
  }
  const visible = data.filter((item) => item.value > 0)

  return (
    <div className="space-y-4">
      <p className="sr-only">
        Eligibility evaluation:{' '}
        {data.map((item) => `${item.label} ${item.value}`).join(', ')}.
      </p>
      <div className="relative h-[180px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={visible}
              dataKey="value"
              nameKey="label"
              innerRadius={54}
              outerRadius={78}
              paddingAngle={2}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {visible.map((item) => (
                <Cell key={item.key} fill={item.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              formatter={(value, name) => [
                `${value} household${value === 1 ? '' : 's'}`,
                String(name),
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl leading-none font-semibold text-foreground tabular-nums">
            {total}
          </span>
          <span className="mt-1 text-[11px] text-muted-foreground">
            {total === 1 ? 'Household' : 'Households'}
          </span>
        </div>
      </div>
      <ul className="space-y-2">
        {data.map((item) => {
          const percent = Math.round((item.value / total) * 100)
          return (
            <li key={item.key} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: item.color }}
                />
                {item.label}
              </span>
              <span className="font-medium text-foreground tabular-nums">
                {item.value}
                <span className="font-normal text-muted-foreground"> · {percent}%</span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
