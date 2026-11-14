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

/** A card's box inside the FLIP root (left, top from the root's corner). */
export interface FlipBox { left: number; top: number; width: number; height: number }

/** Where `r` sits inside `host` (both as the screen draws them): what moves the whole screen (the screen turning in
 *  over the last one) moves both, so it isn't a card moving. */
export const boxIn = (r: FlipBox, host: { left: number; top: number }): FlipBox => ({ left: r.left - host.left, top: r.top - host.top, width: r.width, height: r.height })

/** How far a card's centre has come from where it was (old minus new), or null if it hasn't moved. */
export function flipDelta(was: FlipBox | undefined, now: FlipBox): { dx: number; dy: number } | null {
  if (!was) return null
  const dx = was.left + was.width / 2 - (now.left + now.width / 2), dy = was.top + was.height / 2 - (now.top + now.height / 2)
  return Math.abs(dx) < 2 && Math.abs(dy) < 2 ? null : { dx, dy }
}

/** The root or something around it is mid-motion (a screen turning in): boxes read now are part way through that, not
 *  where the cards stand. Loops (rays) don't count. */
function shifting(root: HTMLElement): boolean {
  for (let e: HTMLElement | null = root; e; e = e.parentElement) {
    if (e.getAnimations().some(a => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity)) return true
  }
  return false
}

/** FLIP for every [data-flip="key"] inside ref: after each render, a card whose key was somewhere else last time
 *  arcs from there. `how(key)` gives its motion (or null to jump). A key can move between two lists: the element is
 *  new, the key is the same. Places are read inside the root, and not while the screen itself is moving: Surveil
 *  turning in over the table read its cards a screen-width to the side, and its next render (the deal ending) slid
 *  them all in from there a second time (the user, 2026-11-14). */
export function useFlip(ref: React.RefObject<HTMLElement | null>, how: (key: string, el: HTMLElement) => FlipStyle | null) {
  const last = useRef(new Map<string, FlipBox>())
  // a still copy of each card as it was drawn, for a card that shrinks on its way (below)
  const shots = useRef(new Map<string, HTMLElement>())
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const els = [...root.querySelectorAll<HTMLElement>('[data-flip]')]
    const now = new Map<string, FlipBox>()
    const nowShots = new Map<string, HTMLElement>()
    const host = root.getBoundingClientRect()
    const moving = shifting(root)
    for (const el of els) {
      const key = el.dataset.flip!
      // where it stands when still: a move still playing is ended first
      el.getAnimations().forEach(a => { if (a instanceof CSSAnimation) return; a.finish() })
      const pr = last.current.get(key)
      // mid screen-turn: keep the place it had (or this one, for a card that's new), and move nothing
      if (moving) { now.set(key, pr ?? boxIn(el.getBoundingClientRect(), host)); const s = shots.current.get(key); if (s) nowShots.set(key, s); continue }
      const r = boxIn(el.getBoundingClientRect(), host)
      const shot = shots.current.get(key)
      now.set(key, r)
      nowShots.set(key, el.cloneNode(true) as HTMLElement)
      // centre to centre, and from its old size: a card moving between a big row and a small pile starts as the card
      // it was (not a small card at the big one's corner) and grows or shrinks on the way
      const d = flipDelta(pr, r)
      if (!pr || !d) continue
      const { dx, dy } = d
      const s = how(key, el)
      if (!s) continue
      if (reducedAt(el)) { play(el, [], { d: 150, fade: 'in' }); continue }
      const k = speedAt(el)
      const sx = r.width ? pr.width / r.width : 1, sy = r.height ? pr.height / r.height : 1
      const resized = Math.abs(sx - 1) > 0.08 || Math.abs(sy - 1) > 0.08
      if (resized && r.width < pr.width && shot) {
        // a big card going into a small place (Surveil: the row into the pile): the big card it was flies there and
        // shrinks, and the small one shows as it lands. (Blowing the small one up to the big size, its tilt and type
        // with it, looked wrong; the user, #269.)
        shrinkInto(root, shot, pr, r, s, k)
        el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: s.d * k })
      } else if (resized) {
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
    shots.current = nowShots
  })
}

/** Fly a still copy of a card from its old box (from) to the new one (to), shrinking, then take it away. */
function shrinkInto(root: HTMLElement, shot: HTMLElement, from: FlipBox, to: FlipBox, s: FlipStyle, k: number) {
  // (both boxes are already inside the root)
  Object.assign(shot.style, { position: 'absolute', left: from.left + root.scrollLeft + 'px', top: from.top + root.scrollTop + 'px',
    width: from.width + 'px', height: from.height + 'px', margin: '0', zIndex: '80', pointerEvents: 'none', transformOrigin: 'center' })
  shot.removeAttribute('data-flip')
  // the card alone: not the order arrows under it
  shot.querySelectorAll('[aria-label="Move earlier"]').forEach(b => b.parentElement?.remove())
  shot.setAttribute('aria-hidden', 'true')
  root.appendChild(shot)
  const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const sw = to.width / from.width, sh = to.height / from.height, sc = `${sw} ${sh}`
  const a = shot.animate([
    { translate: '0px 0px', scale: '1', opacity: 1 },
    { translate: `${dx / 2}px ${dy / 2 - s.lift}px`, scale: `${(1 + sw) / 2} ${(1 + sh) / 2}`, opacity: 1, offset: 0.5 },
    { translate: `${dx}px ${dy}px`, scale: sc, opacity: 1, offset: 0.85 },
    { translate: `${dx}px ${dy}px`, scale: sc, opacity: 0 },
  ], { duration: s.d * k, easing: s.ease, fill: 'forwards' })
  const done = () => shot.remove()
  a.onfinish = done; a.oncancel = done
}
