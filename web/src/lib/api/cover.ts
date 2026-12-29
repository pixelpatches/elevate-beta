// Money no target has, offered to the first month that's short (D165).

import { queryOptions } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from './client'

export type CoverOffer = Schemas['CoverOffer']
export type CoverAccount = CoverOffer['accounts'][number]
export type CoverPreview = Schemas['CoverPreview']
export type CoverTarget = CoverPreview['targets'][number]

/** The accounts that have some; `cover` is null once there's nothing to offer. */
export const coverQuery = queryOptions({
  queryKey: ['cover', 'offer'],
  queryFn: () => unwrap(api.GET('/api/cover')),
  staleTime: 0,
})

/** What one account's money would change. */
export const coverPreviewQuery = (accountId: string) =>
  queryOptions({
    queryKey: ['cover', 'preview', accountId],
    queryFn: () => unwrap(api.GET('/api/cover/preview', { params: { query: { account_id: accountId } } })),
    staleTime: 0,
  })

/** Saves exactly what the preview showed; the API refuses if that changed since. */
export function coverMonth(p: CoverPreview) {
  return unwrap(api.POST('/api/cover', { body: { account_id: p.account_id, month: p.month, amount_cents: p.amount_cents } }))
}
