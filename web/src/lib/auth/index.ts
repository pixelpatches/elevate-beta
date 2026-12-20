// Who is signed in, for the router and the app shell.
//
// Wraps Supabase Auth so the rest of the app never imports supabase-js for
// session questions. One shared household login for now (decision log); the
// schema is ready for two logins later.

import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { supabase, supabaseConfigured } from '../supabase'

let current: Session | null = null
let ready: Promise<Session | null> | null = null
const listeners = new Set<() => void>()

/** The session once Supabase has read storage (and any link in the URL). */
export function getSession(): Promise<Session | null> {
  if (!supabaseConfigured) return Promise.resolve(null)
  ready ??= supabase.auth.getSession().then(({ data }) => {
    current = data.session
    return current
  })
  return ready
}

/** Access token for API calls, refreshed by supabase-js when needed. */
export async function getAccessToken(): Promise<string | null> {
  if (!supabaseConfigured) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

/** Calls back on sign-in, sign-out, token refresh and password-recovery links. */
export function onAuthChange(cb: (event: AuthChangeEvent, session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    current = session
    listeners.forEach((l) => l())
    cb(event, session)
  })
  return () => data.subscription.unsubscribe()
}

/** The current session in a component; re-renders when it changes. */
export function useSession(): Session | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut()
}
