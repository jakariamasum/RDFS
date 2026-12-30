import type { Metadata } from 'next'

import { InventoryItemDetailView } from '@/components/inventory/inventory-item-detail-view'

export const metadata: Metadata = {
  title: 'Inventory item',
  description:
    'Inventory item details — stock position, minimum level, expiry, relief package usage and the full stock transaction ledger.',
}

export default async function InventoryItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <InventoryItemDetailView itemId={id} />
}
