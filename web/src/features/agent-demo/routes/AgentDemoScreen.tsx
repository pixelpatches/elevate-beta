import { useCanGoBack, useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { ActionRow, Button } from '@/ds'
import { Activity } from '../components/Activity'
import { TurnView } from '../components/TurnView'
import { asks, copy, type Ask } from '../copy'
import { isSettled, useAssistant } from '../hooks/useAssistant'

/**
 * A public demo of an assistant working in Elevate: it proposes, a person
 * decides, the money rules can stop either of them, and all of it is on record.
 */
export function AgentDemoScreen() {
  const { view } = useSearch({ from: '/agent-demo' })
  const navigate = useNavigate()
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const chat = useAssistant()
  const { turns } = chat
  const last = turns.at(-1)
  const idle = !last || isSettled(last)

  // A new question scrolls to the top, so its answer has room below.
  const lastRef = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!last) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    lastRef.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
  }, [last?.id]) // oxlint-disable-line react-hooks/exhaustive-deps

  const offered: Ask[] = [
    ...(chat.has('add') ? [] : [asks.paid]),
    ...(chat.has('deduct') || last?.ask.id === 'couch' ? [] : [asks.couch]),
    ...(last?.ask.id === 'look' ? [] : [asks.look]),
  ]
  const openRecord = () => void navigate({ to: '/agent-demo', search: { view: 'record' } })
  const closeRecord = () => (canGoBack ? router.history.back() : void navigate({ to: '/agent-demo', search: {}, replace: true }))

  return (
    <>
      {view === 'record' ? <Activity turns={turns} undoable={chat.undoable} onUndo={chat.undo} onBack={closeRecord} /> : null}
      {/* Kept while the record is open, so a half-changed split is still there after. */}
      <div hidden={view === 'record'}>
        <div className="flex min-h-dvh flex-col bg-background px-safe pt-safe pb-safe text-foreground">
          <main className="mx-auto flex w-full max-w-120 flex-1 flex-col">
            <header className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border py-3">
              <h1 className="m-0 text-body font-semibold">{copy.title}</h1>
              <span className="flex items-center gap-2 text-meta text-muted-foreground">
                <span aria-hidden="true" className="size-2 rounded-full bg-progress" />
                {copy.connected}
              </span>
            </header>
            <p className="m-0 mt-5 text-meta text-pretty text-muted-foreground">{copy.intro}</p>

            <ol aria-label={copy.title} className="m-0 flex list-none flex-col gap-8 p-0">
              {turns.map((t) => (
                <li key={t.id} ref={t === last ? lastRef : undefined} className="scroll-mt-4 pt-5">
                  <TurnView
                    turn={t}
                    last={t === last}
                    approved={chat.approved}
                    canUndo={t.id === chat.undoable && idle}
                    onRetry={() => chat.retry(t)}
                    onDecide={(d) => chat.decide(t.id, d)}
                    onUndo={() => chat.undo(t.id)}
                    onElsewhere={() => chat.ask(asks.elsewhere)}
                    onRecord={openRecord}
                  />
                </li>
              ))}
            </ol>

            {idle ? (
              <section aria-labelledby="ask-title" className="mt-8 mb-5 flex flex-col gap-2">
                <h2 id="ask-title" className="m-0 mb-1 text-body font-semibold">
                  {last ? copy.askNext : copy.askTitle}
                </h2>
                {offered.map((a) => (
                  <ActionRow key={a.id} title={a.text} onClick={() => chat.ask(a)} />
                ))}
                {last ? (
                  <div className="mt-2 flex flex-wrap justify-between gap-2">
                    {last.decision?.kind === 'approved' ? null : (
                      <Button variant="text" onClick={openRecord}>
                        {copy.seeRecord}
                      </Button>
                    )}
                    <Button variant="text" onClick={chat.reset}>
                      {copy.startOver}
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : null}
          </main>
        </div>
      </div>
    </>
  )
}
