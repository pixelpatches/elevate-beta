// Words for the sign-in screens that aren't on the signed-off boards, in one
// place so they're easy to review. Everything else is copied from the boards.
import type { AuthProblem } from '@/lib/auth'

export const PASSWORD_MIN = 8

export const MISSING_PASSWORD = 'Type your password.'

/** What's wrong with an email, checked only once a button is pressed. */
export function emailProblem(email: string): string | undefined {
  const typed = email.trim()
  if (!typed) return 'Type your email.'
  if (!/^\S+@\S+$/.test(typed)) return 'That email doesn’t look right. It should be like you@example.com.'
  return undefined
}

/** Puts the cursor in the field that needs fixing, so its error is read out. */
export function focusField(id: string) {
  // After React has shown the error, so screen readers read both.
  requestAnimationFrame(() => document.getElementById(id)?.focus())
}

export function problemMessage(problem: AuthProblem): { title: string; body: string } {
  switch (problem) {
    case 'rate_limited':
      return { title: 'That’s a lot of emails for one hour.', body: 'Wait a little while, then try again.' }
    case 'too_many_tries':
      return { title: 'Too many tries.', body: 'Wait a few minutes, then try again.' }
    case 'network':
      return { title: 'That didn’t go through.', body: 'Check your connection, then try again.' }
    default:
      return { title: 'That didn’t go through.', body: 'Something went wrong on our side. Try again in a moment.' }
  }
}
