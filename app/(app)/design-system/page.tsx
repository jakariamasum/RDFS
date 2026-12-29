import type { Metadata } from 'next'

import { DesignSystemView } from '@/components/design-system/design-system-view'

export const metadata: Metadata = {
  title: 'Design system',
  description: 'ReliefCare UI tokens, shared components and interaction patterns.',
}

export default function DesignSystemPage() {
  return <DesignSystemView />
}
