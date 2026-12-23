import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'children'> & {
  /** The visible label above the field. Always shown; never a placeholder instead. */
  label: string
  /** Adds a quiet "(optional)" after the label. */
  optional?: boolean
  /** A quiet line under the field: what to type, or a requirement. Hidden while `error` shows. */
  hint?: ReactNode
  /** What's wrong, in plain words, and how to fix it. Turns the border amber and adds an icon (never red). */
  error?: string
  /** Something inside the field on the right, like PasswordField's Show button (44px). */
  trailing?: ReactNode
  /** Class for the outer wrapper (spacing in the layout). */
  className?: string
}

/**
 * A labelled text input, 52px tall with 16px text (iPhone won't zoom).
 * The label sits above, a hint or an error sits below and is tied to the
 * input with aria-describedby. Paste and password managers always work.
 */
export function TextField({ label, optional = false, hint, error, trailing, className, id, ...input }: TextFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const noteId = `${inputId}-note`
  const note = error ?? hint
  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={inputId} className="text-body font-medium text-foreground">
        {label}
        {optional ? <span className="text-meta font-normal text-muted-foreground"> (optional)</span> : null}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          className={cx(
            'h-13 w-full rounded-md border bg-card pl-4 text-control font-medium text-foreground outline-none',
            'placeholder:text-muted-foreground focus:border-ring focus:ring-1 focus:ring-ring',
            'disabled:opacity-40',
            error ? 'border-attention' : 'border-input',
            trailing ? 'pr-14' : 'pr-4',
          )}
          {...input}
        />
        {trailing ? <div className="absolute top-1 right-1">{trailing}</div> : null}
      </div>
      {error ? (
        <span id={noteId} className="flex items-start gap-2 text-meta text-attention">
          <Icon name="alert" size={16} strokeWidth={2.2} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </span>
      ) : hint ? (
        <span id={noteId} className="text-meta text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </div>
  )
}
