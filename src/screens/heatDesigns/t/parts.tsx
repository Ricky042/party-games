// Heat design T, "Chase Cam": the HUD and controls around the road (everything but the road itself lives in ./cam.tsx).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../../../types/heat'
import { HEAT_COOLDOWN, trackOf } from '../../../utils/heat/heatLogic'
import { cardSets, legalGears, standings } from '../../../utils/heat/heatView'
import { speedOf } from '../../../utils/heat/heatDeck'
import { C, CSS, CarIcon, CarShape, FD, FU, Flame, Scene, anim, colorOf, enamel, eyebrow, lacquer, safeBottom, safeTop, useSize } from '../j/kit'
import { JMap, MAP_RATIO } from '../j/map'
import { DMAX } from './cam'

export const ital: CSSProperties = { fontFamily: FD, fontStyle: 'italic', fontWeight: 800 }
export const ell: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
export const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
export const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
export const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
export const pop = (i: number): CSSProperties => ({ animation: `jc-pop .6s cubic-bezier(.2,1.1,.4,1) ${0.08 + i * 0.09}s both` })

/** Where the road view ends and the controls begin. */
export function layout(w: number, h: number) {
  const camH = Math.round(Math.max(h * 0.45, Math.min(h * 0.58, h - 318)))
  const barH = 46
  return { camH, barH, hz: Math.round(camH * 0.34), base: camH - barH - 40, pad: w < 400 ? 10 : 14 }
}

/** The painted world: its horizon is the road's horizon. */
export function Root({ children }: { children: (s: { w: number; h: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  const hzFrac = s.h > 0 ? layout(s.w, s.h).hz / s.h : 0.15
  return (
    <div ref={ref} className="jc" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: C.ivory, background: C.navy }}>
      <style>{CSS}</style>
      <Scene w={s.w} h={s.h} hz={hzFrac} dusk={0.8} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}

/** Ease the camera from one space to another once, when `key` changes. */
export function useRun(from: number, to: number, key: string, ms = 2600) {
  const [v, setV] = useState(from)
  const [moving, setMoving] = useState(false)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (to <= from || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(to); setMoving(false); return }
    let raf = 0
    let t0 = 0
    setV(from)
    const go = window.setTimeout(() => {
      setMoving(true)
      const step = (now: number) => {
        if (!t0) t0 = now
        const u = Math.min(1, (now - t0) / ms)
        const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
        setV(from + (to - from) * e)
        if (u < 1) raf = requestAnimationFrame(step); else setMoving(false)
      }
      raf = requestAnimationFrame(step)
    }, 450)
    return () => { clearTimeout(go); cancelAnimationFrame(raf) }
  }, [from, to, key, n, ms])
  return { cam: v, moving, replay: () => setN((x) => x + 1) }
}

/* ------------------------------------------------------------------ HUD over the road */

export const LimitSign = ({ n, size = 38, hot }: { n: number; size?: number; hot?: boolean }) => (
  <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: 'radial-gradient(circle at 35% 30%, #fff, #FFF1D2)', border: `${Math.max(3, size * 0.1)}px solid ${hot ? C.coralDeep : C.coral}`, boxShadow: '0 3px 6px rgba(3,16,30,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...ital, fontStyle: 'normal', fontSize: size * 0.48, color: C.ink }}>{n}</span>
)

