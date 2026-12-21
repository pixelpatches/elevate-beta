import { useEffect, useRef, type ReactNode } from 'react'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { cx } from '../../utils/cx'
import { useKeyboardInset } from '../../utils/useKeyboardInset'

export type BottomSheetProps = {
  /** Whether the sheet is showing. */
  open: boolean
  /** Called when the person closes it: Close button, Escape, or tapping the dimmed page. */
  onClose: () => void
  /** The sheet's heading, also its accessible name. */
  title: string
  /** Optional small line above the title, e.g. "Step 3 of 4" or "Geico". */
  eyebrow?: string
  /** The sheet's content. Put its own CTA at the end. */
  children: ReactNode
  className?: string
}

/**
 * A panel that slides up over the page for a short, focused task (edit one
 * field, confirm a choice). Built on the native <dialog>: focus moves in and
 * is trapped, Escape closes it, focus returns to the opener. Whole flows use
 * PagedForm pages instead.
 */
export function BottomSheet({ open, onClose, title, eyebrow, children, className }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  // Sheets with a field (rename, set aside) sit on top of the keyboard, not under it.
  useKeyboardInset(open)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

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
        'mx-auto mt-auto mb-0 w-full max-w-md bg-transparent p-0 text-foreground backdrop:bg-scrim',
        'keyboard-open:mb-keyboard',
        'open:animate-rise motion-reduce:open:animate-fade-in',
        className,
      )}
    >
      <div className="flex max-h-dvh flex-col gap-4 overflow-y-auto rounded-t-xl border-t border-input bg-card px-5 pt-3 pb-safe keyboard-open:max-h-visible keyboard-open:pb-3">
        <span aria-hidden="true" className="h-1 w-10 self-center rounded-full bg-input" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            {eyebrow ? <span className="text-meta text-muted-foreground">{eyebrow}</span> : null}
            <h2 id="sheet-title" className="m-0 font-display text-title font-bold">
              {title}
            </h2>
          </div>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  )
}
