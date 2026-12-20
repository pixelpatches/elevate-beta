import { useState } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { cx } from '../../utils/cx'
import { TextField, type TextFieldProps } from '../TextField/TextField'

export type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing' | 'autoComplete'> & {
  /** current = signing in (password managers fill it); new = picking a new one (password managers suggest one). */
  purpose?: 'current' | 'new'
  /** Rules shown under the field, each with a ring that fills with a check when met ("8 or more characters"). */
  requirements?: { label: string; met: boolean }[]
}

/**
 * A TextField for passwords with a Show/Hide button inside. Hidden by
 * default. Works with paste and password managers (WCAG 3.3.8).
 */
export function PasswordField({ purpose = 'current', requirements, hint, error, ...rest }: PasswordFieldProps) {
  const [shown, setShown] = useState(false)
  const rules = requirements?.length ? (
    <span className="flex flex-col gap-1">
      {requirements.map((r) => (
        <span key={r.label} className={cx('inline-flex items-center gap-2', r.met ? 'text-soft-foreground' : 'text-muted-foreground')}>
          <span
            className={cx(
              'inline-flex size-5 items-center justify-center rounded-full border-2',
              r.met ? 'border-soft-foreground' : 'border-input',
            )}
          >
            {r.met ? <Icon name="check" size={16} strokeWidth={3} /> : null}
          </span>
          {r.label}
          <span className="sr-only">{r.met ? '(done)' : '(not yet)'}</span>
        </span>
      ))}
    </span>
  ) : null
  return (
    <TextField
      {...rest}
      type={shown ? 'text' : 'password'}
      autoComplete={purpose === 'current' ? 'current-password' : 'new-password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      error={error}
      hint={rules ?? hint}
      trailing={
        <IconButton
          variant="ghost"
          icon={shown ? 'eyeOff' : 'eye'}
          label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        />
      }
    />
  )
}