/** Top HUD: your place and lap, the rear-view mirror with the rivals not on the road, and the circuit chip. */
export function CamHud({ state, refId, camAt, pad, right, onMap }: { state: HeatState; refId: string; camAt: number; pad: number; right?: ReactNode; onMap: () => void }) {
  const t = trackOf(state)
  const st = standings(state)
  const row = st.find((r) => r.id === refId)
  const me = state.players[refId]
  const rivals = state.seatOrder.filter((id) => id !== refId && state.players[id]).map((id) => ({ id, d: state.players[id].dist - camAt }))
    .filter((r) => r.d < -0.3 || r.d >= DMAX).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))
  const lap = row ? row.lap : 1
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 0, padding: `calc(${safeTop} + 28px) ${pad}px 0`, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <div style={{ ...lacquer(14), padding: '5px 10px 6px', flex: 'none', ...pop(0) }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
          <span style={{ ...ital, fontSize: 25, lineHeight: 1, color: C.goldHi }}>{row ? ord(row.place) : '-'}</span>
          <span style={{ fontSize: 11, fontWeight: 800, opacity: 0.9 }}>of {state.seatOrder.length}</span>
        </div>
        <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.85, marginTop: 1, whiteSpace: 'nowrap' }}>Lap {lap}/{t.laps} · round {state.round}</div>
      </div>
      <div title="Rear-view mirror" style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 22, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, background: 'linear-gradient(180deg, rgba(10,39,64,.72), rgba(10,39,64,.5))', border: '2px solid rgba(255,214,130,.7)', boxShadow: '0 4px 10px rgba(3,16,30,.45), inset 0 2px 6px rgba(255,255,255,.25)', overflow: 'hidden', ...pop(1) }}>
        {rivals.length === 0 && <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.85 }}>Rivals on the road</span>}
        {rivals.slice(0, 5).map((r) => {
          const behind = r.d < 0
          return (
            <span key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '2px 5px 2px 3px', borderRadius: 99, background: behind ? 'rgba(255,246,226,.92)' : 'rgba(255,200,87,.95)', color: C.ink, boxShadow: '0 1px 3px rgba(0,0,0,.4)', flex: 'none' }}>
              <CarIcon color={colorOf(state.players[r.id].seatIndex)} size={17} style={{ transform: behind ? 'rotate(180deg)' : undefined }} />
              <b style={{ fontSize: 11.5, fontWeight: 900 }}>{behind ? '−' : '+'}{Math.round(Math.abs(r.d))}</b>
            </span>
          )
        })}
      </div>
      {right}
      <button onClick={onMap} aria-label="Show the whole circuit" style={{ position: 'relative', flex: 'none', padding: 2.5, border: 0, borderRadius: 14, cursor: 'pointer', background: `linear-gradient(145deg, ${C.goldHi}, ${C.goldDeep} 60%, ${C.gold})`, boxShadow: '0 6px 14px rgba(3,16,30,.55)', lineHeight: 0, ...pop(2) }}>
        <span style={{ display: 'block', borderRadius: 11.5, overflow: 'hidden' }}><JMap state={state} w={38} h={Math.round(38 / MAP_RATIO)} meId={me?.id} showCars minimal /></span>
        <span style={{ position: 'absolute', right: -3, bottom: -3, width: 16, height: 16, borderRadius: 16, background: C.coral, color: '#fff', fontWeight: 900, fontSize: 11, lineHeight: '15px', textAlign: 'center', border: '1.5px solid #fff' }}>+</span>
      </button>
    </div>
  )
}

/** The big circuit, on demand. */
export function CircuitSheet({ state, me, activeId, w, h, onClose }: { state: HeatState; me: string; activeId?: string; w: number; h: number; onClose: () => void }) {
  const rows = standings(state)
  const listH = rows.length * 25 + 40
  const mapH = Math.max(120, Math.min(h - listH - 150, Math.floor((w - 70) / MAP_RATIO)))
  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'rgba(4,18,31,.78)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: `calc(${safeTop} + 20px) 16px calc(${safeBottom} + 16px)`, animation: 'jc-pop .3s ease-out both' }}>
      <div style={{ padding: 3, borderRadius: 20, background: `linear-gradient(145deg, ${C.goldHi}, ${C.goldDeep} 60%, ${C.gold})`, boxShadow: '0 12px 26px rgba(3,16,30,.55)', lineHeight: 0 }}>
        <div style={{ borderRadius: 17, overflow: 'hidden' }}><JMap state={state} w={Math.floor(mapH * MAP_RATIO)} h={mapH} meId={me} activeId={activeId} /></div>
      </div>
      <div style={{ ...lacquer(16), padding: '8px 10px', width: Math.min(w - 32, 360) }}>
        {rows.map((r) => {
          const p = state.players[r.id]
          const you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '1px 6px', minHeight: 25, borderRadius: 8, background: you ? 'rgba(255,200,87,.25)' : 'transparent' }}>
              <span style={{ ...ital, width: 14, fontSize: 15, color: C.goldHi }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={18} />
              <span style={{ ...ell, flex: 1, fontWeight: 800, fontSize: 13 }}>{p.name}</span>
              <span style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.85 }}>Lap {r.lap} · space {r.space}</span>
            </div>
          )
        })}
      </div>
      <div style={{ fontSize: 12, fontWeight: 700, color: C.goldHi }}>Tap anywhere to go back to the road</div>
    </div>
  )
}

