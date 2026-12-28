import { useReducer, useRef } from 'react'
import { demoLook, demoPropose, type DemoLooked, type DemoMove, type DemoProposal, type EntryKind } from '@/lib/api'
import type { Ask } from '../copy'
import type { Decision } from './useProposal'

export type Turn = {
  id: number
  ask: Ask
  looked?: DemoLooked
  proposal?: DemoProposal
  failed?: string
  decision?: Decision
}

type Action =
  | { type: 'ask'; id: number; ask: Ask }
  | { type: 'update'; id: number; with: Partial<Turn> }
  | { type: 'undo'; id: number }
  | { type: 'reset' }

function reduce(turns: Turn[], a: Action): Turn[] {
  switch (a.type) {
    case 'ask':
      return [...turns.filter((t) => t.id !== a.id), { id: a.id, ask: a.ask }]
    case 'update':
      return turns.map((t) => (t.id === a.id ? { ...t, ...a.with } : t))
    case 'undo':
      return turns.map((t) => (t.id === a.id && t.decision?.kind === 'approved' ? { ...t, decision: { ...t.decision, undone: true } } : t))
    case 'reset':
      return []
  }
}

const isLive = (t: Turn) => t.decision?.kind === 'approved' && !t.decision.undone

/** Answered (or failed), and not waiting for a yes or a no. */
export const isSettled = (t: Turn) => Boolean(t.looked ?? t.decision ?? t.failed) || t.proposal?.outcome === 'stopped'

/**
 * The demo conversation. It lives in this page only: the API stores nothing,
 * so each call sends the moves approved so far and Go checks them again.
 */
export function useAssistant() {
  const [turns, dispatch] = useReducer(reduce, [])
  const nextId = useRef(1)
  const live = turns.filter(isLive)
  const approved: DemoMove[] = live.flatMap((t) => (t.proposal && t.decision?.kind === 'approved' ? [{ kind: t.proposal.kind, allocations: t.decision.allocations }] : []))

  async function run(ask: Ask, id: number) {
    dispatch({ type: 'ask', id, ask })
    try {
      dispatch({ type: 'update', id, with: ask.move ? { proposal: await demoPropose(approved, ask.move) } : { looked: await demoLook(approved) } })
    } catch (e) {
      dispatch({ type: 'update', id, with: { failed: (e as Error).message } })
    }
  }

  return {
    turns,
    approved,
    /** The newest move still in place: the only one Undo can take back. */
    undoable: live.at(-1)?.id,
    has: (kind: EntryKind) => live.some((t) => t.proposal?.kind === kind),
    ask: (ask: Ask) => void run(ask, nextId.current++),
    retry: (t: Turn) => void run(t.ask, t.id),
    decide: (id: number, decision: Decision) => dispatch({ type: 'update', id, with: { decision } }),
    undo: (id: number) => dispatch({ type: 'undo', id }),
    reset: () => dispatch({ type: 'reset' }),
  }
}

export type Assistant = ReturnType<typeof useAssistant>
