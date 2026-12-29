// The Insights page. Go works out the pace, the forecast and every total.

import { queryOptions } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from './client'

export type Insights = Schemas['Insights']
export type DepositPeriod = Insights['deposits']['show']

export type InsightsFilters = {
  /** How far back the deposits go. */
  show: DepositPeriod
  /** One income source; leave out for all. */
  source?: string
  /** Accounts whose free money the forecast leaves out. */
  without: string[]
}

export const insightsQuery = ({ show, source, without }: InsightsFilters) =>
  queryOptions({
    queryKey: ['insights', show, source ?? 'all', without],
    queryFn: () =>
      unwrap(
        api.GET('/api/insights', {
          params: { query: { show, ...(source ? { source } : {}), ...(without.length > 0 ? { without: without.join(',') } : {}) } },
        }),
      ),
  })

/** The month the pace and forecast look through ("2027-02"), for the whole household. null is Automatic. */
export const setPaceThrough = (month: string | null) => unwrap(api.PUT('/api/household/pace-through', { body: { month } }))
