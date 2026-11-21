import { useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { haptic } from '../../audio/haptics'

const HOLD_MS = 500

/**
 * Hold a seat for half a second to act on it (the private role guess). Returns a function giving the
 * handlers for one seat, or nothing when there's no action. A hold swallows the click that follows,
 * so it never also selects the player.
 */
export function useLongPress(onLong?: (id: string) => void) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const clear = () => { if (timer.current) { window.clearTimeout(timer.current); timer.current = null } }
  return (id: string) => onLong ? {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return
      fired.current = false
      clear()
      timer.current = window.setTimeout(() => {
        timer.current = null
        fired.current = true
        haptic('select')
        onLong(id)
      }, HOLD_MS)
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClickCapture: (e: MouseEvent) => { if (fired.current) { e.stopPropagation(); e.preventDefault(); fired.current = false } },
  } : {}
}
