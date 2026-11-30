// Where things are on screen, so motion can travel between them. Every element a beat starts from or lands on carries
// data-dc="<name>" (see PATCHES.md). Boxes are layout boxes relative to the MotionRoot (transforms ignored, so a
// tossed card's box is its untilted box).
import type React from 'react'

export type Box = { x: number; y: number; w: number; h: number }
export type Snapshot = Map<string, Box>
export type Vars = Record<string, string | number>
export type Ease = 'snap' | 'out' | 'in' | 'inout' | 'linear' | 'shake' | 'drop'

/** Anchor names. `key` is the TableCard / HandCard key the views already use. */
export const A = {
  hand: (key: string) => 'hand:' + key,        // a hand tile (also the tiles of a choice: same Hand component)
  table: (key: string) => 'table:' + key,      // a played card on the table band (key = inst + '@' + i)
  lineUp: (slot: number) => 'lineUp:' + slot,  // a Line-Up row or its dashed gap
  bought: (i: number) => 'bought:' + i,        // a name in the rack's BOUGHT tray
  seat: (pid: string) => 'seat:' + pid,        // a player's token / pill in the strip
  location: (id: string) => 'location:' + id,  // a Location chip (base id)
  defense: (key: string) => 'defense:' + key,  // a Defense row on the attack screen
  kick: 'kick', superVillain: 'superVillain', mainDeck: 'mainDeck', deck: 'deck', discard: 'discard',
  burst: 'burst', justBought: 'justBought', yourHand: 'yourHand', cover: 'cover',
  takeover: 'takeover', attackCard: 'attackCard', revealTravel: 'revealTravel',
  /** Justice League Dark: your score-pile medal */
  scorePile: 'scorePile',
} as const

/** A copy of something on screen, to draw in the ghost layer: no anchors (that layer is measured too), no motion classes
 *  (they'd replay), each moving piece held as it stands now (a card that has faded out stays out), and each row as far
 *  as it was swiped. */
export function stillCopy(el: HTMLElement): HTMLElement {
  const k = el.cloneNode(true) as HTMLElement
  const from = [el, ...el.querySelectorAll<HTMLElement>('*')], to = [k, ...k.querySelectorAll<HTMLElement>('*')]
  to.forEach((x, i) => {
    x.removeAttribute('data-dc')
    const moving = x.classList.length ? [...x.classList].filter(c => c.startsWith('dc-')) : []
    if (moving.length) {
      const now = getComputedStyle(from[i])
      x.style.opacity = now.opacity
      x.style.transform = now.transform
      x.style.clipPath = now.clipPath
      moving.forEach(c => x.classList.remove(c))
    }
    if (from[i].scrollLeft) x.setAttribute('data-scroll-x', String(from[i].scrollLeft))
  })
  return k
}

export const findEl = (root: HTMLElement | null, name: string) =>
  root ? root.querySelector<HTMLElement>('[data-dc="' + (typeof window.CSS?.escape === 'function' ? CSS.escape(name) : name) + '"]') : null

function pageBox(e: HTMLElement): Box {
  let x = 0, y = 0
  for (let n: HTMLElement | null = e; n; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop }
  return { x, y, w: e.offsetWidth, h: e.offsetHeight }
}

export function measureEl(root: HTMLElement, e: HTMLElement): Box {
  const r = pageBox(root), b = pageBox(e)
  let x = b.x - r.x, y = b.y - r.y
  // where it's drawn now: a row you've swiped has moved it (offsets alone say where it would be unscrolled)
  for (let n = e.parentElement; n && n !== root; n = n.parentElement) { x -= n.scrollLeft; y -= n.scrollTop }
  return { x, y, w: b.w, h: b.h }
}

export function measure(root: HTMLElement | null, name: string): Box | null {
  const e = findEl(root, name)
  return root && e ? measureEl(root, e) : null
}

