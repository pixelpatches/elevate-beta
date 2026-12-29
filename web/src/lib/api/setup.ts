import { queryOptions } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from './client'

export type Account = Schemas['Account']
export type NewBill = Schemas['NewBill']
export type BillPreview = Schemas['BillPreview']

/** The household's accounts, with how many targets each holds. */
export const accountsQuery = queryOptions({
  queryKey: ['accounts'],
  queryFn: () => unwrap(api.GET('/api/accounts')),
})

/** First run: makes the household. Setup never asks for a name (D106). */
export function createHousehold(name: string, timeZone: string) {
  return unwrap(api.POST('/api/household', { body: { name, time_zone: timeZone } }))
}

/** balanceCents: what it already holds, saved as its first adjustment. */
export function createAccount(name: string, balanceCents?: number) {
  return unwrap(api.POST('/api/accounts', { body: { name, ...(balanceCents ? { balance_cents: balanceCents } : {}) } }))
}

export function renameAccount(id: string, name: string) {
  return unwrap(api.PATCH('/api/accounts/{id}', { params: { path: { id } }, body: { name } }))
}

/** What saving this target would create: one target or weekly slices, plus head-start picks. Saves nothing. */
export function previewBill(bill: NewBill) {
  return unwrap(api.POST('/api/bills/preview', { body: bill }))
}

/** Takes back a target that was just added, with its starting amount. */
export function undoBill(id: string) {
  return unwrap(api.POST('/api/bills/{id}/undo', { params: { path: { id } } }))
}

/** Saves a target (its weekly slices and any starting amount). */
export function createBill(bill: NewBill) {
  return unwrap(api.POST('/api/bills', { body: bill }))
}
