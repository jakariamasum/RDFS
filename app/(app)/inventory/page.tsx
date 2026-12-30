import type { Metadata } from 'next'

import { InventoryDashboardView } from '@/components/inventory/inventory-dashboard-view'

export const metadata: Metadata = {
  title: 'Inventory',
  description:
    'Inventory overview — stock valuation, available and reserved quantity, low-stock alerts, expiry monitoring and recent stock movements.',
}

export default function InventoryPage() {
  return <InventoryDashboardView />
}
