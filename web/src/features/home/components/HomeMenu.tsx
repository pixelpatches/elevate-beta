import { useNavigate } from '@tanstack/react-router'
import { MenuPopover } from '@/ds'

/** The bottom bar's Menu. Each row opens a page. */
export function HomeMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <MenuPopover
      open={open}
      onClose={onClose}
      items={[
        { icon: 'wallet', label: 'Accounts', onSelect: () => void navigate({ to: '/accounts' }) },
        { icon: 'settings', label: 'Settings', onSelect: () => void navigate({ to: '/settings' }) },
      ]}
    />
  )
}
