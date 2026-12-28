// Whether the phone has a connection, as TanStack Query sees it.

import { onlineManager } from '@tanstack/react-query'
import { useState, useSyncExternalStore } from 'react'

export const useOnline = () =>
  useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
  )

/**
 * A message that is only true while offline, like "Reconnect to add funds."
 * It clears itself as soon as the phone is back online.
 */
export function useOfflineMessage(): [string | null, (message: string | null) => void] {
  const online = useOnline()
  const [message, setMessage] = useState<string | null>(null)
  if (online && message !== null) setMessage(null)
  return [online ? null : message, setMessage]
}
