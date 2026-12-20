import type { ReactNode } from 'react'
import { Icon, type IconName } from '../../primitives/Icon/Icon'
import { cx } from '../../utils/cx'

export type EmptyStateProps = {
  /** blocks = the dashed "not filled yet" blocks (page-level); an icon name = a small icon (filtered, small spots); none = text only (inline). */
  art?: 'blocks' | IconName | 'none'
  /** What's true right now, in plain words: "No targets yet". */
  title: string
  /** One or two short lines on what to do. */
  children?: ReactNode
  /** One optional action: a Button (page) or a text Button (filtered, inline). */
  action?: ReactNode
  /** page = a whole screen or list; inline = a small spot inside a step. */
  size?: 'page' | 'inline'
  className?: string
}

/** What a list or screen shows when there's nothing in it yet, with a friendly next step. */
export function EmptyState({ art = 'blocks', title, children, action, size = 'page', className }: EmptyStateProps) {
  const page = size === 'page'
  return (
    <div className={cx('flex flex-col items-center text-center', page ? 'gap-4 py-2' : 'gap-3 py-5', className)}>
      {art === 'blocks' ? (
        <div aria-hidden="true" className="flex w-56 gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="h-4 flex-1 rounded-xs border-2 border-dashed border-input" />
          ))}
        </div>
      ) : null}
      {art !== 'blocks' && art !== 'none' ? (
        <span className="text-muted-foreground">
          <Icon name={art} size={32} strokeWidth={1.8} />
        </span>
      ) : null}
      <h2 className={cx('m-0 font-display font-bold', page ? 'text-title' : 'text-title-sm')}>{title}</h2>
      {children ? (
        <p className={cx('m-0 max-w-75 text-soft-foreground', page ? 'text-body' : 'text-small')}>{children}</p>
      ) : null}
      {action ? <div className={page ? 'mt-2 w-full' : ''}>{action}</div> : null}
    </div>
  )
}
