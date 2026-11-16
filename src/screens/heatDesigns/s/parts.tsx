// Design S, "Map + Sheet": the pieces. A painted stage, a full-bleed circuit map that scales to the space the sheet leaves,
// a draggable bottom sheet with three snap heights, the standings row and the pace pill that float on top.
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { HeatState } from '../../../types/heat'
import { standings } from '../../../utils/heat/heatView'
import { C, CSS, CarIcon, FD, FU, Scene, chip, colorOf, eyebrow, lacquer, safeBottom, safeTop, useSize } from '../j/kit'
import { JMap } from '../j/map'

export const ital: CSSProperties = { fontFamily: FD, fontStyle: 'italic', fontWeight: 800 }
export const ell: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
export const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
export const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
export const EASE = 'cubic-bezier(.25,.9,.3,1)'
export const HANDLE = 24
export const TOP_ROW = 36
const MAP_W = 128, MAP_H = 168

/** Measures the screen and the safe areas, paints the world, and hands sizes to its children. */
export function Stage({ children }: { children: (s: { w: number; h: number; st: number; sb: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const botRef = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  const t = useSize(topRef)
  const b = useSize(botRef)
  return (
    <div ref={ref} className="jc" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: C.ivory, background: C.navy, touchAction: 'none' }}>
      <style>{CSS}</style>
      <div ref={topRef} aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: 1, height: safeTop, pointerEvents: 'none' }} />
      <div ref={botRef} aria-hidden style={{ position: 'absolute', left: 0, bottom: 0, width: 1, height: safeBottom, pointerEvents: 'none' }} />
      <Scene w={s.w} h={s.h} hz={0.115} dusk={0.9} />
      {s.w > 0 && children({ w: s.w, h: s.h, st: t.h, sb: b.h })}
    </div>
  )
}

/** The sheet's height: three snaps, dragged with a pointer, remembered between visits. */
export function useSheet(snaps: number[], opts: { key?: string; start?: number; force?: number | null }) {
  const [idx, setIdx] = useState<number>(() => {
    if (opts.force != null) return opts.force
    if (opts.key) { try { const v = localStorage.getItem(opts.key); if (v !== null && +v >= 0 && +v < snaps.length) return +v } catch { /* private window */ } }
    return opts.start ?? 1
  })
  const [drag, setDrag] = useState<number | null>(null)
  const st = useRef<{ y: number; h: number; moved: boolean } | null>(null)
  const last = useRef(0)
  const i = Math.min(idx, snaps.length - 1)
  const lo = snaps[0], hi = snaps[snaps.length - 1]
  const commit = (n: number) => { setIdx(n); if (opts.key) { try { localStorage.setItem(opts.key, String(n)) } catch { /* ignore */ } } }
  const handlers = {
    onPointerDown: (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); st.current = { y: e.clientY, h: snaps[i], moved: false }; last.current = snaps[i] },
    onPointerMove: (e: PointerEvent) => {
      const s = st.current
      if (!s) return
      const dy = s.y - e.clientY
      if (Math.abs(dy) > 5) s.moved = true
      if (s.moved) { last.current = Math.max(lo, Math.min(hi, s.h + dy)); setDrag(last.current) }
    },
    onPointerUp: () => {
      const s = st.current
      st.current = null
      if (!s) return
      if (!s.moved) commit((i + 1) % snaps.length)
      else { let b = 0; snaps.forEach((v, k) => { if (Math.abs(v - last.current) < Math.abs(snaps[b] - last.current)) b = k }); commit(b) }
      setDrag(null)
    },
  }
  return { h: drag ?? snaps[i], idx: i, dragging: drag !== null, handlers, setIdx: commit }
}

/** The lacquered sheet: a grabber, then a column of content. */
export function SheetShell({ h, dragging, handlers, pad, children }: { h: number; dragging: boolean; handlers: ReturnType<typeof useSheet>['handlers']; pad: number; children: ReactNode }) {
  return (
    <div style={{ ...lacquer(26), borderRadius: '26px 26px 0 0', borderBottom: 0, position: 'absolute', left: 0, right: 0, bottom: 0, height: h, overflow: 'hidden', transition: dragging ? 'none' : `height .36s ${EASE}`, boxShadow: '0 -10px 28px rgba(3,16,30,.55), inset 0 2px 0 rgba(255,255,255,.35), 0 -2px 0 rgba(255,200,87,.7)', display: 'flex', flexDirection: 'column' }}>
      <div {...handlers} role="button" aria-label="Drag the sheet" style={{ height: HANDLE, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'grab', touchAction: 'none' }}>
        <span style={{ width: 44, height: 5, borderRadius: 5, background: 'rgba(255,230,160,.6)' }} />
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `0 ${pad}px`, position: 'relative' }}>{children}</div>
    </div>
  )
}

