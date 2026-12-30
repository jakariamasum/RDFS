import type { Metadata } from 'next'

import { SettingsView } from '@/components/administration/settings-view'

export const metadata: Metadata = {
  title: 'System settings',
  description:
    'Workspace configuration — organisation information, regional and currency settings, notifications, role permissions, demo data and application information.',
}

export default function SettingsPage() {
  return <SettingsView />
}
