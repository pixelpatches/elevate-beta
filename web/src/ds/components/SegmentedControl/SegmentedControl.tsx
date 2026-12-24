import { useEffect, useId, useRef } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'
import { haptic } from '../../utils/haptics'

export type SegmentedOption = {
  value: string
  /** One or two words: "All", "Checking", "Cash box". */
  label: string
}

export type SegmentedControlProps = {
  /** What the segments change, shown on the left: "Spent from". Also the group's name for screen readers. */
  label: string
  /** An icon before the label. Use "filter" when it narrows a list. */
  icon?: IconName
  options: SegmentedOption[]
  /** The active segment. There is always one. */
  value: string
  onValueChange: (value: string) => void
  className?: string
}

/**
 * One slim bar that switches what a list shows: "Spent from · All, Checking,
 * Cash box". No checkmarks, so it can't be mistaken for picking a target.
 * Real radio buttons underneath, so arrow keys move between segments. More
 * than fits scrolls sideways inside the bar. From the signed-off Deduct
 * boards (decision D128).
 */
export function SegmentedControl({ label, icon, options, value, onValueChange, className }: SegmentedControlProps) {
  const name = useId()
  const current = useRef<HTMLLabelElement>(null)
  // A half-hidden segment slides fully into view once it's picked.
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [value])
  return (
    <fieldset className={cx('flex min-w-0 items-center rounded-md border border-input bg-card', className)}>
      <legend className="sr-only">{label}</legend>
      <span aria-hidden="true" className="flex shrink-0 items-center gap-1 pl-3 text-meta text-muted-foreground">
        {icon ? <Icon name={icon} size={16} strokeWidth={2.2} /> : null}
        {label}
      </span>
      <div className="flex min-w-0 flex-1 scroll-px-2 gap-1 overflow-x-auto rounded-md px-2">
        {options.map((o) => {
          const active = o.value === value
          return (
            // The label is the 44px tap area; the shaded pill inside is 36px.
            <label key={o.value} ref={active ? current : undefined} className="relative flex h-11 shrink-0 cursor-pointer items-center">
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={active}
                onChange={() => {
                  haptic('tick')
                  onValueChange(o.value)
                }}
                className="peer sr-only"
              />
              <span
                className={cx(
                  'flex h-9 items-center rounded-sm border px-2 text-body whitespace-nowrap',
                  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring',
                  active ? 'border-primary bg-secondary font-semibold text-foreground' : 'border-transparent font-medium text-muted-foreground',
                )}
              >
                {o.label}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
