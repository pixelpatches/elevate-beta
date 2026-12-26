// The one confirmation toast that outlives a flow: a flow saves money, goes
// Home, and the app shell shows "Added $420 to Mortgage…" with Undo. Flows
// put it here; app/EntryToastHost shows it. Features never import each other,
// so this tiny store is the hand-off.

import { useSyncExternalStore } from 'react'

export type EntryToast = {
  /** What was saved or removed (an entry, a payment, an adjustment); keeps toasts apart. */
  id: string
  /** Reverses all of it. Leave out when there's nothing to undo: the toast then just says what happened. */
  undo?: () => Promise<unknown>
  /** "Added $420 to Mortgage and Property Tax." */
  message: string
  /** "Mortgage slice is funded." */
  detail?: string
  /** What the toast says once undone (~2s): "Undone. $420 is off Mortgage and Property Tax." */
  undone?: { message: string; detail?: string }
}

let current: EntryToast | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

/** Show the toast after a save (replaces any toast still showing). */
export function showEntryToast(t: EntryToast) {
  current = t
  emit()
}

export function clearEntryToast() {
  current = null
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useEntryToast(): EntryToast | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  )
}
