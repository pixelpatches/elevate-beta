import type { ReactNode } from 'react'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type TargetCardProps = {
  /** "T-Mobile", "Mortgage · slice 1 of 4" */
  title: string
  /** Saved so far, formatted: "$150". */
  saved: string
  /** The goal, formatted: "$264". */
  goal: string
  /** Days until it's due; negative once late ("2 late"). Leave out on a funded card. */
  daysLeft?: number
  /** Show the due date on the left instead of the days left (Home's Month view): day "14", label "Thu" or "Dec" for another month. Days left still sets the amber. */
  date?: { day: string; label: string }
  /** The bar: a BlockBar (or a full bar once funded). */
  bar: ReactNode
  /** One quiet line under the bar: "$18 to the next block". */
  footnote?: string
  /** What's left, after the footnote and stronger: "$114 to go". */
  toGo?: string
  /** Extra content at the bottom, e.g. the Whole bill bar or "Started with $120 you already had". */
  children?: ReactNode
  /** win: a just-funded card celebrating in place (funded tint, badge, check). */
  tone?: 'default' | 'win'
  /** On a win: the small badge, e.g. "Your first funded target". */
  badge?: string
  /** Opens the target's details. The whole card becomes tappable, with an outline and a chevron. */
  onOpen?: () => void
  className?: string
}

const URGENT_DAYS = 2

/**
 * A target in Home's "Coming up": days left on the left (amber at 2 days or
 * fewer, a filled check once funded), then the card with name, saved / goal,
 * the block bar and a quiet footnote. With onOpen the whole card is one tap
 * target; the real button is the name, so a screen reader hears just that.
 */
export function TargetCard({ title, saved, goal, daysLeft, date, bar, footnote, toGo, children, tone = 'default', badge, onOpen, className }: TargetCardProps) {
  const win = tone === 'win'
  const name = (
    <>
      {title}
      {daysLeft !== undefined && !win ? <span className="sr-only">, {daysPhrase(daysLeft)}</span> : null}
    </>
  )
  return (
    <article className={cx('flex gap-3', className)}>
      <div className="flex w-12 shrink-0 flex-col items-center pt-1">
        {win ? (
          <>
            <span className="flex size-8 animate-pop-in items-center justify-center rounded-full bg-funded text-funded-foreground motion-reduce:animate-fade-in">
              <Icon name="check" size={18} strokeWidth={3} />
            </span>
            <span className="mt-1 text-meta text-funded-soft">funded</span>
          </>
        ) : date ? (
          <>
            <span className={cx('font-display text-title-sm font-semibold', daysLeft !== undefined && daysLeft <= URGENT_DAYS ? 'text-attention' : 'text-primary')}>{date.day}</span>
            <span className="text-meta text-muted-foreground">{date.label}</span>
          </>
        ) : daysLeft !== undefined ? (
          <>
            <span className={cx('font-display text-title-sm font-semibold', daysLeft <= URGENT_DAYS ? 'text-attention' : 'text-primary')}>
              {Math.abs(daysLeft)}
            </span>
            <span className="text-meta text-muted-foreground">{daysLeft < 0 ? 'late' : daysLeft === 1 ? 'day' : 'days'}</span>
          </>
        ) : null}
      </div>
      <div
        className={cx(
          'relative flex min-w-0 flex-1 flex-col gap-3 rounded-lg p-4',
          win ? 'animate-rise border border-funded bg-funded-tint motion-reduce:animate-fade-in' : 'bg-card',
          onOpen && 'press-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
          onOpen && !win && 'border border-input hover:bg-muted',
        )}
      >
        {badge ? (
          <span className="inline-flex h-6 items-center gap-1 self-start rounded-full bg-funded px-3 text-meta font-bold text-funded-foreground">
            <Icon name="sparkle" size={16} strokeWidth={2.5} />
            {badge}
          </span>
        ) : null}
        <div className="flex items-center gap-2">
          <h3 className="m-0 min-w-0 flex-1 text-body font-semibold">
            {onOpen ? (
              // Stretched over the card, so a tap anywhere opens it.
              <button type="button" onClick={onOpen} className="text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none">
                {name}
              </button>
            ) : (
              name
            )}
          </h3>
          <span className={cx('text-body whitespace-nowrap tabular-nums', win ? 'font-semibold text-funded-soft' : 'font-medium text-foreground')}>
            {win ? (
              goal
            ) : (
              <>
                {saved} <span className="font-normal text-muted-foreground">/ {goal}</span>
              </>
            )}
          </span>
          {onOpen ? <Chevron /> : null}
        </div>
        {bar}
        {footnote || toGo ? (
          <span className={cx('text-meta', win ? 'font-semibold text-funded-soft' : 'text-muted-foreground')}>
            {footnote}
            {footnote && toGo ? ' · ' : null}
            {toGo ? <span className={cx('font-semibold', !win && 'text-soft-foreground')}>{toGo}</span> : null}
          </span>
        ) : null}
        {children}
      </div>
    </article>
  )
}

export type FundedRowProps = {
  /** "Harmony" */
  title: string
  /** "$205 funded" */
  detail: string
  /** Opens the target's details. The row becomes a button, with an outline and a chevron. */
  onOpen?: () => void
  className?: string
}

/** A funded target after its celebration: one slim row with a funded check. */
export function FundedRow({ title, detail, onOpen, className }: FundedRowProps) {
  const content = (
    <>
      <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-funded-tint text-funded">
        <Icon name="check" size={16} strokeWidth={3} />
      </span>
      <span className="min-w-0 flex-1 text-body font-medium text-soft-foreground">{title}</span>
      <span className="text-meta whitespace-nowrap text-muted-foreground">{detail}</span>
      {onOpen ? <Chevron /> : null}
    </>
  )
  const row = 'flex min-h-12 w-full items-center gap-3 rounded-md bg-card px-4 py-3'
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={cx(
        row,
        'press-sm border border-input text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
    >
      {content}
    </button>
  ) : (
    <div className={cx(row, className)}>{content}</div>
  )
}

function Chevron() {
  return (
    <span aria-hidden="true" className="shrink-0 text-foreground">
      <Icon name="chevron" size={18} />
    </span>
  )
}

function daysPhrase(days: number) {
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`
  if (days === 0) return 'due today'
  return `due in ${days} ${days === 1 ? 'day' : 'days'}`
}
