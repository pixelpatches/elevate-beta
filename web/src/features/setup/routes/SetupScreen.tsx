import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import {
  accountsQuery,
  ApiError,
  createAccount,
  createBill,
  createHousehold,
  homeQuery,
  householdQuery,
  markSetupDone,
  moneyKeys,
  renameAccount,
  type Account,
  type NewBill,
} from '@/lib/api'
import { todayIn } from '@/lib/dates'
import { formatCents, formatDollars, parseCents } from '@/lib/money'
import { repeatsFor } from '@/lib/repeats'
import { repeatsWords } from '@/lib/words'
import { browserTimeZone, dueShortOn, emptyDraft } from '../format'
import { AccountsStep } from '../steps/AccountsStep'
import { AccountStep } from '../steps/AccountStep'
import { DueStep } from '../steps/DueStep'
import { PreviewStep } from '../steps/PreviewStep'
import { RenameAccountSheet } from '../steps/RenameAccountSheet'
import { TargetNameStep } from '../steps/TargetNameStep'
import { TargetsStep, type SavedTarget } from '../steps/TargetsStep'
import { WelcomeStep } from '../steps/WelcomeStep'
import { WhichAccountStep } from '../steps/WhichAccountStep'

type Stage = 'welcome' | 'account' | 'accounts' | 'name' | 'due' | 'which' | 'preview' | 'targets'

// Setup is done when you tap "Take me Home" (D114); the household is made
// on "Let's go" and named for you (D106).
const HOUSEHOLD_NAME = 'Our household'

const fieldError = (err: unknown) =>
  err instanceof ApiError && err.status === 409
    ? { field: 'You already have an account with that name. Try another.' }
    : { message: err instanceof ApiError ? err.message : 'Something went wrong. Try again.' }

type HomeData = Awaited<ReturnType<NonNullable<typeof homeQuery.queryFn>>>

/** Targets already saved (one row per bill), from Home's cards. */
function savedTargets(home: HomeData | undefined, accountName: (id: string) => string): SavedTarget[] {
  if (!home) return []
  const seen = new Set<string>()
  const rows: SavedTarget[] = []
  for (const c of [...(home.coming_up ?? []), ...(home.next_week ?? []), ...(home.shelf ?? []), ...(home.funded_later ?? [])]) {
    const id = c.bill_id || c.target_id || ''
    if (!id || seen.has(id)) continue
    seen.add(id)
    const slices = c.slice_count ?? 1
    const first = slices > 1 ? `${slices} weekly slices` : formatDollars(c.dollars?.goal ?? 0)
    rows.push({ id, name: c.name ?? '', meta: [first, slices > 1 ? '' : dueShortOn(c.due_on ?? ''), accountName(c.account_id ?? '')].filter(Boolean).join(' · ') })
  }
  return rows
}

