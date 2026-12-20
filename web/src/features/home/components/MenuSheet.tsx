import { useState } from 'react'
import { BottomSheet, Button } from '@/ds'
import { signOut } from '@/lib/auth'

/**
 * The bottom bar's Menu. The real menu (accounts, targets, wins) arrives
 * with Phase 5; for now it only holds Sign out, which used to sit on the
 * placeholder Home.
 */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pending, setPending] = useState(false)
  return (
    <BottomSheet open={open} onClose={onClose} title="Menu">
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
