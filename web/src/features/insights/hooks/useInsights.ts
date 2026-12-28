import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { insightsQuery, setPaceThrough, type DepositPeriod } from '@/lib/api'
import { readPref, writePref } from '@/lib/storage'

const LEFT_OUT = 'insights.leftOut'

/** The page's numbers. While a filter loads, the numbers before it stay up. */
export function useInsights(filters: { show: DepositPeriod; source?: string }) {
  // Which accounts the forecast leaves out is kept on this phone.
  const [without, setWithout] = useState(() => (readPref(LEFT_OUT) ?? '').split(',').filter(Boolean))
  const query = useQuery({ ...insightsQuery({ ...filters, without }), placeholderData: keepPreviousData })
  const toggleAccount = (id: string) => {
    const next = without.includes(id) ? without.filter((x) => x !== id) : [...without, id]
    setWithout(next)
    writePref(LEFT_OUT, next.join(','))
  }
  return { query, without, toggleAccount }
}

/** Saves the month for the whole household; Home's pace card follows it. */
export function usePickMonth(onError: () => void) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: setPaceThrough,
    onSuccess: () => Promise.all([['insights'], ['home'], ['cover']].map((queryKey) => qc.invalidateQueries({ queryKey }))),
    onError,
  })
}
