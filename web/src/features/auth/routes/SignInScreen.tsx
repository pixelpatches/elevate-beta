import { useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { Button, CtaFooter, InlineMessage, Logo, PageHeading, PasswordField, Screen, TextField } from '@/ds'
import { sendResetLink, signIn, type AuthProblem } from '@/lib/auth'
import { writePref } from '@/lib/storage'
import { problemMessage } from '../copy'

// Boards: P3SignIn, P3SignInError, P3SignInDone (signed off 2026-12-19).
export function SignInScreen() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState<'sign-in' | 'reset' | null>(null)
  const [done, setDone] = useState(false)
  const [wrongLogin, setWrongLogin] = useState(false)
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const [emailNeeded, setEmailNeeded] = useState(false)

  const blockedReason = !email.trim() ? 'Type your email first' : !password ? 'Type your password' : undefined

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (blockedReason || pending || done) return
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
    if (!email.trim()) {
      setEmailNeeded(true)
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
                blockedReason={blockedReason}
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
        <PageHeading className="mt-10" title="Hey, you made it." description="Sign in with your household login." />
        <TextField
          className="mt-7"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          value={email}
          error={emailNeeded && !email.trim() ? 'Type your email here, then tap Forgot password? again.' : undefined}
          onChange={(e) => {
            setEmail(e.target.value)
            setWrongLogin(false)
          }}
        />
        <PasswordField
          className="mt-4"
          label="Password"
          purpose="current"
          value={password}
          error={wrongLogin ? 'That email and password don’t match. Check for a typo, or reset it below.' : undefined}
          onChange={(e) => {
            setPassword(e.target.value)
            setWrongLogin(false)
          }}
        />
      </Screen>
    </form>
  )
}
