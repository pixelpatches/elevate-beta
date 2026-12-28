import { useEffect, useRef, type ReactNode } from 'react'
import { Logo, Tag } from '@/ds'

/** What the person said. */
export const Me = ({ children }: { children: ReactNode }) => (
  <p className="m-0 max-w-72 self-end rounded-lg bg-secondary px-4 py-3 text-body text-pretty">
    <span className="sr-only">You: </span>
    {children}
  </p>
)

/** What the assistant answers. */
export const Bot = ({ children }: { children: ReactNode }) => <p className="m-0 text-body text-pretty text-soft-foreground">{children}</p>

/**
 * The top of an Elevate card in the chat. Each new card follows something the
 * person tapped, and that button is gone, so the heading takes the focus,
 * unless it's quiet.
 */
export function CardHead({ title, tag, quiet = false }: { title: string; tag: string; quiet?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!quiet) heading.current?.focus({ preventScroll: true })
  }, []) // oxlint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-3">
        <Logo variant="mark" />
        <h2 ref={heading} tabIndex={-1} className="m-0 font-display text-title-sm font-semibold outline-none">
          {title}
        </h2>
      </div>
      <Tag className="shrink-0">{tag}</Tag>
    </div>
  )
}
