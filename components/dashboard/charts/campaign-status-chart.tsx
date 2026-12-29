'use client'

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import { CAMPAIGN_STATUS_META } from '@/lib/constants/labels'
import type { CampaignStatus, CampaignStatusSlice } from '@/lib/types'
import { ChartEmpty } from './chart-empty'
import { CHART_TOOLTIP_LABEL_STYLE, CHART_TOOLTIP_STYLE } from './chart-theme'

const STATUS_COLORS: Record<CampaignStatus, string> = {
  ACTIVE: 'var(--chart-1)',
  PAUSED: 'var(--chart-3)',
  DRAFT: 'var(--chart-5)',
  COMPLETED: 'var(--chart-2)',
  CANCELLED: 'var(--destructive)',
}

export function CampaignStatusChart({ data }: { data: CampaignStatusSlice[] }) {
  const total = data.reduce((sum, slice) => sum + slice.count, 0)
  if (total === 0) {
    return <ChartEmpty label="No campaigns in this scope." height={250} />
  }

  return (
    <div className="space-y-4">
      <p className="sr-only">
        Campaign status distribution:{' '}
        {data
          .map((slice) => `${CAMPAIGN_STATUS_META[slice.status].label} ${slice.count}`)
          .join(', ')}
        .
      </p>
      <div className="relative h-[178px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="status"
              innerRadius={56}
              outerRadius={80}
              paddingAngle={2}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((slice) => (
                <Cell key={slice.status} fill={STATUS_COLORS[slice.status]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              formatter={(value, name) => [
                `${value} campaigns`,
                CAMPAIGN_STATUS_META[name as CampaignStatus]?.label ?? String(name),
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl leading-none font-semibold text-foreground tabular-nums">
            {total}
          </span>
          <span className="mt-1 text-[11px] text-muted-foreground">
            {total === 1 ? 'Campaign' : 'Campaigns'}
          </span>
        </div>
      </div>
      <ul className="space-y-2">
        {data.map((slice) => {
          const meta = CAMPAIGN_STATUS_META[slice.status]
          const percent = Math.round((slice.count / total) * 100)
          return (
            <li key={slice.status} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: STATUS_COLORS[slice.status] }}
                />
                {meta.label}
              </span>
              <span className="font-medium text-foreground tabular-nums">
                {slice.count}
                <span className="font-normal text-muted-foreground"> · {percent}%</span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
