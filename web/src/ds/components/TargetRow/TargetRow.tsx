import { useRef, type ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'
import { MoneyInput } from '../MoneyInput/MoneyInput'
import { ProgressBar, type ProgressBarProps } from '../ProgressBar/ProgressBar'

type Bar = Pick<ProgressBarProps, 'totalCents' | 'segments' | 'valueText'>

type PickProps = {
  /** Picked for this entry: filled check, lighter card, and the field gets a light border. */
  selected: boolean
  /** Tap the check (or the row) to pick or unpick. */
  onSelectedChange: (selected: boolean) => void
  /** The amount for this target, as typed. */
  value: string
  onValueChange: (value: string) => void
  /** Deduct rows show "−$60". */
  negative?: boolean
  /** The field is over what's allowed (Deduct: more than the target holds). Amber border; say why in `note`. */
  invalid?: boolean
}

export type TargetRowProps = {
  /** "Mortgage · slice 1 of 4" */
  name: string
  /** Picker row: a check and an amount field. Leave it out for a preview row. */
  pick?: PickProps
  /** Preview row: the change on the right, the row's biggest text ("+$186", "−$60"). */
  change?: string
  /** The bar under the name. Picker rows not picked use the small bar. */
  bar: Bar
  /** Left line under the bar: "$600 → $786 / $786", with the new amount semibold. */
  amounts: ReactNode
  /** Right line under the bar: "due in 12 days", "$228 to go after this", or a FundedMark. */
  status?: ReactNode
  /** A sentence under the row: amber for a cap ("Geico has $120 saved…"), grey info for a heads-up. */
  note?: { tone: 'attention' | 'info'; text: string }
  /** Preview rows only. sunken = the page color, for rows inside a sheet. */
  tone?: 'raised' | 'sunken'
  className?: string
}

/** The indigo "Funded" mark: sm for a row's status slot, md under the big bar on Target details. */
export function FundedMark({ label = 'Funded', size = 'sm' }: { label?: string; size?: 'sm' | 'md' }) {
  return (
    <span className={cx('flex items-center gap-2 font-semibold text-funded-soft', size === 'md' ? 'text-body' : 'text-meta')}>
      <span className="flex size-5 items-center justify-center rounded-full bg-funded text-funded-foreground">
        <Icon name="check" size={16} strokeWidth={3} />
      </span>
      {label}
    </span>
  )
}

/**
 * One target in Add funds / Deduct: in the picker (check, name, amount field,
 * bar) or on the preview (name, change, bar). Every number arrives as words
 * or API cents; the row does no money math.
 */
export function TargetRow({ name, pick, change, bar, amounts, status, note, tone = 'raised', className }: TargetRowProps) {
  const field = useRef<HTMLInputElement>(null)
  const selected = pick?.selected ?? false

  const body = (
    <>
      <div className={cx('flex flex-col gap-2', pick && 'pl-9')}>
        <ProgressBar
          {...bar}
          label={name}
          size={pick && !selected ? 'sm' : 'md'}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-meta text-muted-foreground">
          <span className={cx('whitespace-nowrap', !pick && 'text-body')}>{amounts}</span>
          {status ? <span className="whitespace-nowrap">{status}</span> : null}
        </div>
      </div>
      {note ? (
        <p className={cx('m-0 flex items-start gap-2 text-meta', pick && 'pl-9', note.tone === 'attention' ? 'text-attention' : 'text-soft-foreground')}>
          <Icon name={note.tone === 'attention' ? 'alert' : 'info'} size={16} strokeWidth={2.2} className="mt-0.5 shrink-0" />
          <span>{note.text}</span>
        </p>
      ) : null}
    </>
  )

  if (!pick) {
    return (
      <div className={cx('flex flex-col gap-3 p-4', tone === 'raised' ? 'rounded-lg bg-card' : 'rounded-md bg-background', className)}>
        <div className="flex items-baseline justify-between gap-2 font-semibold">
          <span className="min-w-0 text-body">{name}</span>
          {change ? <span className="shrink-0 font-display text-title-sm">{change}</span> : null}
        </div>
        {body}
      </div>
    )
  }

  return (
    // The whole row is a big tap target for picking (Fitts): a tap anywhere
    // that isn't the check or the field picks it and puts the cursor in the
    // field. Keyboard and screen readers use the check button and the field.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      onClick={(e) => {
        if (selected || (e.target as HTMLElement).closest('button, label, input')) return
        pick.onSelectedChange(true)
        field.current?.focus()
      }}
      className={cx(
        'flex flex-col gap-3 rounded-md border px-4 py-3',
        selected ? 'border-primary bg-muted transition-colors' : 'cursor-pointer border-input bg-card press-sm',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-pressed={selected}
          aria-label={`Pick ${name}`}
          onClick={() => {
            pick.onSelectedChange(!selected)
            if (!selected) field.current?.focus()
          }}
          className="relative flex size-6 shrink-0 items-center justify-center rounded-full before:absolute before:-inset-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {selected ? (
            <span className="flex size-6 animate-pop-in items-center justify-center rounded-full bg-primary text-primary-foreground motion-reduce:animate-fade-in">
              <Icon name="check" size={16} strokeWidth={3} />
            </span>
          ) : (
            <span className="size-6 rounded-full border-2 border-input" />
          )}
        </button>
        <span className="min-w-0 flex-1 truncate text-body font-semibold">{name}</span>
        <MoneyInput
          ref={field}
          size="inline"
          label={`${pick.negative ? 'Amount to deduct from' : 'Amount for'} ${name}`}
          value={pick.value}
          onValueChange={(v) => {
            pick.onValueChange(v)
            if (!selected && v !== '') pick.onSelectedChange(true)
          }}
          negative={pick.negative}
          error={pick.invalid || undefined}
          enterKeyHint="done"
        />
      </div>
      {body}
    </div>
  )
}
