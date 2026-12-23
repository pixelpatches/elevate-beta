// Target details: one target (or a whole split bill) with its numbers,
// slices and history. Every number comes ready from Go.

import { queryOptions } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from './client'

export type TargetDetails = Schemas['TargetDetails']
export type TargetProgress = Schemas['Progress']
export type HistoryEntry = Schemas['HistoryRow']
export type Slice = Schemas['Slice']
/** target = just this slice; bill = the whole split bill. */
export type TargetView = 'target' | 'bill'

export const targetQuery = (id: string, view: TargetView) =>
  queryOptions({
    queryKey: ['target', id, view],
    queryFn: () => unwrap(api.GET('/api/targets/{id}', { params: { path: { id }, query: { view } } })),
  })
