import type { ReactNode } from 'react'
import { Button } from '../../primitives/Button/Button'
import { Icon } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type TargetCardProps = {
  /** "T-Mobile", "Mortgage · slice 1 of 4" */
  title: string
  /** Saved so far, formatted: "$150". */
  saved: string
  /** The goal, formatted: "$264". */
  goal: string
  /** Days until it's due: 0 reads "Today", negative once late ("2 late"). Leave out on a funded card. */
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
        ) : daysLeft === 0 ? (
          <span className="text-body font-semibold text-attention">Today</span>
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
  /** "$205 funded", "$205 paid" */
  detail: string
  /** Opens the target's details. The card becomes a button, with an outline and a chevron. */
  onOpen?: () => void
  className?: string
}

/**
 * A funded target after its celebration: one slim card, as wide as the
 * TargetCards around it. The check sits on the page, where they show days left.
 */
export function FundedRow({ title, detail, onOpen, className }: FundedRowProps) {
  const content = (
    <>
      <span className="min-w-0 flex-1 text-body font-medium text-soft-foreground">{title}</span>
      <span className="text-meta whitespace-nowrap text-muted-foreground">{detail}</span>
      {onOpen ? <Chevron /> : null}
    </>
  )
  const card = 'flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg bg-card px-4 py-3'
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <span className="flex w-12 shrink-0 justify-center">
        <FundedCheck />
      </span>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={cx(
            card,
            'press-sm border border-input text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          )}
        >
          {content}
        </button>
      ) : (
        <div className={card}>{content}</div>
      )}
    </div>
  )
}

type QuestionAction = { label: string; onClick: () => void; pending?: boolean; pendingLabel?: string }

export type QuestionCardProps = {
  /** "Did Phone get paid?" */
  title: string
  /** "Due yesterday · $260 in Checking" */
  detail: string
  /** Fully funded: a check on the left. Otherwise the days late, in amber. */
  funded: boolean
  daysLate: number
  /** The answer that changes something: "Mark paid". */
  primary: QuestionAction
  /** The answer that changes nothing: "Not yet". */
  secondary: QuestionAction
  /** Why the last answer didn't save, in plain words. */
  error?: string
  className?: string
}

/**
 * One question about a target, in its place in Home's "Coming up". It isn't
 * tappable itself (no outline); its two buttons are.
 */
export function QuestionCard({ title, detail, funded, daysLate, primary, secondary, error, className }: QuestionCardProps) {
  const busy = primary.pending || secondary.pending
  const once = (action: QuestionAction) => () => {
    if (!busy) action.onClick()
  }
  return (
    <article className={cx('flex gap-3', className)}>
      <div className={cx('flex w-12 shrink-0 flex-col items-center', funded ? 'pt-3' : 'pt-1')}>
        {funded ? (
          <FundedCheck />
        ) : (
          <span aria-hidden="true" className="flex flex-col items-center">
            <span className="font-display text-title-sm font-semibold text-attention">{daysLate}</span>
            <span className="text-meta text-muted-foreground">late</span>
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 rounded-lg bg-card p-4">
        <div className="flex flex-col gap-0.5">
          <h3 className="m-0 text-body font-semibold">{title}</h3>
          <p className="m-0 text-meta text-muted-foreground">{detail}</p>
        </div>
        {error ? (
          <p role="alert" className="m-0 flex items-start gap-2 text-meta text-attention">
            <Icon name="alert" size={16} strokeWidth={2.2} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" className="flex-1 whitespace-nowrap" pending={secondary.pending} pendingLabel={secondary.pendingLabel} onClick={once(secondary)}>
            {secondary.label}
          </Button>
          <Button size="sm" className="flex-2 whitespace-nowrap" pending={primary.pending} pendingLabel={primary.pendingLabel} onClick={once(primary)}>
            {primary.label}
          </Button>
        </div>
      </div>
    </article>
  )
}

/** The bare check in the days-left column. The words next to it say funded or paid. */
function FundedCheck() {
  return (
    <span aria-hidden="true" className="text-funded">
      <Icon name="check" size={24} strokeWidth={3} />
    </span>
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
