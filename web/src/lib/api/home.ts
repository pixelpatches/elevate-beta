import { queryOptions } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from './client'

export type Home = Schemas['Home']
export type HomeCard = Schemas['Card']
export type Month = Schemas['Month']
export type MonthItem = Schemas['MonthItem']

/** One calendar month for Home's Month view ("2027-01"); leave it out for this month. */
export const monthQuery = (month?: string) =>
  queryOptions({
    queryKey: ['month', month ?? 'this'],
    queryFn: () => unwrap(api.GET('/api/month', { params: { query: month ? { month } : {} } })),
  })

/**
 * Remember, for the whole household, that the first-win screen was shown
 * (D113), so the other phone doesn't show it again.
 */
export function markFirstWinSeen() {
  return unwrap(api.POST('/api/household/first-win-seen'))
}
