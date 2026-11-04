// The guide over a game's real screen: the table dims round what it points at (a cut-out with a ring), taps anywhere
// but there are turned away, and the panel sits on the other half of the screen from it. The panel itself is the
// game's own (Middle-earth's: components/lotr/GuidePanel.tsx).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Aim } from './types'

export interface Rect { x: number; y: number; w: number; h: number }

export interface Found { rect: Rect; aim: Aim }

/** The first aim with something on screen: the box round all of it, in `root`'s px, and that aim's words. A single
 *  element off the side of a row that scrolls (Justice League Dark's hand) is scrolled into view. */
export function findAim(root: HTMLElement, aims: Aim[]): Found | null {
  const o = root.getBoundingClientRect()
  for (const a of aims) {
    const els = a.sel.flatMap(s => [...root.querySelectorAll<HTMLElement>(s)])
      .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' })
    if (!els.length) continue
    if (els.length === 1) {
      const r = els[0].getBoundingClientRect()
      if (r.left < o.left || r.right > o.right) els[0].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
    }
    const rs = els.map(el => el.getBoundingClientRect())
    const x0 = Math.min(...rs.map(r => r.left)), y0 = Math.min(...rs.map(r => r.top))
    const x1 = Math.max(...rs.map(r => r.right)), y1 = Math.max(...rs.map(r => r.bottom))
    return { rect: { x: x0 - o.left, y: y0 - o.top, w: x1 - x0, h: y1 - y0 }, aim: a }
  }
  return null
}

const PAD = 6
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
  // things move under the guide (rows shift, a read rises): it measures again five times a second
  useEffect(() => {
    if (!root) return
    const measure = () => {
      setH(root.getBoundingClientRect().height)
      const f = aims ? findAim(root, aims) : null
      setFound(was => (same(was, f) ? was : f))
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
  const hole = r ? { x: r.x - PAD, y: r.y - PAD, w: r.w + PAD * 2, h: r.h + PAD * 2 } : null
  // the panel goes on the other half from what it points at; with nothing to point at, at the foot (a choice sheet:
  // at the top, clear of it)
  const place: 'top' | 'bottom' = hole ? (hole.y + hole.h / 2 > H / 2 ? 'top' : 'bottom') : rest ?? (mode === 'open' ? 'top' : 'bottom')
  const guard = (style: CSSProperties, k: string) => (
    <div key={k} onClick={onBlocked} style={{ position: 'absolute', pointerEvents: 'auto', ...style }} />
  )
  return (
    <>
      {hole && (
        <div ref={ringEl} aria-hidden style={{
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
      {/* a move asked for whose aim isn't on screen yet: nothing to tap but the panel */}
      {mode === 'hole' && !hole && guard({ inset: 0 }, 'all')}
      {panel(place, found?.aim)}
    </>
  )
}

function same(a: Found | null, b: Found | null) {
  if (!a || !b) return a === b
  const d = (p: number, q: number) => Math.abs(p - q) < 0.5
  return a.aim.text === b.aim.text && a.aim.hint === b.aim.hint && d(a.rect.x, b.rect.x) && d(a.rect.y, b.rect.y) && d(a.rect.w, b.rect.w) && d(a.rect.h, b.rect.h)
}
