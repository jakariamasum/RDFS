import type { Metadata } from 'next'

import { ProfileView } from '@/components/profile/profile-view'

export const metadata: Metadata = {
  title: 'My profile',
  description: 'Your demo account, active session and role permissions.',
}

export default function ProfilePage() {
  return <ProfileView />
}
