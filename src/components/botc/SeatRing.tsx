// Round 8 (final_A/lobby2/HANDOFF_LOBBY2.md), round 9 (final_A/round9/HANDOFF_SEANCE2.md): the lobby's seating circle,
// concept-neutral.
// The seats sit on the same circle as the day screen (ovalGeometry / ovalSeatPositions), the viewer at the bottom,
// clockwise up the left; the open chairs sit between the last player and the first (circleSeats). The host drags a
// token to another seat; tapping your own token renames. What the circle is drawn ON (a table, a window, a page) and
// what sits at each seat (a candle, a pane) come from the caller: `under` and `seatDecor`.
//
// Exports
//   SeatRing            the circle: drag to reseat, tap yourself, arrivals, the drop target ring
//   circleSeats         (re-export) pure: which seats to draw, in order round the circle
//   RenameBadge         the Chalk pencil on your own token
//   useCompactLobby     under 700 px of viewport height (375 × 667)
//   useArrivalLine      "Kai sat down." for a polite live region
//   useSize             a measured box
//   markLobbyShowing / lobbyTollPending   the lobby → reveal hand-off, so Start can play as the reveal opens
//   StartVeil           the full-screen layer the reveal puts the lobby scene in while Start plays
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { C, T, chalkA } from '../../design/tokens'
import { useTable } from '../../design/theme'
import { Token } from '../../design/components'
import { initialsFor, ovalGeometry, ovalPointsAt, ovalSeatPositions, seatLabelWidth, seatTokenSize } from '../../design/utils'
import type { SeatLayout } from '../../design/utils'
import { circleSeats } from './lobbyCircleLayout'
import type { SquareSeat, CircleSlot } from './lobbyCircleLayout'

export { circleSeats }
export type { SquareSeat, CircleSlot }

export const LOBBY_COMPACT_BELOW = 700

export function useSize<E extends HTMLElement>() {
  const ref = useRef<E>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setSize(s => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

/** True when the viewport's free height is under 700 (375 × 667 phones). Same rule as Home. */
export function useCompactLobby(): boolean {
  const q = `(max-height: ${LOBBY_COMPACT_BELOW - 1}px)`
  const [c, setC] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const m = window.matchMedia?.(q)
    if (!m) return
    const on = () => setC(m.matches)
    on()
    m.addEventListener?.('change', on)
    return () => m.removeEventListener?.('change', on)
  }, [q])
  return c
}

/** Ids that weren't there the first time we looked: they get the arrival. */
export function useArrivals(ids: string[]): Set<string> {
  const first = useRef<Set<string> | null>(null)
  if (first.current === null) first.current = new Set(ids)
  return new Set(ids.filter(id => !first.current!.has(id)))
}

