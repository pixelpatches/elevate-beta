// Theme switching. A theme is a block of CSS variables in src/index.css,
// picked by <html data-theme="...">. No re-render is needed to switch.
//
// The choice is kept in localStorage for now; once Settings exists it will
// be saved per user through the API and applied on sign-in.

export const THEMES = ['default'] as const
export type Theme = (typeof THEMES)[number]
export const DEFAULT_THEME: Theme = 'default'

const STORAGE_KEY = 'elevate.theme'

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Private mode or storage full: the theme still applies for this visit.
  }
}

export function savedTheme(): Theme {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (isTheme(value)) return value
  } catch {
    // ignore
  }
  return DEFAULT_THEME
}
