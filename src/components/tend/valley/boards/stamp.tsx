// Tend "Valley Road": the cost box and the Stamp (motion.html), shared by the Shop (CommissaryBoard) and the Depot's
// Orders (DepotBoard). A box is a white square with the good it costs drawn faintly inside; payable now has a dashed
// red rim (one pulse when it turns payable); crossed is stamped. The Stamp: the good flies from the hand to its box on
// a 70 px arc (420 ms, settle), then the cross lands from 1.6 and -8 degrees (240 ms, land). Reduced motion: no
// flight, a 120 ms fade. `Fly` is also the Scratch's flight (a find going to the hand).
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { TendCostArea } from '../../../../types/tendData'
import type { TendSheet } from '../../../../types/tend'
import { areaMarks } from '../../../../utils/tend/tendAreas'
import { linePayment, newlyCrossed } from '../../../../utils/tend/tendShop'
import { TEND_ITEM_BY_ID } from '../../../../data/tend/items'
import { GoodIcon } from '../icons/GoodIcon'
import { STAMP_FLIGHT_MS } from '../../../../utils/tend/tendBeats'
import { tendCue } from '../../sound'
import { arc, EASE, reduced } from '../motion'
import { FAMILY, TINT, VR, type Family } from '../palette'

export const CROSSED = '#E9DCC4'

export const STAMP_CSS = `
@keyframes tv-pay{0%{transform:scale(1)}45%{transform:scale(1.14)}100%{transform:scale(1)}}
.tv-can{animation:tv-pay 520ms ${EASE.settle} 1}
@media (prefers-reduced-motion: reduce){.tv-can{animation:none}}
`

/** A box: the good it costs (or gives) drawn faintly inside; payable has a dashed red rim; crossed is stamped. */
export function Box({ id, good, size, state, next }: { id: string; good: string; size: number; state: 'open' | 'can' | 'x'; next?: boolean }) {
  return (
    <span data-box={id} className={state === 'can' ? 'tv-can' : undefined} style={{
      position: 'relative', flex: 'none', width: size, height: size, boxSizing: 'border-box', borderRadius: 7, display: 'grid', placeItems: 'center',
      background: state === 'x' ? CROSSED : '#fff', border: state === 'can' ? `2.5px dashed ${FAMILY.social}` : `1.5px solid ${VR.ink}`,
      boxShadow: next ? `0 0 0 2px ${VR.gold}` : undefined,
    }}>
      <GoodIcon id={good} size={Math.round(size * 0.62)} label="" style={{ opacity: state === 'can' ? 1 : state === 'x' ? 0.5 : 0.55 }} />
      {state === 'x' && (
        <span data-x aria-hidden style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <svg width={size} height={size} viewBox="0 0 30 30" style={{ transform: 'rotate(-4deg)' }}>
            <path d="M5 5L25 25M25 5L5 25" stroke={VR.ink} strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </span>
      )}
    </span>
  )
}

/** Something on its way across the stage, in window px: from (x, y), by (dx, dy). */
export interface Flight { key: number; good: string; x: number; y: number; dx: number; dy: number; lift?: number; ms?: number; size?: number }

/** A flight from one element's centre to another's. */
export function flightBetween(good: string, from: DOMRect, to: DOMRect, o: Partial<Flight> = {}): Flight {
  const x = from.left + from.width / 2, y = from.top + from.height / 2
  return { key: Date.now() + Math.random(), good, x, y, dx: to.left + to.width / 2 - x, dy: to.top + to.height / 2 - y, ...o }
}