/** The plate at the foot of the road: the next corner, and what it costs. */
export function Readout({ corner, children, barH }: { corner: { name: string; limit: number; away: number } | null; children: ReactNode; barH: number }) {
  return (
    <div style={{ position: 'absolute', left: 8, right: 8, bottom: 22, height: barH, ...enamel(16), display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px 0 7px', ...pop(2) }}>
      {corner && <LimitSign n={corner.limit} size={34} hot />}
      {corner && (
        <div style={{ minWidth: 0, flex: '1 1 0' }}>
          <div style={{ ...ital, fontSize: 15, lineHeight: 1.05, ...ell }}>{corner.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 800, color: C.inkSoft }}>{corner.away} space{corner.away === 1 ? '' : 's'} ahead</div>
        </div>
      )}
      <div style={{ flex: '1.1 1 0', minWidth: 0, textAlign: 'right', fontSize: 11.5, fontWeight: 800, lineHeight: 1.25, color: C.inkSoft }}>{children}</div>
    </div>
  )
}

/** Cockpit: the lacquered lower half, in thumb reach. */
export function Cockpit({ children, pad, top }: { children: ReactNode; pad: number; top: number }) {
  return (
    <div style={{ ...lacquer(26), borderRadius: '26px 26px 0 0', flex: 1, minHeight: 0, marginTop: top, padding: `14px ${pad}px calc(${safeBottom} + 10px)`, borderBottom: 0, boxShadow: '0 -10px 28px rgba(3,16,30,.55), inset 0 2px 0 rgba(255,255,255,.35), 0 -2px 0 rgba(255,200,87,.7)', display: 'flex', flexDirection: 'column', gap: 8, position: 'relative', ...pop(3) }}>
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: 4, width: 36, height: 3, marginLeft: -18, borderRadius: 3, background: 'rgba(255,230,160,.5)' }} />
      {children}
    </div>
  )
}

