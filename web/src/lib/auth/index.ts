// Who is signed in, for the router and the app shell.
//
// Wraps Supabase Auth so the rest of the app never imports supabase-js for
// session questions. One shared household login for now (decision log); the
// schema is ready for two logins later.

import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { AuthError } from '@supabase/supabase-js'
import { linkErrorAtStart, supabase, supabaseConfigured } from '../supabase'

let current: Session | null = null
let ready: Promise<void> | null = null
const listeners = new Set<() => void>()

// Keep `current` in step with Supabase from the start, whoever is listening.
if (supabaseConfigured) {
  supabase.auth.onAuthStateChange((_event, session) => {
    current = session
    listeners.forEach((l) => l())
  })
}

/** The session, once Supabase has read storage (and any link in the URL). */
export async function getSession(): Promise<Session | null> {
  if (!supabaseConfigured) return null
  ready ??= supabase.auth.getSession().then(({ data }) => {
    current = data.session
  })
  await ready
  return current
}

/** Access token for API calls, refreshed by supabase-js when needed. */
export async function getAccessToken(): Promise<string | null> {
  if (!supabaseConfigured) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

/** Calls back on sign-in, sign-out, token refresh and password-recovery links. */
export function onAuthChange(cb: (event: AuthChangeEvent, session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange(cb)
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

/**
 * Why an auth call failed, in our own words. `wrong_login` = email and
 * password don't match; `network` = no connection; `rate_limited` = too many
 * emails for now; `too_many_tries` = too many requests; `same_password` / `weak_password` for a new password.
 */
export type AuthProblem = 'wrong_login' | 'network' | 'rate_limited' | 'too_many_tries' | 'same_password' | 'weak_password' | 'other'

function problemOf(err: unknown): AuthProblem {
  if (!(err instanceof AuthError)) return 'network'
  switch (err.code) {
    case 'invalid_credentials':
      return 'wrong_login'
    case 'over_email_send_rate_limit':
      return 'rate_limited'
    case 'over_request_rate_limit':
      return 'too_many_tries'
    case 'same_password':
      return 'same_password'
    case 'weak_password':
      return 'weak_password'
  }
  if (err.status === 0 || err.name === 'AuthRetryableFetchError') return 'network'
  return 'other'
}

type Result = { ok: true } | { ok: false; problem: AuthProblem }

async function run(call: () => Promise<{ error: AuthError | null }>): Promise<Result> {
  if (!supabaseConfigured) return { ok: false, problem: 'other' }
  try {
    const { error } = await call()
    return error ? { ok: false, problem: problemOf(error) } : { ok: true }
  } catch (err) {
    return { ok: false, problem: problemOf(err) }
  }
}

export function signIn(email: string, password: string): Promise<Result> {
  return run(() => supabase.auth.signInWithPassword({ email: email.trim(), password }))
}

/** Emails a one-use, one-hour reset link that opens /new-password in this app. */
export function sendResetLink(email: string): Promise<Result> {
  return run(() =>
    supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${globalThis.location.origin}/new-password`,
    }),
  )
}

/** Sets a new password for the session a reset link signed in. */
export function setNewPassword(password: string): Promise<Result> {
  return run(() => supabase.auth.updateUser({ password }))
}

/**
 * Changes the signed-in login's password, once the current one checks out.
 * `wrong_login` = the current password is wrong. Signs in again to check it,
 * which also gives Supabase the fresh session it can ask for. Supabase then ends
 * every other phone's session.
 */
export async function changePassword(email: string, currentPassword: string, newPassword: string): Promise<Result> {
  const checked = await signIn(email, currentPassword)
  return checked.ok ? setNewPassword(newPassword) : checked
}

/** True when the app started from a reset link that was used or had expired. */
export function startedFromExpiredLink(): boolean {
  return linkErrorAtStart !== null
}
