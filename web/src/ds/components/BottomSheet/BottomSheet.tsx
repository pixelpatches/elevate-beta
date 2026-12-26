import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { cx } from '../../utils/cx'
import { useKeyboardInset } from '../../utils/useKeyboardInset'

export type BottomSheetProps = {
  /** Whether the sheet is showing. */
  open: boolean
  /** Called when the person closes it: Close button, Escape, tapping the dimmed page, or dragging it down. */
  onClose: () => void
  /** The sheet's heading, also its accessible name. */
  title: string
  /** Optional small line above the title, e.g. "Step 3 of 4" or "Geico". */
  eyebrow?: string
  /**
   * A line above the title that says what just happened, when a sheet moves on to a question.
   * It takes Close's place, so give the sheet its own way out ("Not now").
   */
  lead?: ReactNode
  /** The sheet's content. Put its own CTA at the end. */
  children: ReactNode
  className?: string
}

/** How far a drag must go, as a share of the sheet's height, to close it. */
const DISMISS_SHARE = 1 / 3
/** A downward flick this fast (px per ms) closes it even when short. */
const FLICK_SPEED = 0.5
/** Movement before a press counts as a drag; smaller is still a tap (on Close). */
const SLOP_PX = 8
const SLIDE_MS = 200

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Drag = { id: number; y: number; t: number; dragging: boolean }

/**
 * A panel that slides up over the page for a short, focused task (edit one
 * field, confirm a choice). Built on the native <dialog>: focus moves in and
 * is trapped, Escape closes it, focus returns to the opener. Drag the top of
 * the sheet (handle and title row) down to close it (issue #43); Close stays
 * as the tap way (WCAG 2.5.7). Whole flows use PagedForm pages instead.
 */
export function BottomSheet({ open, onClose, title, eyebrow, lead, children, className }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const dragged = useRef(false)
  const [offset, setOffset] = useState(0)
  const [sliding, setSliding] = useState(false)
  // Sheets with a field (rename, set aside) sit on top of the keyboard, not under it.
  useKeyboardInset(open)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      window.clearTimeout(timer.current)
      setSliding(false)
      setOffset(0)
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragged.current = false
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    drag.current = { id: e.pointerId, y: e.clientY, t: e.timeStamp, dragging: false }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dy = e.clientY - d.y
    if (!d.dragging) {
      if (Math.abs(dy) < SLOP_PX) return
      d.dragging = true
      dragged.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setSliding(false)
    // Up has nowhere to go: resist a little instead of following the finger.
    setOffset(dy > 0 ? dy : dy / 6)
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d || d.id !== e.pointerId || !d.dragging) return
    const dy = e.clientY - d.y
    const speed = dy / Math.max(1, e.timeStamp - d.t)
    const height = panel.current?.offsetHeight ?? 1
    const far = dy > height * DISMISS_SHARE || speed > FLICK_SPEED
    if (far && e.type === 'pointerup') {
      if (reducedMotion()) {
        onClose()
        return
      }
      setSliding(true)
      setOffset(height)
      timer.current = window.setTimeout(onClose, SLIDE_MS)
    } else {
      setSliding(true)
      setOffset(0)
    }
  }

  // The drag's own click (lifting off Close after dragging) must not also close.
  const onClickCapture = (e: MouseEvent) => {
    if (!dragged.current) return
    dragged.current = false
    e.stopPropagation()
  }

  return (
    // A tap on the dimmed page closes the sheet; Escape is the keyboard way (onCancel).
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={cx(
        'mx-auto mt-auto mb-0 w-full max-w-md overflow-visible bg-transparent p-0 text-foreground backdrop:bg-scrim',
        'keyboard-open:mb-keyboard',
        'open:animate-rise motion-reduce:open:animate-fade-in',
        className,
      )}
    >
      <div
        ref={panel}
        className={cx(
          'flex max-h-dvh flex-col gap-4 overflow-y-auto rounded-t-xl border-t border-input bg-card px-5 pb-safe keyboard-open:max-h-visible keyboard-open:pb-3',
          sliding && 'transition-transform duration-200 ease-calm',
        )}
        style={offset ? { transform: `translateY(${offset}px)` } : undefined}
        onTransitionEnd={() => setSliding(false)}
      >
        {/* The drag zone: handle plus title row. Drag only; the Close button is the tap way. */}
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions */}
        <div
          className="-mx-5 flex cursor-grab touch-none flex-col gap-4 px-5 pt-3 select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onClickCapture={onClickCapture}
        >
          <span aria-hidden="true" className="h-1 w-10 self-center rounded-full bg-input" />
          {lead}
          <div className="flex items-start justify-between gap-3">
            <div className={cx('flex flex-col justify-center gap-1', !lead && 'min-h-11')}>
              {eyebrow ? <span className="text-meta text-muted-foreground">{eyebrow}</span> : null}
              <h2 id="sheet-title" className="m-0 font-display text-title-sm font-semibold">
                {title}
              </h2>
            </div>
            {lead ? null : <IconButton icon="close" label="Close" onClick={onClose} />}
          </div>
        </div>
        {children}
      </div>
    </dialog>
  )
}