/** Four gears on a lacquered rail, with a golden lamp that slides to the chosen one. */
export function GearRail({ p, gear, setGear, locked, shiftHeat, tall }: { p: { gear: HeatGear; engine: number }; gear: HeatGear; setGear: (g: HeatGear) => void; locked: boolean; shiftHeat: number; tall: number }) {
  const legal = legalGears(p)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ position: 'relative', display: 'flex', borderRadius: 99, padding: 3, background: 'linear-gradient(#04121F, #0B2A44)', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.35)' }}>
        <span aria-hidden style={{ position: 'absolute', top: 3, bottom: 3, left: `calc(3px + ${gear - 1} * (100% - 6px) / 4)`, width: 'calc((100% - 6px) / 4)', borderRadius: 99, background: `radial-gradient(circle at 35% 25%, #FFF8D0, ${C.gold} 55%, ${C.goldDeep})`, boxShadow: '0 0 16px 3px rgba(255,200,87,.65), 0 2px 3px rgba(0,0,0,.5)', transition: 'left .38s cubic-bezier(.3,1.5,.5,1)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g)
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`} style={{ position: 'relative', flex: 1, height: tall, border: 0, background: 'none', cursor: ok ? 'pointer' : 'default', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: g === gear ? C.ink : ok ? C.goldHi : 'rgba(255,255,255,.28)', transition: 'color .2s' }}>
              <span style={{ ...ital, fontStyle: 'normal', fontSize: Math.min(26, tall * 0.55), lineHeight: 1 }}>{g}</span>
              <span style={{ fontFamily: FU, fontWeight: 800, fontSize: 9, letterSpacing: 0.6, opacity: 0.8, marginTop: 1 }}>{g === p.gear ? 'now' : `${g} card${g > 1 ? 's' : ''}`}</span>
              {ok && ok.heat > 0 && <span style={{ position: 'absolute', top: -5, right: 2, background: C.coral, color: '#fff', borderRadius: 99, fontFamily: FU, fontWeight: 900, fontSize: 10, padding: '1px 4px 1px 2px', display: 'flex', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,.5)' }}><Flame size={9} color="#fff" flicker={false} />1</span>}
            </button>
          )
        })}
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, textAlign: 'center', opacity: 0.9 }}>{HEAT_COOLDOWN[gear] ? `Gear ${gear} cools ${HEAT_COOLDOWN[gear]} Heat` : `Gear ${gear} does not cool`}{shiftHeat > 0 ? ' · the shift costs 1 Heat' : ''}</div>
    </div>
  )
}

export function bestSet(hand: HeatCard[], gear: number, speed: (c: HeatCard) => number = speedOf): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speed(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

/* ------------------------------------------------------------------ resolve bits */

export const logLine = (state: HeatState, e: HeatLogEntry): string => {
  const t = trackOf(state)
  const c = e.c >= 0 ? t.corners[e.c]?.name ?? 'corner' : ''
  switch (e.k) {
    case 'shift': return `shifted to gear ${e.v}`
    case 'move': return `drove ${e.v}`
    case 'stuck': return 'stalled'
    case 'adr': return 'took adrenaline'
    case 'cool': return `cooled ${e.v}`
    case 'boost': return `boosted +${e.v}`
    case 'slip': return `slipstream +${e.v}`
    case 'corner': return `${c}: paid ${e.v} Heat`
    case 'spin': return `spun out at ${c}`
    default: case 'finish': return `finished ${ord(e.v)}`
  }
}

export function Ledger({ state, rows: n = 4 }: { state: HeatState; rows?: number }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-n).reverse()
  return (
    <div style={{ ...lacquer(14), padding: '6px 10px', overflow: 'hidden' }}>
      <div style={{ ...eyebrow, fontSize: 9.5, color: C.goldHi, marginBottom: 2 }}>This round</div>
      {rows.length === 0 && <div style={{ fontSize: 11.5, opacity: 0.8 }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.35, fontWeight: 700 }}>
            <CarIcon color={colorOf(p?.seatIndex ?? 0)} size={11} />
            <span style={ell}><b>{short(p?.name ?? '', 8)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </div>
  )
}

export const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} style={{ position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,235,170,.6)', borderRadius: 14, padding: '5px 6px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, textAlign: 'center', minWidth: 0, minHeight: 56, cursor: disabled ? 'default' : 'pointer', fontFamily: FU,
    background: disabled ? 'linear-gradient(#27465D, #1B3548)' : on ? `linear-gradient(${C.goldHi}, ${C.gold})` : 'linear-gradient(180deg, #FFFDF4, #F8E6BF)', color: disabled ? 'rgba(255,255,255,.4)' : C.ink,
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 3px 0 rgba(150,100,20,.55), 0 6px 10px rgba(3,16,30,.4), inset 0 1px 0 #fff${on ? ', 0 0 14px rgba(255,200,87,.8)' : ''}`, transform: on ? 'translateY(1px)' : 'none', transition: 'all .2s' }}>
    <span style={{ height: 22, display: 'flex', alignItems: 'center' }}>{icon}</span>
    <span style={{ ...ital, fontSize: 13.5, lineHeight: 1.05, whiteSpace: 'nowrap' }}>{title}</span>
    <span style={{ fontSize: 10.5, fontWeight: 700, lineHeight: 1.1, opacity: 0.8, whiteSpace: 'nowrap' }}>{sub}</span>
  </button>
)

/** Two cars nose to tail, chevrons running between them: you are in the draft. */
export function DraftArt({ color }: { color: string }) {
  return (
    <svg width="100%" height={40} viewBox="0 0 200 46" style={{ display: 'block' }}>
      <path d="M0 23H200" stroke="rgba(255,230,160,.25)" strokeWidth={1.5} strokeDasharray="4 6" />
      <g transform="translate(150 23) rotate(90) scale(2.2)"><CarShape color="#F7F3EA" /></g>
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${70 + i * 16} 14l8 9l-8 9`} fill="none" stroke={C.gold} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="jc-a" style={anim('jc-flash', 1.1, -i * 0.22)} />)}
      <g transform="translate(34 23) rotate(90) scale(2.2)"><CarShape color={color} /></g>
    </svg>
  )
}
