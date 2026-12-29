import { useEffect, useRef } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { cx } from '../../utils/cx'

export type MenuPopoverItem = {
  icon: IconName
  /** Where it goes: "Accounts", "Settings". */
  label: string
  onSelect: () => void
}

export type MenuPopoverProps = {
  /** Whether it's showing. */
  open: boolean
  /** Called when the person closes it: the X, Escape, or tapping the dimmed page. */
  onClose: () => void
  /** Accessible name. */
  label?: string
  /** One row per place, five at most. */
  items: MenuPopoverItem[]
  className?: string
}

/**
 * The bottom bar's Menu: a small list right above the Menu button, which
 * turns into the X. For getting around; a task gets a BottomSheet. Built on
 * the native <dialog>: focus moves in and stays in, Escape closes it, and
 * focus returns to Menu.
 */
export function MenuPopover({ open, onClose, label = 'Menu', items, className }: MenuPopoverProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    // A tap on the dimmed page closes it; Escape is the keyboard way (onCancel).
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={cx(
        'mx-0 mt-auto mb-0 w-full max-w-none flex-col items-start gap-3 bg-transparent p-0 px-safe pb-safe text-foreground backdrop:bg-scrim open:flex',
        'open:animate-rise motion-reduce:open:animate-fade-in',
        className,
      )}
    >
      <ul className="m-0 flex w-60 max-w-full list-none flex-col rounded-lg border border-input bg-popover p-2 text-popover-foreground shadow-2xl">
        {items.map((item) => (
          <li key={item.label}>
            <button
              type="button"
              onClick={item.onSelect}
              className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-body font-semibold press-sm hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="text-muted-foreground">
                <Icon name={item.icon} strokeWidth={2} />
              </span>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
      <IconButton icon="close" label="Close menu" size="lg" variant="outline" onClick={onClose} />
    </dialog>
  )
}
