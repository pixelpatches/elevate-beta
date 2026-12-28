import { useNavigate } from '@tanstack/react-router'
import { ActionRow, BottomSheet } from '@/ds'

/** The bottom bar's Menu: one row per place it opens. */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <BottomSheet open={open} onClose={onClose} title="Menu">
      <ActionRow title="Accounts" onClick={() => void navigate({ to: '/accounts' })} />
      <ActionRow title="Settings" onClick={() => void navigate({ to: '/settings' })} />
    </BottomSheet>
  )
}
