import { useId, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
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

export type ShelfFundedItem = {
  id: string
  /** "Netflix" */
  title: string
  /** "$23 funded" */
  detail: string
  goalCents: number
  /** Shown on the swipe peek and always read out: "13 days". */
  dueIn: string
}

export type ShelfListProps = {
  /** "On the shelf", "Later" */
  title: string
  items: ShelfItem[]
  /** Targets due later that need nothing more. They fold into one line at the end; leave out or empty for no line. */
  funded?: {
    /** "4 more funded for later" */
    label: string
    /** Soonest first. */
    items: ShelfFundedItem[]
  }
  /** Opens a target's details. Each row becomes tappable, with a chevron. */
  onOpen?: (id: string) => void
  className?: string
}

const PEEK_AFTER_PX = 24
/** Sideways movement before a press counts as a swipe; less is still a tap. */
const SWIPE_SLOP_PX = 8
const listClass = 'm-0 flex touch-pan-y list-none flex-col p-0 select-none'

/**
 * Home's slim rows for everything not due this week, soonest first. Swipe
 * left anywhere on the list to peek every row's days left at once; it springs
 * back on release (signed off). Screen readers always hear the days left.
 * A row with onOpen is one tap target; a swipe never counts as a tap.
 * Funded targets fold into one card at the end; tap it and it grows to show them.
 */
export function ShelfList({ title, items, funded, onOpen, className }: ShelfListProps) {
  const [peek, setPeek] = useState(false)
  const [open, setOpen] = useState(false)
  const fundedId = useId()
  const start = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)

  const onDown = (e: PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY }
    swiped.current = false
  }
  const onMove = (e: PointerEvent) => {
    if (!start.current) return
    const dx = e.clientX - start.current.x
    const dy = e.clientY - start.current.y
    if (Math.abs(dx) > SWIPE_SLOP_PX) swiped.current = true
    // Only a mostly sideways drag to the left peeks; scrolling stays scrolling.
    setPeek(dx < -PEEK_AFTER_PX && Math.abs(dx) > Math.abs(dy))
  }
  const onEnd = () => {
    start.current = null
    setPeek(false)
  }
  // Lifting the finger after a peek must not also open the row under it.
  const onClickCapture = (e: MouseEvent) => {
    if (!swiped.current) return
    swiped.current = false
    e.stopPropagation()
    e.preventDefault()
  }
  const swipe = { onClickCapture, onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onEnd, onPointerCancel: onEnd, onPointerLeave: onEnd }

  return (
    <section aria-label={title} className={cx('flex flex-col gap-3', className)}>
      <h2 className="m-0 font-display text-title-sm font-semibold">{title}</h2>
      {items.length > 0 ? (
        <ul className={listClass} {...swipe}>
          {items.map((item) => (
            <ShelfRow key={item.id} title={item.title} dueIn={item.dueIn} amount={`${item.saved} / ${item.goal}`} peek={peek} onOpen={onOpen && (() => onOpen(item.id))}>
              <ProgressBar
                size="xs"
                totalCents={item.goalCents}
                segments={[{ kind: 'progress', cents: item.savedCents }]}
                label={item.title}
                valueText={`${item.saved} of ${item.goal}`}
              />
            </ShelfRow>
          ))}
        </ul>
      ) : null}
      {funded && funded.items.length > 0 ? (
        <div className="rounded-md border border-input bg-card">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={fundedId}
            onClick={() => setOpen(!open)}
            className="flex min-h-12 w-full press-sm cursor-pointer items-center gap-3 rounded-md px-4 py-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-funded-tint text-funded">
              <Icon name="check" size={16} strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1 text-body font-medium text-soft-foreground">{funded.label}</span>
            <span className={cx('text-foreground transition-transform duration-200 ease-calm motion-reduce:transition-none', open ? '-rotate-90' : 'rotate-90')}>
              <Icon name="chevron" size={18} />
            </span>
          </button>
          <ul id={fundedId} hidden={!open} className={'mx-4 mt-0 mb-2 flex touch-pan-y animate-fade-in list-none flex-col border-t border-border p-0 pt-1 select-none'} {...swipe}>
            {funded.items.map((item) => (
              <ShelfRow key={item.id} title={item.title} dueIn={item.dueIn} amount={item.detail} funded peek={peek} onOpen={onOpen && (() => onOpen(item.id))}>
                <ProgressBar size="xs" totalCents={item.goalCents} segments={[{ kind: 'funded', cents: item.goalCents }]} label={item.title} valueText={item.detail} />
              </ShelfRow>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

type ShelfRowProps = {
  title: string
  dueIn: string
  /** "$120 / $194", "$23 funded" */
  amount: string
  funded?: boolean
  peek: boolean
  onOpen?: () => void
  /** The bar. */
  children: ReactNode
}

function ShelfRow({ title, dueIn, amount, funded = false, peek, onOpen, children }: ShelfRowProps) {
  const name = (
    <>
      {title}
      <span className="sr-only">, due in {dueIn}</span>
    </>
  )
  return (
    <li
      className={cx(
        'relative flex min-h-12 items-center gap-3 rounded-sm py-1',
        onOpen && 'press-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex justify-between gap-2 text-body">
          {onOpen ? (
            // Stretched over the row, so a tap anywhere opens it.
            <button type="button" onClick={onOpen} className="text-left font-medium text-foreground after:absolute after:inset-0 focus-visible:outline-none">
              {name}
            </button>
          ) : (
            <span className="font-medium text-foreground">{name}</span>
          )}
          <span className="flex gap-2 whitespace-nowrap">
            <span className={funded ? 'text-funded-soft' : 'text-muted-foreground'}>{amount}</span>
            <span
              aria-hidden="true"
              className={cx(
                'w-16 text-right font-bold text-muted-foreground tabular-nums italic transition-all duration-200 ease-calm motion-reduce:transition-none',
                peek ? 'opacity-100' : 'hidden',
              )}
            >
              {dueIn}
            </span>
          </span>
        </div>
        {children}
      </div>
      {onOpen ? (
        <span aria-hidden="true" className="shrink-0 text-foreground">
          <Icon name="chevron" size={18} />
        </span>
      ) : null}
    </li>
  )
}
