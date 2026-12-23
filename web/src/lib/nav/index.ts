// Moving between screens in ways several features share.

import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'

/**
 * Goes back to the screen this one was opened from. Opened from a link or
 * after a refresh with nothing behind it, it goes Home instead.
 */
export function useGoBack(): () => void {
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()
  return () => {
    if (canGoBack) router.history.back()
    else void navigate({ to: '/' })
  }
}
