import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { ActionRow, Button, CtaFooter, hapticsEnabled, IconButton, PageHeading, Screen, setHapticsEnabled, Switch } from '@/ds'
import { signOut, useSession } from '@/lib/auth'
import { useGoBack } from '@/lib/nav'
import { writePref } from '@/lib/storage'

/** Opened from Menu: Haptics (D119, D120), Change password and Sign out (D176). */
export function SettingsScreen() {
  const navigate = useNavigate()
  const goBack = useGoBack()
  const email = useSession()?.user.email
  const [pending, setPending] = useState(false)
  const [haptics, setHaptics] = useState(hapticsEnabled)

  return (
    <Screen
      topLeft={<IconButton icon="back" label="Back" onClick={goBack} />}
      footer={
        <CtaFooter hint={email ? `Signed in as ${email}` : undefined}>
          <Button
            variant="secondary"
            fullWidth
            pending={pending}
            pendingLabel="Signing out…"
            onClick={() => {
              setPending(true)
              void signOut().finally(() => setPending(false))
            }}
          >
            Sign out
          </Button>
        </CtaFooter>
      }
    >
      <PageHeading className="mt-8" title="Settings" />
      <Switch
        className="mt-8"
        label="Haptics"
        description="Little buzzes when you tap and win."
        checked={haptics}
        onCheckedChange={(on) => {
          setHapticsEnabled(on)
          // Saved on this phone only; each phone keeps its own choice.
          writePref('haptics', on ? 'on' : 'off')
          setHaptics(on)
        }}
      />
      <ActionRow className="mt-6" title="Change password" onClick={() => void navigate({ to: '/change-password' })} />
    </Screen>
  )
}
