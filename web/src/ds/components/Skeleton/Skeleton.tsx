import type { ReactNode } from 'react'
import { cx } from '../../utils/cx'

export type SkeletonProps = {
  /** line = a row of text (6px radius feel); pill = a button or chip; circle = an avatar or check; block = a bar or tile. */
  shape?: 'line' | 'pill' | 'circle' | 'block'
  /** Size with token classes: "h-4 w-30", "size-11", "h-13 w-full". */
  className?: string
}

/**
 * A grey bone standing in for content that is loading. Compose bones into the
 * real layout so nothing jumps when data lands. Always inside a SkeletonGroup,
 * which tells screen readers once what is loading.
 */
export function Skeleton({ shape = 'line', className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'relative block overflow-hidden bg-muted',
        'after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-foreground/6 after:to-transparent',
        'motion-reduce:after:hidden',
        shape === 'line' && 'h-4 rounded-xs',
        shape === 'pill' && 'h-13 rounded-full',
        shape === 'circle' && 'size-11 rounded-full',
        shape === 'block' && 'rounded-xs',
        className,
      )}
    />
  )
}

export type SkeletonGroupProps = {
  /** What is loading, for screen readers: "Loading your week". */
  label: string
  /** The bones, laid out like the real content. */
  children: ReactNode
  className?: string
}

/**
 * Wraps a screen's bones. Announces `label` once (polite) and hides the bones
 * from assistive tech. Show it only after ~300ms: see useDelayedFlag.
 */
export function SkeletonGroup({ label, children, className }: SkeletonGroupProps) {
  return (
    <div className={className} aria-busy="true">
      <output className="sr-only">{label}</output>
      <div aria-hidden="true" className="contents">
        {children}
      </div>
    </div>
  )
}
