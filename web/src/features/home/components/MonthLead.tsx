import { Button } from '@/ds'
import { monthName } from '@/lib/dates'
import type { MonthState } from '../hooks/useMonth'
import { daysLeftWords } from '../monthCopy'

/** Left of the toggle: how long this month still runs, or the way back to it. */
export function MonthLead({ month, onBack }: { month: MonthState; onBack: () => void }) {
  const { data, shown, thisMonth } = month
  if (shown && thisMonth && shown !== thisMonth) {
    return (
      <Button variant="secondary" size="sm" onClick={onBack}>
        Back to {monthName(thisMonth)}
      </Button>
    )
  }
  return data ? <p className="m-0 text-meta text-muted-foreground">{daysLeftWords(data)}</p> : null
}
