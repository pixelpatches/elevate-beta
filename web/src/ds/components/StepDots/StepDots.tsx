import { cx } from '../../utils/cx'

export type StepDotsProps = {
  /** The current step, from 1. */
  step: number
  /** How many steps in the flow. */
  total: number
  className?: string
}

/** Progress through a paged form: dots (current one long) + "Step n of N" underneath. */
export function StepDots({ step, total, className }: StepDotsProps) {
  return (
    <div className={cx('flex flex-col items-center gap-2', className)}>
      <div aria-hidden="true" className="flex items-center gap-2">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cx(
              'h-2 rounded-full transition-all duration-300 ease-calm',
              i + 1 === step ? 'w-6 bg-primary' : 'w-2',
              i + 1 < step && 'bg-primary',
              i + 1 > step && 'bg-secondary',
            )}
          />
        ))}
      </div>
      <span className="text-caption text-muted-foreground">
        Step {step} of {total}
      </span>
    </div>
  )
}
