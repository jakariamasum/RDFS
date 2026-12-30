'use client'

import { useCallback } from 'react'
import { useSWRConfig } from 'swr'

const REFRESH_PREFIXES = [
  'beneficiaries',
  'beneficiary',
  'applications',
  'application',
  'documents',
  'document',
  'campaign',
  'campaigns',
  'activity',
  'notification',
  'notifications',
  'staff',
  'portal',
  'dashboard',
  'verification',
  'eligibility',
  'inventory',
  'relief-package',
  'package',
  'distribution',
  'eligible-beneficiaries',
  'entitlement',
  'fraud',
  'complaint',
  'complaints',
  'user',
  'users',
  'field-officer',
  'settings',
  'demo',
]

/**
 * Revalidates every intake-related SWR entry (registry, profiles, applications,
 * documents, campaign tabs, dashboards, audit feed and notifications) after a
 * beneficiary, application or document mutation.
 */
export function useIntakeRefresh(): () => Promise<void> {
  const { mutate } = useSWRConfig()
  return useCallback(async () => {
    await mutate(
      (key) =>
        Array.isArray(key) &&
        typeof key[0] === 'string' &&
        REFRESH_PREFIXES.some((prefix) => (key[0] as string).startsWith(prefix)),
      undefined,
      { revalidate: true },
    )
  }, [mutate])
}
