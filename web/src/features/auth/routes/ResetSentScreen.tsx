import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { Button, CtaFooter, IconButton, IconTile, InlineMessage, NoteCard, PageHeading, Screen } from '@/ds'
import { sendResetLink, type AuthProblem } from '@/lib/auth'
import { problemMessage } from '../copy'

// Board: P3ResetSent (signed off 2026-12-19).
export function ResetSentScreen() {
  const navigate = useNavigate()
  const { email } = useSearch({ from: '/reset-sent' })
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const back = () => void navigate({ to: '/sign-in' })

  async function again() {
    setPending(true)
    setProblem(null)
    const result = await sendResetLink(email)
    setPending(false)
    if (result.ok) {
      setSent(true)
      setTimeout(() => setSent(false), 2000)
    } else {
      setProblem(result.problem)
    }
  }

  const message = problem ? problemMessage(problem) : null

  return (
    <Screen
      topLeft={<IconButton icon="back" label="Back to sign in" onClick={back} />}
      footer={
        <CtaFooter note={message ? <InlineMessage tone="attention" live="assertive" title={message.title}>{message.body}</InlineMessage> : undefined}>
          <div className="flex w-full flex-col gap-3">
            <Button variant="secondary" fullWidth pending={pending} pendingLabel="Sending…" done={sent} onClick={() => void again()}>
              Send it again
            </Button>
            <Button fullWidth onClick={back}>
              Back to sign in
            </Button>
          </div>
        </CtaFooter>
      }
    >
      <IconTile icon="mail" className="mt-12" />
      <PageHeading
        className="mt-6"
        eyebrow="Reset password"
        title="Check your inbox"
        description={
          <>
            We sent a reset link to <span className="font-semibold text-foreground">{email}</span>. Open it on this phone and you will land back here
            to pick a new password.
          </>
        }
      />
      <NoteCard className="mt-6" title="Nothing yet?">
        It can take a minute. Peek in spam, or send it again. Each link works once, for 1 hour.
      </NoteCard>
      <output className="sr-only">
        {sent ? 'Sent another link.' : ''}
      </output>
    </Screen>
  )
}
