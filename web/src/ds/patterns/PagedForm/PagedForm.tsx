import type { ReactNode } from 'react'
import { IconButton } from '../../primitives/IconButton/IconButton'
import { StepDots } from '../../components/StepDots/StepDots'
import { cx } from '../../utils/cx'

export type PagedFormProps = {
  /** The current step, from 1. */
  step: number
  /** How many steps. */
  total: number
  /** Small line above the heading: the flow's name and what's known so far ("Add funds · $420"). */
  eyebrow?: string
  /** The step's question, as a heading: "How much came in?" */
  title: string
  /** Back to the previous step. Leave it out on step 1 (Close only, signed off). */
  onBack?: () => void
  /** Leave the flow. */
  onClose: () => void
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
  title,
  onBack,
  onClose,
  locked = false,
  children,
  footer,
  className,
}: PagedFormProps) {
  return (
    <div className={cx('flex min-h-dvh flex-col bg-background px-safe pt-safe pb-safe text-foreground', className)}>
      <div className="flex items-center justify-between pt-3">
        {onBack ? (
          <IconButton icon="back" label="Back" onClick={onBack} unavailable={locked} />
        ) : (
          <span aria-hidden="true" className="size-11" />
        )}
        <StepDots step={step} total={total} />
        <IconButton icon="close" label="Close" onClick={onClose} unavailable={locked} />
      </div>
      <header className="mt-8 flex flex-col gap-2">
        {eyebrow ? <span className="text-small text-muted-foreground">{eyebrow}</span> : null}
        <h1 className="m-0 font-display text-step font-bold tracking-tight">{title}</h1>
      </header>
      <main className="mt-6 flex flex-1 flex-col">{children}</main>
      {footer}
    </div>
  )
}
