// Every screen and the rule for who may see it. Code-based routes (no
// generated route tree) so vite.config.ts, a protected file, stays as is.
//
//   /sign-in        signed out only
//   /new-password   from a reset link (Supabase signs the link in first)
//   /setup          signed in, no household yet (first run)
//   /               Home: signed in with a household

import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, createRoute, createRouter, Outlet, redirect } from '@tanstack/react-router'
import { NewPasswordScreen, SignInScreen } from '@/features/auth'
import { HomeScreen } from '@/features/home'
import { SetupScreen } from '@/features/setup'
import { householdQuery } from '@/lib/api'
import { getSession } from '@/lib/auth'
import { LoadFailed } from './LoadFailed'
import { queryClient } from './queryClient'

type RouterContext = { queryClient: QueryClient }

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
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

const newPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/new-password',
  component: NewPasswordScreen,
})

const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (await context.queryClient.ensureQueryData(householdQuery)) throw redirect({ to: '/', replace: true })
  },
  component: SetupScreen,
})

const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await context.queryClient.ensureQueryData(householdQuery))) throw redirect({ to: '/setup', replace: true })
  },
  component: HomeScreen,
})

const routeTree = rootRoute.addChildren([signInRoute, newPasswordRoute, setupRoute, homeRoute])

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
