import type { Metadata } from 'next'

import { InventoryItemsView } from '@/components/inventory/inventory-items-view'

export const metadata: Metadata = {
  title: 'Inventory items',
  description:
    'Browse relief inventory items with available quantity, reserved stock, minimum level, storage location, unit cost, expiry and status.',
}

export default function InventoryItemsPage() {
  return <InventoryItemsView />
}
