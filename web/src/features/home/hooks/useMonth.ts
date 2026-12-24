import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { homeQuery, monthQuery } from '@/lib/api'
import { addMonths, monthOf } from '@/lib/dates'

/**
 * One month for the Month view. `shown` is set right away, so the switcher
 * never waits for the numbers; `data` only once that month is here. The months
 * on each side load ahead, so an arrow usually answers at once.
 */
export function useMonth(asked: string | undefined, enabled: boolean) {
  const qc = useQueryClient()
  const q = useQuery({ ...monthQuery(asked), enabled, placeholderData: keepPreviousData })
  // While a month loads, the one before it still knows how far the arrows go.
  const range = q.data
  const data = q.isPlaceholderData ? undefined : q.data
  const today = qc.getQueryData(homeQuery.queryKey)?.today
  const thisMonth = range?.this_month ?? (today ? monthOf(today) : undefined)
  const shown = asked ?? thisMonth
  const near = (n: number) => {
    if (!range || !shown) return undefined
    const m = addMonths(shown, n)
    return m >= range.first_month && m <= range.last_month ? m : undefined
  }
  const previous = near(-1)
  const next = near(1)

  const loaded = data !== undefined
  useEffect(() => {
    if (!loaded) return
    for (const m of [previous, next]) if (m) void qc.prefetchQuery(monthQuery(m === thisMonth ? undefined : m))
  }, [loaded, previous, next, thisMonth, qc])

  return {
    data,
    shown,
    thisMonth,
    previous,
    next,
    updatedAt: q.dataUpdatedAt,
    isError: q.isError,
    /** No connection and nothing saved from before. */
    isPaused: q.fetchStatus === 'paused',
    isFetching: q.isFetching,
    refetch: q.refetch,
  }
}

export type MonthState = ReturnType<typeof useMonth>
