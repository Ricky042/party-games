// Design R, "Hand First": shared pieces. J's painted art and components, laid out as a thumb-zone cockpit under a slim
// "road ahead" strip: the lap unrolled into a band with corner limits, cars and the distance to the next corner.
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard, HeatState } from '../../../types/heat'
import { trackOf } from '../../../utils/heat/heatLogic'
import { standings } from '../../../utils/heat/heatView'
import { spaceOf } from '../../../utils/heat/heatTrack'
import { C, CSS, CarShape, CarIcon, FD, FU, JButton, JCard, Scene, anim, colorOf, eyebrow, lacquer, safeBottom, useSize } from '../j/kit'
import { JMap, MAP_RATIO } from '../j/map'

export const ital: CSSProperties = { fontFamily: FD, fontStyle: 'italic', fontWeight: 800 }
export const ell: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
export const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
export const pop = (i: number): CSSProperties => ({ animation: `jc-pop .6s cubic-bezier(.2,1.1,.4,1) ${0.05 + i * 0.08}s both` })
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

/** The painted world behind a screen: measures itself, draws the scene, hands its size to the children. */
export function Root({ hz, dusk, children }: { hz: number; dusk?: number; children: (s: { w: number; h: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} className="jc" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: C.ivory, background: C.navy }}>
      <style>{CSS}</style>
      <Scene w={s.w} h={s.h} hz={hz} dusk={dusk} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ the road-ahead band */

export interface BandProps {
  state: HeatState
  me: string
  w: number
  h: number
  /** the car whose next corner is measured (you on Plan, the mover on Resolve) */
  focusId: string
  activeId?: string
  nextCorner?: number
  /** Plan: Speed the plan would move (ghost landing marker) */
  planSpeed?: number
  /** Resolve: the move being made, as distances */
  trail?: { from: number; to: number }
}

export function Band({ state, me, w, h, focusId, activeId, nextCorner, planSpeed, trail }: BandProps) {
  const t = trackOf(state)
  const N = t.spaces
  const X0 = 16, X1 = w - 16
  const X = (sp: number) => X0 + ((sp - 0.5) / N) * (X1 - X0)
  const roadH = clamp(h * 0.24, 14, 36)
  const roadY = h * (h < 100 ? 0.64 : 0.62)
  const r = clamp(h * 0.14, 9.5, 15)
  const signY = roadY - roadH / 2 - r - 5
  const f = state.players[focusId]
  const bracketY = roadY + roadH / 2 + 9
  const span = (da: number, db: number): [number, number][] => {
    const xa = X(spaceOf(t, da)), xb = X(spaceOf(t, db))
    return xb >= xa ? [[xa, xb]] : [[xa, X1 + 6], [X0 - 6, xb]]
  }
  const nc = f ? (() => {
    const cs = t.corners
    const idx = nextCorner ?? 0
    const c = cs[idx]
    if (!c) return null
    let away = (c.at - spaceOf(t, f.dist) + N) % N
    if (away === 0) away = N
    return { c, away, idx }
  })() : null
  const cars = state.seatOrder.map((id) => state.players[id]).filter(Boolean).sort((a, b) => a.dist - b.dist)
  const mid = planSpeed ?? 0
  // stagger cars that would overlap into three lanes; the focused car keeps the middle lane
  const carLen = roadH * 0.9
  const lastX = [-1e9, -1e9, -1e9]
  const laneOf = cars.map((p) => {
    const x = X(spaceOf(t, p.dist))
    const order = p.id === focusId ? [1, 0, 2] : [0, 2, 1]
    const lane = order.find((l) => x - lastX[l] >= carLen) ?? order.reduce((a, b) => (lastX[a] <= lastX[b] ? a : b))
    lastX[lane] = x
    return lane
  })
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }} role="img" aria-label={`${t.name} lap, unrolled`}>
      <defs>
        <linearGradient id="rw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#35C7C0" /><stop offset="1" stopColor="#0E7FA0" /></linearGradient>
      </defs>
      <rect x={0} y={0} width={w} height={h} rx={14} fill="url(#rw)" />
      <path d={`M0 ${roadY + roadH * 1.4} Q ${w * 0.25} ${roadY + roadH * 0.9} ${w * 0.5} ${roadY + roadH * 1.4} T ${w} ${roadY + roadH * 1.3} V ${h} H0z`} fill="#EDCB8C" opacity={0.0} />
      {/* sand shore and road */}
      <rect x={X0 - 10} y={roadY - roadH / 2 - 5} width={X1 - X0 + 20} height={roadH + 10} rx={roadH / 2 + 5} fill="#F3DDA6" />
      <rect x={X0 - 8} y={roadY - roadH / 2 - 3} width={X1 - X0 + 16} height={roadH + 6} rx={roadH / 2 + 3} fill="#fff" />
      <rect x={X0 - 8} y={roadY - roadH / 2 - 3} width={X1 - X0 + 16} height={roadH + 6} rx={roadH / 2 + 3} fill="none" stroke={C.coral} strokeWidth={2} strokeDasharray="4 4" />
      <rect x={X0 - 6} y={roadY - roadH / 2} width={X1 - X0 + 12} height={roadH} rx={roadH / 2} fill="#2A384B" />
      {Array.from({ length: N }, (_, s) => <line key={s} x1={X(s + 1)} x2={X(s + 1)} y1={roadY - roadH / 2 + 1} y2={roadY + roadH / 2 - 1} stroke="#fff" strokeOpacity={0.2} strokeWidth={0.6} />)}
      {/* finish line at the left end */}
      {Array.from({ length: 4 }, (_, k) => [0, 1].map((q) => <rect key={`${k}${q}`} x={X0 - 5 + q * 3.5} y={roadY - roadH / 2 + k * (roadH / 4)} width={3.5} height={roadH / 4} fill={(k + q) % 2 ? '#14283A' : '#fff'} />))}
      <text x={X0 - 8} y={roadY + roadH / 2 + 12} fontFamily={FU} fontWeight={900} fontSize={8.5} fill={C.goldHi} opacity={0.9}>FINISH</text>
      {/* moves */}
      {trail && span(trail.from, trail.to).map(([a, b], i) => <rect key={`t${i}`} x={a} y={roadY - roadH * 0.2} width={Math.max(2, b - a)} height={roadH * 0.4} rx={roadH * 0.2} fill={C.gold} opacity={0.85} />)}
      {f && mid > 0 && span(f.dist, f.dist + mid).map(([a, b], i) => <rect key={`g${i}`} x={a} y={roadY - roadH * 0.2} width={Math.max(2, b - a)} height={roadH * 0.4} rx={roadH * 0.2} fill={C.gold} opacity={0.55} />)}
      {/* corners */}
      {t.corners.map((c, i) => {
        const x = X(c.at), hot = nc?.idx === i
        return (
          <g key={i}>
            <line x1={x} x2={x} y1={signY + r} y2={roadY - roadH / 2 - 1} stroke={hot ? C.gold : C.coral} strokeWidth={1.8} />
            <line x1={x} x2={x} y1={roadY - roadH / 2} y2={roadY + roadH / 2} stroke={hot ? C.gold : C.coral} strokeWidth={2.2} strokeDasharray="2 1.6" />
            <g transform={`translate(${x} ${signY})`}>
              {hot && <circle r={r} fill="none" stroke={C.gold} strokeWidth={2} className="jc-a" style={{ animation: 'jc-ring 1.6s ease-out infinite', transformBox: 'fill-box', transformOrigin: 'center' }} />}
              <circle r={r} cy={1.2} fill="rgba(4,30,50,.4)" />
              <circle r={r} fill="#FFFBEE" stroke={hot ? C.gold : C.coral} strokeWidth={r * 0.22} />
              <text y={r * 0.36} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={r * 1.15} fill={C.ink}>{c.limit}</text>
            </g>
          </g>
        )
      })}
      {/* distance to the next corner */}
      {nc && f && (
        <g>
          {span(f.dist, f.dist + nc.away).map(([a, b], i) => <g key={i}><line x1={a} x2={b} y1={bracketY} y2={bracketY} stroke={C.goldHi} strokeWidth={1.6} strokeDasharray="3 3" /><line x1={b} x2={b} y1={bracketY - 3} y2={bracketY + 3} stroke={C.goldHi} strokeWidth={1.6} /></g>)}
          <text x={clamp(X(nc.c.at) - 4, X0 + 24, X1 - 4)} textAnchor="end" y={bracketY + 12} fontFamily={FU} fontWeight={900} fontSize={10} fill={C.goldHi}>{nc.away} to go</text>
        </g>
      )}
      {/* cars */}
      {cars.map((p, ci) => {
        const x = X(spaceOf(t, p.dist)), you = p.id === me, on = activeId === p.id
        const s = roadH / 17
        const lane = laneOf[ci]
        const y = roadY + (lane - 1) * roadH * 0.3
        return (
          <g key={p.id} transform={`translate(${x} ${y})`}>
            {(you || on) && <circle r={roadH * 0.95} fill={C.gold} opacity={0.3} />}
            {on && <circle r={roadH * 0.95} fill="none" stroke={C.goldHi} strokeWidth={1.5} className="jc-a" style={{ animation: 'jc-ring 1.4s ease-out infinite', transformBox: 'fill-box', transformOrigin: 'center' }} />}
            <g transform={`rotate(90) scale(${s})`}><CarShape color={colorOf(p.seatIndex)} /></g>
            {you && <g transform={`translate(0 ${roadH * 0.62})`}><path d="M-3 4.5h6l-3 -4.5z" fill={C.gold} transform="translate(0 -2)" /></g>}
          </g>
        )
      })}
      {f && mid > 0 && (() => { const x = X(spaceOf(t, f.dist + mid)); return <g transform={`translate(${x} ${roadY})`}><circle r={roadH * 0.62} fill={C.navy} stroke={C.gold} strokeWidth={1.6} strokeDasharray="2.4 1.8" /><text y={4} textAnchor="middle" fontFamily={FD} fontWeight={800} fontSize={11} fill={C.goldHi}>{mid}</text></g> })()}
    </svg>
  )
}

