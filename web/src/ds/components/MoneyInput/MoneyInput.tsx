import { useId, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

/** What the field accepts while typing: digits, one dot, up to 2 decimals. */
const typing = /^\d{0,8}(?:\.\d{0,2})?$/

export type MoneyInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'size' | 'value' | 'onChange' | 'type' | 'inputMode' | 'children'
> & {
  /** What's typed, as text ("420", "420.50"). Read it as cents with `parseCents` from lib/money. */
  value: string
  /** Called with the new text on every keystroke that could still be an amount. */
  onValueChange: (value: string) => void
  /** Always required. Shown above the field; for inline it is read by screen readers only ("Amount for Geico"). Use `labelHidden` when the screen already has its own visible label or heading for it. */
  label: string
  /** Hide the label visually (screen readers still read it). Inline always hides it. */
  labelHidden?: boolean
  /**
   * lg: the big amount on Add funds / Deduct step 1 ($ 48px, amount 56px).
   * sm: an amount that shares the screen with other fields, in Setup and in sheets ($ 36px, amount 44px).
   * inline: the small field in a target row, dashed "$0" while empty.
   */
  size?: 'lg' | 'sm' | 'inline'
  /**
   * Inline only. end: the amount sits on the right and a grey $ stays put on the left, so amounts line up
   * in a column, 44px tall like our buttons and drop-downs. Give the field a width with className ("w-36"). Default: the field hugs what's typed.
   */
  align?: 'hug' | 'end'
  /** Shows a minus before the $ (Deduct rows: "−$60"). The value itself stays positive. */
  negative?: boolean
  /** A quiet line under the field (not inline). Hidden while `error` shows. */
  hint?: ReactNode
  /**
   * What's wrong and how to fix it: amber underline or border plus an icon, never red.
   * Inline fields show no words (the row says why next to it), so `true` is enough there.
   */
  error?: string | boolean
  /** The input element, e.g. to put the cursor in the field when its row is picked. */
  ref?: Ref<HTMLInputElement>
  /** Class for the outer wrapper (spacing in the layout). */
  className?: string
}

const MINUS = '\u2212'

/**
 * An amount field. Text in, text out: no floats, no money math. Opens the
 * number pad with a dot (inputMode decimal), takes paste, and ignores
 * keystrokes that can't be an amount (letters, a second dot, a third decimal).
 */
export function MoneyInput({
  value,
  onValueChange,
  label,
  labelHidden = false,
  size = 'lg',
  align = 'hug',
  negative = false,
  hint,
  error,
  className,
  id,
  placeholder,
  ref,
  ...input
}: MoneyInputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const noteId = `${inputId}-note`
  const message = typeof error === 'string' ? error : undefined
  const note = size === 'inline' ? undefined : (message ?? hint)

  const handle = (raw: string) => {
    const next = raw.replace(/[\s$,]/g, '')
    if (typing.test(next)) onValueChange(next)
  }

  const shared = {
    id: inputId,
    ref,
    value,
    inputMode: 'decimal' as const,
    autoComplete: 'off',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': note ? noteId : undefined,
    onChange: (e: ChangeEvent<HTMLInputElement>) => handle(e.target.value),
    ...input,
  }

  if (size === 'inline') {
    const empty = value === ''
    return (
      // The label is a 44px hit area: the field itself (end), or 36px plus 4px each side (hug).
      <label
        htmlFor={inputId}
        className={cx(
          'relative inline-flex min-w-18 shrink-0 cursor-text items-center justify-center border px-3 font-semibold',
          align === 'end' ? 'h-11 rounded-md' : 'h-9 rounded-sm before:absolute before:-inset-1',
          'focus-within:ring-1 focus-within:ring-ring',
          error
            ? 'border-attention bg-background text-foreground'
            : empty
              ? 'border-dashed border-input text-muted-foreground'
              : 'border-primary bg-background text-foreground',
          className,
        )}
      >
        <span className="sr-only">{label}</span>
        <span aria-hidden="true" className={cx('text-control', align === 'end' && 'text-muted-foreground')}>
          {negative ? MINUS : ''}$
        </span>
        <input
          {...shared}
          placeholder={placeholder ?? '0'}
          // Width follows what's typed, so "$186" stays centered in the field.
          style={align === 'end' ? undefined : { width: `${Math.max(value.length, 1) + 0.25}ch` }}
          className={cx('min-w-0 bg-transparent p-0 text-control font-semibold text-current outline-none placeholder:text-muted-foreground', align === 'end' && 'w-full flex-1 text-right')}
        />
        {error ? <Icon name="alert" size={16} strokeWidth={2.2} className="ml-1 shrink-0 text-attention" /> : null}
      </label>
    )
  }

  const type = {
    lg: { sign: 'text-amount-sign', amount: 'text-amount', pad: 'pb-2' },
    sm: { sign: 'text-amount-sign-sm', amount: 'text-amount-sm', pad: 'pb-2' },
  }[size]
  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={inputId} className={cx('text-body font-medium text-foreground', labelHidden && 'sr-only')}>
        {label}
      </label>
      <div
        className={cx(
          'flex items-baseline gap-1 border-b-2 focus-within:border-ring',
          type.pad,
          error ? 'border-attention' : 'border-primary',
        )}
      >
        <span aria-hidden="true" className={cx('font-display font-semibold text-muted-foreground', type.sign)}>
          {negative ? MINUS : ''}$
        </span>
        <input
          {...shared}
          placeholder={placeholder ?? '0'}
          className={cx(
            'w-full min-w-0 bg-transparent p-0 font-display font-bold tracking-tight text-foreground outline-none placeholder:text-muted-foreground',
            type.amount,
          )}
        />
      </div>
      {message ? (
        <span id={noteId} className="flex items-start gap-2 text-meta text-attention">
          <Icon name="alert" size={16} strokeWidth={2.2} className="mt-0.5 shrink-0" />
          <span>{message}</span>
        </span>
      ) : hint ? (
        <span id={noteId} className="text-meta text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </div>
  )
}
