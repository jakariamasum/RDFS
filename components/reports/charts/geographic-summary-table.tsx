'use client'

import { Fragment, useMemo } from 'react'
import { MapPin } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import type { ReportingGeographicRow } from '@/lib/types'
import { formatBdt, formatNumber } from '@/lib/utils/format'

export function GeographicSummaryTable({ rows }: { rows: ReportingGeographicRow[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, ReportingGeographicRow[]>()
    rows.forEach((row) => {
      const list = map.get(row.division)
      if (list) list.push(row)
      else map.set(row.division, [row])
    })
    return Array.from(map.entries())
  }, [rows])

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={MapPin}
        title="No geographic data in this scope"
        description="Location breakdowns appear once households and distributions fall inside the selected filters."
        compact
      />
    )
  }

  const totals = rows.reduce(
    (accumulator, row) => ({
      beneficiaries: accumulator.beneficiaries + row.beneficiaries,
      verifiedBeneficiaries: accumulator.verifiedBeneficiaries + row.verifiedBeneficiaries,
      householdsAssisted: accumulator.householdsAssisted + row.householdsAssisted,
      distributions: accumulator.distributions + row.distributions,
      valueBdt: accumulator.valueBdt + row.valueBdt,
    }),
    { beneficiaries: 0, verifiedBeneficiaries: 0, householdsAssisted: 0, distributions: 0, valueBdt: 0 },
  )

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">
          Administrative location breakdown of registered households, verified households, households
          assisted, completed distributions and distribution value by division and district.
        </caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="px-3 py-2 font-medium first:pl-0">
              Division
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              District
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Registered
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Verified
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Households assisted
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Distributions
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium last:pr-0">
              Value (BDT)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {groups.map(([division, districtRows]) => (
            <Fragment key={division}>
              {districtRows.map((row, index) => (
                <tr key={`${division}-${row.district}`} className="align-top">
                  {index === 0 && (
                    <th
                      scope="rowgroup"
                      rowSpan={districtRows.length}
                      className="px-3 py-2.5 text-left align-top text-sm font-medium text-foreground first:pl-0"
                    >
                      {division}
                    </th>
                  )}
                  <td className="px-3 py-2.5 text-sm text-muted-foreground">{row.district}</td>
                  <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                    {formatNumber(row.beneficiaries)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                    {formatNumber(row.verifiedBeneficiaries)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                    {formatNumber(row.householdsAssisted)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
                    {formatNumber(row.distributions)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums last:pr-0">
                    {formatBdt(row.valueBdt)}
                  </td>
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-border font-medium">
            <th scope="row" colSpan={2} className="px-3 py-2.5 text-left text-xs text-muted-foreground first:pl-0">
              All divisions
            </th>
            <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
              {formatNumber(totals.beneficiaries)}
            </td>
            <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
              {formatNumber(totals.verifiedBeneficiaries)}
            </td>
            <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
              {formatNumber(totals.householdsAssisted)}
            </td>
            <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums">
              {formatNumber(totals.distributions)}
            </td>
            <td className="px-3 py-2.5 text-right text-sm text-foreground tabular-nums last:pr-0">
              {formatBdt(totals.valueBdt)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
