import { useId } from 'react'
import { cx } from '../../utils/cx'
import { haptic } from '../../utils/haptics'

export type SwitchProps = {
  /** What it turns on or off: "Haptics". Also the switch's accessible name. */
  label: string
  /** One quiet line under the label: "Little buzzes when you tap and win." */
  description?: string
  /** On or off. */
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** Dimmed and can't be changed. */
  disabled?: boolean
  className?: string
}

/**
 * An on/off setting that applies at once, as a full-width row: label and help
 * on the left, a 48 x 28 track on the right. A native checkbox with
 * role="switch" underneath, so Space toggles it and screen readers say
 * "Haptics, switch, on". The whole row is the tap target. On = primary fill
 * and the thumb on the right, never color alone. Signed off 2026-12-21.
 */
export function Switch({ label, description, checked, onCheckedChange, disabled = false, className }: SwitchProps) {
  const help = useId()
  return (
    <label
      className={cx(
        'flex min-h-11 items-center gap-4 py-2',
        disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body font-semibold break-words text-foreground">{label}</span>
        {description ? (
          <span id={help} className="text-meta text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        aria-checked={checked}
        disabled={disabled}
        aria-describedby={description ? help : undefined}
        onChange={(e) => {
          onCheckedChange(e.target.checked)
          // After the change, so turning haptics on answers with a tick.
          haptic('tick')
        }}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cx(
          'flex h-7 w-12 shrink-0 items-center rounded-full border p-1 transition-colors duration-150',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring',
          checked ? 'border-primary bg-primary' : 'border-input bg-secondary',
        )}
      >
        <span
          className={cx(
            'size-5 rounded-full transition-transform duration-150 ease-pop motion-reduce:transition-none',
            checked ? 'translate-x-5 bg-primary-foreground' : 'translate-x-0 bg-soft-foreground',
          )}
        />
      </span>
    </label>
  )
}