// Boards: Phase 3 Setup row (P3SetupWelcome … P3SetupBills, P3SetAside*).
export function SetupScreen() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const household = useQuery(householdQuery)
  const accounts = useQuery({ ...accountsQuery, enabled: Boolean(household.data) })
  const { step } = useSearch({ from: '/setup' })
  const [pending, setPending] = useState(false)
  const [welcomeError, setWelcomeError] = useState<string | null>(null)
  const [accountError, setAccountError] = useState<{ field?: string; message?: string } | null>(null)
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set())
  const [renaming, setRenaming] = useState<Account | null>(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [added, setTargets] = useState<SavedTarget[]>([])
  // Back after a reload or sign-out: the targets saved before still count.
  const earlier = useQuery({ ...homeQuery, enabled: Boolean(household.data) && added.length === 0 })

  const accountList = accounts.data ?? []
  const targets: SavedTarget[] = added.length ? added : savedTargets(earlier.data, (id) => accountList.find((a) => a.id === id)?.name ?? '')
  const pickAccount = accountList.length > 1
  const totalSteps = pickAccount ? 4 : 3
  const targetNumber = targets.length + 1
  const today = todayIn(household.data?.time_zone)
  const accountFor = (id: string | null) => accountList.find((a) => a.id === id)
  const [finishing, setFinishing] = useState(false)
  const [finishError, setFinishError] = useState<string | null>(null)

  // The step comes from the URL, so the phone's back and forward gestures
  // move between steps. A step that can't show (its draft is gone after a
  // reload, say) falls back to the nearest one that can.
  const stage = ((): Stage => {
    if (!household.data) return 'welcome'
    const home: Stage = accountList.length === 0 ? 'account' : 'accounts'
    if (!step || step === 'welcome') return home
    if (step === 'accounts' && accountList.length === 0) return 'account'
    if (step === 'targets') return targets.length ? 'targets' : home
    if (step === 'due' || step === 'which' || step === 'preview') {
      if (!draft.name) return 'name'
      if ((step === 'which' || step === 'preview') && !draft.dueOn) return 'due'
      if (step === 'which' && !pickAccount) return 'preview'
    }
    return step
  })()

  /** Forward: a new history entry, so back returns here. */
  const setStage = (next: Stage) => void navigate({ to: '/setup', search: { step: next } })
  /** The in-app Back arrow: swap this entry rather than piling up history. */
  const backTo = (prev: Stage) => void navigate({ to: '/setup', search: { step: prev }, replace: true })

  async function finish() {
    setFinishing(true)
    setFinishError(null)
    try {
      await markSetupDone()
      // Setup read Home before there were targets. Load it again before showing
      // it; if that fails, drop the old answer so Home loads its own.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: householdQuery.queryKey }),
        queryClient.fetchQuery({ ...homeQuery, staleTime: 0 }).catch(() => queryClient.removeQueries({ queryKey: homeQuery.queryKey })),
      ])
      await navigate({ to: '/', replace: true })
    } catch (err) {
      setFinishError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      setFinishing(false)
    }
  }

  async function start() {
    setPending(true)
    setWelcomeError(null)
    try {
      if (!household.data) {
        await createHousehold(HOUSEHOLD_NAME, browserTimeZone())
        await queryClient.invalidateQueries({ queryKey: householdQuery.queryKey })
      }
      setStage('account')
    } catch (err) {
      setWelcomeError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      setPending(false)
    }
  }

  async function addAccount(name: string) {
    setPending(true)
    setAccountError(null)
    try {
      const made = await createAccount(name)
      setFreshIds((s) => new Set(s).add(made.id ?? ''))
      await queryClient.invalidateQueries({ queryKey: accountsQuery.queryKey })
      setStage('accounts')
    } catch (err) {
      setAccountError(fieldError(err))
    } finally {
      setPending(false)
    }
  }

  async function saveRename(name: string) {
    if (!renaming?.id) return
    setPending(true)
    setAccountError(null)
    try {
      await renameAccount(renaming.id, name)
      await queryClient.invalidateQueries({ queryKey: accountsQuery.queryKey })
      setRenaming(null)
    } catch (err) {
      setAccountError(fieldError(err))
    } finally {
      setPending(false)
    }
  }

  function startTarget() {
    setDraft({ ...emptyDraft, accountId: pickAccount ? null : (accountList[0]?.id ?? null) })
    setSaveError(null)
    setStage('name')
  }

  const bill: NewBill = {
    account_id: draft.accountId ?? '',
    name: draft.name,
    amount_cents: parseCents(draft.amountText) ?? 0,
    due_on: draft.dueOn ?? '',
    repeats: repeatsFor(draft.repeats),
  }

  async function saveTarget(startingCents: number) {
    setPending(true)
    setSaveError(null)
    try {
      const saved = await createBill({ ...bill, starting_cents: startingCents })
      const slices = saved.target_ids?.length ?? 1
      const account = accountFor(draft.accountId)?.name ?? ''
      const first = slices > 1 ? `${slices} weekly slices` : formatCents(bill.amount_cents ?? 0)
      setTargets((t) => [...(t.length ? t : targets), { id: saved.bill_id ?? String(t.length), name: draft.name, meta: [first, dueShortOn(bill.due_on ?? ''), account].join(' · ') }])
      for (const queryKey of moneyKeys) void queryClient.invalidateQueries({ queryKey })
      setStage('targets')
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      setPending(false)
    }
  }

  const eyebrowWithName = `Setup · Target ${targetNumber} · ${draft.name}`

  switch (stage) {
    case 'welcome':
      return <WelcomeStep onNext={() => void start()} pending={pending} failed={welcomeError} />
    case 'account':
      return (
        <AccountStep
          key={`account-${accountList.length}`}
          onBack={accountList.length ? () => backTo('accounts') : undefined}
          onSave={(name) => void addAccount(name)}
          pending={pending}
          error={accountError}
        />
      )
    case 'accounts':
      return (
        <>
          <AccountsStep
            accounts={accountList}
            freshIds={freshIds}
            onAddAnother={() => {
              setAccountError(null)
              setStage('account')
            }}
            onRename={(a) => {
              setAccountError(null)
              setRenaming(a)
            }}
            onNext={startTarget}
          />
          <RenameAccountSheet
            key={renaming?.id ?? 'none'}
            account={renaming}
            onClose={() => setRenaming(null)}
            onSave={(name) => void saveRename(name)}
            pending={pending}
            error={accountError}
          />
        </>
      )
    case 'name':
      return (
        <TargetNameStep
          eyebrow={`Setup · Target ${targetNumber}`}
          description="A bill, or anything else. Start with the one on your mind most."
          total={totalSteps}
          initial={draft}
          onBack={() => backTo(targets.length ? 'targets' : 'accounts')}
          onNext={(v) => {
            setDraft((d) => ({ ...d, ...v }))
            setStage('due')
          }}
        />
      )
    case 'due':
      return (
        <DueStep
          eyebrow={eyebrowWithName}
          total={totalSteps}
          today={today}
          initial={draft}
          onBack={() => backTo('name')}
          onNext={(v) => {
            setDraft((d) => ({ ...d, ...v }))
            setStage(pickAccount ? 'which' : 'preview')
          }}
        />
      )
    case 'which':
      return (
        <WhichAccountStep
          eyebrow={eyebrowWithName}
          accounts={accountList}
          initial={draft.accountId}
          onBack={() => backTo('due')}
          onNext={(accountId) => {
            setDraft((d) => ({ ...d, accountId }))
            setStage('preview')
          }}
        />
      )
    case 'preview':
      return (
        <PreviewStep
          eyebrow={`Setup · Target ${targetNumber}`}
          total={totalSteps}
          bill={bill}
          repeatsText={repeatsWords(repeatsFor(draft.repeats))}
          accountName={accountFor(draft.accountId)?.name ?? ''}
          splitWords={(slices, threshold) =>
            `It’s over ${formatCents(threshold)}, so it becomes ${slices} even weekly slices, counting back from the due date. Each slice is a target of its own.`
          }
          thresholdCents={household.data?.split_threshold_cents ?? 40000}
          onBack={() => backTo(pickAccount ? 'which' : 'due')}
          onSave={(c) => void saveTarget(c)}
          saving={pending}
          saveError={saveError}
        />
      )
    case 'targets':
      return <TargetsStep targets={targets} onAddAnother={startTarget} onDone={() => void finish()} pending={finishing} failed={finishError} />
  }
}
