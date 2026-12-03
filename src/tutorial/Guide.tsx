// The guide over a game's real screen: the table dims round what it points at (a cut-out with a ring), taps anywhere
// but there are turned away, and the panel sits on the other half of the screen from it. The panel itself is the
// game's own (Middle-earth's: components/lotr/GuidePanel.tsx).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Aim } from './types'

export interface Rect { x: number; y: number; w: number; h: number }

export interface Found { rect: Rect; aim: Aim }

/** The first aim with something on screen: the box round all of it, in `root`'s px, and that aim's words. A single
 *  element off the side of a row that scrolls (Justice League Dark's hand), or above or below the screen in a list that
 *  scrolls (Tend's Shop), is scrolled into view. Something the game has laid over it (a card read risen over the hand)
 *  hides it: it's passed over, and `seen.covered` says so. */
export function findAim(root: HTMLElement, aims: Aim[], seen?: { covered: boolean }): Found | null {
  const o = root.getBoundingClientRect()
  if (seen) seen.covered = false
  for (const a of aims) {
    const shown = a.sel.flatMap(s => [...root.querySelectorAll<HTMLElement>(s)])
      .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' })
    const els = shown.filter(el => !covered(el))
    if (seen && els.length < shown.length) seen.covered = true
    if (!els.length) continue
    if (els.length === 1) {
      const r = els[0].getBoundingClientRect()
      const side = r.left < o.left || r.right > o.right
      // below or above the screen (a line low in a sheet that scrolls, a short phone): brought up to the middle
      const offV = r.top < o.top || r.bottom > o.bottom
      if (side || offV) els[0].scrollIntoView({ inline: side ? 'center' : 'nearest', block: offV ? 'center' : 'nearest', behavior: 'smooth' })
    }
    const rs = els.map(el => el.getBoundingClientRect())
    const x0 = Math.min(...rs.map(r => r.left)), y0 = Math.min(...rs.map(r => r.top))
    const x1 = Math.max(...rs.map(r => r.right)), y1 = Math.max(...rs.map(r => r.bottom))
    return { rect: { x: x0 - o.left, y: y0 - o.top, w: x1 - x0, h: y1 - y0 }, aim: a }
  }
  return null
}

/** the guide's own layer (its ring, guards and panel) and the helper's card don't count as covering anything */
const OWN = '[data-guide], [role="dialog"][aria-label^="Learn to play"], [role="region"][aria-label="Tips"]'

/** whether a layer of its own (a fixed read, page or sheet) lies over the middle of `el`. A label or chip on the same
 *  view (a Region's name on the map) doesn't count; nor does a middle off the screen (it's scrolled to). */
function covered(el: HTMLElement): boolean {
  if (typeof document.elementsFromPoint !== 'function') return false
  const r = el.getBoundingClientRect()
  const x = r.left + r.width / 2, y = r.top + r.height / 2
  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return false
  const top = document.elementsFromPoint(x, y).find(h => !h.closest(OWN))
  if (!top || el.contains(top) || top.contains(el)) return false
  for (let a: Element | null = top; a; a = a.parentElement) {
    if (a.contains(el)) return false
    if (getComputedStyle(a).position === 'fixed') return true
  }
  return false
}

const PAD = 6
const EDGE = 2