/* ------------------------------------------------------------------ strip: tappable panel with text + band */

export function MapStrip({ state, me, focusId, nextCorner, planSpeed, trail, activeId, head, onOpen }: { state: HeatState; me: string; focusId: string; nextCorner?: number; planSpeed?: number; trail?: { from: number; to: number }; activeId?: string; head: ReactNode; onOpen: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  return (
    <button onClick={onOpen} aria-label="Open the whole circuit" style={{ ...lacquer(18), flex: 1, minHeight: 0, padding: '7px 8px 8px', display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'stretch', textAlign: 'left', cursor: 'pointer', fontFamily: FU, width: '100%', ...pop(0) }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, minHeight: 34 }}>{head}</div>
      <div ref={ref} style={{ flex: 1, minHeight: 0, minWidth: 0, width: '100%', position: 'relative' }}>
        {w > 0 && h > 30 && <Band state={state} me={me} w={w} h={h} focusId={focusId} activeId={activeId} nextCorner={nextCorner} planSpeed={planSpeed} trail={trail} />}
        <span style={{ position: 'absolute', right: 6, top: 5, ...eyebrow, fontSize: 8.5, color: C.goldHi, background: 'rgba(6,25,43,.7)', borderRadius: 99, padding: '2px 7px', display: 'flex', alignItems: 'center', gap: 4 }}>
          <svg width={10} height={10} viewBox="0 0 12 12"><path d="M1 5V1h4M11 7v4H7M1 1l4 4M11 11L7 7" stroke={C.goldHi} strokeWidth={1.6} fill="none" strokeLinecap="round" /></svg>Map
        </span>
      </div>
    </button>
  )
}