/** "Kai sat down." for screen readers, once per arrival. */
export function useArrivalLine(seats: SquareSeat[]): string {
  const seen = useRef<Set<string> | null>(null)
  const [line, setLine] = useState('')
  const ids = seats.map(s => s.id).join('|')
  useEffect(() => {
    if (seen.current === null) { seen.current = new Set(seats.map(s => s.id)); return }
    const fresh = seats.filter(s => !seen.current!.has(s.id))
    fresh.forEach(s => seen.current!.add(s.id))
    if (fresh.length) setLine(`${fresh.map(s => s.name).join(' and ')} sat down.`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids])
  return line
}

/** A small Chalk pencil badge on your own token: tap yourself to rename. */
export function RenameBadge({ size, behind }: { size: number; behind?: string }) {
  const table = useTable()
  return (
    <span aria-hidden style={{
      position: 'absolute', left: '50%', top: size - 12, marginLeft: size / 2 - 4, width: 18, height: 18, borderRadius: '50%',
      background: C.chalk, boxShadow: `0 0 0 2px ${behind ?? table}`, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
    }}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
      </svg>
    </span>
  )
}

/** What a seat decoration receives: where the seat is, how big its token is, and what's happening to it. */
export interface SeatDecorInfo {
  slot: CircleSlot
  index: number
  x: number
  y: number
  /** the unit vector from the seat toward the circle's centre */
  inward: { x: number; y: number }
  S: number
  arrived: boolean
}

/**
 * The seating circle. Seats at equal arc length round the ellipse, the viewer at bottom centre, then clockwise up
 * the left (the day screen's circle). Positions move by transform; a concept adds a transition or keyframes by class.
 *
 * - `under(g, pos)`: drawn first, behind everything (the table, the window).
 * - `seatDecor(info)`: drawn behind each seat's token, positioned in the circle's coordinates (a candle, a pane).
 * - `center(pool, g)`: centred on the circle (the counts, the script). `g` is the circle's geometry.
 * - `onReorder(fromOrder, toOrder)` (host): press and drag a token; it lifts and follows the finger, the seat it would
 *   take shows a dashed ring in `accent`; let go to reseat. Dropping on an open chair moves them to the end.
 * - `onTap(id)`: a tap without a drag (8 px slop) on any token (the screen acts only on your own).
 * - New arrivals get `.pg-seat-drop` on the token (and the concept's decor gets `arrived`).
 * - A seat whose player has just left (`seat.leaving`, kept by the caller for a moment) gets `.pg-seat-leave` and
 *   can't be tapped or dragged; when the caller drops it, the others travel round to close the gap.
 */
export function SeatRing({ slots, onReorder, onTap, under, seatDecor, center, accent, openColor = chalkA(0.28), openLabel = chalkA(0.55), behind, className, labelColor, scale = 1 }: {
  slots: CircleSlot[]
  onReorder?: (fromOrder: number, toOrder: number) => void
  onTap?: (id: string) => void
  under?: (g: SeatLayout, pos: { x: number; y: number }[]) => ReactNode
  seatDecor?: (info: SeatDecorInfo) => ReactNode
  center?: (pool: { w: number; h: number }, g: SeatLayout) => ReactNode
  accent: string
  openColor?: string
  openLabel?: string
  /** the colour behind the tokens (for the you ring's gap and the rename badge) */
  behind?: string
  className?: string
  /** name labels under the tokens (default Chalk) */
  labelColor?: string
  /** draw each seat (token, name, badge) this much bigger than the usual 44 / 36; the circle makes room for it */
  scale?: number
}) {
  const [ref, size] = useSize<HTMLDivElement>()
  // The token is drawn at its usual size (base) and scaled up as a whole; the geometry uses the scaled size
  const base = seatTokenSize(slots.length)
  const g = ovalGeometry(size.w, size.h, slots.length, scale === 1 ? {} : { tokenSize: base * scale, labelWidth: seatLabelWidth(base) * scale })
  const S = g.tokenSize
  // Where each seat is headed, and where it is now: when someone joins or is reseated, the seats travel round
  // the table (along the ellipse) to their new places rather than cutting across it
  const keys = slots.map(s => (s.kind === 'player' ? s.seat.id : s.key))
  const fracs = useArcFractions(keys, keys.map((_, i) => i / Math.max(1, slots.length)))
  const pos = size.w > 0 ? ovalPointsAt(fracs, g) : []
  const targetPos = size.w > 0 ? ovalSeatPositions(slots.length, g) : []
  const players = slots.filter((s): s is Extract<CircleSlot, { kind: 'player' }> => s.kind === 'player')
  const byOrder = [...players].sort((a, b) => a.order - b.order)
  const initials = initialsFor(byOrder.map(p => p.seat.name))
  const arrivals = useArrivals(players.map(p => p.seat.id))

  const drag = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null)
  const [dragI, setDragI] = useState<number | null>(null)
  const [dragXY, setDragXY] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 })
  const [target, setTarget] = useState<number | null>(null)

  function nearest(clientX: number, clientY: number): number {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return 0
    let best = 0, bestD = Infinity
    targetPos.forEach((p, i) => {
      const d = Math.hypot(clientX - r.left - p.x, clientY - r.top - p.y)
      if (d < bestD) { bestD = d; best = i }
    })
    return best
  }
  function down(e: React.PointerEvent, i: number) {
    if (!onReorder && !onTap) return
    drag.current = { i, x: e.clientX, y: e.clientY, moved: false }
    if (onReorder) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }
  function move(e: React.PointerEvent) {
    const d = drag.current
    if (!d || !onReorder) return
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return
    d.moved = true
    setDragI(d.i)
    setDragXY({ dx: e.clientX - d.x, dy: e.clientY - d.y })
    setTarget(nearest(e.clientX, e.clientY))
  }
  function up(e: React.PointerEvent) {
    const d = drag.current
    drag.current = null
    if (!d) return
    const from = slots[d.i]
    if (d.moved && onReorder && from.kind === 'player') {
      const to = slots[nearest(e.clientX, e.clientY)]
      const toOrder = to.kind === 'player' ? to.order : players.length - 1
      if (toOrder !== from.order) onReorder(from.order, toOrder)
    } else if (!d.moved && onTap && from.kind === 'player') {
      onTap(from.seat.id)
    }
    setDragI(null); setTarget(null); setDragXY({ dx: 0, dy: 0 })
  }
  function cancel() { drag.current = null; setDragI(null); setTarget(null); setDragXY({ dx: 0, dy: 0 }) }

  const inward = (p: { x: number; y: number }) => {
    const dx = g.cx - p.x, dy = g.cy - p.y, l = Math.hypot(dx, dy) || 1
    return { x: dx / l, y: dy / l }
  }
  const pool = { w: g.poolRx * 2, h: g.poolRy * 2 }
  return (
    <div ref={ref} data-part="circle" className={className} style={{ position: 'relative', flex: 1, minHeight: 0, width: '100%' }}>
      {size.w > 0 && (
        <>
          {under?.(g, pos)}
          {seatDecor && slots.map((slot, i) => (
            <div key={`decor-${slot.kind === 'player' ? slot.seat.id : slot.key}`} aria-hidden className="pg-ring-decor" data-seat={i}
              style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}>
              {seatDecor({ slot, index: i, x: pos[i].x, y: pos[i].y, inward: inward(pos[i]), S, arrived: slot.kind === 'player' && arrivals.has(slot.seat.id) })}
            </div>
          ))}
          {center && (
            <div data-part="center" style={{ position: 'absolute', left: g.cx, top: g.cy, transform: 'translate(-50%, -50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              {center(pool, g)}
            </div>
          )}
          {slots.map((slot, i) => {
            const p = pos[i]
            const key = slot.kind === 'player' ? slot.seat.id : slot.key
            const isDrag = dragI === i
            const isTarget = target === i && dragI !== null && dragI !== i
            const place: CSSProperties = {
              position: 'absolute', left: 0, top: 0, width: 64, marginLeft: -32, marginTop: -base / 2,
              transform: `translate(${p.x + (isDrag ? dragXY.dx : 0)}px, ${p.y + (isDrag ? dragXY.dy : 0)}px)`,
              zIndex: isDrag ? 5 : 1, display: 'flex', justifyContent: 'center',
            }
            if (slot.kind === 'open') {
              return (
                <div key={key} className="pg-circle-seat" style={place} role="img" aria-label="Open seat" data-seat={i}>
                  <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: g.labelGap }}>
                    <div style={{ width: S, height: S, borderRadius: '50%', border: `1.5px dashed ${isTarget ? accent : openColor}`, boxSizing: 'border-box' }} />
                    <span style={{ ...T.token, color: openLabel }}>Open</span>
                  </div>
                </div>
              )
            }
            const s = slot.seat
            const arrived = arrivals.has(s.id)
            const interactive = (!!onReorder || !!onTap) && !s.leaving
            return (
              <div key={key} className={`pg-circle-seat${isDrag ? ' pg-circle-drag' : ''}`} style={place} data-seat={i}>
                <div
                  onPointerDown={interactive ? e => down(e, i) : undefined}
                  onPointerMove={interactive ? move : undefined}
                  onPointerUp={interactive ? up : undefined}
                  onPointerCancel={interactive ? cancel : undefined}
                  tabIndex={s.you && onTap ? 0 : undefined}
                  role={s.you && onTap ? 'button' : undefined}
                  aria-label={s.you && onTap ? `${s.name}, you. Change your name` : undefined}
                  className={s.you && onTap ? 'pg-focus' : undefined}
                  onKeyDown={s.you && onTap ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(s.id) } } : undefined}
                  style={{
                    position: 'relative', minWidth: 44, minHeight: 44, borderRadius: 12, display: 'flex', justifyContent: 'center',
                    touchAction: onReorder ? 'none' : undefined, cursor: onReorder ? (isDrag ? 'grabbing' : 'grab') : s.you && onTap ? 'pointer' : undefined,
                    userSelect: 'none', WebkitUserSelect: 'none',
                    transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: `50% ${base / 2}px`,
                  } as CSSProperties}
                >
                  {isTarget && (
                    <span aria-hidden style={{ position: 'absolute', left: '50%', top: -5, width: base + 10, height: base + 10, marginLeft: -(base + 10) / 2, borderRadius: '50%', border: `2px dashed ${accent}`, boxSizing: 'border-box' }} />
                  )}
                  <div className={s.leaving ? 'pg-seat-leave' : arrived ? 'pg-seat-drop' : undefined} style={{ opacity: s.away ? 0.45 : 1, transform: isDrag ? 'scale(1.08)' : undefined, transition: 'transform 120ms ease, opacity 600ms ease' }}>
                    <Token size={base} name={s.name} initials={initials[slot.order] ?? s.name.charAt(0)} you={s.you} behind={behind} labelColor={labelColor}
                      ariaLabel={`${s.name}${s.you ? ', you' : ''}${s.away ? ', away' : ''}, seat ${slot.order + 1}`} />
                  </div>
                  {s.you && onTap && !s.leaving && <RenameBadge size={base} behind={behind} />}
                </div>
              </div>
            )
          })}
        </>
      )}
    </div>
  )
}

