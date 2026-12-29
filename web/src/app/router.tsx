// Every screen and the rule for who may see it. Code-based routes (no
// generated route tree) so vite.config.ts, a protected file, stays as is.
//
//   /sign-in        signed out only
//   /reset-sent     after asking for a reset link (?email=)
//   /reset-expired  a reset link that was used or ran out
//   /new-password   from a reset link (Supabase signs the link in first)
//   /agent-demo     public, no sign-in: an assistant working on a made-up household; ?view=record = what it did
//   /settings       from Menu: Haptics, Change password, Sign out
//   /change-password  from Settings, signed in
//   /setup          signed in, setup not finished yet (D114); ?step= keeps your place
//   /               Home: signed in, setup finished; ?view=month (&month=2027-01) = the Month view
//   /add-target     New target, after Setup (same rule as Home); ?account= skips picking one; ?step= as below
//   /add-funds      Add funds flow (same rule as Home); ?target= starts with that target picked
//   /deduct         Deduct flow (same rule as Home); ?target= and ?bill= start with it, or that bill's money, picked
//                   both: ?adjust=<account> starts from that account's adjustment (D151); ?step= is the step you're on
//   /cover          Put money no target has on the month that's short; ?from=<account> = step 2
//   /insights       Pace and forecast through a month, and your deposits; ?show=3m&source=<id> filter those
//   /accounts       from Menu: every account and what it holds; ?edit=true = Edit balances
//   /accounts/$id   One account: its balance, Adjust, targets and history
//   /targets/$id    Target details (same rule as Home); ?view=bill = the whole split bill
//   /targets/$id/edit        Change a target, with every slice; ?step=2 = the new plan
//   /targets/$id/edit-slice  Change one slice's amount

import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, createRoute, createRouter, Outlet, redirect } from '@tanstack/react-router'
import { AccountScreen, AccountsScreen } from '@/features/accounts'
import { AddFundsScreen } from '@/features/add-funds'
import { AgentDemoScreen } from '@/features/agent-demo'
import { CoverScreen } from '@/features/cover'
import { DeductScreen } from '@/features/deduct'
import { ChangePasswordScreen, NewPasswordScreen, ResetExpiredScreen, ResetSentScreen, SignInScreen } from '@/features/auth'
import { HomeScreen } from '@/features/home'
import { InsightsScreen } from '@/features/insights'
import { SettingsScreen } from '@/features/settings'
import { AddTargetScreen, SetupScreen } from '@/features/setup'
import { EditSliceScreen, EditTargetScreen, TargetDetailsScreen } from '@/features/targets'
import { accountQuery, accountsQuery, householdQuery, type AccountDetails, type AccountGap, type DepositPeriod } from '@/lib/api'
import { getSession, startedFromExpiredLink } from '@/lib/auth'
import { stepParam } from '@/lib/nav'
import { EntryToastHost } from './EntryToastHost'
import { LoadFailed } from './LoadFailed'
import { MoneySheets } from './MoneySheets'
import { queryClient } from './queryClient'

type RouterContext = { queryClient: QueryClient }

const rootRoute = createRootRouteWithContext<RouterContext>()({
  // The undo toast lives above every screen, so it survives the trip Home.
  component: () => (
    <>
      <Outlet />
      <MoneySheets />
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

// Open to anyone: it never loads the household, so there's nothing to guard.
const agentDemoRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/agent-demo',
  validateSearch: (search: Record<string, unknown>): { view?: 'record' } => (search.view === 'record' ? { view: 'record' } : {}),
  component: AgentDemoScreen,
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  beforeLoad: requireSession,
  component: SettingsScreen,
})

const changePasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/change-password',
  beforeLoad: requireSession,
  component: ChangePasswordScreen,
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

const noAccount: { linked?: AccountDetails } = {}

/**
 * ?adjust=<account>: assign that account's adjustment to its targets. Loaded
 * before the flow opens, so it can start with the amount filled in. Nothing
 * left to assign (sorted out on the other phone): back to the account.
 */
async function adjustedAccount(queryClient: QueryClient, accountId: string | undefined, kind: AccountGap['kind']): Promise<{ linked?: AccountDetails }> {
  if (!accountId) return noAccount
  const account = await queryClient.fetchQuery({ ...accountQuery(accountId), staleTime: 0 })
  if (account.gap?.kind !== kind || account.gap.assignable_cents === 0) throw redirect({ to: '/accounts/$id', params: { id: accountId }, replace: true })
  return { linked: account }
}

const addTargetRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/add-target',
  validateSearch: (search: Record<string, unknown>): { account?: string; step?: number } => ({
    ...stepParam(search.step, 4),
    ...(typeof search.account === 'string' ? { account: search.account } : {}),
  }),
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
    // How many accounts there are decides the number of steps.
    await context.queryClient.ensureQueryData(accountsQuery)
  },
  component: AddTargetScreen,
})

const addFundsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/add-funds',
  validateSearch: (search: Record<string, unknown>): { target?: string; adjust?: string; step?: number } => ({
    ...stepParam(search.step, 4),
    ...(typeof search.target === 'string' ? { target: search.target } : {}),
    ...(typeof search.adjust === 'string' ? { adjust: search.adjust } : {}),
  }),
  beforeLoad: async ({ context, search, cause }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
    // Moving between steps keeps what the flow opened with.
    return cause === 'stay' ? noAccount : adjustedAccount(context.queryClient, search.adjust, 'extra')
  },
  component: AddFundsScreen,
})

const deductRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/deduct',
  validateSearch: (search: Record<string, unknown>): { target?: string; bill?: string; adjust?: string; step?: number } => ({
    ...stepParam(search.step, 3),
    ...(typeof search.target === 'string' ? { target: search.target } : {}),
    ...(typeof search.bill === 'string' ? { bill: search.bill } : {}),
    ...(typeof search.adjust === 'string' ? { adjust: search.adjust } : {}),
  }),
  beforeLoad: async ({ context, search, cause }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
    return cause === 'stay' ? noAccount : adjustedAccount(context.queryClient, search.adjust, 'short')
  },
  component: DeductScreen,
})

const coverRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cover',
  validateSearch: (search: Record<string, unknown>): { from?: string } => (typeof search.from === 'string' && search.from ? { from: search.from } : {}),
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: CoverScreen,
})

const periods: DepositPeriod[] = ['4w', '3m', '6m', 'year']

const insightsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/insights',
  // The deposit filters live in the URL, so they're still set after a trip to
  // Add funds and back.
  validateSearch: (search: Record<string, unknown>): { show?: DepositPeriod; source?: string } => ({
    ...(periods.includes(search.show as DepositPeriod) ? { show: search.show as DepositPeriod } : {}),
    ...(typeof search.source === 'string' && search.source ? { source: search.source } : {}),
  }),
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: InsightsScreen,
})

const accountsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/accounts',
  // In the URL, so the phone's back leaves Edit balances, not Accounts.
  validateSearch: (search: Record<string, unknown>): { edit?: true } => (search.edit === true ? { edit: true } : {}),
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: AccountsScreen,
})

const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/accounts/$id',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: AccountScreen,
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

const editTargetRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/targets/$id/edit',
  validateSearch: (search: Record<string, unknown>): { step?: number } => stepParam(search.step, 2),
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: EditTargetScreen,
})

const editSliceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/targets/$id/edit-slice',
  beforeLoad: async ({ context }) => {
    await requireSession()
    if (!(await setupDone(context.queryClient))) throw redirect({ to: '/setup', replace: true })
  },
  component: EditSliceScreen,
})

const routeTree = rootRoute.addChildren([
  signInRoute,
  resetSentRoute,
  resetExpiredRoute,
  newPasswordRoute,
  agentDemoRoute,
  settingsRoute,
  changePasswordRoute,
  setupRoute,
  homeRoute,
  addTargetRoute,
  addFundsRoute,
  deductRoute,
  coverRoute,
  insightsRoute,
  accountsRoute,
  accountRoute,
  targetRoute,
  editTargetRoute,
  editSliceRoute,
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
