import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { editPreviewQuery, editSlice, editTarget, moneyKeys, slicePreviewQuery, type TargetChange } from '@/lib/api'
import { useSettled } from '@/lib/split'

/**
 * What a change would do. Only an answer for exactly this change counts as
 * `fresh`; until then the last one can stay on screen.
 */
export function useEditPreview(id: string, change: TargetChange, enabled: boolean) {
  const key = JSON.stringify(change)
  const settled = useSettled(key)
  const query = useQuery({
    ...editPreviewQuery(id, JSON.parse(settled) as TargetChange),
    enabled,
    // The pace depends on every other target, so always ask again.
    staleTime: 0,
    placeholderData: keepPreviousData,
  })
  return { ...query, fresh: settled === key && !query.isPlaceholderData && query.isSuccess }
}

export function useSlicePreview(id: string, goalCents: number | null, enabled: boolean) {
  const settled = useSettled(goalCents)
  const query = useQuery({ ...slicePreviewQuery(id, settled ?? 0), enabled: enabled && settled !== null, staleTime: 0, placeholderData: keepPreviousData })
  return { ...query, fresh: settled === goalCents && !query.isPlaceholderData && query.isSuccess }
}

function useSave<V>(mutationFn: (v: V) => ReturnType<typeof editTarget>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(moneyKeys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  })
}

export const useEditTarget = (id: string) => useSave((change: TargetChange) => editTarget(id, change))
export const useEditSlice = (id: string) => useSave((goalCents: number) => editSlice(id, goalCents))
