import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Button, CtaFooter, IconButton, IconTile, InlineMessage, PageHeading, Screen } from '@/ds'
import { sendResetLink, type AuthProblem } from '@/lib/auth'
import { readPref } from '@/lib/storage'
import { problemMessage } from '../copy'

// Board: P3ResetExpired (signed off 2026-12-19).
export function ResetExpiredScreen() {
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const back = () => void navigate({ to: '/sign-in' })

  async function newLink() {
    // The link may open in a different browser than the one that asked for
    // it (Safari vs the installed app), so the email might not be known here.
    const email = readPref('resetEmail')
    if (!email) {
      back()
      return
    }
    setPending(true)
    setProblem(null)
    const result = await sendResetLink(email)
    setPending(false)
    if (result.ok) void navigate({ to: '/reset-sent', search: { email } })
    else setProblem(result.problem)
  }

  const message = problem ? problemMessage(problem) : null

  return (
    <Screen
      topLeft={<IconButton icon="back" label="Back to sign in" onClick={back} />}
      footer={
        <CtaFooter note={message ? <InlineMessage tone="attention" live="assertive" title={message.title}>{message.body}</InlineMessage> : undefined}>
          <div className="flex w-full flex-col gap-3">
            <Button variant="secondary" fullWidth pending={pending} pendingLabel="Sending a link…" onClick={() => void newLink()}>
              Send a new link
            </Button>
            <Button fullWidth onClick={back}>
              Back to sign in
            </Button>
          </div>
        </CtaFooter>
      }
    >
      <IconTile icon="lock" className="mt-12" />
      <PageHeading
        className="mt-6"
        eyebrow="Reset password"
        title="That link has expired"
        description="Reset links work once, for 1 hour, to keep your household safe. No harm done: grab a fresh one."
      />
    </Screen>
  )
}
