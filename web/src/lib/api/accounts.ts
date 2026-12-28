// Accounts: one account's page, saying what it really holds, and marking a
// bill paid. Every number (gaps, previews, balances) comes ready from Go.

import { queryOptions } from '@tanstack/react-query'
import { api, unwrap, type Schemas } from './client'

export type AccountDetails = Schemas['AccountDetails']
export type AccountTarget = Schemas['AccountTarget']
export type AccountRow = Schemas['AccountRow']
export type AccountGap = Schemas['AccountGap']
export type PaidQuestion = Schemas['PaidQuestion']
export type Payment = Schemas['Payment']

/** One account. Under ['accounts'], so moneyKeys refreshes it too. */
export const accountQuery = (id: string) =>
  queryOptions({
    queryKey: ['accounts', id],
    queryFn: () => unwrap(api.GET('/api/accounts/{id}', { params: { path: { id } } })),
  })

/** What saying "it holds $902.50" would change. Saves nothing. */
export const adjustmentPreviewQuery = (accountId: string, balanceCents: number | null) =>
  queryOptions({
    queryKey: ['accounts', accountId, 'adjust', balanceCents],
    queryFn: () =>
      unwrap(
        api.POST('/api/accounts/{id}/adjustments/preview', {
          params: { path: { id: accountId } },
          body: { balance_cents: balanceCents ?? 0 },
        }),
      ),
    staleTime: 0,
    enabled: balanceCents !== null,
  })

/** Saves what the account really holds. The gap stays on the account; targets don't change. */
export function adjustAccount(accountId: string, balanceCents: number, note?: string) {
  return unwrap(
    api.POST('/api/accounts/{id}/adjustments', {
      params: { path: { id: accountId } },
      body: { balance_cents: balanceCents, ...(note ? { note } : {}) },
    }),
  )
}

export type StatedBalance = { account_id: string; balance_cents: number }

/** What stating several balances would change. Saves nothing. */
export const balancesPreviewQuery = (accounts: StatedBalance[]) =>
  queryOptions({
    queryKey: ['accounts', 'balances', accounts],
    queryFn: () => unwrap(api.POST('/api/adjustments/preview', { body: { accounts } })),
    staleTime: 0,
    enabled: accounts.length > 0,
  })

/** Saves what several accounts really hold, all or none: one adjustment each. */
export const adjustAccounts = (accounts: StatedBalance[]) => unwrap(api.POST('/api/adjustments', { body: { accounts } }))
export const undoAdjustments = (ids: string[]) => unwrap(api.POST('/api/adjustments/undo', { body: { adjustment_ids: ids } }))

export const undoAdjustment = (id: string) => unwrap(api.POST('/api/adjustments/{id}/undo', { params: { path: { id } } }))
export const restoreAdjustment = (id: string) => unwrap(api.POST('/api/adjustments/{id}/restore', { params: { path: { id } } }))

/** Marks a target's whole bill paid. alreadyOut: the account's balance already counts it, so it stays. */
export function markPaid(targetId: string, alreadyOut?: boolean) {
  return unwrap(
    api.POST('/api/targets/{id}/paid', {
      params: { path: { id: targetId } },
      body: alreadyOut === undefined ? {} : { already_out: alreadyOut },
    }),
  )
}

/** "Not yet": stop asking until tomorrow, on every phone. */
export const markNotYetPaid = (targetId: string) => unwrap(api.POST('/api/targets/{id}/not-yet-paid', { params: { path: { id: targetId } } }))

export const undoPayment = (id: string) => unwrap(api.POST('/api/payments/{id}/undo', { params: { path: { id } } }))
export const restorePayment = (id: string) => unwrap(api.POST('/api/payments/{id}/restore', { params: { path: { id } } }))
