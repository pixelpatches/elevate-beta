import type { BillPreview } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { daysLate, dueOn } from '../format'
import type { SliceTimelineItem } from '@/ds'

type Slice = NonNullable<BillPreview['slices']>[number]

/** Slices as timeline rows. The first slice still to fill is "up first". */
export function timelineItems(slices: Slice[], withBars: boolean, bar: (s: Slice) => SliceTimelineItem['progress']): SliceTimelineItem[] {
  const firstOpen = slices.findIndex((s) => s.status !== 'funded')
  return slices.map((s, i) => {
    const days = s.days_left ?? 0
    const covered = s.status === 'funded'
    return {
      id: s.slice_number ?? i + 1,
      title: `Slice ${s.slice_number} of ${slices.length}`,
      due: dueOn(s.due_on ?? ''),
      late: days < 0 ? daysLate(days) : undefined,
      amount: formatCents(s.goal_cents ?? 0, { cents: 'always' }),
      mark: covered ? 'covered' : !withBars && i === firstOpen ? 'current' : 'open',
      progress: withBars && (s.credited_cents ?? 0) > 0 ? bar(s) : undefined,
    }
  })
}

/** "Slice 1 is covered, $114.25 toward slice 2." (board P3SetAsideAfter) */
export function headStartLine(slices: Slice[]): string | undefined {
  const covered = slices.filter((s) => s.status === 'funded').length
  const partial = slices.find((s) => s.status !== 'funded' && (s.credited_cents ?? 0) > 0)
  const parts: string[] = []
  if (covered === 1) parts.push('Slice 1 is covered')
  else if (covered > 1) parts.push(`Slices 1 to ${covered} are covered`)
  if (partial) parts.push(`${formatCents(partial.credited_cents ?? 0)} toward slice ${partial.slice_number}`)
  if (parts.length === 0) return undefined
  return `${parts.join(', ')}.`
}

/**
 * The amber "bigger than usual" heads-up (board P3SetupSplitShort): the API's
 * short_runway (over the threshold, under a week), or a split with only two
 * weeks to go. My reading of the board; flagged in the PR for Valmé.
 */
export function shortRunway(preview: BillPreview) {
  return Boolean(preview.short_runway) || (Boolean(preview.split) && (preview.slices?.length ?? 0) <= 2)
}
