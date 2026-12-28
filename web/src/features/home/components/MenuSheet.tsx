import { useNavigate } from '@tanstack/react-router'
import { ActionRow, BottomSheet } from '@/ds'

/** The bottom bar's Menu: one flat row per place it opens. */
export function MenuSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <BottomSheet open={open} onClose={onClose} title="Menu">
      <div className="flex flex-col">
        <ActionRow flat title="Accounts" onClick={() => void navigate({ to: '/accounts' })} />
        <ActionRow flat title="Settings" onClick={() => void navigate({ to: '/settings' })} />
      </div>
    </BottomSheet>
  )
}
