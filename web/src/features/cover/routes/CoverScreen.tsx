import { useNavigate, useSearch } from '@tanstack/react-router'
import { useState } from 'react'
import { useGoBack } from '@/lib/nav'
import { AccountStep } from '../components/AccountStep'
import { ReviewStep } from '../components/ReviewStep'

/**
 * "Put $1,125 of it on January?" from Home: money no target has goes to the
 * first month that's short (D165). 1 Which account, 2 Here's what changes;
 * then Home with the undo toast. The picked account lives in the URL
 * (?from=), so the phone's back gesture goes back a step.
 */
export function CoverScreen() {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const { from } = useSearch({ from: '/cover' })
  const [picked, setPicked] = useState<string | null>(from ?? null)
  const close = () => void navigate({ to: '/', replace: true })

  if (from) return <ReviewStep accountId={from} onBack={goBack} onClose={close} />
  return <AccountStep picked={picked} onPick={setPicked} onNext={(id) => void navigate({ to: '/cover', search: { from: id } })} onClose={close} />
}
