// Theme switching. A theme is a block of CSS variables in src/index.css,
// picked by <html data-theme="...">. No re-render is needed to switch.
//
// The choice is kept as a local pref (src/lib/storage) for now; once Settings exists it will
// be saved per user through the API and applied on sign-in.

import { readPref, writePref } from '../lib/storage/index.ts'

export const THEMES = ['default'] as const
export type Theme = (typeof THEMES)[number]
export const DEFAULT_THEME: Theme = 'default'

const PREF_KEY = 'theme'

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  writePref(PREF_KEY, theme)
}

export function savedTheme(): Theme {
  const value = readPref(PREF_KEY)
  return isTheme(value) ? value : DEFAULT_THEME
}
