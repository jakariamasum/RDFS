'use client'

import { useCallback } from 'react'
import { useSWRConfig } from 'swr'

const REFRESH_PREFIXES = ['campaign', 'campaigns', 'activity', 'notifications']

/**
 * Revalidates every campaign-related SWR entry (overview, list, detail,
 * campaign options, audit log and notifications) after a campaign mutation.
 */
export function useCampaignRefresh(): () => Promise<void> {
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
