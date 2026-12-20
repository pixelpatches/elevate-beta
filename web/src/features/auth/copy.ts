// Words for the sign-in screens that aren't on the signed-off boards, in one
// place so they're easy to review. Everything else is copied from the boards.
import type { AuthProblem } from '@/lib/auth'

export const PASSWORD_MIN = 8

export function problemMessage(problem: AuthProblem): { title: string; body: string } {
  switch (problem) {
    case 'rate_limited':
      return { title: 'That’s a lot of emails for one hour.', body: 'Wait a little while, then try again.' }
    case 'network':
      return { title: 'That didn’t go through.', body: 'Check your connection, then try again.' }
    default:
      return { title: 'That didn’t go through.', body: 'Something went wrong on our side. Try again in a moment.' }
  }
}
