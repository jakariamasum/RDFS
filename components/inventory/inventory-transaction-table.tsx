import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { StockDirection, TransactionTypeBadge } from '@/components/inventory/inventory-status'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { InventoryTransaction } from '@/lib/types'
import { formatDateTime, formatNumber } from '@/lib/utils/format'

interface InventoryTransactionTableProps {
  transactions: InventoryTransaction[]
  /** Shows the item column (used on the workspace-wide ledger). */
  showItem?: boolean
  /** Links item names/codes to the item detail page. */
  linkItems?: boolean
  caption?: string
}

export function InventoryTransactionTable({
  transactions,
  showItem = false,
  linkItems = true,
  caption = 'Inventory stock transactions',
}: InventoryTransactionTableProps) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-[150px] pl-5">Transaction</TableHead>
            {showItem && <TableHead className="min-w-[200px]">Item</TableHead>}
            <TableHead className="min-w-[150px]">Type</TableHead>
            <TableHead className="text-right">Quantity</TableHead>
            <TableHead className="min-w-[130px] text-right">Available stock</TableHead>
            <TableHead className="min-w-[170px]">Location</TableHead>
            <TableHead className="min-w-[220px] pr-5">Responsible · reason</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell className="align-top pl-5 whitespace-normal">
                <p className="font-mono text-[11px] font-medium text-primary">{entry.code}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                  {formatDateTime(entry.createdAt)}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                  Ref {entry.reference ?? '—'}
                </p>
              </TableCell>
              {showItem && (
                <TableCell className="align-top whitespace-normal">
                  {linkItems ? (
                    <Link
                      href={`/inventory/items/${entry.itemId}`}
                      className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                    >
                      {entry.itemName}
                    </Link>
                  ) : (
                    <p className="text-sm font-medium text-foreground">{entry.itemName}</p>
                  )}
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">{entry.itemCode}</p>
                </TableCell>
              )}
              <TableCell className="align-top whitespace-normal">
                <TransactionTypeBadge type={entry.type} />
              </TableCell>
              <TableCell className="align-top text-right whitespace-nowrap">
                <StockDirection direction={entry.direction} quantity={entry.quantity} className="justify-end text-sm" />
              </TableCell>
              <TableCell className="align-top text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  {formatNumber(entry.previousQuantity)}
                  <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
                  <span className="font-medium text-foreground">{formatNumber(entry.newQuantity)}</span>
                </span>
              </TableCell>
              <TableCell className="align-top text-xs leading-relaxed whitespace-normal text-foreground">
                <p>{entry.location}</p>
                {entry.destinationLocation && (
                  <p className="mt-0.5 text-muted-foreground">→ {entry.destinationLocation}</p>
                )}
              </TableCell>
              <TableCell className="align-top pr-5 whitespace-normal">
                <p className="text-xs font-medium text-foreground">{entry.responsibleUserName}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{entry.reason}</p>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
