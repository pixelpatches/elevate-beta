import { useEffect } from 'react'

/**
 * Smaller gaps than this between the visible area and the bottom of the
 * page are browser toolbars sliding, not an on-screen keyboard.
 */
const MIN_KEYBOARD_PX = 120

let users = 0
let stop: (() => void) | undefined

/**
 * Phones draw the on-screen keyboard over the page instead of shrinking it
 * (iPhone always, Android Chrome by default), so a button at the bottom of
 * the page ends up under the keyboard. This watches the visible area
 * (visualViewport) and, while a keyboard is open, sets on <html>:
 *
 * - `data-keyboard-open`, for the `keyboard-open:` variant
 * - `--keyboard-inset`, the keyboard's height (`bottom-keyboard`, `mb-keyboard`)
 * - `--visible-height`, the height still visible above it (`min-h-visible`, `max-h-visible`)
 *
 * Full-page patterns (PagedForm, Screen) and BottomSheet call it, so their
 * CTA sits just above the keyboard. One listener however many call it.
 */
export function useKeyboardInset(enabled = true): void {
  useEffect(() => {
    if (!enabled) return
    users += 1
    if (users === 1) stop = watch()
    return () => {
      users -= 1
      if (users === 0) {
        stop?.()
        stop = undefined
      }
    }
  }, [enabled])
}

function watch(): (() => void) | undefined {
  const vv = window.visualViewport
  if (!vv) return undefined
  const root = document.documentElement
  let frame = 0

  const clear = () => {
    root.removeAttribute('data-keyboard-open')
    root.style.removeProperty('--keyboard-inset')
    root.style.removeProperty('--visible-height')
  }

  const measure = () => {
    // clientHeight is the layout viewport, which the keyboard doesn't change.
    const inset = Math.round(root.clientHeight - vv.height - vv.offsetTop)
    // Pinch zoom shrinks the visible area too; that isn't a keyboard.
    if (vv.scale > 1.01 || inset < MIN_KEYBOARD_PX) {
      clear()
      return
    }
    root.setAttribute('data-keyboard-open', '')
    root.style.setProperty('--keyboard-inset', `${inset}px`)
    root.style.setProperty('--visible-height', `${Math.round(vv.height)}px`)
  }

  const update = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(measure)
  }

  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  measure()
  return () => {
    cancelAnimationFrame(frame)
    vv.removeEventListener('resize', update)
    vv.removeEventListener('scroll', update)
    clear()
  }
}
