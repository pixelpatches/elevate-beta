// Sheets that more than one feature opens (a payment is on Target details and
// on the account's page). Features never import each other, so a screen says
// what to open here and app/MoneySheets shows it.

import { useSyncExternalStore } from 'react'

/** What a history row already knows about an entry; its sheet shows this while the rest loads. */
export type EntrySeed = {
  entryId: string
  kind: 'add' | 'deduct'
  starting: boolean
  source?: string
  note?: string
  on: string
  /** The whole entry. An account's row only knows its own part, so it leaves this out. */
  amount_cents?: number
}

export type MoneySheet =
  /** An add or a deduct: what it was, and Remove. */
  | { kind: 'entry'; entry: EntrySeed }
  /** A paid bill or an account adjustment, as a row in that account's history. */
  | { kind: 'account-row'; accountId: string; rowId: string }
  /** "Was it already out when you adjusted?", before a bill is marked paid. */
  | { kind: 'already-out'; targetId: string; name: string; accountName: string; adjustedOn: string }

let current: MoneySheet | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

export function openMoneySheet(sheet: MoneySheet) {
  current = sheet
  emit()
}

export function closeMoneySheet() {
  current = null
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useMoneySheet(): MoneySheet | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  )
}
