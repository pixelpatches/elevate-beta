import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  entryPreviewQuery,
  homeQuery,
  incomeSourcesQuery,
  moneyKeys,
  pickListQuery,
  saveEntry,
  suggestSplit,
  type Allocation,
  type NewEntry,
} from '@/lib/api'

export const useLastAdded = () => useQuery({ ...homeQuery, select: (h) => h.last_add_cents ?? null })
export const useSources = () => useQuery(incomeSourcesQuery)
export const usePickList = () => useQuery(pickListQuery('add'))

/** Live "after" numbers for the rows while the split is unfinished. */
export const useDraftPreview = (allocations: Allocation[]) =>
  useQuery({ ...entryPreviewQuery('add', allocations), placeholderData: (prev) => prev })

export const useFinalPreview = (allocations: Allocation[], amountCents: number) =>
  useQuery(entryPreviewQuery('add', allocations, amountCents))

export const useSuggest = () => useMutation({ mutationFn: ({ amountCents, accountId }: { amountCents: number; accountId?: string }) => suggestSplit('add', amountCents, accountId) })

export function useSaveAdd() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (e: NewEntry) => saveEntry('add', e),
    onSuccess: () => Promise.all(moneyKeys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  })
}
