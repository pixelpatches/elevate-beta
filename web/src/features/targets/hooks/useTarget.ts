import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { entryQuery, moneyKeys, targetQuery, undoEntry, type TargetView } from '@/lib/api'

export const useTarget = (id: string, view: TargetView) => useQuery(targetQuery(id, view))

export const useEntry = (id: string | null) => useQuery({ ...entryQuery(id ?? ''), enabled: id !== null })

/** Takes a mistaken entry off every target it touched. Undo puts it back. */
export function useRemoveEntry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: undoEntry,
    // Whatever happened, show what's true now (it may be gone on the other phone).
    onSettled: () => Promise.all(moneyKeys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  })
}
