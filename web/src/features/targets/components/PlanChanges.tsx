import type { ReactNode } from 'react'
import { Card, cx, ProgressBar } from '@/ds'
import type { EditPreview, Slice } from '@/lib/api'
import { formatDollars } from '@/lib/money'
import { paceNeeded } from '@/lib/words'
import { exact } from '../copy'
import { currentSlice, planTitle, sameDays, savedWords, sliceLabel, toGo } from '../editCopy'

/** "$785.75 → $825.00". Screen readers hear "was $785.75, now $825.00". */
export function BeforeAfter({ before, after }: { before: string; after: string }) {
  if (before === after) return <span className="font-semibold">{after}</span>
  return (
    <>
      <span className="text-soft-foreground">
        <span className="sr-only">was </span>
        {before}
      </span>{' '}
      <span aria-hidden="true" className="text-muted-foreground">
        →
      </span>{' '}
      <span className="font-semibold">
        <span className="sr-only">now </span>
        {after}
      </span>
    </>
  )
}

/** Label and value lines, like SummaryBox's, inside a card that has more in it. */
export function Lines({ rows, small = false }: { rows: Array<{ label: string; value: ReactNode }>; small?: boolean }) {
  return (
    <dl className={cx('m-0 flex flex-col gap-2', small ? 'text-meta' : 'text-body')}>
      {rows.map((r) => (
        <div key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-3">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="m-0 ml-auto text-right text-foreground tabular-nums">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Every slice after the edit, next to what it was when it's still the same week. */
export function SliceLines({ before, after, paired }: { before: Slice[]; after: Slice[]; paired: boolean }) {
  return (
    <Lines
      // Small, so "Slice 3 · Fri, Jan 15" and two amounts fit on one line.
      small
      rows={after.map((s, i) => {
        const now = exact(s.goal_cents ?? 0)
        return { label: sliceLabel(s), value: <BeforeAfter before={paired ? exact(before[i]?.goal_cents ?? 0) : now} after={now} /> }
      })}
    />
  )
}

/** What the slices turn into, with what happens to the money saved so far. Nothing for one target that stays one with nothing saved. */
export function NewSlices({ preview, each = true }: { preview: EditPreview; /** Lists every slice. */ each?: boolean }) {
  const title = planTitle(preview)
  const saved = savedWords(preview)
  if (!title && !saved) return null
  return (
    <>
      {title ? <h2 className="m-0 text-body font-semibold">{title}</h2> : null}
      {each && preview.after.slices.length > 1 ? <SliceLines before={preview.before.slices} after={preview.after.slices} paired={sameDays(preview)} /> : null}
      {saved ? <p className="m-0 text-meta text-pretty text-muted-foreground">{saved}</p> : null}
    </>
  )
}

/** The slice you're saving for now: "Slice 1 this week", $450.00 of $825.00. */
export function CurrentSlice({ name, preview }: { name: string; preview: EditPreview }) {
  const now = currentSlice(preview.after)
  if (!now) return null
  const split = preview.after.slices.length > 1
  const title = split ? `Slice ${now.slice_number}${preview.current_this_week ? ' this week' : ''}` : name
  const [saved, goal] = [now.credited_cents ?? 0, now.goal_cents ?? 0]
  // Only the same kind of thing can be compared: a slice with a slice.
  const was = split === preview.before.slices.length > 1 ? currentSlice(preview.before) : undefined
  return (
    <Card>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-body">
          <span className="font-semibold">{title}</span>
          <span className="text-soft-foreground">
            {exact(saved)} <span className="text-muted-foreground">/ {exact(goal)}</span>
          </span>
        </div>
        <ProgressBar totalCents={goal} segments={[{ kind: 'progress', cents: saved }]} label={title} valueText={`${exact(saved)} of ${exact(goal)} saved`} />
        <span className="text-meta text-soft-foreground">{toGo(now.remaining_cents ?? 0, was?.remaining_cents)}</span>
      </div>
    </Card>
  )
}

/** "Pace needed through January: $107 → $114/day". Nothing when it doesn't change. */
export function PaceChange({ change }: { change: EditPreview['pace_change'] }) {
  if (!change.through || change.dollars.before_per_day === change.dollars.after_per_day) return null
  return (
    <Card className="flex-row items-center justify-between gap-3">
      <span className="text-body font-medium text-balance">{paceNeeded(change.through)}</span>
      <span className="font-display text-title-sm font-semibold whitespace-nowrap">
        {formatDollars(change.dollars.before_per_day)} <span className="text-muted-foreground">→</span>{' '}
        <span className="text-needed">{formatDollars(change.dollars.after_per_day)}</span>
        <span className="font-sans text-meta font-normal text-muted-foreground">/day</span>
      </span>
    </Card>
  )
}
