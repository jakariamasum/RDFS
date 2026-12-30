import type { Metadata } from 'next'

import { InventoryTransactionsView } from '@/components/inventory/inventory-transactions-view'

export const metadata: Metadata = {
  title: 'Stock transactions',
  description:
    'Stock transaction history — every stock receipt, adjustment, transfer, reservation, release and distribution.',
}

export default async function InventoryTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ itemId?: string | string[] }>
}) {
  const resolved = await searchParams
  const itemId = Array.isArray(resolved.itemId) ? resolved.itemId[0] : resolved.itemId
  return <InventoryTransactionsView initialItemId={itemId} />
}
