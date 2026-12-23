import { useCallback, useState } from 'react'
import { readPref, writePref } from '@/lib/storage'

const KEY = 'home.celebrated'

function read(): string[] {
  try {
    const list: unknown = JSON.parse(readPref(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/**
 * Targets this phone has already celebrated in their card. A funded target
 * celebrates once, then folds into a slim "funded" row. Kept on the device:
 * worst case, the other phone celebrates it once too.
 */
export function useCelebrated() {
  const [seen] = useState(() => new Set(read()))
  const remember = useCallback((ids: string[]) => {
    const all = new Set([...read(), ...ids])
    // Keep the list small: the newest 100 is plenty.
    writePref(KEY, JSON.stringify([...all].slice(-100)))
  }, [])
  const forget = useCallback((ids: string[]) => {
    const before = read()
    const kept = before.filter((id) => !ids.includes(id))
    if (kept.length < before.length) writePref(KEY, JSON.stringify(kept))
  }, [])
  return { seen, remember, forget }
}
