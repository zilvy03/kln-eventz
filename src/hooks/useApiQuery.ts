import { useQuery } from '@tanstack/react-query'
import { useDB } from '@/services/store'

/**
 * Wraps TanStack Query for mock reads. The store version is part of the key so cached
 * data refreshes whenever shared demo state changes (replace with real invalidation on the backend).
 * Resolves after a short simulated latency so skeleton states are exercised.
 */
export function useApiQuery<T>(key: unknown[], fn: () => T, delayMs = 350) {
  const db = useDB()
  return useQuery({
    queryKey: [...key, db.v, db.events.length, db.requests.length, db.notifications.length, JSON.stringify(db.audit[0]?.id)],
    queryFn: () => new Promise<T>((res) => setTimeout(() => res(fn()), delayMs)),
    staleTime: 0,
    placeholderData: (prev) => prev,
  })
}
