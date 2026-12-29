/** What a changed field was before, in amber so the changed ones stand out until they're saved. */
export function Was({ children }: { children: string }) {
  return <span className="text-attention">{children}</span>
}
