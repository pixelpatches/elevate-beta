import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type DatePickerProps = {
  /** What's being picked, read out with the calendar: "Due date". */
  label: string
  /** The picked day as YYYY-MM-DD, or null. */
  value: string | null
  onValueChange: (value: string) => void
  /** Today as YYYY-MM-DD, in the household's time zone. Gets a "today" mark. */
  today: string
  /** Earliest day that can be picked (YYYY-MM-DD). Days before it are dimmed and skipped. */
  min?: string
  className?: string
}

// Days are handled as UTC midnights so time zones and DST never shift a date.
const DAY = 86_400_000
const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const toIso = (t: number) => new Date(t).toISOString().slice(0, 10)
const monthStart = (t: number) => {
  const d = new Date(t)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
}
const addMonths = (start: number, n: number) => {
  const d = new Date(start)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)
}
const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const dayName = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const weekdays = [
  ['S', 'Sunday'],
  ['M', 'Monday'],
  ['T', 'Tuesday'],
  ['W', 'Wednesday'],
  ['T', 'Thursday'],
  ['F', 'Friday'],
  ['S', 'Saturday'],
] as const

/**
 * A month calendar for picking one day: the due date in Setup and Add target.
 * Arrow keys move by day and week (and across months), Home/End jump to the
 * week's ends, Page Up/Down change month. One day is in the tab order at a time.
 */
export function DatePicker({ label, value, onValueChange, today, min, className }: DatePickerProps) {
  const [shown, setShown] = useState(() => monthStart(toTime(value ?? today)))
  const [focusDay, setFocusDay] = useState(() => toTime(value ?? (min && toTime(min) > toTime(today) ? min : today)))
  const moved = useRef(false)
  const grid = useRef<HTMLDivElement>(null)
  const minTime = min ? toTime(min) : -Infinity

  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${toIso(focusDay)}"]`)?.focus()
  }, [focusDay, shown])

  const first = new Date(shown)
  const lead = first.getUTCDay()
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  const days = Array.from({ length: daysInMonth }, (_, i) => shown + i * DAY)
  const tabDay = days.includes(focusDay) ? focusDay : (days.find((d) => d >= minTime) ?? days[0])
  const canGoBack = min ? shown > monthStart(minTime) : true

  const moveTo = (t: number) => {
    const target = Math.max(t, minTime)
    moved.current = true
    setFocusDay(target)
    setShown(monthStart(target))
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, t: number) => {
    const weekday = new Date(t).getUTCDay()
    const steps: Record<string, number> = {
      ArrowLeft: t - DAY,
      ArrowRight: t + DAY,
      ArrowUp: t - 7 * DAY,
      ArrowDown: t + 7 * DAY,
      Home: t - weekday * DAY,
      End: t + (6 - weekday) * DAY,
    }
    if (e.key in steps) {
      e.preventDefault()
      moveTo(steps[e.key])
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault()
      const d = new Date(t)
      const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (e.key === 'PageUp' ? -1 : 1), 1)
      const lastDay = new Date(Date.UTC(new Date(next).getUTCFullYear(), new Date(next).getUTCMonth() + 1, 0)).getUTCDate()
      moveTo(next + (Math.min(d.getUTCDate(), lastDay) - 1) * DAY)
    }
  }

  return (
    <fieldset className={cx('rounded-lg border border-border bg-card px-3 pt-3 pb-2', className)}>
      <legend className="sr-only">{label}</legend>
      <div className="flex items-center justify-between pb-2">
        <button
          type="button"
          aria-label="Previous month"
          disabled={!canGoBack}
          onClick={() => setShown(addMonths(shown, -1))}
          className="flex size-11 items-center justify-center rounded-full text-soft-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-40"
        >
          <Icon name="back" size={18} />
        </button>
        <h3 aria-live="polite" className="m-0 text-body font-semibold text-foreground">
          {monthName.format(shown)}
        </h3>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setShown(addMonths(shown, 1))}
          className="flex size-11 items-center justify-center rounded-full text-soft-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Icon name="chevron" size={18} />
        </button>
      </div>
      <div ref={grid} className="grid grid-cols-7 gap-y-0.5">
        {weekdays.map(([short, long], i) => (
          <abbr key={i} title={long} className="text-center text-caption text-muted-foreground no-underline">
            {short}
          </abbr>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {days.map((t) => {
          const iso = toIso(t)
          const selected = iso === value
          const isToday = iso === today
          const disabled = t < minTime
          return (
            <button
              key={iso}
              type="button"
              data-day={iso}
              aria-label={dayName.format(t)}
              aria-pressed={selected}
              aria-current={isToday ? 'date' : undefined}
              disabled={disabled}
              tabIndex={t === tabDay ? 0 : -1}
              onClick={() => {
                setFocusDay(t)
                onValueChange(iso)
              }}
              onKeyDown={(e) => onKeyDown(e, t)}
              className={cx(
                'relative mx-auto flex size-11 items-center justify-center rounded-full text-body transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:text-muted-foreground disabled:opacity-50',
                selected ? 'bg-primary font-bold text-primary-foreground' : 'font-medium text-foreground hover:bg-muted',
              )}
            >
              {new Date(t).getUTCDate()}
              {isToday && !selected ? (
                <span aria-hidden="true" className="absolute bottom-1 size-1 rounded-full bg-soft-foreground" />
              ) : null}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
