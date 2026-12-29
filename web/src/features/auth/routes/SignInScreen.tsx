import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button, CtaFooter, InlineMessage, Logo, PageHeading, PasswordField, Screen, TextField } from '@/ds'
import { sendResetLink, signIn, type AuthProblem } from '@/lib/auth'
import { writePref } from '@/lib/storage'
import { emailProblem, focusField, MISSING_PASSWORD, problemMessage } from '../copy'

const EMAIL_ID = 'sign-in-email'
const PASSWORD_ID = 'sign-in-password'

// Boards: P3SignIn, P3SignInError, P3SignInDone (signed off 2026-12-19).
// Nothing is checked while you type: the button is always ready, and what's
// missing shows under its field after you press it (Valmé, 2026-12-28).
export function SignInScreen() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState<'sign-in' | 'reset' | null>(null)
  const [done, setDone] = useState(false)
  const [wrongLogin, setWrongLogin] = useState(false)
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const [emailError, setEmailError] = useState<string | undefined>()
  const [passwordError, setPasswordError] = useState<string | undefined>()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (pending || done) return
    const badEmail = emailProblem(email)
    const badPassword = password ? undefined : MISSING_PASSWORD
    setEmailError(badEmail)
    setPasswordError(badPassword)
    if (badEmail || badPassword) {
      setProblem(null)
      setWrongLogin(false)
      focusField(badEmail ? EMAIL_ID : PASSWORD_ID)
      return
    }
    setPending('sign-in')
    setProblem(null)
    setWrongLogin(false)
    const result = await signIn(email, password)
    setPending(null)
    if (result.ok) {
      setDone(true)
      // Let the check morph land before Home takes over.
      setTimeout(() => void navigate({ to: '/', replace: true }), 600)
    } else if (result.problem === 'wrong_login') {
      setWrongLogin(true)
    } else {
      setProblem(result.problem)
    }
  }

  async function onForgot() {
    if (pending) return
    const badEmail = emailProblem(email)
    setPasswordError(undefined)
    if (badEmail) {
      setEmailError(email.trim() ? badEmail : 'Type your email here, then tap Forgot password? again.')
      focusField(EMAIL_ID)
      return
    }
    setPending('reset')
    setProblem(null)
    const result = await sendResetLink(email)
    setPending(null)
    if (result.ok) {
      writePref('resetEmail', email.trim())
      void navigate({ to: '/reset-sent', search: { email: email.trim() } })
    } else {
      setProblem(result.problem)
    }
  }

  const message = problem ? problemMessage(problem) : null

  return (
    <form onSubmit={onSubmit} noValidate className="contents">
      <Screen
        footer={
          <CtaFooter
            note={message ? <InlineMessage tone="attention" live="assertive" title={message.title}>{message.body}</InlineMessage> : undefined}
            hint="You stay signed in on this phone until you sign out."
          >
            <div className="flex w-full flex-col items-center gap-1">
              <Button
                type="submit"
                fullWidth
                pending={pending === 'sign-in'}
                pendingLabel="Signing in…"
                done={done}
              >
                Sign in
              </Button>
              <Button variant="text" onClick={() => void onForgot()} pending={pending === 'reset'} pendingLabel="Sending a link…">
                Forgot password?
              </Button>
            </div>
          </CtaFooter>
        }
      >
        <Logo />
        <PageHeading className="mt-8" title="Hey, you made it." description="Sign in with your household login." />
        <TextField
          className="mt-8"
          id={EMAIL_ID}
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={email}
          error={emailError}
          onChange={(e) => {
            setEmail(e.target.value)
            setEmailError(undefined)
            setWrongLogin(false)
          }}
        />
        <PasswordField
          className="mt-6"
          id={PASSWORD_ID}
          label="Password"
          purpose="current"
          value={password}
          error={wrongLogin ? 'That email and password don’t match. Check for a typo, or reset it below.' : passwordError}
          onChange={(e) => {
            setPassword(e.target.value)
            setPasswordError(undefined)
            setWrongLogin(false)
          }}
        />
      </Screen>
    </form>
  )
}
