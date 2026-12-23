import { useState } from 'react'
import { Button, HistoryRow } from '@/ds'
import type { HistoryEntry, TargetDetails } from '@/lib/api'
import { copy, historyWords } from '../copy'

const FIRST = 5

/** Every entry that touched this target, newest first. The first five, then "See all". */
export function History({ details, onOpen }: { details: TargetDetails; onOpen: (entry: HistoryEntry) => void }) {
  const [all, setAll] = useState(false)
  const { history, progress, view } = details
  const shown = all ? history : history.slice(0, FIRST)
  return (
    <section aria-labelledby="history" className="mt-8">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="history" className="m-0 font-display text-title-sm font-semibold">
          {copy.history.title}
        </h2>
        {history.length > 0 ? <span className="text-meta text-muted-foreground">{copy.history.entries(history.length)}</span> : null}
      </div>
      {history.length === 0 && progress.carried_in_cents === 0 ? <p className="m-0 mt-2 text-small text-muted-foreground">{copy.history.empty}</p> : null}
      <ul className="-mx-2 mt-2 mb-0 flex list-none flex-col gap-0.5 p-0">
        {shown.map((e) => (
          <li key={e.entry_id}>
            <HistoryRow {...historyWords(e, details)} onClick={() => onOpen(e)} />
          </li>
        ))}
      </ul>
      {/* Money that rolled in isn't an entry here, so say where the rest came from. */}
      {view === 'target' && progress.carried_in_cents > 0 ? (
        <p className="m-0 mt-2 text-meta text-muted-foreground">{copy.history.carriedIn(progress.carried_in_cents)}</p>
      ) : null}
      {!all && history.length > FIRST ? (
        <Button variant="text" onClick={() => setAll(true)}>
          {copy.history.all(history.length)}
        </Button>
      ) : null}
    </section>
  )
}
