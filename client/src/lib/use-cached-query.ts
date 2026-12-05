import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { cacheGet, cacheSet } from './db'
import { useOnlineStatus } from './sync'

export function useCachedQuery<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { staleTime?: number; enabled?: boolean },
) {
  const online = useOnlineStatus()
  const [cached, setCached] = useState<T | null>(null)

  const query = useQuery({
    queryKey: [key],
    queryFn: async () => {
      const data = await fetcher()
      await cacheSet(key, data)
      setCached(data)
      return data
    },
    staleTime: options?.staleTime ?? 30_000,
    retry: online ? 1 : 0,
    enabled: options?.enabled ?? true,
  })

  useEffect(() => {
    if (query.isError && !cached) {
      let active = true
      void cacheGet<T>(key).then((value) => {
        if (active) setCached(value)
      })
      return () => {
        active = false
      }
    }
  }, [query.isError, key, cached])

  return {
    data: (query.data ?? cached ?? undefined) as T | undefined,
    isLoading: query.isLoading && !cached,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  }
}
