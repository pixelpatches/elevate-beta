// The draft of a split while people pick targets and type amounts, shared
// by Add funds and Deduct. Logic only (the rows are ds/TargetRow). It keeps
// what's typed; totals are form sums of typed cents, and the API checks the
// split again before anything is saved.

import { useEffect, useMemo, useRef, useState } from 'react'
import { centsToInput, parseCents, sumCents } from '../money'

export type SplitLine = { selected: boolean; value: string; capped: boolean }
export type SplitAllocation = { target_id: string; amount_cents: number }

export type Split = {
  lines: Record<string, SplitLine>
  line: (id: string) => SplitLine
  /** Picked lines with an amount over $0, in the order given. */
  allocations: SplitAllocation[]
  placedCents: number
  /** Positive: still to place. Negative: placed more than the total. */
  leftCents: number
  done: boolean
  /** True after Suggest filled the lines, until someone clears or edits them. */
  suggested: boolean
  setSelected: (id: string, selected: boolean) => void
  /** Sets a typed amount. With capCents, an amount over it is lowered to it and marked capped. */
  setValue: (id: string, value: string, capCents?: number) => void
  applySuggestion: (lines: SplitAllocation[]) => void
  clear: () => void
}

const empty: SplitLine = { selected: false, value: '', capped: false }

const filled = (from: SplitAllocation[]): Record<string, SplitLine> =>
  Object.fromEntries(from.map((a) => [a.target_id, { selected: true, value: centsToInput(a.amount_cents), capped: false }]))

/** Pass `start` to open with a suggested split already filled in. */
export function useSplit(totalCents: number, order: string[], start: SplitAllocation[] = []): Split {
  const [lines, setLines] = useState<Record<string, SplitLine>>(() => filled(start))
  const [suggested, setSuggested] = useState(start.length > 0)

  // Picker order first; a line whose target left the list (say, it just got
  // funded on the other phone) keeps its place at the end rather than vanish.
  const ids = useMemo(() => [...order, ...Object.keys(lines).filter((id) => !order.includes(id))], [order, lines])
  const allocations = useMemo(
    () =>
      ids.flatMap((id) => {
        const l = lines[id]
        const cents = l?.selected ? parseCents(l.value) : null
        return cents && cents > 0 ? [{ target_id: id, amount_cents: cents }] : []
      }),
    [lines, ids],
  )
  const placedCents = sumCents(allocations.map((a) => a.amount_cents))
  const leftCents = totalCents - placedCents

  return {
    lines,
    line: (id) => lines[id] ?? empty,
    allocations,
    placedCents,
    leftCents,
    done: totalCents > 0 && leftCents === 0,
    suggested,
    setSelected: (id, selected) => {
      setSuggested(false)
      setLines((ls) => ({ ...ls, [id]: { ...(ls[id] ?? empty), selected } }))
    },
    setValue: (id, value, capCents) => {
      setSuggested(false)
      const cents = parseCents(value)
      const capped = capCents !== undefined && cents !== null && cents > capCents
      setLines((ls) => ({
        ...ls,
        [id]: { selected: value !== '' || (ls[id]?.selected ?? false), value: capped ? centsToInput(capCents) : value, capped },
      }))
    },
    applySuggestion: (next) => {
      setLines(filled(next))
      setSuggested(next.length > 0)
    },
    clear: () => {
      setLines({})
      setSuggested(false)
    },
  }
}

/**
 * Starts a split with one target picked, holding the whole amount (or all it
 * can give, with capCents). Run it on the way to the picker. Once someone
 * edits the split it's left alone.
 */
export function usePrefill(split: Split, totalCents: number, target: { id: string; capCents?: number } | undefined): () => void {
  const filled = useRef<string | null>(null)
  return () => {
    if (!target) return
    const picked = Object.entries(split.lines).filter(([, l]) => l.selected)
    const untouched = filled.current === null ? picked.length === 0 : picked.length === 1 && picked[0][0] === target.id && picked[0][1].value === filled.current
    if (!untouched) return
    filled.current = centsToInput(Math.min(totalCents, target.capCents ?? totalCents))
    split.setValue(target.id, centsToInput(totalCents), target.capCents)
  }
}

/** The value after it stops changing for `ms` (live previews while typing). */
export function useSettled<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return settled
}
