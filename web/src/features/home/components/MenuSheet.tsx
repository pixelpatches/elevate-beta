import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ActionRow, BottomSheet } from '@/ds'
import { accountsQuery } from '@/lib/api'
import { formatCents } from '@/lib/money'

/**
 * The bottom bar's Menu. The real menu (accounts list, targets, wins)
 * arrives with Phase 5; for now it opens each account's page and Settings.
 */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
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
      <ActionRow title="Settings" onClick={() => void navigate({ to: '/settings' })} />
    </BottomSheet>
  )
}
