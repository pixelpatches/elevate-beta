import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accountsQuery, entryPreviewQuery, moneyKeys, pickListQuery, saveEntry, suggestSplit, type Allocation, type NewEntry } from '@/lib/api'

/** Targets with money saved (the API leaves out the empty ones). */
export const usePickList = () => useQuery(pickListQuery('deduct'))
export const useAccounts = () => useQuery(accountsQuery)

/** Live "after" numbers for the rows while the split is unfinished. */
export const useDraftPreview = (allocations: Allocation[]) =>
  useQuery({ ...entryPreviewQuery('deduct', allocations), placeholderData: (prev) => prev })

export const useFinalPreview = (allocations: Allocation[], amountCents: number) =>
  useQuery(entryPreviewQuery('deduct', allocations, amountCents))

/** Suggest takes from what's due last; this week's slices and funded targets go last (API, Q2). */
export const useSuggest = () =>
  useMutation({ mutationFn: ({ amountCents, accountId }: { amountCents: number; accountId?: string }) => suggestSplit('deduct', amountCents, accountId) })

export function useSaveDeduct() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (e: NewEntry) => saveEntry('deduct', e),
    onSuccess: () => Promise.all(moneyKeys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  })
}