/** the padded ring cut back to the screen, EDGE px in from each side (unchanged before the screen is measured) */
export function clampHole(h: Rect, W: number, H: number): Rect {
  if (!W || !H) return h
  const x0 = Math.max(EDGE, h.x), y0 = Math.max(EDGE, h.y)
  const x1 = Math.min(W - EDGE, h.x + h.w), y1 = Math.min(H - EDGE, h.y + h.h)
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : h
}
const reduce = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * `mode`: `block` turns every tap away (read, then Next); `hole` lets the aim alone be tapped; `open` lets everything
 * through (a choice sheet is up and it's the move).
 */
export function Guide({ root, aims, mode, ring, veil = 'rgba(8,9,15,.62)', onBlocked, panel, aimKey, rest }: {
  root: HTMLElement | null
  aims: Aim[] | null
  mode: 'block' | 'hole' | 'open'
  ring: string
  veil?: string
  onBlocked: () => void
  /** the panel, placed `top` or `bottom`, given the aim found (for its own words) */
  panel: (place: 'top' | 'bottom', aim: Aim | undefined) => ReactNode
  /** changes when the step does: the ring plays its entrance again */
  aimKey: string
  /** where the panel sits with nothing to point at, if not the usual */
  rest?: 'top' | 'bottom'
}) {
  const [found, setFound] = useState<Found | null>(null)
  const [H, setH] = useState(0)
  const [hidden, setHidden] = useState(false)
  // things move under the guide (rows shift, a read rises): it measures again five times a second
  useEffect(() => {
    if (!root) return
    let misses = 0
    const measure = () => {
      setH(root.getBoundingClientRect().height)
      const seen = { covered: false }
      const f = aims ? findAim(root, aims, seen) : null
      setFound(was => (same(was, f) ? was : f))
      // nothing to point at for a second (a read laid over it, or a page that has taken the whole screen): the player
      // must be able to close it. A wrong move is still turned away by the step.
      misses = f ? 0 : misses + 1
      setHidden(!f && (seen.covered || misses > 5))
    }
    measure()
    const t = window.setInterval(measure, 200)
    return () => clearInterval(t)
  }, [root, aims])
  const ringEl = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!ringEl.current || reduce()) return
    ringEl.current.animate([{ transform: 'scale(1.12)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }, [aimKey, !!found]) // eslint-disable-line react-hooks/exhaustive-deps

  const r = found?.rect
  // padded round the aim, but kept on the screen (a full-width bar or a button at the foot would push it off the edge)
  const W = root?.clientWidth ?? 0
  const hole = r ? clampHole({ x: r.x - PAD, y: r.y - PAD, w: r.w + PAD * 2, h: r.h + PAD * 2 }, W, H) : null
  // the panel goes on the other half from what it points at; with nothing to point at, at the foot (a choice sheet:
  // at the top, clear of it)
  const place: 'top' | 'bottom' = hole ? (hole.y + hole.h / 2 > H / 2 ? 'top' : 'bottom') : rest ?? (mode === 'open' ? 'top' : 'bottom')
  const guard = (style: CSSProperties, k: string) => (
    <div key={k} data-guide onClick={onBlocked} style={{ position: 'absolute', pointerEvents: 'auto', ...style }} />
  )
  return (
    <>
      {hole && (
        <div ref={ringEl} data-guide aria-hidden style={{
          position: 'absolute', left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: 10, pointerEvents: 'none',
          boxShadow: `0 0 0 9999px ${veil}, 0 0 0 2px ${ring}, 0 0 22px ${ring}73`, transition: 'left 200ms, top 200ms, width 200ms, height 200ms',
        }} />
      )}
      {mode === 'block' && guard({ inset: 0 }, 'all')}
      {mode === 'hole' && hole && [
        guard({ left: 0, top: 0, right: 0, height: Math.max(0, hole.y) }, 't'),
        guard({ left: 0, top: hole.y + hole.h, right: 0, bottom: 0 }, 'b'),
        guard({ left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h }, 'l'),
        guard({ left: hole.x + hole.w, top: hole.y, right: 0, height: hole.h }, 'r'),
      ]}
      {/* a move asked for whose aim isn't on screen yet: nothing to tap but the panel. If the game has laid something
          over it (a card read), or it stays away, taps go through, so that can be closed. */}
      {mode === 'hole' && !hole && !hidden && guard({ inset: 0 }, 'all')}
      {panel(place, found?.aim)}
    </>
  )
}

function same(a: Found | null, b: Found | null) {
  if (!a || !b) return a === b
  const d = (p: number, q: number) => Math.abs(p - q) < 0.5
  return a.aim.text === b.aim.text && a.aim.hint === b.aim.hint && d(a.rect.x, b.rect.x) && d(a.rect.y, b.rect.y) && d(a.rect.w, b.rect.w) && d(a.rect.h, b.rect.h)
}