/** The good on its way: a copy in its family tint on an arc (70 px, 420 ms settle unless the flight says otherwise). */
export function Fly({ f, onDone }: { f: Flight; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const a = ref.current?.animate(arc(f.dx, f.dy, f.lift ?? 70, 1, 0.86, 12), { duration: f.ms ?? STAMP_FLIGHT_MS, easing: EASE.settle, fill: 'forwards' })
    if (!a) { onDone(); return }
    a.finished.then(onDone, onDone)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const fam = (TEND_ITEM_BY_ID[f.good]?.family ?? (f.good === 'coin' || f.good === 'geode' ? 'mining' : f.good === 'up' ? 'farm' : 'wood')) as Family
  const s = f.size ?? 34
  return (
    <div ref={ref} aria-hidden style={{
      position: 'fixed', left: f.x - s / 2, top: f.y - s / 2, width: s, height: s, zIndex: 1000, pointerEvents: 'none', borderRadius: 9, display: 'grid', placeItems: 'center',
      background: TINT[fam] ?? '#EFE2C8', border: `1.5px solid ${VR.ink}`, boxShadow: '0 4px 0 rgba(35,32,47,.3)',
    }}>
      <GoodIcon id={f.good} size={Math.round(s * 0.76)} label="" />
    </div>
  )
}

/** The flights in the air, drawn over everything (a portal to the body) and dropped as they land. */
export function useFlights() {
  const [flights, setFlights] = useState<Flight[]>([])
  const add = (f: Flight) => setFlights((all) => [...all, f])
  const layer = flights.length > 0
    ? createPortal(<>{flights.map((f) => <Fly key={f.key} f={f} onDone={() => setFlights((all) => all.filter((x) => x.key !== f.key))} />)}</>, document.body)
    : null
  return { add, layer }
}

/** The element a payment comes from: the good's tile in the hand row, or the coin chip for a coin. */
export function handSource(from: Element | null, good: string): Element | null {
  const stage = from?.closest('.tv-stage') ?? document
  return stage.querySelector(`[data-hand-good="${good}"]`) ?? (good === 'coin' ? stage.querySelector('[data-coin-chip]') : null)
}

/**
 * The Stamp on a board of cost areas: each render compares the areas' marks (and any `tracks`, mark strings by key)
 * with the last, stamps every newly crossed box (its `[data-box="area:i"]`), and flies the good that paid to the first
 * one. `tapLine` notes where the payment comes from, then crosses through `cross` (usePlay's crossBox).
 */
export function useStamp(root: RefObject<HTMLElement>, areas: TendCostArea[], sheet: TendSheet, tracks: Record<string, string> = {}) {
  const pending = useRef<{ area: string; good: string; from: DOMRect | null } | null>(null)
  const seen = useRef<{ marks: Record<string, string>; tracks: Record<string, string> } | null>(null)
  const { add, layer } = useFlights()
  const sound = useRef<number[]>([])
  useEffect(() => () => { sound.current.forEach(clearTimeout); sound.current = [] }, [])
  useLayoutEffect(() => {
    const marks = Object.fromEntries(areas.map((a) => [a.id, areaMarks(sheet, a)]))
    const prev = seen.current
    seen.current = { marks, tracks }
    const el = root.current
    if (!prev || !el) return
    // one thump for the whole batch, when the first cross lands
    let landAt: number | null = null
    const stamp = (target: Element | null, delay: number) => {
      const x = target?.querySelector('[data-x]') as HTMLElement | null
      if (!x?.animate) return
      landAt = landAt === null ? delay : Math.min(landAt, delay)
      if (reduced()) { x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: Math.min(delay, 120), fill: 'backwards' }); return }
      x.animate([
        { opacity: 0, transform: 'scale(1.6) rotate(-8deg)' },
        { opacity: 1, transform: 'scale(1.6) rotate(-8deg)', offset: 0.02 },
        { opacity: 1, transform: 'none' },
      ], { duration: 240, delay, easing: EASE.land, fill: 'backwards' })
    }
    const p = pending.current
    pending.current = null
    for (const a of areas) {
      newlyCrossed(prev.marks[a.id] ?? '', marks[a.id]).forEach((i, k) => {
        const target = el.querySelector(`[data-box="${a.id}:${i}"]`)
        if (k === 0 && p?.area === a.id && p.from && target && !reduced()) {
          add(flightBetween(p.good, p.from, target.getBoundingClientRect()))
          stamp(target, STAMP_FLIGHT_MS)
        } else stamp(target, 0)
      })
    }
    for (const [k, v] of Object.entries(tracks)) {
      newlyCrossed(prev.tracks[k] ?? '', v).forEach((i) => stamp(el.querySelector(`[data-box="${k}:${i}"]`), 0))
    }
    if (landAt !== null) {
      if (landAt <= 0) tendCue('stamp')
      else sound.current.push(window.setTimeout(() => tendCue('stamp'), landAt))
    }
  }) // every render: cheap string compares

  function tapLine(area: TendCostArea, line: number, tray: string[], cross: (area: TendCostArea, line: number) => void) {
    const pay = linePayment(sheet, tray, area, line)
    const src = pay ? handSource(root.current, pay.good) : null
    pending.current = pay ? { area: area.id, good: pay.good, from: src ? src.getBoundingClientRect() : null } : null
    cross(area, line)
  }
  return { tapLine, layer }
}
