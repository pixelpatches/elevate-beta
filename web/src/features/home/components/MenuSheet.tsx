import { useState } from 'react'
import { BottomSheet, Button, hapticsEnabled, setHapticsEnabled, Switch } from '@/ds'
import { signOut } from '@/lib/auth'
import { writePref } from '@/lib/storage'

/**
 * The bottom bar's Menu. The real menu (accounts, targets, wins) arrives
 * with Phase 5; for now it holds the Haptics setting (D119, D120) and
 * Sign out, which used to sit on the placeholder Home.
 */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pending, setPending] = useState(false)
  const [haptics, setHaptics] = useState(hapticsEnabled)
  return (
    <BottomSheet open={open} onClose={onClose} title="Menu">
      <Switch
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
    </BottomSheet>
  )
}
