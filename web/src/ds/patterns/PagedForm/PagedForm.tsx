import type { ReactNode } from 'react'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { StepDots } from '../../components/StepDots/StepDots'
import { cx } from '../../utils/cx'
import { useKeyboardInset } from '../../utils/useKeyboardInset'

export type PagedFormProps = {
  /** The current step, from 1. Leave step and total out on pages between step runs (Setup's lists). */
  step?: number
  /** How many steps. */
  total?: number
  /** Small line above the heading: the flow's name ("Add funds"). */
  eyebrow?: string
  /** The amount being placed, formatted, stronger after the eyebrow: "Add funds · $420". */
  amount?: string
  /** One more known fact after the amount: "Add funds · $420 · Paycheck". */
  detail?: string
  /** The step's question, as a heading: "How much came in?" */
  title: string
  /** One or two lines under the heading. */
  description?: ReactNode
  /** Back to the previous step. Leave it out on step 1 (Close only, signed off). */
  onBack?: () => void
  /** Leave the flow. Leave it out where the flow can't be left (Setup). */
  onClose?: () => void
  /** Lock Back and Close while money is saving (button pending). */
  locked?: boolean
  /** The step's content. */
  children: ReactNode
  /** The CtaFooter. */
  footer: ReactNode
  className?: string
}

/**
 * One full page per step of a flow: Back and Close at the top, step dots with
 * "Step n of N" under them, the question as a heading, the content, and the
 * CTA footer at the bottom. Calm, one thing at a time (Hick's law).
 * Full height with min-h-dvh and safe-area padding.
 */
export function PagedForm({
  step,
  total,
  eyebrow,
  amount,
  detail,
  title,
  description,
  onBack,
  onClose,
  locked = false,
  children,
  footer,
  className,
}: PagedFormProps) {
  useKeyboardInset()
  return (
    <div
      className={cx(
        'flex min-h-dvh flex-col bg-background px-safe pt-safe pb-safe text-foreground',
        // Keyboard open: fit the visible area, footer pinned just above the keyboard.
        'keyboard-open:min-h-visible keyboard-open:pb-0',
        className,
      )}
    >
      <div className="flex items-center justify-between pt-3">
        {onBack ? (
          <IconButton icon="back" label="Back" onClick={onBack} unavailable={locked} />
        ) : (
          <span aria-hidden="true" className="size-11" />
        )}
        {step && total ? <StepDots step={step} total={total} /> : null}
        {onClose ? (
          <IconButton icon="close" label="Close" onClick={onClose} unavailable={locked} />
        ) : (
          <span aria-hidden="true" className="size-11" />
        )}
      </div>
      <header className="mt-8 flex flex-col gap-2">
        {eyebrow ? (
          <span className="text-meta text-muted-foreground">
            {eyebrow}
            {amount ? (
              <>
                {' · '}
                <span className="font-semibold text-soft-foreground">{amount}</span>
              </>
            ) : null}
            {detail ? ` · ${detail}` : null}
          </span>
        ) : null}
        <h1 className="m-0 font-display text-page font-semibold tracking-tight">{title}</h1>
        {description ? <p className="m-0 text-body text-pretty text-soft-foreground">{description}</p> : null}
      </header>
      <main className="mt-6 flex flex-1 flex-col">{children}</main>
      {footer ? (
        <div className="bg-background keyboard-open:sticky keyboard-open:bottom-keyboard keyboard-open:pb-3">{footer}</div>
      ) : null}
    </div>
  )
}
