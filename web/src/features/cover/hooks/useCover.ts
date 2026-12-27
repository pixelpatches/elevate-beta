import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, coverMonth, coverPreviewQuery, coverQuery, moneyKeys, type CoverPreview } from '@/lib/api'

export const useCoverOffer = () => useQuery(coverQuery)
export const useCoverPreview = (accountId: string) => useQuery(coverPreviewQuery(accountId))

export function useSaveCover() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (p: CoverPreview) => coverMonth(p),
    // The rest of the app refreshes; this flow keeps what it showed, so the
    // page doesn't change under the check.
    onSuccess: () => Promise.all(moneyKeys.filter(([key]) => key !== 'cover').map((queryKey) => qc.invalidateQueries({ queryKey }))),
    // Something moved on the other phone: show what it would do now.
    onError: (err) => (err instanceof ApiError && err.status === 409 ? qc.invalidateQueries({ queryKey: ['cover'] }) : undefined),
  })
}