/** The painted circuit, always as large as the space above the sheet allows; it eases to size with the sheet. */
export function MapLayer({ state, me, activeId, nextCorner, w, top, h0, h, dragging }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; w: number; top: number; h0: number; h: number; dragging: boolean }) {
  const sc0 = Math.min(w / MAP_W, h0 / MAP_H)
  const W0 = Math.floor(MAP_W * sc0), H0 = Math.floor(MAP_H * sc0)
  const sc = Math.min(w / MAP_W, Math.max(60, h) / MAP_H)
  const k = sc / sc0
  const dy = (h - h0) / 2
  return (
    <div style={{ position: 'absolute', left: Math.round((w - W0) / 2), top: Math.round(top + h0 / 2 - H0 / 2), width: W0, height: H0, transform: `translateY(${dy}px) scale(${k})`, transformOrigin: 'center', transition: dragging ? 'none' : `transform .36s ${EASE}, opacity .3s`, opacity: h < 150 ? 0 : 1,
      WebkitMaskImage: 'linear-gradient(to right, transparent, #000 17%, #000 83%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent)', WebkitMaskComposite: 'source-in', maskImage: 'linear-gradient(to right, transparent, #000 17%, #000 83%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent)', maskComposite: 'intersect', lineHeight: 0 }}>
      <JMap state={state} w={W0} h={H0} meId={me} activeId={activeId} nextCorner={nextCorner} />
    </div>
  )
}

/** Everyone in a row across the top: place, car, and how many spaces they are ahead (+) or behind (-) of you. */
export function StandingsRow({ state, me, activeId, pad, st }: { state: HeatState; me: string; activeId?: string; pad: number; st: number }) {
  const rows = standings(state)
  const mine = state.players[me]
  return (
    <div style={{ position: 'absolute', left: pad, right: pad, top: st + 28, height: TOP_ROW, ...lacquer(99), borderRadius: 99, display: 'flex', alignItems: 'center', padding: '0 8px', gap: 2, boxShadow: '0 6px 16px rgba(3,16,30,.5), inset 0 1.5px 0 rgba(255,255,255,.3)' }}>
      {rows.map((r) => {
        const p = state.players[r.id]
        const you = r.id === me
        const on = r.id === activeId
        const gap = p.dist - mine.dist
        return (
          <div key={r.id} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, height: 28, borderRadius: 99, background: on ? `linear-gradient(${C.goldHi}, ${C.gold})` : you ? 'rgba(255,200,87,.28)' : 'transparent', boxShadow: you && !on ? 'inset 0 0 0 1.5px rgba(255,200,87,.8)' : 'none', color: on ? C.ink : C.ivory, transition: 'background .3s' }}>
            <span style={{ ...ital, fontSize: 13, color: on ? C.ink : C.goldHi }}>{r.place}</span>
            <CarIcon color={colorOf(p.seatIndex)} size={15} />
            <span style={{ fontSize: 10.5, fontWeight: 900, whiteSpace: 'nowrap' }}>{you ? 'You' : gap === 0 ? '0' : gap > 0 ? `+${gap}` : `${gap}`}</span>
          </div>
        )
      })}
    </div>
  )
}

/** A small floating chip anchored just above the sheet. */
export function Floating({ sheetH, dragging, pad, hidden, children }: { sheetH: number; dragging: boolean; pad: number; hidden?: boolean; children: ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: pad, right: pad, bottom: sheetH + 10, transition: dragging ? 'none' : `bottom .36s ${EASE}, opacity .25s`, opacity: hidden ? 0 : 1, pointerEvents: hidden ? 'none' : 'auto' }}>{children}</div>
  )
}

export const LimitSign = ({ n, size = 38 }: { n: number; size?: number }) => (
  <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: 'radial-gradient(circle at 35% 30%, #fff, #FFF1D2)', border: `${Math.max(3, size * 0.1)}px solid ${C.coral}`, boxShadow: '0 3px 6px rgba(3,16,30,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...ital, fontStyle: 'normal', fontSize: size * 0.48, color: C.ink }}>{n}</span>
)

export { chip, eyebrow, safeBottom, safeTop }
