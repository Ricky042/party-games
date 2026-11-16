// Design Q: the pieces around the road strip, in Golden Coast's look (copied in small from DesignJ, which keeps them private).
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatState } from '../../../types/heat'
import { HEAT_COOLDOWN } from '../../../utils/heat/heatLogic'
import { cardSets, legalGears, standings } from '../../../utils/heat/heatView'
import { speedOf } from '../../../utils/heat/heatDeck'
import { C, CSS, CarShape, CarIcon, FD, FU, Flame, Scene, anim, chip, colorOf, eyebrow, lacquer, safeBottom, safeTop, useSize, enamel } from '../j/kit'
import { JMap, MAP_RATIO } from '../j/map'

export const ital: CSSProperties = { fontFamily: FD, fontStyle: 'italic', fontWeight: 800 }
export const ell: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
export const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
export const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
export const pop = (i: number): CSSProperties => ({ animation: `jc-pop .6s cubic-bezier(.2,1.1,.4,1) ${0.08 + i * 0.09}s both` })
export const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`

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

export function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

export function TopBar({ title, sub, right, pad, small }: { title: string; sub: string; right: ReactNode; pad: number; small?: boolean }) {
  return (
    <div style={{ padding: `calc(${safeTop} + ${small ? 26 : 30}px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none', ...pop(0) }}>
      <div style={{ ...lacquer(14), padding: small ? '3px 12px 4px' : '5px 13px 6px' }}>
        <div style={{ ...ital, fontSize: 18, lineHeight: 1.05, color: C.goldHi }}>{title}</div>
        <div style={{ ...eyebrow, fontSize: 9.5, opacity: 0.85 }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

export function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ ...lacquer(26), borderRadius: '26px 26px 0 0', flex: 'none', padding: `12px ${pad}px calc(${safeBottom} + 10px)`, borderBottom: 0, boxShadow: '0 -10px 28px rgba(3,16,30,.55), inset 0 2px 0 rgba(255,255,255,.35), 0 -2px 0 rgba(255,200,87,.7)', ...pop(3) }}>
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: 4, width: 36, height: 3, marginLeft: -18, borderRadius: 3, background: 'rgba(255,230,160,.5)' }} />
      {children}
    </div>
  )
}

export const LimitSign = ({ n, size = 38 }: { n: number; size?: number }) => (
  <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: 'radial-gradient(circle at 35% 30%, #fff, #FFF1D2)', border: `${Math.max(3, size * 0.1)}px solid ${C.coral}`, boxShadow: '0 3px 6px rgba(3,16,30,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...ital, fontStyle: 'normal', fontSize: size * 0.48, color: C.ink }}>{n}</span>
)

