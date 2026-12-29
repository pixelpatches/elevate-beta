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

/** What a target should become: every field, changed or not. */
export type TargetChange = Schemas['TargetChange']
export type EditPreview = Schemas['EditPreview']
export type EditSide = Schemas['EditSide']

/** What a change would do to the slices and the pace. Saves nothing. */
export const editPreviewQuery = (id: string, change: TargetChange) =>
  queryOptions({
    queryKey: ['target', id, 'edit', change],
    queryFn: () => unwrap(api.POST('/api/targets/{id}/edit/preview', { params: { path: { id } }, body: change })),
  })

export const slicePreviewQuery = (id: string, goalCents: number) =>
  queryOptions({
    queryKey: ['target', id, 'slice', goalCents],
    queryFn: () => unwrap(api.POST('/api/targets/{id}/slice/preview', { params: { path: { id } }, body: { goal_cents: goalCents } })),
  })

/** Changes a saved target, with all of its slices. */
export const editTarget = (id: string, change: TargetChange) => unwrap(api.POST('/api/targets/{id}/edit', { params: { path: { id } }, body: change }))

/** Changes one slice's amount; the later slices make up the difference. */
export const editSlice = (id: string, goalCents: number) => unwrap(api.POST('/api/targets/{id}/slice', { params: { path: { id } }, body: { goal_cents: goalCents } }))

/** Puts a target back as it was before an edit. */
export const undoEdit = (id: string) => unwrap(api.POST('/api/edits/{id}/undo', { params: { path: { id } } }))