export function snapshot(root: HTMLElement | null): Snapshot {
  const m: Snapshot = new Map()
  root?.querySelectorAll<HTMLElement>('[data-dc]').forEach(e => { if (e.offsetWidth || e.offsetHeight) m.set(e.dataset.dc!, measureEl(root, e)) })
  return m
}

/** The last box whose name starts with `prefix` (table cards are keyed inst@i). */
export function findPrefix(s: Snapshot, prefix: string): [string, Box] | null {
  let hit: [string, Box] | null = null
  s.forEach((b, n) => { if (n.startsWith(prefix)) hit = [n, b] })
  return hit
}

export const centre = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })
export const px = (n: number) => Math.round(n * 10) / 10 + 'px'

/** Hide what a ghost is about to land on; show it again when it lands. */
export function hold(root: HTMLElement | null, names: string[]) { names.forEach(n => { const e = findEl(root, n); if (e) e.style.visibility = 'hidden' }) }
export function release(root: HTMLElement | null, name: string) { const e = findEl(root, name); if (e) e.style.visibility = '' }

/** Restart one motion-dc.css motion on an element (removes any dc-* motion class it had). */
export function kickEl(e: HTMLElement | null | undefined, kf: string, d: number, t = 0, ease: Ease = 'out', vars: Vars = {}, fwd = false) {
  if (!e) return
  ;[...e.classList].filter(c => c.startsWith('dc-') && c !== 'dc-shimmer' && c !== 'dc-spin-loop').forEach(c => e.classList.remove(c))
  void e.offsetWidth
  e.classList.add('dc-anim', 'dc-' + kf, 'dc-ease-' + ease)
  if (fwd) e.classList.add('dc-fwd')
  e.style.setProperty('--d', d + 'ms'); e.style.setProperty('--t', t + 'ms')
  for (const k in vars) e.style.setProperty(k, String(vars[k]))
  // Once it has played, take the motion off again (it rests where it ends anyway). Left on, a CSS animation starts over
  // whenever its element is moved in the page: a drawn card kept its turn-in, and every time the hand re-ordered under
  // it (a card played, Play All) React moved its tile and it turned in again, flipping several times (the user,
  // 2026-11-30). A forwards motion keeps its end state, so it stays.
  if (fwd || typeof e.addEventListener !== 'function') return
  const id = (KICKS.get(e) ?? 0) + 1
  KICKS.set(e, id)
  const done = (ev: AnimationEvent) => {
    if (ev.target !== e) return
    e.removeEventListener('animationend', done)
    e.removeEventListener('animationcancel', done)
    if (KICKS.get(e) !== id) return
    ;[...e.classList].filter(c => c.startsWith('dc-') && c !== 'dc-shimmer' && c !== 'dc-spin-loop').forEach(c => e.classList.remove(c))
  }
  e.addEventListener('animationend', done)
  e.addEventListener('animationcancel', done)
}
/** Which kick an element is on, so an earlier kick's clean-up never takes off a later one. */
const KICKS = new WeakMap<HTMLElement, number>()
export const kick = (root: HTMLElement | null, name: string, kf: string, d: number, t = 0, ease: Ease = 'out', vars: Vars = {}, fwd = false) =>
  kickEl(findEl(root, name), kf, d, t, ease, vars, fwd)

/** Custom properties for an element drawn at `to`, arriving from `from` (dc-fly / dc-arc). */
export const travelIn = (from: Box, to: Box): Vars => {
  const f = centre(from), t = centre(to)
  return { '--dx': px(f.x - t.x), '--dy': px(f.y - t.y), '--k0': +(from.w / Math.max(1, to.w)).toFixed(3) }
}
/** Custom properties for an element drawn at `from`, leaving to `to` (dc-arc-out). */
export const travelOut = (from: Box, to: Box): Vars => {
  const f = centre(from), t = centre(to)
  return { '--dx': px(t.x - f.x), '--dy': px(t.y - f.y), '--k1': +(to.w / Math.max(1, from.w)).toFixed(3) }
}
export const cssVars = (v: Vars) => v as unknown as React.CSSProperties
