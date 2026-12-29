import type { Metadata } from 'next'

import { DocumentsView } from '@/components/documents/documents-view'

export const metadata: Metadata = {
  title: 'Documents',
  description:
    'Supporting documents attached to households and applications, with safe demo previews and verification.',
}

export default function DocumentsPage() {
  return <DocumentsView />
}
