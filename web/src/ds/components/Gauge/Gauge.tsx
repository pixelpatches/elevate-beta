import { Icon } from '../../primitives/Icon/Icon'
import { useId } from 'react'
import { cx } from '../../utils/cx'

export type GaugeProps = {
  /** Money made toward this week's targets (cents, from the API). */
  madeCents: number
  /** This week's total due (cents, from the API). 0 = nothing due: an empty track. */
  neededCents: number
  /** Today's mark: where made would be if saved evenly (cents, from the API). Leave out to hide the tick. */
  markCents?: number
  /** The big number in the middle, formatted: "$805". */
  value: string
  /** The total next to the caption, larger: "of $1,255". Leave out when the caption stands alone. */
  goal?: string
  /** The words under the number: "due this week" after a goal, or "all of this week, funded". */
  caption: string
  /** The whole gauge in words, for screen readers: "$805 of $1,255 this week; today's mark is $540". */
  label: string
  /** Everything due this week is funded: the ring turns the funded color (a win). */
  funded?: boolean
  className?: string
}

// Geometry of the signed-off board (P3GaugeFinal): a 260px-wide half ring.
const CX = 150
const CY = 150
const R = 130
const point = (fraction: number, r = R) => {
  const a = Math.PI * (1 - fraction)
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const
}
const arc = (from: number, to: number) => {
  const [x1, y1] = point(from)
  const [x2, y2] = point(to)
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
}
const clamp = (n: number) => Math.min(1, Math.max(0, n))

/**
 * The week gauge on top of Home: a half ring that fills with money made
 * (progress), a bold orchid tick with a pointer at today's mark, and orchid
 * stripes over the gap when made trails the mark. No text label on the tick
 * (signed off); the caption says how far ahead or behind.
 */
export function Gauge({ madeCents, neededCents, markCents, value, goal, caption, label, funded = false, className }: GaugeProps) {
  const hatch = useId()
  const made = neededCents > 0 ? clamp(madeCents / neededCents) : 0
  const mark = neededCents > 0 && markCents !== undefined ? clamp(markCents / neededCents) : null
  const behind = mark !== null && mark > made
  const [tx1, ty1] = mark !== null ? point(mark, R - 18) : [0, 0]
  const [tx2, ty2] = mark !== null ? point(mark, R + 14) : [0, 0]
  // The pointer: a small triangle just outside the tick, aimed at the ring.
  const pointer = () => {
    if (mark === null) return ''
    const [px, py] = point(mark, R + 19)
    const [bx, by] = point(mark, R + 33)
    const a = Math.PI * (1 - mark)
    const ox = 8 * Math.sin(a)
    const oy = 8 * Math.cos(a)
    return `M ${px.toFixed(1)} ${py.toFixed(1)} L ${(bx - ox).toFixed(1)} ${(by - oy).toFixed(1)} L ${(bx + ox).toFixed(1)} ${(by + oy).toFixed(1)} Z`
  }

  return (
    // The drawing is bigger than its box, so it never takes taps meant for what's above it.
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an SVG drawing named as one image
    <div role="img" aria-label={label} className={cx('relative mx-auto h-48 w-76', className)}>
      <svg aria-hidden="true" className="pointer-events-none absolute -top-12 -left-5 overflow-visible" width="340" height="214" viewBox="-20 -46 340 214">
        <defs>
          <pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" className="fill-secondary" />
            <rect width="3" height="6" className="fill-needed" />
          </pattern>
        </defs>
        <path d={arc(0, 1)} fill="none" className="stroke-secondary" strokeWidth="18" strokeLinecap="round" />
        {behind && mark !== null ? <path d={arc(made, mark)} fill="none" stroke={`url(#${hatch})`} strokeWidth="18" /> : null}
        {made > 0 ? (
          <path
            d={arc(0, Math.max(made, 0.001))}
            fill="none"
            className={cx(funded ? 'stroke-funded' : 'stroke-progress', 'transition-all duration-700 ease-calm motion-reduce:transition-none')}
            strokeWidth="18"
            strokeLinecap="round"
          />
        ) : null}
        {mark !== null ? (
          <>
            <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} className="stroke-background" strokeWidth="10" strokeLinecap="round" />
            <line x1={tx1} y1={ty1} x2={tx2} y2={ty2} className="stroke-needed" strokeWidth="5" strokeLinecap="round" />
            <path d={pointer()} className="fill-needed" />
          </>
        ) : null}
      </svg>
      <div className="absolute inset-x-0 bottom-2 flex flex-col items-center gap-1">
        {funded ? (
          <span aria-hidden="true" className="mb-1 flex size-9 animate-pop-in items-center justify-center rounded-full bg-funded text-funded-foreground motion-reduce:animate-fade-in">
            <Icon name="check" size={20} strokeWidth={3} />
          </span>
        ) : null}
        <span className={cx('font-display text-display font-bold tracking-tight', funded && 'text-funded')}>{value}</span>
        {goal ? (
          <span className="text-meta text-muted-foreground">
            <span className="font-display text-title-sm font-medium text-soft-foreground">{goal}</span> {caption}
          </span>
        ) : (
          <span className="text-body font-medium text-soft-foreground">{caption}</span>
        )}
      </div>
    </div>
  )
}
