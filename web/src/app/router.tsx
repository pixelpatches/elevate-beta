// Every screen and the rule for who may see it. Code-based routes (no
// generated route tree) so vite.config.ts, a protected file, stays as is.
//
//   /sign-in        signed out only
//   /reset-sent     after asking for a reset link (?email=)
//   /reset-expired  a reset link that was used or ran out
//   /new-password   from a reset link (Supabase signs the link in first)
//   /setup          signed in, setup not done (no household, or no account yet: D107)
//   /               Home: signed in, household with at least one account
//   /add-funds      Add funds flow (same rule as Home)
//   /deduct         Deduct flow (same rule as Home)

import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, createRoute, createRouter, Outlet, redirect } from '@tanstack/react-router'
import { AddFundsScreen } from '@/features/add-funds'
import { DeductScreen } from '@/features/deduct'
import { NewPasswordScreen, ResetExpiredScreen, ResetSentScreen, SignInScreen } from '@/features/auth'
import { HomeScreen } from '@/features/home'
import { SetupScreen } from '@/features/setup'
import { accountsQuery, householdQuery } from '@/lib/api'
import { getSession, startedFromExpiredLink } from '@/lib/auth'
import { EntryToastHost } from './EntryToastHost'
import { LoadFailed } from './LoadFailed'
import { queryClient } from './queryClient'

type RouterContext = { queryClient: QueryClient }

const rootRoute = createRootRouteWithContext<RouterContext>()({
  // The undo toast lives above every screen, so it survives the trip Home.
  component: () => (
    <>
      <Outlet />
      <EntryToastHost />
    </>
  ),
  errorComponent: LoadFailed,
})

async function requireSession() {
  if (!(await getSession())) throw redirect({ to: '/sign-in', replace: true })
}

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  beforeLoad: async () => {
    if (await getSession()) throw redirect({ to: '/', replace: true })
  },
  component: SignInScreen,
})

const resetSentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-sent',
  validateSearch: (search: Record<string, unknown>) => ({ email: typeof search.email === 'string' ? search.email : '' }),
  component: ResetSentScreen,
})

const resetExpiredRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reset-expired',
  component: ResetExpiredScreen,
})

const newPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/new-password',
  beforeLoad: async () => {
    // No session here means the link was used, ran out, or was opened twice.
    if (startedFromExpiredLink() || !(await getSession())) throw redirect({ to: '/reset-expired', replace: true })
  },
  component: NewPasswordScreen,
})

/** Setup counts as done once the household has an account (D107). */
async function setupDone(queryClient: QueryClient) {
  if (!(await queryClient.ensureQueryData(householdQuery))) return false
  return (await queryClient.ensureQueryData(accountsQuery)).length > 0
}

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (await setupDone(context.queryClient)) throw redirect({ to: '/', replace: true })
  },
  component: SetupScreen,
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: HomeScreen,
})

const addFundsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/add-funds',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: AddFundsScreen,
})

const deductRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/deduct',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: DeductScreen,
})

const routeTree = rootRoute.addChildren([
  signInRoute,
  resetSentRoute,
  resetExpiredRoute,
  newPasswordRoute,
  setupRoute,
  homeRoute,
  addFundsRoute,
  deductRoute,
])

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  // Data loading is TanStack Query's job; the router only guards.
  defaultPreloadStaleTime: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
