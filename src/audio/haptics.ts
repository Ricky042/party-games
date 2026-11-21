// Haptics: one small vocabulary for every game. Android vibrates with navigator.vibrate. iOS Safari has no vibrate, but
// iOS 18 ticks when a hidden <input type="checkbox" switch> is clicked inside a tap, so the short ones use that there.
// Anything outside a tap on iOS stays silent: never rely on a haptic alone for something important.

import { getAudioSettings } from './settings'
import type { HapticId } from './types'

export const HAPTIC_PATTERNS: Record<HapticId, number | number[]> = {
  tap: 8,
  select: 12,
  confirm: [15, 40, 15],
  turn: [30, 60, 30],
  alert: [60, 40, 60],
  impact: 80,
  success: [20, 40, 20, 40, 80],
  fail: 120,
  heartbeat: [40, 120, 40],
}

const reducedMotion = () => {
  try { return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

/** The pattern to vibrate for a haptic: under reduced motion every one becomes a single short pulse. */
export function patternFor(id: HapticId, reduced: boolean): number | number[] {
  if (!reduced) return HAPTIC_PATTERNS[id]
  const p = HAPTIC_PATTERNS[id]
  return Array.isArray(p) ? p[0] : p
}

let iosSwitch: HTMLInputElement | null = null
function iosTick() {
  try {
    if (!iosSwitch) {
      iosSwitch = document.createElement('input')
      iosSwitch.type = 'checkbox'
      iosSwitch.setAttribute('switch', '')
      iosSwitch.setAttribute('aria-hidden', 'true')
      iosSwitch.tabIndex = -1
      iosSwitch.style.cssText = 'position:fixed;left:-100px;top:-100px;opacity:0;pointer-events:none'
      document.body.appendChild(iosSwitch)
    }
    iosSwitch.click()
  } catch { /* no tick */ }
}

export function haptic(id: HapticId) {
  if (!getAudioSettings().haptics) return
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(patternFor(id, reducedMotion()))
    } else if (id === 'tap' || id === 'select' || id === 'confirm') {
      iosTick()
    }
  } catch { /* unsupported */ }
}
