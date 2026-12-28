import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button, CtaFooter, IconButton, InlineMessage, PageHeading, PasswordField, Screen } from '@/ds'
import { changePassword, useSession, type AuthProblem } from '@/lib/auth'
import { showEntryToast } from '@/lib/toast'
import { focusField, PASSWORD_MIN, problemMessage } from '../copy'

const CURRENT_ID = 'current-password'
const NEW_ID = 'new-password'

// Reached from Menu while signed in. Asks for the current password, so a
// phone left unlocked can't be used to change it. Like Sign in, nothing is
// flagged until the button is pressed.
export function ChangePasswordScreen() {
  const navigate = useNavigate()
  const email = useSession()?.user.email ?? ''
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [currentError, setCurrentError] = useState<string | undefined>()
  const [nextError, setNextError] = useState<string | undefined>()
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const longEnough = next.length >= PASSWORD_MIN
  const home = () => void navigate({ to: '/', replace: true })

  function showErrors(forCurrent: string | undefined, forNext: string | undefined) {
    setCurrentError(forCurrent)
    setNextError(forNext)
    if (forCurrent || forNext) focusField(forCurrent ? CURRENT_ID : NEW_ID)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (pending || done) return
    setProblem(null)
    const missing = current ? undefined : 'Type your current password.'
    const short = longEnough ? undefined : `Use ${PASSWORD_MIN} or more characters.`
    showErrors(missing, short)
    if (missing || short) return
    setPending(true)
    const result = await changePassword(email, current, next)
    setPending(false)
    if (result.ok) {
      setDone(true)
      setTimeout(() => {
        showEntryToast({ id: `password-${Date.now()}`, message: 'Password changed.', detail: 'Other phones need it to sign in.' })
        home()
      }, 600)
    } else if (result.problem === 'wrong_login') {
      showErrors('That’s not your current password.', undefined)
    } else if (result.problem === 'same_password') {
      showErrors(undefined, 'That’s the password you have now. Pick a new one.')
    } else if (result.problem === 'weak_password') {
      showErrors(undefined, 'That one is too easy to guess. Try a longer one.')
    } else {
      setProblem(result.problem)
    }
  }

  const message = problem ? problemMessage(problem) : null

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="contents">
      <Screen
        topLeft={<IconButton icon="back" label="Back to Home" unavailable={pending} onClick={home} />}
        footer={
          <CtaFooter
            note={message ? <InlineMessage tone="attention" live="assertive" title={message.title}>{message.body}</InlineMessage> : undefined}
            hint="Other phones will need the new password."
          >
            <Button type="submit" fullWidth pending={pending} pendingLabel="Saving…" done={done}>
              Save password
            </Button>
          </CtaFooter>
        }
      >
        <PageHeading className="mt-8" title="Change password" description={`For ${email}`} />
        {/* Tells password managers which login to update. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <PasswordField
          id={CURRENT_ID}
          className="mt-8"
          label="Current password"
          purpose="current"
          value={current}
          error={currentError}
          onChange={(e) => {
            setCurrent(e.target.value)
            setCurrentError(undefined)
          }}
        />
        <PasswordField
          id={NEW_ID}
          className="mt-6"
          label="New password"
          purpose="new"
          value={next}
          error={nextError}
          requirements={[{ label: `${PASSWORD_MIN} or more characters`, met: longEnough }]}
          onChange={(e) => {
            setNext(e.target.value)
            setNextError(undefined)
          }}
        />
      </Screen>
    </form>
  )
}
