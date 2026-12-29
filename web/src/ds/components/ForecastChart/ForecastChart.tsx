import { useEffect, useRef, useState } from 'react'
import { cx } from '../../utils/cx'

export type ForecastChartProps = {
  /** How many days the chart covers, from today. */
  days: number
  /** Money there today, in cents: a flat line, since nothing more is counted. */
  haveCents: number
  /** The same on the last day with expected income, in cents. Its line is dashed: it's an estimate. Leave it out when today's money is enough. */
  withIncomeCents?: number
  /** Everything due through each due date, in cents, soonest first. `day` counts from today. */
  due: Array<{ day: number; cents: number }>
  /** The due date to point at: where today's money runs out, or the first date still short. */
  mark?: { day: number; cents: number; label: string; short?: boolean; date: string }
  /** "Today" and "Feb 28". */
  startLabel?: string
  endLabel: string
  /** The chart in one sentence, for screen readers: "$1,450 short for February." */
  label: string
  haveLegend?: string
  withIncomeLegend?: string
  dueLegend?: string
  className?: string
}

const HEIGHT = 184
const TOP = 32 // room for the mark's words
const BOTTOM = 24 // and for the dates
const SIDE = 6
const NEAR = 64 // a date this close to the mark's would run into it

/**
 * Is the money there? What you have now (flat, progress) against everything due
 * so far (stepped, needed), with what expected income adds (dashed, progress).
 * Where the step is above a line, that money comes up short. Drawing only:
 * every number comes in ready.
 */
export function ForecastChart({
  days,
  haveCents,
  withIncomeCents,
  due,
  mark,
  startLabel = 'Today',
  endLabel,
  label,
  haveLegend = 'Money you have now',
  withIncomeLegend = 'With expected income',
  dueLegend = 'Bills due',
  className,
}: ForecastChartProps) {
  const [box, width] = useWidth(320)
  const span = Math.max(days, 1)
  const low = Math.min(0, haveCents)
  const high = Math.max(1, haveCents, withIncomeCents ?? 0, ...due.map((d) => d.cents))
  const right = width - SIDE
  const floor = HEIGHT - BOTTOM
  const x = (day: number) => SIDE + (Math.min(day, span) / span) * (right - SIDE)
  const y = (cents: number) => TOP + (1 - (cents - low) / (high - low)) * (floor - TOP)
  const steps = due.map((d) => ` H ${x(d.day)} V ${y(d.cents)}`).join('')
  const at = mark ? x(mark.day) : 0
  const side = at < width / 3 ? 'start' : at > (width * 2) / 3 ? 'end' : 'middle'

  return (
    <figure className={cx('m-0 flex flex-col gap-3', className)}>
      <div ref={box}>
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={label} className="block max-w-full">
          <line x1={SIDE} x2={right} y1={y(0)} y2={y(0)} className="stroke-border" />
          {mark ? <line x1={at} x2={at} y1={TOP - 8} y2={floor} className="stroke-input" /> : null}
          <path d={`M ${x(0)} ${y(0)}${steps} H ${right}`} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-needed" />
          {withIncomeCents === undefined ? null : (
            <line x1={x(0)} y1={y(haveCents)} x2={right} y2={y(withIncomeCents)} strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" className="stroke-progress" />
          )}
          <line x1={x(0)} y1={y(haveCents)} x2={right} y2={y(haveCents)} strokeWidth="2" strokeLinecap="round" className="stroke-progress" />
          <circle cx={x(0)} cy={y(haveCents)} r="5" strokeWidth="2" className="fill-progress stroke-card" />
          {mark ? (
            <>
              <circle cx={at} cy={y(mark.cents)} r="5" strokeWidth="2" className={cx('stroke-card', mark.short ? 'fill-attention' : 'fill-foreground')} />
              <text x={side === 'start' ? Math.max(at - SIDE, 0) : side === 'end' ? Math.min(at + SIDE, width) : at} y="16" textAnchor={side} className="fill-foreground text-meta font-semibold">
                {mark.label}
              </text>
              <text x={Math.min(Math.max(at, NEAR / 2), width - NEAR / 2)} y={HEIGHT - 4} textAnchor="middle" className="fill-foreground text-meta">
                {mark.date}
              </text>
            </>
          ) : null}
          {!mark || at > NEAR + SIDE ? (
            <text x="0" y={HEIGHT - 4} className="fill-muted-foreground text-meta">
              {startLabel}
            </text>
          ) : null}
          {!mark || width - at > NEAR + SIDE ? (
            <text x={width} y={HEIGHT - 4} textAnchor="end" className="fill-muted-foreground text-meta">
              {endLabel}
            </text>
          ) : null}
        </svg>
      </div>
      <figcaption>
        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-meta text-soft-foreground">
          <li className="flex items-center gap-2">
            <Swatch className="stroke-progress" />
            {haveLegend}
          </li>
          {withIncomeCents === undefined ? null : (
            <li className="flex items-center gap-2">
              <Swatch dashed className="stroke-progress" />
              {withIncomeLegend}
            </li>
          )}
          <li className="flex items-center gap-2">
            <Swatch className="stroke-needed" />
            {dueLegend}
          </li>
        </ul>
      </figcaption>
    </figure>
  )
}

function Swatch({ dashed = false, className }: { dashed?: boolean; className: string }) {
  return (
    <svg width="20" height="4" aria-hidden="true">
      <line x1="1" x2="19" y1="2" y2="2" strokeWidth="2" strokeDasharray={dashed ? '5 4' : undefined} className={className} />
    </svg>
  )
}

/** The box's width, so the words stay their real size on any phone. */
function useWidth(first: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(first)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const watch = new ResizeObserver(([e]) => {
      if (e && e.contentRect.width > 0) setWidth(Math.round(e.contentRect.width))
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, width] as const
}
