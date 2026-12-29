'use client'

import { Boxes } from 'lucide-react'

import { EmptyState } from '@/components/shared/empty-state'
import { SectionPanel } from '@/components/shared/section-panel'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { INVENTORY_CATEGORY_LABELS, INVENTORY_UNIT_LABELS } from '@/lib/constants/labels'
import type { CampaignDetailData } from '@/lib/types'
import { formatBdt, formatNumber } from '@/lib/utils/format'

export function CampaignInventoryTab({ data }: { data: CampaignDetailData }) {
  const rows = data.inventory

  return (
    <SectionPanel
      title="Inventory for this campaign"
      description="Relief items committed to the campaign, derived from its distribution records and current stock."
      bodyClassName="px-0 pb-0 pt-2"
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No inventory allocated yet"
          description="Inventory items appear here once distributions are scheduled or delivered for this campaign."
          compact
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[220px] pl-5">Item</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Delivered</TableHead>
                <TableHead className="text-right">Planned</TableHead>
                <TableHead className="text-right">Total value</TableHead>
                <TableHead className="text-right">Households</TableHead>
                <TableHead className="text-right">On hand</TableHead>
                <TableHead className="min-w-[180px] pr-5">Warehouse</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.inventoryItemId}>
                  <TableCell className="align-top whitespace-normal pl-5">
                    <p className="text-sm font-medium text-foreground">{row.name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{row.sku}</p>
                  </TableCell>
                  <TableCell className="align-top text-sm whitespace-normal text-foreground">
                    {INVENTORY_CATEGORY_LABELS[row.category]}
                  </TableCell>
                  <TableCell className="align-top text-sm whitespace-nowrap text-foreground tabular-nums">
                    {formatNumber(row.deliveredQuantity)} {INVENTORY_UNIT_LABELS[row.unit]}
                  </TableCell>
                  <TableCell className="align-top text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                    {formatNumber(row.plannedQuantity)} {INVENTORY_UNIT_LABELS[row.unit]}
                  </TableCell>
                  <TableCell className="align-top text-sm whitespace-nowrap text-foreground tabular-nums">
                    {formatBdt(row.valueBdt)}
                  </TableCell>
                  <TableCell className="align-top text-right text-sm text-foreground tabular-nums">
                    {formatNumber(row.householdCount)}
                  </TableCell>
                  <TableCell className="align-top text-right text-xs whitespace-nowrap tabular-nums">
                    <p className="text-sm text-foreground">{formatNumber(row.quantityOnHand)}</p>
                    <p className="mt-0.5 text-muted-foreground">
                      {formatNumber(row.quantityReserved)} reserved
                    </p>
                  </TableCell>
                  <TableCell className="align-top pr-5 text-xs leading-relaxed whitespace-normal text-muted-foreground">
                    {row.warehouse}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </SectionPanel>
  )
}
