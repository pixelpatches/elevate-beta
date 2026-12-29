import { cx } from '../../utils/cx'
import { haptic } from '../../utils/haptics'

export type ViewToggleOption<V extends string = string> = {
  value: V
  /** One short word: "Week", "Month". */
  label: string
}

export type ViewToggleProps<V extends string = string> = {
  /** What it switches, for screen readers: "Home view". */
  label: string
  /** Two or three options. */
  options: ViewToggleOption<V>[]
  /** The view that's on. There is always one. */
  value: V
  onValueChange: (value: V) => void
  className?: string
}

/**
 * Switches a whole screen between two or three views of the same thing: Home's
 * Week and Month. Sits top right and stays put while the new view loads.
 */
export function ViewToggle<V extends string>({ label, options, value, onValueChange, className }: ViewToggleProps<V>) {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- toggle buttons, not form fields
    <div role="group" aria-label={label} className={cx('flex shrink-0 rounded-full border border-input bg-card', className)}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => {
              if (on) return
              haptic('tick')
              onValueChange(o.value)
            }}
            className={cx(
              'h-11 min-w-18 rounded-full px-4 text-body font-semibold press-sm',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
              on ? 'bg-primary text-primary-foreground' : 'text-soft-foreground hover:bg-muted',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