export const LimitSign = ({ n, size = 32 }: { n: number; size?: number }) => (
  <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: 'radial-gradient(circle at 35% 30%, #fff, #FFF1D2)', border: `${Math.max(3, size * 0.1)}px solid ${C.coral}`, boxShadow: '0 3px 6px rgba(3,16,30,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...ital, fontStyle: 'normal', fontSize: size * 0.48, color: C.ink }}>{n}</span>
)

/* ------------------------------------------------------------------ standings chips */

export function ChipRow({ state, me, w, locked, activeId }: { state: HeatState; me: string; w: number; locked?: (id: string) => boolean; activeId?: string }) {
  const rows = standings(state)
  const mine = state.players[me].dist
  const cw = Math.floor((w - (rows.length - 1) * 5) / rows.length)
  const names = cw >= 78
  return (
    <div style={{ display: 'flex', gap: 5, flex: 'none', ...pop(1) }}>
      {rows.map((r) => {
        const p = state.players[r.id]
        const you = r.id === me
        const gap = r.dist - mine
        const lk = locked?.(r.id)
        return (
          <div key={r.id} style={{ flex: 1, minWidth: 0, height: 32, borderRadius: 99, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, padding: '0 5px', position: 'relative',
            background: you ? `linear-gradient(${C.goldHi}, ${C.gold})` : activeId === r.id ? 'rgba(255,200,87,.35)' : 'rgba(8,32,54,.78)', color: you ? C.ink : C.ivory, border: `1px solid ${you ? C.goldDeep : 'rgba(255,214,130,.45)'}`, boxShadow: '0 2px 6px rgba(3,16,30,.35)', fontWeight: 800 }}>
            <span style={{ ...ital, fontSize: 13, color: you ? C.ink : C.goldHi }}>{r.place}</span>
            <CarIcon color={colorOf(p.seatIndex)} size={15} />
            {names && <span style={{ ...ell, fontSize: 10.5, minWidth: 0 }}>{you ? 'You' : short(p.name, 5)}</span>}
            {!you && <span style={{ fontSize: 10, color: gap > 0 ? C.goldHi : '#9FE3D0', whiteSpace: 'nowrap' }}>{gap > 0 ? '▲' : gap < 0 ? '▼' : '='}{Math.abs(gap)}</span>}
            {lk !== undefined && <i style={{ position: 'absolute', right: 2, top: -2, width: 8, height: 8, borderRadius: 8, background: lk ? C.green : 'rgba(255,255,255,.25)', border: `1.5px solid ${C.navy}` }} />}
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ cockpit shell and the card fan */

export function Cockpit({ children, pad, height }: { children: ReactNode; pad: number; height: number }) {
  return (
    <div style={{ ...lacquer(26), borderRadius: '26px 26px 0 0', flex: 'none', height, display: 'flex', flexDirection: 'column', padding: `14px ${pad}px calc(${safeBottom} + 10px)`, borderBottom: 0, position: 'relative', boxShadow: '0 -10px 28px rgba(3,16,30,.55), inset 0 2px 0 rgba(255,255,255,.35), 0 -2px 0 rgba(255,200,87,.7)', ...pop(2) }}>
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: 4, width: 36, height: 3, marginLeft: -18, borderRadius: 3, background: 'rgba(255,230,160,.5)' }} />
      {children}
    </div>
  )
}

/** Seven cards overlapped into a fan inside a dark rail; the widest the screen allows, with the numbers still showing. */
export function Fan({ hand, w, maxH, picked, dimFn, onTap }: { hand: HeatCard[]; w: number; maxH: number; picked: (i: number) => number; dimFn?: (c: HeatCard) => boolean; onTap: (i: number) => void }) {
  const n = hand.length
  const iw = w - 16
  const cw = Math.floor(Math.min(iw / (1 + (n - 1) * 0.58), (maxH - 20) / 1.75, 112))
  const st = n > 1 ? (iw - cw) / (n - 1) : 0
  const mid = (n - 1) / 2
  const ch = Math.round(cw * 1.44)
  return (
    <div style={{ flex: 1, minHeight: 0, background: 'linear-gradient(#04121F, #0B2A44)', borderRadius: 18, boxShadow: 'inset 0 4px 10px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.3)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 6 }}>
      <div style={{ position: 'relative', width: iw, height: ch + Math.round(cw * 0.3) }}>
        {hand.map((c, i) => {
          const k = picked(i)
          const off = i - mid
          return <JCard key={i} kind={c} w={cw} selected={k >= 0} order={k + 1} dim={dimFn?.(c)} deal={0.15 + i * 0.06} onClick={() => onTap(i)}
            style={{ position: 'absolute', left: i * st, bottom: 0, zIndex: k >= 0 ? 20 + i : i, ...(k >= 0 ? {} : { rotate: `${off * 2.2}deg`, translate: `0 ${off * off * cw * 0.012}px` }) }} />
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ the full circuit, as a sheet over the cockpit */

export function MapSheet({ state, me, activeId, nextCorner, onClose, note }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; onClose: () => void; note: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const t = trackOf(state)
  const mapH = Math.max(0, Math.min(h - 6, Math.floor((w - 6) / MAP_RATIO)))
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 50, background: 'rgba(3,16,30,.95)', display: 'flex', flexDirection: 'column', padding: `calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 32px) 12px calc(${safeBottom} + 12px)`, gap: 8, animation: 'jc-pop .3s ease-out both' }}>
      <div style={{ ...lacquer(16), padding: '7px 12px', flex: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ ...ital, fontSize: 18, color: C.goldHi }}>{t.name}</span>
        <span style={{ fontSize: 12, fontWeight: 700, textAlign: 'right' }}>{note}</span>
      </div>
      <div ref={ref} style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {w > 0 && mapH > 40 && (
          <div style={{ padding: 3, borderRadius: 20, background: `linear-gradient(145deg, ${C.goldHi}, ${C.goldDeep} 60%, ${C.gold})`, boxShadow: '0 12px 26px rgba(3,16,30,.55)', lineHeight: 0 }}>
            <div style={{ borderRadius: 17, overflow: 'hidden', lineHeight: 0 }}><JMap state={state} w={Math.floor(mapH * MAP_RATIO)} h={mapH} meId={me} activeId={activeId} nextCorner={nextCorner} /></div>
          </div>
        )}
      </div>
      <JButton big tone="gold" onClick={onClose} style={{ flex: 'none' }}>Back to the cockpit</JButton>
    </div>
  )
}

export function useOpen() {
  const [open, setOpen] = useState(() => hashParam('map') === '1')
  return [open, setOpen] as const
}

export { anim }
