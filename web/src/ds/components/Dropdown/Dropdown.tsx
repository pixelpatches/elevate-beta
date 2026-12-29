import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type DropdownOption = {
  value: string
  /** "February" */
  label: string
  /** One quiet line under it: "$1,700 to go · $37/day". */
  meta?: string
}

export type DropdownProps = {
  /** What it sets, before the value: "Through", "Accounts". */
  name: string
  /** The current value in words: "February", "All", "2 of 3". */
  display: string
  options: DropdownOption[]
  /** The picked value, or values with `multiple`. */
  selected: string[]
  /** A tap on an option. With `multiple`, turn it on or off; the menu stays open. */
  onSelect: (value: string) => void
  /** Check boxes instead of one pick. */
  multiple?: boolean
  /** A quiet line at the end of the menu, for what the pick does. */
  foot?: ReactNode
  /** The pick is being saved: the button is busy and doesn't open. */
  pending?: boolean
  className?: string
}

const EDGE = 20 // the menu stays this far from the screen's sides, like the page

/**
 * A pill that opens a short menu under it: which month, which accounts, how
 * far back. For settings that change what a page shows, not for form fields.
 */
export function Dropdown({ name, display, options, selected, onSelect, multiple = false, foot, pending = false, className }: DropdownProps) {
  const [open, setOpen] = useState(false)
  const [left, setLeft] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()

  const items = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
  const close = () => {
    setOpen(false)
    button.current?.focus()
  }

  // Lines up with the button's left side, moved in where it would run off the
  // screen, and starts on the current pick.
  useLayoutEffect(() => {
    if (!open || !root.current || !menu.current) return
    const from = root.current.getBoundingClientRect().left
    const room = document.documentElement.clientWidth - EDGE - menu.current.offsetWidth
    setLeft(Math.max(EDGE, Math.min(from, room)) - from)
    const buttons = [...menu.current.querySelectorAll<HTMLButtonElement>('button')]
    const current = buttons.find((b) => b.getAttribute('aria-checked') === 'true') ?? buttons[0]
    current?.focus({ preventScroll: true })
    current?.scrollIntoView?.({ block: 'nearest' })
    menu.current.scrollIntoView?.({ block: 'nearest' })
  }, [open])

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key]
    if (to !== undefined) {
      e.preventDefault()
      all[to]?.focus()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    // The keys work on the buttons inside; this only listens for them.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div ref={root} className={cx('relative max-w-full', className)} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-busy={pending || undefined}
        aria-disabled={pending || undefined}
        onClick={() => (pending ? undefined : setOpen(!open))}
        className={cx(
          'flex h-11 max-w-full items-center gap-1 rounded-full border bg-card pr-3 pl-4 text-body press-sm',
          'hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          open ? 'border-primary' : 'border-input',
          pending && 'opacity-60',
        )}
      >
        <span className="text-muted-foreground">{name}:</span>
        <span className="truncate font-semibold text-foreground">{display}</span>
        <span aria-hidden="true" className={cx('ml-1 shrink-0', open ? '-rotate-90' : 'rotate-90')}>
          <Icon name="chevron" size={16} />
        </span>
      </button>
      {open ? (
        <div
          ref={menu}
          style={{ left }}
          className="absolute top-12 z-20 max-h-96 w-72 scroll-my-4 overflow-y-auto rounded-md border border-input bg-popover py-2 text-popover-foreground shadow-2xl animate-fade-in motion-reduce:animate-none"
        >
          <div id={id} role="menu" aria-label={name}>
            {options.map((o) => {
              const on = selected.includes(o.value)
              return (
                <button
                  key={o.value}
                  type="button"
                  role={multiple ? 'menuitemcheckbox' : 'menuitemradio'}
                  aria-checked={on}
                  tabIndex={-1}
                  onClick={() => {
                    onSelect(o.value)
                    if (!multiple) close()
                  }}
                  className={cx(
                    'flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left hover:bg-muted',
                    'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                    on && !multiple && 'bg-muted',
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cx('text-body', on ? 'font-semibold' : 'font-medium')}>{o.label}</span>
                    {o.meta ? <span className="text-meta text-muted-foreground">{o.meta}</span> : null}
                  </span>
                  <Mark on={on} box={multiple} />
                </button>
              )
            })}
          </div>
          {foot ? <p className="m-0 mt-2 border-t border-border px-4 pt-3 pb-1 text-meta text-muted-foreground">{foot}</p> : null}
        </div>
      ) : null}
    </div>
  )
}

function Mark({ on, box }: { on: boolean; box: boolean }) {
  if (!box) return on ? <Icon name="check" size={20} strokeWidth={2.5} /> : null
  return (
    <span aria-hidden="true" className={cx('flex size-6 shrink-0 items-center justify-center rounded-xs', on ? 'bg-primary text-primary-foreground' : 'border-2 border-input')}>
      {on ? <Icon name="check" size={16} strokeWidth={3} /> : null}
    </span>
  )
}
