// Add funds, Deduct and Undo: the API calls and query keys they share.
// Money answers (picker rows, suggested splits, previews) come from Go;
// nothing here does money math.

import { queryOptions } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from './client'

export type EntryKind = 'add' | 'deduct'
export type PickTarget = Schemas['PickTarget']
export type Suggestion = Schemas['Suggestion']
export type EntryPreview = Schemas['EntryPreview']
export type PreviewTarget = Schemas['PreviewTarget']
export type Allocation = Schemas['Allocation']
export type Entry = Schemas['Entry']
export type IncomeSource = Schemas['IncomeSource']

/** Everything that changes when money moves; invalidate after a save or undo. */
export const moneyKeys = [['home'], ['month'], ['entries', 'targets'], ['accounts'], ['target'], ['cover'], ['insights']] as const

/** Targets the picker offers, soonest due first. */
export const pickListQuery = (kind: EntryKind) =>
  queryOptions({
    queryKey: ['entries', 'targets', kind],
    queryFn: () => unwrap(api.GET('/api/entries/targets', { params: { query: { kind } } })),
  })

export const incomeSourcesQuery = queryOptions({
  queryKey: ['income-sources'],
  queryFn: () => unwrap(api.GET('/api/income-sources')),
  staleTime: 5 * 60_000,
})

/** Everything Home shows (also the "Last added" amount chip). */
export const homeQuery = queryOptions({
  queryKey: ['home'],
  queryFn: () => unwrap(api.GET('/api/home')),
})

/**
 * What an entry would change. Keyed by the exact lines, so each draft caches.
 * Leave amountCents out to preview an unfinished split as it stands (the
 * picker's "$600 → $786" while typing).
 */
export const entryPreviewQuery = (kind: EntryKind, allocations: Allocation[], amountCents?: number) =>
  queryOptions({
    queryKey: ['entries', 'preview', kind, amountCents ?? null, allocations],
    queryFn: () =>
      unwrap(
        api.POST('/api/entries/preview', {
          body: { kind, allocations, ...(amountCents === undefined ? {} : { amount_cents: amountCents }) },
        }),
      ),
    staleTime: 0,
    enabled: allocations.length > 0,
  })

export function suggestSplit(kind: EntryKind, amountCents: number, accountId?: string) {
  return unwrap(
    api.POST('/api/entries/suggest', {
      body: { kind, amount_cents: amountCents, ...(accountId ? { account_id: accountId } : {}) },
    }),
  )
}

export function createIncomeSource(name: string) {
  return unwrap(api.POST('/api/income-sources', { body: { name } }))
}

export type NewEntry = {
  amountCents: number
  allocations: Allocation[]
  note?: string
  incomeSourceId?: string
  /** The account adjustment this assigns to targets; that account's balance then stays. */
  adjustmentId?: string
}

export function saveEntry(kind: EntryKind, e: NewEntry) {
  const body = {
    amount_cents: e.amountCents,
    allocations: e.allocations,
    ...(e.note ? { note: e.note } : {}),
    ...(e.adjustmentId ? { adjustment_id: e.adjustmentId } : {}),
    ...(kind === 'add' && e.incomeSourceId ? { income_source_id: e.incomeSourceId } : {}),
  }
  return kind === 'add'
    ? unwrap(api.POST('/api/entries/add', { body }))
    : unwrap(api.POST('/api/entries/deduct', { body }))
}

export function undoEntry(id: string) {
  return unwrap(api.POST('/api/entries/{id}/undo', { params: { path: { id } } }))
}

export type EntryDetails = Schemas['EntryDetails']

/** One entry, and what removing it would change. */
export const entryQuery = (id: string) =>
  queryOptions({
    queryKey: ['entries', 'one', id],
    queryFn: () => unwrap(api.GET('/api/entries/{id}', { params: { path: { id } } })),
    // The preview depends on every other entry too, so always ask again.
    staleTime: 0,
  })

/** Puts a removed entry back exactly as it was (Undo after "Remove"). */
export function restoreEntry(id: string) {
  return unwrap(api.POST('/api/entries/{id}/restore', { params: { path: { id } } }))
}
