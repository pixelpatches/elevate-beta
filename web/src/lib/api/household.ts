import { queryOptions } from '@tanstack/react-query'
import { ApiError, api, unwrap, type Schemas } from './client'

export type Household = Schemas['Household']

/**
 * The signed-in login's household, or null on first run (the API answers
 * 404 no_household until setup creates it). The router uses this to choose
 * between Setup and Home.
 */
export const householdQuery = queryOptions({
  queryKey: ['household'],
  queryFn: async (): Promise<Household | null> => {
    try {
      return await unwrap(api.GET('/api/household'))
    } catch (err) {
      if (err instanceof ApiError && err.code === 'no_household') return null
      throw err
    }
  },
  staleTime: 5 * 60_000,
})

/** Setup is finished ("Take me Home", D114): from now on the app opens on Home. */
export function markSetupDone() {
  return unwrap(api.POST('/api/household/setup-done'))
}
