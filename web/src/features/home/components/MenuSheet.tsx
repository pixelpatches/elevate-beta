import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { ActionRow, BottomSheet, Button, hapticsEnabled, setHapticsEnabled, Switch } from '@/ds'
import { accountsQuery } from '@/lib/api'
import { formatCents } from '@/lib/money'
import { signOut } from '@/lib/auth'
import { writePref } from '@/lib/storage'

/**
 * The bottom bar's Menu. The real menu (accounts list, targets, wins)
 * arrives with Phase 5; for now it opens each account's page and holds the
 * Haptics setting (D119, D120), Change password and Sign out.
 */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pending, setPending] = useState(false)
  const [haptics, setHaptics] = useState(hapticsEnabled)
  const navigate = useNavigate()
  const accounts = useQuery({ ...accountsQuery, enabled: open }).data ?? []
  return (
    <BottomSheet open={open} onClose={onClose} title="Menu">
      {accounts.length > 0 ? (
        <section aria-labelledby="menu-accounts" className="flex flex-col gap-2">
          <h3 id="menu-accounts" className="m-0 text-body font-medium">
            Accounts
          </h3>
          {accounts.map((a) => (
            <ActionRow
              key={a.id}
              title={a.name ?? ''}
              value={formatCents(a.balance_cents ?? 0, { cents: 'always' })}
              onClick={() => void navigate({ to: '/accounts/$id', params: { id: a.id ?? '' } })}
            />
          ))}
        </section>
      ) : null}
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
      <ActionRow title="Change password" onClick={() => void navigate({ to: '/change-password' })} />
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
