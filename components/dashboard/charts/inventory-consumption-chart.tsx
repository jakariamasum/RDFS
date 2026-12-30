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

import { INVENTORY_CATEGORY_LABELS } from '@/lib/constants/labels'
import type { InventoryCategory, InventoryConsumptionPoint } from '@/lib/types'
import { formatBdtCompact } from '@/lib/utils/format'
import { ChartEmpty } from './chart-empty'
import {
  CHART_AXIS_TICK,
  CHART_GRID_STROKE,
  CHART_TOOLTIP_LABEL_STYLE,
  CHART_TOOLTIP_STYLE,
} from './chart-theme'

const SHORT_LABELS: Record<InventoryCategory, string> = {
  FOOD: 'Food',
  WATER: 'Water',
  MEDICINE: 'Medicine',
  HYGIENE: 'Hygiene',
  CLOTHING: 'Clothing',
  SHELTER: 'Shelter',
  OTHER: 'Other',
}

export function InventoryConsumptionChart({
  data,
}: {
  data: InventoryConsumptionPoint[]
}) {
  if (data.length === 0) {
    return <ChartEmpty label="No relief items were delivered in this period." />
  }

  return (
    <div className="space-y-3">
      <p className="sr-only">
        Inventory consumption by category:{' '}
        {data
          .map(
            (point) =>
              `${INVENTORY_CATEGORY_LABELS[point.category]}, ${formatBdtCompact(point.valueBdt)} delivered`,
          )
          .join('; ')}
        .
      </p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-1" />
          Value of items delivered, by inventory category
        </span>
      </div>
      <div className="h-[230px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
            <CartesianGrid stroke={CHART_GRID_STROKE} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="category"
              interval={0}
              tickFormatter={(value) => SHORT_LABELS[value as InventoryCategory] ?? String(value)}
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: CHART_GRID_STROKE }}
              dy={6}
            />
            <YAxis
              tickFormatter={(value) => formatBdtCompact(Number(value)).replace('Tk ', '')}
              tick={CHART_AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={50}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
              contentStyle={CHART_TOOLTIP_STYLE}
              labelStyle={CHART_TOOLTIP_LABEL_STYLE}
              itemStyle={{ padding: 0 }}
              labelFormatter={(label) =>
                INVENTORY_CATEGORY_LABELS[label as InventoryCategory] ?? String(label)
              }
              formatter={(value) => [formatBdtCompact(Number(value)), 'Delivered value']}
            />
            <Bar
              dataKey="valueBdt"
              fill="var(--chart-1)"
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
