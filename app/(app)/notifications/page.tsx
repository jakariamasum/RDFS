import type { Metadata } from 'next'

import { NotificationsView } from '@/components/notifications/notifications-view'

export const metadata: Metadata = {
  title: 'Notification center',
  description:
    'Notification center — read and unread updates, categories, history, related record navigation and notification preferences with clearly labelled simulated email, SMS and push channels.',
}

export default function NotificationsPage() {
  return <NotificationsView />
}
