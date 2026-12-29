/**
 * Haptic feedback (signed off 2026-12-21, issue #39). It adds to what the
 * screen already shows, never replaces it.
 *
 * - Android and other browsers with the Vibration API get the full patterns.
 * - iPhone Safari has no Vibration API. On iOS 18 and later, toggling a
 *   hidden system switch plays one light tick, so every kind is that tick.
 *   Older iPhones get nothing.
 * - Calm errors get no haptic on purpose ("pressure, not panic").
 * - Money moments fire only after the API says OK, never in advance.
 */
export type HapticKind = 'tick' | 'success' | 'win' | 'celebrate'

/** Vibration patterns in ms (on, off, on…). */
const patterns: Record<HapticKind, number | number[]> = {
  tick: 10, // a tap: primary button, chip, month change, undo
  success: [12, 70, 12], // money saved
  win: [10, 50, 14, 50, 22], // a target funded, rising
  celebrate: [20, 60, 20, 60, 30, 90, 60], // the first-ever win screen
}

let enabled = true
let iosSwitch: HTMLLabelElement | null = null

/** Turns haptics on or off for this visit. The app reads the saved choice at start-up. */
export function setHapticsEnabled(on: boolean): void {
  enabled = on
}

export function hapticsEnabled(): boolean {
  return enabled
}

/** Plays a haptic, if this device can and the person hasn't turned them off. */
export function haptic(kind: HapticKind): void {
  if (!enabled || typeof navigator === 'undefined') return
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate(patterns[kind])
    return
  }
  iosTick()
}

function iosTick(): void {
  // Only iPhone and iPad (iPadOS reports itself as a Mac with touch).
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)
  if (!ios) return
  // An open modal dialog makes the rest of the page inert, so the switch
  // has to live inside it to be toggled.
  const host = document.querySelector('dialog[open]') ?? document.body
  if (!iosSwitch) {
    iosSwitch = document.createElement('label')
    iosSwitch.setAttribute('aria-hidden', 'true')
    iosSwitch.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;clip-path:inset(50%)'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    iosSwitch.append(input)
  }
  if (iosSwitch.parentElement !== host) host.append(iosSwitch)
  iosSwitch.click()
}
