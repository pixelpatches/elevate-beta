// Every screen and the rule for who may see it. Code-based routes (no
// generated route tree) so vite.config.ts, a protected file, stays as is.
//
//   /sign-in        signed out only
//   /reset-sent     after asking for a reset link (?email=)
//   /reset-expired  a reset link that was used or ran out
//   /new-password   from a reset link (Supabase signs the link in first)
//   /setup          signed in, setup not finished yet (D114); ?step= keeps your place
//   /               Home: signed in, setup finished; ?view=month (&month=2027-01) = the Month view
//   /add-funds      Add funds flow (same rule as Home); ?target= starts with that target picked
//   /deduct         Deduct flow (same rule as Home)
//   /targets/$id    Target details (same rule as Home); ?view=bill = the whole split bill

import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, createRoute, createRouter, Outlet, redirect } from '@tanstack/react-router'
import { AddFundsScreen } from '@/features/add-funds'
import { DeductScreen } from '@/features/deduct'
import { NewPasswordScreen, ResetExpiredScreen, ResetSentScreen, SignInScreen } from '@/features/auth'
import { HomeScreen } from '@/features/home'
import { SetupScreen } from '@/features/setup'
import { TargetDetailsScreen } from '@/features/targets'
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

/**
 * Setup is done once someone taps "Take me Home" (D114). Until then every
 * screen sends you back to Setup, at the step you left.
 */
async function setupDone(queryClient: QueryClient) {
  const household = await queryClient.ensureQueryData(householdQuery)
  return Boolean(household?.setup_done)
}

const setupSteps = ['welcome', 'account', 'accounts', 'name', 'due', 'which', 'preview', 'targets'] as const
export type SetupStep = (typeof setupSteps)[number]

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  // The step lives in the URL (?step=due), so the phone's back and forward
  // gestures move between Setup's steps instead of leaving Setup.
  validateSearch: (search: Record<string, unknown>): { step?: SetupStep } =>
    setupSteps.includes(search.step as SetupStep) ? { step: search.step as SetupStep } : {},
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (await setupDone(context.queryClient)) throw redirect({ to: '/', replace: true })
    // Loaded before Setup shows, so it can open at the step you left.
    if (context.queryClient.getQueryData(householdQuery.queryKey)) await context.queryClient.ensureQueryData(accountsQuery)
  },
  component: SetupScreen,
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // The view lives in the URL, so coming back from a target lands on the same
  // month. A plain / is always Week.
  validateSearch: (search: Record<string, unknown>): { view?: 'month'; month?: string } =>
    search.view !== 'month' ? {} : { view: 'month', ...(typeof search.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(search.month) ? { month: search.month } : {}) },
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: HomeScreen,
})

const addFundsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/add-funds',
  validateSearch: (search: Record<string, unknown>): { target?: string } => (typeof search.target === 'string' ? { target: search.target } : {}),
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

const targetRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/targets/$id',
  validateSearch: (search: Record<string, unknown>): { view?: 'bill' } => (search.view === 'bill' ? { view: 'bill' } : {}),
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: TargetDetailsScreen,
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
  targetRoute,
])

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  // Back from Target details lands where you were on Home.
  scrollRestoration: true,
  // Data loading is TanStack Query's job; the router only guards.
  defaultPreloadStaleTime: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
