// The delegated tap lookup shared by the games' sound roots: the cue a click should play, from the nearest button's `data-sfx`.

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
