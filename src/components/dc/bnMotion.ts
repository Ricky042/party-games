// Blackest Night's motion on its own screens (design_handoff_blackest_night SPEC §5): the Surveil and Crypt picker
// moves, the draft's cover, the gauge. Cards that change place animate from where they were (FLIP) with the Web
// Animations API, on the `translate` and `scale` properties so a card's own rotation is left alone. Reduced motion
// (the system setting, or [data-dc-reduced] on an ancestor): a 150 ms fade, no travel, scale or rotation.
import { useLayoutEffect, useRef } from 'react'
import type React from 'react'

export const SNAP = 'cubic-bezier(.2,.9,.3,1.25)'
export const OUT = 'cubic-bezier(.2,.8,.2,1)'
export const IN = 'cubic-bezier(.5,0,.8,.4)'

export function reducedAt(el: Element | null): boolean {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true
  return !!el?.closest('[data-dc-reduced]')
}

/** --dc-speed (the lab's half speed), as for the CSS motion. */
export function speedAt(el: Element | null): number {
  if (!el) return 1
  const v = parseFloat(getComputedStyle(el).getPropertyValue('--dc-speed'))
  return v > 0 ? v : 1
}

/** Play `frames` on el, or the reduced-motion fade instead (in: arrivals, out: exits). */
export function play(el: Element | null, frames: Keyframe[], o: { d: number; t?: number; ease?: string; fade?: 'in' | 'out' }): Animation | undefined {
  if (!el || typeof (el as HTMLElement).animate !== 'function') return undefined
  const k = speedAt(el)
  if (reducedAt(el)) {
    if (!o.fade) return undefined
    return el.animate([{ opacity: o.fade === 'in' ? 0 : 1 }, { opacity: o.fade === 'in' ? 1 : 0 }], { duration: 150 * k, delay: (o.t ?? 0) * k, fill: 'both' })
  }
  return el.animate(frames, { duration: o.d * k, delay: (o.t ?? 0) * k, easing: o.ease ?? OUT, fill: 'backwards' })
}

/** An arc from (dx, dy) back to where it is, lifted on the way. */
export const arcFrom = (dx: number, dy: number, lift: number): Keyframe[] => [
  { translate: `${dx}px ${dy}px` },
  { translate: `${dx / 2}px ${dy / 2 - lift}px`, offset: 0.5 },
  { translate: '0px 0px' },
]

export interface FlipStyle { d: number; ease: string; lift: number; squash?: boolean }

/** FLIP for every [data-flip="key"] inside ref: after each render, a card whose key was somewhere else last time
 *  arcs from there. `how(key)` gives its motion (or null to jump). A key can move between two lists: the element is
 *  new, the key is the same. */
export function useFlip(ref: React.RefObject<HTMLElement | null>, how: (key: string, el: HTMLElement) => FlipStyle | null) {
  const last = useRef(new Map<string, DOMRect>())
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const els = [...root.querySelectorAll<HTMLElement>('[data-flip]')]
    const now = new Map<string, DOMRect>()
    for (const el of els) {
      const key = el.dataset.flip!
      // where it stands when still: a move still playing is ended first
      el.getAnimations().forEach(a => { if (a instanceof CSSAnimation) return; a.finish() })
      const r = el.getBoundingClientRect()
      const pr = last.current.get(key)
      now.set(key, r)
      if (!pr) continue
      // centre to centre, and from its old size: a card moving between a big row and a small pile starts as the card
      // it was (not a small card at the big one's corner) and grows or shrinks on the way
      const dx = pr.left + pr.width / 2 - (r.left + r.width / 2), dy = pr.top + pr.height / 2 - (r.top + r.height / 2)
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) continue
      const s = how(key, el)
      if (!s) continue
      if (reducedAt(el)) { play(el, [], { d: 150, fade: 'in' }); continue }
      const k = speedAt(el)
      const sx = r.width ? pr.width / r.width : 1, sy = r.height ? pr.height / r.height : 1
      const resized = Math.abs(sx - 1) > 0.08 || Math.abs(sy - 1) > 0.08
      if (resized) {
        const arc = arcFrom(dx, dy, s.lift)
        const mid = `${(sx + 1) / 2} ${(sy + 1) / 2}`
        el.animate([{ ...arc[0], scale: `${sx} ${sy}` }, { ...arc[1], scale: mid }, { ...arc[2], scale: '1' }], { duration: s.d * k, easing: s.ease, fill: 'backwards' })
      } else {
        el.animate([{ scale: '1' }, { scale: '1.06' }], { duration: 100 * k, easing: OUT })
        el.animate(arcFrom(dx, dy, s.lift), { duration: s.d * k, easing: s.ease, fill: 'backwards' })
      }
      if (s.squash) el.animate([{ scale: '1.07 .9' }, { scale: '1' }], { duration: 140 * k, delay: s.d * k, easing: SNAP })
    }
    last.current = now
  })
}
