import { StatusBadge } from '@/components/shared/status-badge'
import {
  PACKAGE_AVAILABILITY_META,
  RELIEF_PACKAGE_STATUS_META,
} from '@/lib/constants/labels'
import type { PackageAvailabilityState, ReliefPackageStatus } from '@/lib/types'

export function PackageStatusBadge({
  status,
  withDot = true,
}: {
  status: ReliefPackageStatus
  withDot?: boolean
}) {
  const meta = RELIEF_PACKAGE_STATUS_META[status]
  return <StatusBadge label={meta.label} tone={meta.tone} withDot={withDot} />
}

export function PackageAvailabilityBadge({
  availability,
  withDot = true,
}: {
  availability: PackageAvailabilityState
  withDot?: boolean
}) {
  const meta = PACKAGE_AVAILABILITY_META[availability]
  return <StatusBadge label={meta.label} tone={meta.tone} withDot={withDot} />
}
