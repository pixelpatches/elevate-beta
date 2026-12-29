// What a screen reader needs when the page changes without a reload: a title
// for every page (WCAG 2.4.2), and focus on the new page's or step's heading,
// so it's read out and reading starts there (2.4.3). Sheets move their own focus.

import type { AnyRouter, ParsedLocation } from '@tanstack/react-router'

type Place = ParsedLocation<Record<string, unknown>>

const names: Record<string, string> = {
  '/': 'Home',
  '/sign-in': 'Sign in',
  '/reset-sent': 'Reset password',
  '/reset-expired': 'Reset password',
  '/new-password': 'Reset password',
  '/agent-demo': 'Your assistant',
  '/settings': 'Settings',
  '/change-password': 'Change password',
  '/setup': 'Setup',
  '/add-target': 'New target',
  '/add-funds': 'Add funds',
  '/deduct': 'Deduct',
  '/cover': 'Finish the month',
  '/insights': 'Insights',
  '/accounts': 'Accounts',
}

/** Pages whose heading comes first in the title: "How much came in? · Add funds · Elevate". */
const flows = ['/setup', '/add-target', '/add-funds', '/deduct', '/cover']

function titleOf({ pathname, search }: Place, heading?: string): string {
  const parts: (string | undefined)[] = [names[pathname]]
  if (flows.includes(pathname)) parts.unshift(heading)
  else if (pathname.startsWith('/targets/')) {
    // "Mortgage · Elevate", "Mortgage · Edit target · Elevate"
    const editing = pathname.endsWith('/edit') ? 'Edit target' : pathname.endsWith('/edit-slice') ? 'Edit slice' : undefined
    parts.unshift(heading ?? (editing ? undefined : 'Target'), editing)
  }
  else if (pathname.startsWith('/accounts/')) parts.unshift(heading ?? 'Account')
  else if (search.edit) parts.unshift('Edit balances')
  else if (search.view === 'record') parts.unshift('Activity')
  return [...parts.filter(Boolean), 'Elevate'].join(' · ')
}

/** The same key means the same page: Week or Month and the Insights filters don't move focus. */
const pageKey = ({ pathname, search }: Place) => [pathname, search.step, search.from, search.edit, pathname === '/' ? '' : search.view].join('|')

/** How long a page may load before its heading no longer takes the focus. */
const FOCUS_WAIT_MS = 10_000

/** Someone is already typing, or in a sheet or a card that took the focus itself. */
const taken = (el: Element | null) => Boolean(el?.closest('input, textarea, select, [role="dialog"], [tabindex="-1"]:not(h1)'))

function focusHeading(h1: HTMLElement) {
  if (taken(document.activeElement)) return
  h1.tabIndex = -1
  // Not something to tap, so no outline: it only marks where reading starts.
  h1.style.outline = 'none'
  // A heading React kept for the new step is only read again if focus left it.
  h1.blur()
  h1.focus({ preventScroll: true })
}

/** Follows the router for as long as the app is open. */
export function followPages(router: AnyRouter) {
  let waiting: MutationObserver | undefined

  router.subscribe('onRendered', ({ fromLocation, toLocation }) => {
    if (fromLocation && pageKey(fromLocation) === pageKey(toLocation)) return
    waiting?.disconnect()
    document.title = titleOf(toLocation)
    const since = Date.now()

    const arrive = () => {
      const h1 = document.querySelector('h1')
      if (!h1) return false
      document.title = titleOf(toLocation, h1.textContent ?? undefined)
      // The first page is read from the top, like any page that just opened.
      if (fromLocation && Date.now() - since < FOCUS_WAIT_MS) focusHeading(h1)
      return true
    }
    if (arrive()) return
    // Still loading: the heading comes with the data.
    waiting = new MutationObserver(() => {
      if (arrive()) waiting?.disconnect()
    })
    waiting.observe(document.body, { childList: true, subtree: true })
  })
}
