'use client'

import useSWR, { type SWRConfiguration, type SWRResponse } from 'swr'

/**
 * Thin SWR wrapper for the async service layer.
 *
 * Keys must be serialisable (string or array of primitives) so cache entries
 * stay stable between renders. Pass `null` as the key to skip fetching.
 */
export function useServiceQuery<T>(
  key: string | unknown[] | null,
  fetcher: () => Promise<T>,
  config?: SWRConfiguration<T>,
): SWRResponse<T> {
  return useSWR<T>(key, fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    ...config,
  })
}
