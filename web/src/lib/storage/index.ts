// The only place our code touches browser storage.
//
// For small preferences only (theme, "seen the first-win screen"): one short
// string per key. App data (targets, balances, entries) never goes here; it
// comes from the API through TanStack Query, so it's always fresh and shared
// between both phones. Lint blocks localStorage everywhere else.

const PREFIX = 'elevate.'

export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(PREFIX + key)
  } catch {
    return null // private mode or storage blocked
  }
}

export function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + key, value)
  } catch {
    // Private mode or storage full: the choice still applies for this visit.
  }
}
