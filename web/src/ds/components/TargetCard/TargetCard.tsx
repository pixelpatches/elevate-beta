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
  /** The bar: a BlockBar (or a full bar once funded). */
  bar: ReactNode
  /** One quiet line under the bar: "$18 to the next block · $114 to go". */
  footnote?: string
  /** Extra content at the bottom, e.g. the Whole bill bar or "Started with $120 you already had". */
  children?: ReactNode
  /** win: a just-funded card celebrating in place (funded tint, badge, check). */
  tone?: 'default' | 'win'
  /** On a win: the small badge, e.g. "Your first funded target". */
  badge?: string
  className?: string
}

const URGENT_DAYS = 2

/**
 * A target in Home's "Coming up": days left on the left (amber at 2 days or
 * fewer, a filled check once funded), then the card with name, saved / goal,
 * the block bar and a quiet footnote. Not a button yet: Target details comes
 * in Phase 5.
 */
export function TargetCard({ title, saved, goal, daysLeft, bar, footnote, children, tone = 'default', badge, className }: TargetCardProps) {
  const win = tone === 'win'
  return (
    <article className={cx('flex gap-3', className)}>
      <div className="flex w-12 shrink-0 flex-col items-center pt-1">
        {win ? (
          <>
            <span className="flex size-8 animate-pop-in items-center justify-center rounded-full bg-funded text-funded-foreground motion-reduce:animate-fade-in">
              <Icon name="check" size={18} strokeWidth={3} />
            </span>
            <span className="mt-1 text-caption text-funded-soft">funded</span>
          </>
        ) : daysLeft !== undefined ? (
          <>
            <span className={cx('font-display text-title font-bold', daysLeft <= URGENT_DAYS ? 'text-attention' : 'text-primary')}>
              {Math.abs(daysLeft)}
            </span>
            <span className="text-caption text-muted-foreground">{daysLeft < 0 ? 'late' : daysLeft === 1 ? 'day' : 'days'}</span>
          </>
        ) : null}
      </div>
      <div
        className={cx(
          'flex min-w-0 flex-1 flex-col gap-3 rounded-lg border p-4',
          win ? 'animate-rise border-funded bg-funded-tint motion-reduce:animate-fade-in' : 'border-border bg-card',
        )}
      >
        {badge ? (
          <span className="inline-flex h-6 items-center gap-1 self-start rounded-full bg-funded px-3 text-caption font-bold text-funded-foreground">
            <Icon name="sparkle" size={16} strokeWidth={2.5} />
            {badge}
          </span>
        ) : null}
        <div className="flex justify-between gap-2">
          <h3 className="m-0 text-body font-semibold">
            {title}
            {daysLeft !== undefined && !win ? <span className="sr-only">, {daysPhrase(daysLeft)}</span> : null}
          </h3>
          <span className={cx('text-small whitespace-nowrap', win ? 'font-semibold text-funded-soft' : 'text-soft-foreground')}>
            {win ? (
              goal
            ) : (
              <>
                {saved} <span className="text-muted-foreground">/ {goal}</span>
              </>
            )}
          </span>
        </div>
        {bar}
        {footnote ? <span className={cx(win ? 'text-meta font-semibold text-funded-soft' : 'text-caption text-muted-foreground')}>{footnote}</span> : null}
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
  className?: string
}

/** A funded target after its celebration: one slim row with a funded check. */
export function FundedRow({ title, detail, className }: FundedRowProps) {
  return (
    <div className={cx('flex items-center gap-3 rounded-md border border-border bg-card px-4 py-3', className)}>
      <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-funded-tint text-funded">
        <Icon name="check" size={16} strokeWidth={3} />
      </span>
      <span className="min-w-0 flex-1 text-small font-semibold text-soft-foreground">{title}</span>
      <span className="text-meta whitespace-nowrap text-muted-foreground">{detail}</span>
    </div>
  )
}

function daysPhrase(days: number) {
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`
  if (days === 0) return 'due today'
  return `due in ${days} ${days === 1 ? 'day' : 'days'}`
}