// ── Start: the lobby → reveal hand-off ─────────────────────────────────────────────────────────────
// The lobby unmounts the moment the host's start lands (on every phone), so Start can't play in the lobby. The lobby
// marks itself as showing; the reveal reads the mark in its first state and, if set, opens with the lobby scene in a
// StartVeil playing its Start, then clears it. A reload into the reveal plays nothing.
let lobbyWasShowing = false
export function markLobbyShowing(on: boolean) { lobbyWasShowing = on }
/** Read (without clearing): safe as a useState initializer under StrictMode. The reveal clears it in an effect. */
export function lobbyTollPending(): boolean { return lobbyWasShowing }

/** Full-screen layer over the reveal for `duration` ms; fades out over its last 400 ms (.pg-start-veil), then onDone.
 *  `background` is what the lobby stood on (the sky, or Prey's table). */
export function StartVeil({ children, onDone, duration, background }: { children: ReactNode; onDone: () => void; duration: number; background: string }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, duration)
    return () => window.clearTimeout(t)
  }, [onDone, duration])
  return (
    <div className="pg-start-veil" aria-hidden
      style={{ position: 'fixed', inset: 0, zIndex: 40, pointerEvents: 'none', isolation: 'isolate', '--pg-veil-at': `${duration - 400}ms` } as CSSProperties}>
      <div style={{ position: 'absolute', inset: 0, zIndex: -1, background }} />
      {children}
    </div>
  )
}

