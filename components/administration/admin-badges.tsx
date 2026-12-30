import { StatusBadge } from '@/components/shared/status-badge'
import { ROLE_LABELS, WORK_STATUS_META } from '@/lib/constants/labels'
import type { Role, WorkStatus } from '@/lib/types'

const ROLE_TONES: Record<Role, 'navy' | 'info' | 'neutral'> = {
  ADMIN: 'navy',
  FIELD_OFFICER: 'info',
  BENEFICIARY: 'neutral',
}

export function RoleBadge({ role }: { role: Role }) {
  return <StatusBadge label={ROLE_LABELS[role]} tone={ROLE_TONES[role]} withDot={false} />
}

export function AccountStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <StatusBadge
      label={isActive ? 'Active' : 'Deactivated'}
      tone={isActive ? 'success' : 'neutral'}
    />
  )
}

export function WorkStatusBadge({ status }: { status: WorkStatus }) {
  const meta = WORK_STATUS_META[status]
  return <StatusBadge label={meta.label} tone={meta.tone} />
}

export function DemoAccountBadge() {
  return <StatusBadge label="Demo sign-in" tone="warning" withDot={false} />
}
