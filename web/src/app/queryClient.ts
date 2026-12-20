import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/api'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Two phones share one household: refetch when the app comes back to
      // the foreground so each sees the other's changes.
      refetchOnWindowFocus: true,
      staleTime: 30_000,
      // Retry network blips and server errors, never answers like 404 or 422.
      retry: (count, err) => count < 2 && (!(err instanceof ApiError) || err.status === 0 || err.status >= 500),
    },
    // Money changes are never retried behind the user's back.
    mutations: { retry: false },
  },
})