/** Seat moves round the table: 600 ms, ease in-out, the short way round. Reduced motion jumps. */
const ARC_MS = 600
const easeInOut = (p: number) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2)

/**
 * The current arc fraction of each seat (by key), animating from where it was to `targets` whenever they change.
 * A new key starts at its target (the token drops in there).
 */
function useArcFractions(keys: string[], targets: number[]): number[] {
  const cur = useRef(new Map<string, number>())
  const [, setFrame] = useState(0)
  const sig = keys.map((k, i) => `${k}:${targets[i].toFixed(4)}`).join('|')
  useLayoutEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const from = new Map<string, number>(), to = new Map<string, number>()
    const next = new Map<string, number>()
    keys.forEach((k, i) => {
      const t = targets[i]
      const c = cur.current.get(k)
      if (c === undefined || reduce) { next.set(k, t); return }
      let d = t - c
      d -= Math.round(d) // the short way round
      from.set(k, c); to.set(k, c + d); next.set(k, c)
    })
    cur.current = next
    const moving = [...from.keys()].filter(k => Math.abs(to.get(k)! - from.get(k)!) > 1e-4)
    if (moving.length === 0) { setFrame(f => f + 1); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ARC_MS)
      const e = easeInOut(p)
      for (const k of moving) cur.current.set(k, from.get(k)! + (to.get(k)! - from.get(k)!) * e)
      setFrame(f => f + 1)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // sig captures keys and targets
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])
  return keys.map((k, i) => cur.current.get(k) ?? targets[i])
}
