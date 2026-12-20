import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  accountsQuery,
  ApiError,
  createAccount,
  createBill,
  createHousehold,
  householdQuery,
  renameAccount,
  type Account,
  type NewBill,
} from '@/lib/api'
import { formatCents, parseCents } from '@/lib/money'
import { browserTimeZone, dueShortOn, repeatsFor, repeatsLabel, todayIn, type RepeatsChoice } from '../format'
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

type Draft = { name: string; amountText: string; dueOn: string | null; repeats: RepeatsChoice; accountId: string | null }
const emptyDraft: Draft = { name: '', amountText: '', dueOn: null, repeats: 'once', accountId: null }

// Setup counts as done once there's an account (D107); the household is
// made on "Let's go" and named for you (D106).
const HOUSEHOLD_NAME = 'Our household'

const fieldError = (err: unknown) =>
  err instanceof ApiError && err.status === 409
    ? { field: 'You already have an account with that name. Try another.' }
    : { message: err instanceof ApiError ? err.message : 'Something went wrong. Try again.' }

// Boards: Phase 3 Setup row (P3SetupWelcome … P3SetupBills, P3SetAside*).
export function SetupScreen() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const household = useQuery(householdQuery)
  const accounts = useQuery({ ...accountsQuery, enabled: Boolean(household.data) })
  const [stage, setStage] = useState<Stage>(household.data ? 'account' : 'welcome')
  const [pending, setPending] = useState(false)
  const [welcomeError, setWelcomeError] = useState<string | null>(null)
  const [accountError, setAccountError] = useState<{ field?: string; message?: string } | null>(null)
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set())
  const [renaming, setRenaming] = useState<Account | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [targets, setTargets] = useState<SavedTarget[]>([])

  const accountList = accounts.data ?? []
  const pickAccount = accountList.length > 1
  const totalSteps = pickAccount ? 4 : 3
  const targetNumber = targets.length + 1
  const today = todayIn(household.data?.time_zone)
  const accountFor = (id: string | null) => accountList.find((a) => a.id === id)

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
      setTargets((t) => [...t, { id: saved.bill_id ?? String(t.length), name: draft.name, meta: [first, dueShortOn(bill.due_on ?? ''), account].join(' · ') }])
      void queryClient.invalidateQueries({ queryKey: accountsQuery.queryKey })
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
          onBack={accountList.length ? () => setStage('accounts') : undefined}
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
          targetNumber={targetNumber}
          total={totalSteps}
          initial={draft}
          onBack={() => setStage(targets.length ? 'targets' : 'accounts')}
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
          onBack={() => setStage('name')}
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
          onBack={() => setStage('due')}
          onNext={(accountId) => {
            setDraft((d) => ({ ...d, accountId }))
            setStage('preview')
          }}
        />
      )
    case 'preview':
      return (
        <PreviewStep
          targetNumber={targetNumber}
          total={totalSteps}
          bill={bill}
          repeatsText={repeatsLabel(draft.repeats)}
          accountName={accountFor(draft.accountId)?.name ?? ''}
          thresholdCents={household.data?.split_threshold_cents ?? 40000}
          onBack={() => setStage(pickAccount ? 'which' : 'due')}
          onSave={(c) => void saveTarget(c)}
          saving={pending}
          saveError={saveError}
        />
      )
    case 'targets':
      return <TargetsStep targets={targets} onAddAnother={startTarget} onDone={() => void navigate({ to: '/', replace: true })} />
  }
}
