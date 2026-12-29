import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button, CtaFooter, IconButton, InlineMessage, PageHeading, PasswordField, Screen } from '@/ds'
import { setNewPassword, signOut, type AuthProblem } from '@/lib/auth'
import { PASSWORD_MIN, problemMessage } from '../copy'

// Board: P3NewPassword (signed off 2026-12-19). Reached from a reset link,
// which signs this browser in first.
export function NewPasswordScreen() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const longEnough = password.length >= PASSWORD_MIN

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!longEnough || pending || done) return
    setPending(true)
    setProblem(null)
    setFieldError(undefined)
    const result = await setNewPassword(password)
    setPending(false)
    if (result.ok) {
      setDone(true)
      setTimeout(() => void navigate({ to: '/', replace: true }), 600)
    } else if (result.problem === 'same_password') {
      setFieldError('That’s the password you have now. Pick a new one.')
    } else if (result.problem === 'weak_password') {
      setFieldError('That one is too easy to guess. Try a longer one.')
    } else {
      setProblem(result.problem)
    }
  }

  const message = problem ? problemMessage(problem) : null

  return (
    <form onSubmit={onSubmit} noValidate className="contents">
      <Screen
        topRight={
          <IconButton
            icon="close"
            label="Cancel"
            unavailable={pending}
            onClick={() => void signOut().then(() => navigate({ to: '/sign-in', replace: true }))}
          />
        }
        footer={
          <CtaFooter
            note={message ? <InlineMessage tone="attention" live="assertive" title={message.title}>{message.body}</InlineMessage> : undefined}
            hint="You stay signed in on this phone until you sign out."
          >
            <Button
              type="submit"
              fullWidth
              pending={pending}
              pendingLabel="Saving…"
              done={done}
              blockedReason={longEnough ? undefined : `${PASSWORD_MIN} or more characters`}
            >
              Save and sign in
            </Button>
          </CtaFooter>
        }
      >
        <PageHeading
          className="mt-8"
          eyebrow="Reset password"
          title="Pick a new password"
          description="At least 8 characters. Your partner will need the new one too."
        />
        <PasswordField
          className="mt-8"
          label="New password"
          purpose="new"
          value={password}
          error={fieldError}
          requirements={[{ label: `${PASSWORD_MIN} or more characters`, met: longEnough }]}
          onChange={(e) => {
            setPassword(e.target.value)
            setFieldError(undefined)
          }}
        />
      </Screen>
    </form>
  )
}
