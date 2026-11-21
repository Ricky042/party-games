// The generic tap sound for 7 Wonders Duel: one delegated capture-phase click listener per screen root plays the cue
// named by the nearest button's `data-sfx` (default 'tap'). `data-sfx="none"` keeps a control silent (it plays its own).
import { useEffect } from 'react'
import { cue } from '../../audio/useSound'

/** The slice of a DOM element the lookup reads (so it is tested with plain objects). */
export interface SfxNode {
  tagName?: string
  parentElement?: SfxNode | null
  dataset?: Record<string, string | undefined>
  disabled?: boolean
  getAttribute?: (name: string) => string | null
}

/** Does this element count as something tapped? */
function tappable(el: SfxNode): boolean {
  if (el.dataset?.sfx !== undefined) return true
  const tag = (el.tagName ?? '').toLowerCase()
  if (tag === 'button' || tag === 'a') return true
  const role = el.getAttribute?.('role')
  return role === 'button' || role === 'tab'
}

/** The cue a click on `target` should play: the nearest tappable ancestor's `data-sfx`, else 'tap'; null for a disabled or silent one, or one inside `data-sfx-ignore` (the labs' own chrome). */
export function sfxCueFor(target: SfxNode | null | undefined): string | null {
  let found: string | null | undefined
  for (let el = target ?? null; el; el = el.parentElement ?? null) {
    if (el.dataset?.sfxIgnore !== undefined) return null
    if (found !== undefined || !tappable(el)) continue
    const name = el.dataset?.sfx
    found = name === 'none' || el.disabled || el.getAttribute?.('aria-disabled') === 'true' ? null : name || 'tap'
  }
  return found ?? null
}

let mounted = 0
const onClick = (e: MouseEvent) => {
  const name = sfxCueFor(e.target as Element | null)
  if (name) cue('duel', name)
}

/** Mount at a Duel screen root. One listener serves however many roots are mounted at once. */
export function useDuelSfx(): void {
  useEffect(() => {
    if (mounted++ === 0) document.addEventListener('click', onClick, true)
    return () => { if (--mounted === 0) document.removeEventListener('click', onClick, true) }
  }, [])
}

/** Rooms whose lobby this phone has stood in this session: when the table opens on one of them the game has just started (never a reload). */
export const lobbySeen = new Set<string>()
