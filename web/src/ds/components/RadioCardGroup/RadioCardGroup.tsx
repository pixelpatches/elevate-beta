import { useId, type ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'
import { haptic } from '../../utils/haptics'

export type RadioCardOption = {
  value: string
  /** "Checking A" */
  label: string
  /** One quiet line: "No targets yet", "2 targets". */
  meta?: ReactNode
}

export type RadioCardGroupProps = {
  /** The question the cards answer. Usually the page heading's text; it's read out, not shown. */
  label: string
  options: RadioCardOption[]
  /** The picked value, or null before anything is picked. */
  value: string | null
  onValueChange: (value: string) => void
  className?: string
}

/**
 * Pick one of a few options shown as full-width cards ("Which account is it
 * saved in?"). Real radio buttons underneath, so arrow keys move between
 * cards and screen readers say "1 of 2, selected". Picked = light outline,
 * filled check and a lifted fill, never color alone.
 */
export function RadioCardGroup({ label, options, value, onValueChange, className }: RadioCardGroupProps) {
  const name = useId()
  return (
    <fieldset className={cx('flex flex-col gap-3', className)}>
      <legend className="sr-only">{label}</legend>
      {options.map((o) => {
        const checked = o.value === value
        return (
          <label
            key={o.value}
            className={cx(
              'flex cursor-pointer items-center gap-3 rounded-md border p-4 press-sm',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
              checked ? 'border-primary bg-muted' : 'border-border bg-card hover:border-input',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={checked}
              onChange={() => {
                haptic('tick')
                onValueChange(o.value)
              }}
              className="sr-only"
            />
            {checked ? (
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 animate-pop-in items-center justify-center rounded-full bg-primary text-primary-foreground motion-reduce:animate-fade-in"
              >
                <Icon name="check" size={16} strokeWidth={3} />
              </span>
            ) : (
              <span aria-hidden="true" className="size-6 shrink-0 rounded-full border-2 border-input" />
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body font-semibold break-words text-foreground">{o.label}</span>
              {o.meta ? <span className="text-meta text-muted-foreground">{o.meta}</span> : null}
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}
