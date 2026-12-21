import { useEffect, useRef } from 'react'
import { Button } from '../../primitives/Button/Button'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'
import { haptic } from '../../utils/haptics'

export type CelebrationProps = {
  /** Small caps line: "Your first funded target". */
  eyebrow: string
  /** "Harmony is handled." */
  title: string
  /** "$205, three days early. Every funded target lands in See your wins." */
  body: string
  /** "Back to Home" */
  actionLabel: string
  onAction: () => void
  className?: string
}

const delays = ['', 'animation-delay-50', 'animation-delay-100', 'animation-delay-150', 'animation-delay-200', 'animation-delay-250', 'animation-delay-300', 'animation-delay-350'] as const

/**
 * The full-screen moment for the very first funded target (signed off: once
 * ever, per household). Blocks pop in, a big funded check rises. Under
 * Reduce Motion everything just appears.
 */
export function Celebration({ eyebrow, title, body, actionLabel, onAction, className }: CelebrationProps) {
  const ref = useRef<HTMLDialogElement>(null)

  // Native modal dialog: the page behind goes inert, focus lands on the
  // button, and Escape does what the button does.
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    haptic('celebrate')
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby="celebration-title"
      onCancel={(e) => {
        e.preventDefault()
        onAction()
      }}
      className={cx(
        'm-0 h-dvh max-h-none w-full max-w-none border-0 bg-celebration p-0 text-center text-foreground backdrop:bg-background',
        className,
      )}
    >
      <div className="flex h-full flex-col items-center px-safe pt-safe pb-safe">
        <div className="grow-5 basis-0" />
        <div aria-hidden="true" className="mb-7 flex gap-2">
          {delays.map((d, i) => (
            <span
              key={i}
              className={cx('size-6 animate-pop-in rounded-xs motion-reduce:animate-none', i === delays.length - 1 ? 'bg-funded-soft' : 'bg-funded', d)}
            />
          ))}
        </div>
        <span className="flex size-24 animate-rise items-center justify-center rounded-full bg-funded text-funded-foreground motion-reduce:animate-none">
          <Icon name="check" size={32} strokeWidth={3} />
        </span>
        <span className="mt-7 text-small font-semibold tracking-wide text-funded-soft uppercase">{eyebrow}</span>
        <h1 id="celebration-title" className="m-0 mt-3 font-display text-page font-bold tracking-tight">
          {title}
        </h1>
        <p className="m-0 mt-3 max-w-76 text-control text-soft-foreground">{body}</p>
        <div className="grow-6 basis-0" />
        <Button fullWidth autoFocus onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    </dialog>
  )
}
