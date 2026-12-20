import { useState } from 'react'

// Doc-only helper for the Foundations pages. Shows each color role as a
// swatch, reading its live value from the theme so nothing is typed twice.

export type Role = { name: string; job: string; use?: string }

function useCssVar(name: string) {
  // Docs pages render in the browser only, so reading the theme once is safe.
  const [value] = useState(() => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim())
  return value
}

function Swatch({ role }: { role: Role }) {
  const value = useCssVar(role.name)
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
      <div className="h-14 rounded-md border border-border" style={{ background: `var(--${role.name})` }} />
      <div className="flex items-baseline justify-between gap-2">
        <code className="text-small font-semibold text-foreground">{role.name}</code>
        <code className="text-caption text-muted-foreground">{value}</code>
      </div>
      <p className="m-0 text-meta text-soft-foreground">{role.job}</p>
      {role.use ? <p className="m-0 text-caption text-muted-foreground">{role.use}</p> : null}
    </div>
  )
}

export function ColorRoles({ roles }: { roles: Role[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 font-sans md:grid-cols-3">
      {roles.map((r) => (
        <Swatch key={r.name} role={r} />
      ))}
    </div>
  )
}

export type Size = { token: string; px: number; use: string; display?: boolean }

export function TypeScale({ sizes }: { sizes: Size[] }) {
  return (
    <div className="flex flex-col gap-4 font-sans text-foreground">
      {sizes.map((s) => (
        <div key={s.token} className="flex items-baseline gap-4 border-b border-border pb-3">
          <code className="w-28 shrink-0 text-meta text-muted-foreground">text-{s.token}</code>
          <code className="w-12 shrink-0 text-meta text-muted-foreground">{s.px}px</code>
          <span className={`${s.display ? 'font-display font-bold' : ''}`} style={{ fontSize: `var(--text-${s.token})` }}>
            {s.use}
          </span>
        </div>
      ))}
    </div>
  )
}