/** Four gears on a lacquered rail, with a golden lamp that slides to the chosen one. */
export function GearGate({ p, gear, setGear, locked, shiftHeat, compact }: { p: { gear: HeatGear; engine: number }; gear: HeatGear; setGear: (g: HeatGear) => void; locked: boolean; shiftHeat: number; compact?: boolean }) {
  const legal = legalGears(p)
  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
      <div style={{ ...eyebrow, fontSize: 9.5, color: C.goldHi, textAlign: 'center' }}>Gear · now {p.gear}</div>
      <div style={{ position: 'relative', display: 'flex', borderRadius: 99, padding: 3, background: 'linear-gradient(#04121F, #0B2A44)', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.35)' }}>
        <span aria-hidden style={{ position: 'absolute', top: 3, bottom: 3, left: `calc(3px + ${gear - 1} * (100% - 6px) / 4)`, width: 'calc((100% - 6px) / 4)', borderRadius: 99, background: `radial-gradient(circle at 35% 25%, #FFF8D0, ${C.gold} 55%, ${C.goldDeep})`, boxShadow: '0 0 16px 3px rgba(255,200,87,.65), 0 2px 3px rgba(0,0,0,.5)', transition: 'left .38s cubic-bezier(.3,1.5,.5,1)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g)
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`} style={{ position: 'relative', flex: 1, height: compact ? 36 : 42, border: 0, background: 'none', cursor: ok ? 'pointer' : 'default', ...ital, fontStyle: 'normal', fontSize: 22, color: g === gear ? C.ink : ok ? C.goldHi : 'rgba(255,255,255,.28)', transition: 'color .2s' }}>
              {g}
              {ok && ok.heat > 0 && <span style={{ position: 'absolute', top: -4, right: 1, background: C.coral, color: '#fff', borderRadius: 99, fontFamily: FU, fontWeight: 900, fontSize: 9.5, padding: '1px 4px 1px 2px', display: 'flex', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,.5)' }}><Flame size={9} color="#fff" flicker={false} />1</span>}
            </button>
          )
        })}
      </div>
      <div style={{ fontSize: 10.5, fontWeight: 700, textAlign: 'center', opacity: 0.88 }}>{HEAT_COOLDOWN[gear] ? `Cools ${HEAT_COOLDOWN[gear]} Heat` : 'No cooling'}{shiftHeat > 0 ? ' · shift costs 1 Heat' : ''}</div>
    </div>
  )
}

export const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} style={{ position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,235,170,.6)', borderRadius: 14, padding: '5px 7px', display: 'flex', alignItems: 'center', gap: 5, textAlign: 'left', minWidth: 0, minHeight: 42, cursor: disabled ? 'default' : 'pointer', fontFamily: FU,
    background: disabled ? 'linear-gradient(#27465D, #1B3548)' : on ? `linear-gradient(${C.goldHi}, ${C.gold})` : 'linear-gradient(180deg, #FFFDF4, #F8E6BF)', color: disabled ? 'rgba(255,255,255,.4)' : C.ink,
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 3px 0 rgba(150,100,20,.55), 0 6px 10px rgba(3,16,30,.4), inset 0 1px 0 #fff${on ? ', 0 0 14px rgba(255,200,87,.8)' : ''}`, transform: on ? 'translateY(1px)' : 'none', transition: 'all .2s' }}>
    <span style={{ width: 22, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', ...ital, fontSize: 13.5, lineHeight: 1.05, whiteSpace: 'nowrap' }}>{title}</span>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, opacity: 0.8, whiteSpace: 'nowrap' }}>{sub}</span>
    </span>
  </button>
)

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

/** The little whole circuit: tap it and it opens as a full map with the standings. */
export function MapChip({ state, me, activeId, nextCorner, size = 54 }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; size?: number }) {
  const [open, setOpen] = useState(false)
  const h = size
  const w = Math.round(h * MAP_RATIO)
  return (
    <>
      <button aria-label="Show the whole circuit" onClick={() => setOpen(true)} style={{ position: 'relative', flex: 'none', padding: 2, border: 0, borderRadius: 12, cursor: 'pointer', lineHeight: 0, background: `linear-gradient(145deg, ${C.goldHi}, ${C.goldDeep} 60%, ${C.gold})`, boxShadow: '0 4px 10px rgba(3,16,30,.5)' }}>
        <span style={{ display: 'block', borderRadius: 10, overflow: 'hidden' }}><JMap state={state} w={w} h={h} meId={me} activeId={activeId} nextCorner={nextCorner} minimal /></span>
        <span aria-hidden style={{ position: 'absolute', right: -3, bottom: -3, width: 16, height: 16, borderRadius: 16, background: C.coral, color: '#fff', fontSize: 11, fontWeight: 900, lineHeight: '16px', textAlign: 'center', border: '1.5px solid #fff' }}>+</span>
      </button>
      {open && <MapOverlay state={state} me={me} activeId={activeId} nextCorner={nextCorner} onClose={() => setOpen(false)} />}
    </>
  )
}

function MapOverlay({ state, me, activeId, nextCorner, onClose }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const rows = standings(state)
  const listH = 22 * rows.length + 36
  const mh = Math.max(120, Math.min(h - listH - 70, Math.floor((w - 40) / MAP_RATIO)))
  return (
    <div ref={ref} onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'rgba(4,16,30,.82)', backdropFilter: 'blur(4px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: `calc(${safeTop} + 24px) 16px calc(${safeBottom} + 16px)`, animation: 'jc-pop .3s ease-out both' }}>
      <style>{CSS}</style>
      {w > 0 && (
        <>
          <div style={{ padding: 3, borderRadius: 20, background: `linear-gradient(145deg, ${C.goldHi}, ${C.goldDeep} 60%, ${C.gold})`, boxShadow: '0 12px 26px rgba(3,16,30,.55)', lineHeight: 0 }}>
            <div style={{ borderRadius: 17, overflow: 'hidden' }}><JMap state={state} w={Math.floor(mh * MAP_RATIO)} h={mh} meId={me} activeId={activeId} nextCorner={nextCorner} /></div>
          </div>
          <div style={{ ...lacquer(16), padding: '7px 10px', width: Math.min(w - 32, 340) }}>
            {rows.map((r) => {
              const p = state.players[r.id]
              return (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 7, minHeight: 22, fontSize: 12.5, fontWeight: r.id === me ? 900 : 700, color: r.id === me ? C.goldHi : C.ivory }}>
                  <span style={{ ...ital, width: 14, color: C.goldHi }}>{r.place}</span><CarIcon color={colorOf(p.seatIndex)} size={15} />
                  <span style={{ ...ell, flex: 1 }}>{p.name}</span><span style={{ opacity: 0.85 }}>Lap {r.lap} · space {r.space}</span>
                </div>
              )
            })}
          </div>
          <div style={{ ...chip(true), padding: '6px 16px' }}>Tap anywhere to close</div>
        </>
      )}
    </div>
  )
}

export { enamel }
