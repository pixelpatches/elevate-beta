import { useRef, useState, type PointerEvent } from 'react'
import { ProgressBar } from '../ProgressBar/ProgressBar'
import { cx } from '../../utils/cx'

export type ShelfItem = {
  id: string
  /** "Geico" */
  title: string
  /** "$120" */
  saved: string
  /** "$194" */
  goal: string
  savedCents: number
  goalCents: number
  /** Shown on the swipe peek and always read out: "13 days". */
  dueIn: string
}

export type ShelfListProps = {
  /** "On the shelf", "Later" */
  title: string
  items: ShelfItem[]
  className?: string
}

const PEEK_AFTER_PX = 24

/**
 * Home's slim rows for everything not due this week, soonest first. Swipe
 * left anywhere on the list to peek every row's days left at once; it springs
 * back on release (signed off). Screen readers always hear the days left.
 */
export function ShelfList({ title, items, className }: ShelfListProps) {
  const [peek, setPeek] = useState(false)
  const start = useRef<{ x: number; y: number } | null>(null)

  const onDown = (e: PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY }
  }
  const onMove = (e: PointerEvent) => {
    if (!start.current) return
    const dx = e.clientX - start.current.x
    const dy = e.clientY - start.current.y
    // Only a mostly sideways drag to the left peeks; scrolling stays scrolling.
    setPeek(dx < -PEEK_AFTER_PX && Math.abs(dx) > Math.abs(dy))
  }
  const onEnd = () => {
    start.current = null
    setPeek(false)
  }

  return (
    <section aria-label={title} className={cx('flex flex-col gap-3', className)}>
      <h2 className="m-0 font-display text-title-sm font-semibold">{title}</h2>
      <ul
        className="m-0 flex touch-pan-y list-none flex-col gap-3 p-0 select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
        onPointerLeave={onEnd}
      >
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-2">
            <div className="flex justify-between gap-2 text-small">
              <span className="text-foreground">
                {item.title}
                <span className="sr-only">, due in {item.dueIn}</span>
              </span>
              <span className="flex gap-2 whitespace-nowrap">
                <span className="text-muted-foreground">
                  {item.saved} / {item.goal}
                </span>
                <span
                  aria-hidden="true"
                  className={cx(
                    'w-16 text-right font-bold text-muted-foreground tabular-nums italic transition-all duration-200 ease-calm motion-reduce:transition-none',
                    peek ? 'opacity-100' : 'hidden',
                  )}
                >
                  {item.dueIn}
                </span>
              </span>
            </div>
            <ProgressBar
              size="xs"
              totalCents={item.goalCents}
              segments={[{ kind: 'progress', cents: item.savedCents }]}
              label={item.title}
              valueText={`${item.saved} of ${item.goal}`}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
