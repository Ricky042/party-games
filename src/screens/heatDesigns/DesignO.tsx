// Heat design O, "Autumn Touge": a painted mountain-pass drift run at dusk in peak autumn. Maple and ginkgo canopies in red,
// orange and gold, leaves swirling over a winding guard-railed road, paper lanterns, a roadside arch, valley mist, a low
// pink-violet sunset. Cards and panels are lacquered wood, washi paper and lantern-lit brass; the world stays visible behind
// every screen. Craft pieces live in ./o/ (kit, Circuit, autumn.css).
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatPlayer, HeatState } from '../../types/heat'
import { addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { BrassButton, Brassline, C, CarIcon, CarShape, Chevrons, Dial, FD, FL, FN, FU, Flame, HeatCardFace, Lantern, Leaves, Plaque, Pulse, Scene, Snow, Stud, colorOf, lacquerStyle, safeBottom, safeTop, useSize, washiStyle } from './o/kit'
import { Circuit } from './o/Circuit'

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)

function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>(), out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

/* ------------------------------------------------------------------ frame */

function Root({ hzPx, dim, children }: { hzPx: number; dim?: number; children: (s: { w: number; h: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} className="ao ao-noscroll" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: C.cream, background: C.night }}>
      <Scene horizon={s.h > 0 ? hzPx / s.h : 0.25} dim={dim} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
      {s.w > 0 && <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}><Leaves w={s.w} h={s.h} count={5} seed={77} front /></div>}
    </div>
  )
}

const label = { fontFamily: FD, fontWeight: 700, letterSpacing: 1.6, textTransform: 'uppercase' } as const

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <div className="ao-rise" style={{ ...lacquerStyle, position: 'relative', padding: '5px 16px 6px 14px', borderRadius: 11 }}>
        <Brassline inset={2.5} radius={9} />
        <div style={{ position: 'relative', fontFamily: FD, fontWeight: 800, fontSize: 17, lineHeight: 1.05, letterSpacing: 1.4, textTransform: 'uppercase', color: C.brassLit }}>{title}</div>
        <div style={{ position: 'relative', fontFamily: FL, fontWeight: 700, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: '#F3A890' }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

const chip = { ...lacquerStyle, borderRadius: 99, padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 6, boxShadow: `0 3px 0 ${C.lacqDeep}, 0 8px 14px rgba(6,10,30,.5), inset 0 1px 0 rgba(255,190,150,.35), inset 0 0 0 1px rgba(232,190,100,.4)` } as const

/** The stage in a lacquer frame hung with two lanterns, plus two side panels (portrait map) or a row beneath (landscape). */
function MapZone({ state, me, activeId, nextCorner, pad, panels, infoH = 150 }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ((pw: number) => ReactNode)[]; infoH?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8
  const aw = w - pad * 2
  const fr = 14
  const sP = Math.min(((aw * 0.54) - fr) / 112, (h - fr - 8) / 152)
  const sL = Math.min((aw - fr) / 152, (h - infoH - gap - fr - 8) / 112)
  const land = sL > sP * 1.04
  const mapW = land ? aw - fr : Math.floor(112 * sP)
  const mapH = land ? h - infoH - gap - fr - 8 : h - fr - 8
  const asideW = land ? Math.floor((aw - gap * (panels.length - 1)) / panels.length) : aw - Math.floor(112 * sP) - fr - gap
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px 8px`, display: 'flex', flexDirection: land ? 'column' : 'row', gap, alignItems: land ? 'center' : 'stretch', justifyContent: 'flex-start' }}>
      {w > 0 && (
        <>
          <div className="ao-rise" style={{ ...lacquerStyle, flex: 'none', alignSelf: land ? 'center' : 'flex-start', padding: 7, borderRadius: 16, position: 'relative', lineHeight: 0 }}>
            <Brassline inset={2.5} radius={14} />
            <Stud style={{ left: 2, top: 2, transform: 'scale(.6)' }} /><Stud style={{ right: 2, top: 2, transform: 'scale(.6)' }} /><Stud style={{ left: 2, bottom: 2, transform: 'scale(.6)' }} /><Stud style={{ right: 2, bottom: 2, transform: 'scale(.6)' }} />
            <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', boxShadow: 'inset 0 0 0 1.5px rgba(232,190,100,.6)' }}>
              <Circuit state={state} w={mapW} h={mapH} land={land} meId={me} activeId={activeId} nextCorner={nextCorner} />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(130deg, rgba(255,200,140,.16), transparent 42%, rgba(30,20,90,.28))', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}><Leaves w={Math.max(60, mapW)} h={Math.max(60, mapH)} count={4} seed={5} /></div>
              <i className="ao-mist" style={{ bottom: 6, height: 22, background: 'radial-gradient(ellipse at 50% 50%, rgba(246,196,214,.4), rgba(246,196,214,0) 70%)', ['--d' as string]: '14s' }} />
            </div>
            <Lantern size={22} cord={7} delay={0} style={{ left: 18, top: -6, zIndex: 3 }} />
            <Lantern size={22} cord={7} delay={-1.4} hue="#F2A33A" style={{ right: 18, top: -6, zIndex: 3 }} />
          </div>
          <div style={{ flex: land ? '0 1 auto' : 1, maxHeight: land ? infoH : undefined, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: land ? 'row' : 'column', gap, width: land ? '100%' : undefined, alignItems: 'stretch' }}>
            {panels.map((p, i) => <div key={i} className="ao-rise" style={{ ['--i' as string]: i + 1, flex: i === panels.length - 1 ? 1 : 'none', minHeight: 0, minWidth: 0, width: land ? asideW : undefined, display: 'flex', flexDirection: 'column' }}>{p(asideW)}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

/** The tray along the bottom: floating lacquer, so the road and the leaves still show round it. */
function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `0 ${Math.max(6, pad - 4)}px calc(${safeBottom} + 8px)`, flex: 'none' }}>
      <div style={{ ...lacquerStyle, position: 'relative', borderRadius: 22, padding: `12px ${pad}px 11px`, boxShadow: `0 4px 0 ${C.lacqDeep}, 0 16px 30px rgba(4,8,24,.65), inset 0 1.5px 0 rgba(255,190,150,.4), inset 0 -10px 18px rgba(0,0,0,.35), 0 0 0 1.5px rgba(232,190,100,.55)` }}>
        <Brassline inset={4} radius={18} />
        {children}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ pace notes, standings */

const panelTitle = { ...label, fontSize: 11, color: C.maple } as const

function Standings({ state, me }: { state: HeatState; me: string }) {
  const rows = standings(state)
  return (
    <div style={{ ...lacquerStyle, borderRadius: 13, padding: '7px 8px 6px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <Brassline inset={3} radius={10} color="rgba(232,190,100,.4)" />
      <div style={{ ...label, fontSize: 11, color: C.brassLit, marginBottom: 3, position: 'relative' }}>Standings</div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', position: 'relative' }}>
        {rows.map((r) => {
          const p = state.players[r.id], you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '1px 5px 1px 4px', borderRadius: 7, background: you ? 'linear-gradient(90deg, rgba(251,230,162,.34), rgba(251,230,162,.08))' : 'transparent', boxShadow: you ? 'inset 0 0 0 1px rgba(251,230,162,.6)' : 'none', minHeight: 20 }}>
              <span style={{ width: 12, fontFamily: FN, fontWeight: 800, fontSize: 15, color: r.place === 1 ? C.ginkgo : '#E0B49A' }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={17} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 12.5, color: C.cream, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span style={{ fontFamily: FL, fontSize: 12.5, fontWeight: 700, color: '#E0B49A', whiteSpace: 'nowrap' }}>L{r.lap} · {r.space}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PaceCard({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <div style={{ ...washiStyle, padding: '8px 9px', flex: '1 1 auto', position: 'relative', overflow: 'hidden' }}>
      <div style={{ ...panelTitle, display: 'flex', justifyContent: 'space-between', marginBottom: 4, whiteSpace: 'nowrap', fontSize: 10, letterSpacing: 1.1 }}><span>Pace notes</span><span>Lap {n.lap}/{n.laps}</span></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Plaque n={n.corner.limit} size={40} hot />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 13.5, lineHeight: 1.1, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.corner.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1.5px dashed rgba(150,100,50,.5)', fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: n.spin ? C.red : C.inkSoft }}>
        {n.spin ? 'Not enough Heat: you will spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? C.red : C.moss }}>{c.heat ? `−${c.heat} Heat` : 'free'}</b></div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ gear gate */

function GearGate({ p, gear, setGear, w, locked }: { p: HeatPlayer; gear: HeatGear; setGear: (g: HeatGear) => void; w: number; locked: boolean }) {
  const legal = legalGears(p)
  const cost = legal.find((l) => l.gear === gear)?.heat ?? 0
  const innerW = w - 12
  const kw = innerW / 4
  const kn = Math.min(40, kw - 3)
  return (
    <div style={{ width: w, flex: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ ...label, fontSize: 11, textAlign: 'center', color: C.brassLit, display: 'flex', justifyContent: 'center', gap: 6, alignItems: 'center' }}>
        <span>Gear</span>
        {cost > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#FF9A6A' }}>shift <Flame size={10} still />−{cost}</span>}
      </div>
      <div style={{ position: 'relative', height: kn + 10, borderRadius: 99, background: 'linear-gradient(#0E0407, #2A0C12)', boxShadow: 'inset 0 3px 7px rgba(0,0,0,.8), 0 1px 0 rgba(232,190,100,.5), 0 0 0 1px rgba(232,190,100,.25)', padding: 5 }}>
        <span className="ao-knob" style={{ position: 'absolute', top: 5, left: 6 + (gear - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, background: 'radial-gradient(circle at 35% 28%, #FFFBE0, #FFC866 55%, #D8902A)', boxShadow: '0 0 0 2px #FBE6A2, 0 0 16px 4px rgba(255,170,80,.85), 0 3px 3px rgba(0,0,0,.5)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g), on = g === gear
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
              style={{ position: 'absolute', top: 5, left: 6 + (g - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, border: 0, padding: 0, background: 'transparent', cursor: ok ? 'pointer' : 'default', fontFamily: FN, fontWeight: 800, fontSize: kn * 0.58, color: on ? '#3A1606' : ok ? C.brassLit : '#6D4A4A', textShadow: on ? '0 1px 0 rgba(255,255,255,.6)' : '0 -1px 0 rgba(0,0,0,.6)' }}>
              {g}
              {ok && ok.heat > 0 && !on && <span style={{ position: 'absolute', right: -1, top: -3, width: 12, height: 12, borderRadius: 12, background: C.maple2, boxShadow: '0 0 6px rgba(255,100,50,.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FL, fontSize: 9, lineHeight: 1, color: '#fff' }}>1</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ the hand */

function Hand({ hand, w, maxH, selected, setPick, dimHeat, still }: { hand: HeatCard[]; w: number; maxH: number; selected: number[]; setPick: (i: number) => void; dimHeat?: boolean; still?: boolean }) {
  const n = hand.length
  const overlap = 0.16
  const cw = Math.max(34, Math.min(76, Math.floor(w / (n - (n - 1) * overlap)), Math.floor(maxH / 1.42)))
  const mid = (n - 1) / 2
  const key = hand.join('')
  return (
    <div key={key} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: Math.round(cw * 1.42) + 10, marginTop: -12 }}>
      {hand.map((c, i) => {
        const pos = selected.indexOf(i)
        return (
          <div key={i} style={{ marginLeft: i === 0 ? 0 : -cw * overlap, zIndex: pos >= 0 ? 6 : i }}>
            <HeatCardFace kind={c} w={cw} delay={i} still={still} rot={(i - mid) * 2.3} lift={Math.abs(i - mid) ** 2 * 0.9} selected={pos >= 0} order={pos + 1} dim={dimHeat && c === 'H'} onClick={() => setPick(i)} />
          </div>
        )
      })}
    </div>
  )
}

const Tray = ({ children }: { children: ReactNode }) => (
  <div style={{ position: 'relative', background: 'linear-gradient(180deg, #14060A, #2E0F15)', borderRadius: 14, padding: '2px 6px 0', marginTop: 34, boxShadow: 'inset 0 5px 10px rgba(0,0,0,.75), 0 1px 0 rgba(232,190,100,.45)' }}>{children}</div>
)

/* ------------------------------------------------------------------ LOBBY */

function Lobby({ state, me }: HeatDesignProps) {
  const [st, setSt] = useState(state)
  const upd = (n: HeatState | null) => { if (n) setSt(n) }
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const small = h < 720
  const pad = w < 400 ? 12 : 16
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) upd(setBotLevel(st, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  const rowRef = useRef<HTMLDivElement>(null)
  const row = useSize(rowRef)
  const cardW = Math.floor((w - pad * 2 - 8) / 2)
  const mapH = Math.max(40, row.h - (small ? 50 : 54))
  const mapW = Math.min(Math.floor(mapH * 0.74), cardW - 16)
  const tileH = small ? 46 : 56
  const zone = Math.round(Math.max(150, Math.min(200, h * 0.2)))
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      <Root hzPx={zone - 6} dim={0.5}>
        {() => (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 8 : 14}px) ${pad}px calc(${safeBottom} + 12px)`, gap: small ? 8 : 11 }}>
            {/* title in the sky, and the room code on a wooden plaque hung from a lantern */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flex: 'none', height: zone - (small ? 8 : 14) - 8, position: 'relative' }}>
              <div className="ao-rise">
                <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 52 : 70, lineHeight: 0.9, letterSpacing: 5, color: '#FFE9B8', textShadow: '0 2px 0 #E8782A, 0 5px 0 #8A2A1A, 0 10px 20px rgba(40,6,40,.7), 0 0 30px rgba(255,170,100,.8)' }}>HEAT</div>
                <div style={{ fontFamily: FL, fontWeight: 700, fontSize: small ? 13 : 16, letterSpacing: 3.4, textTransform: 'uppercase', color: '#FFD8C0', marginTop: 5, textShadow: '0 2px 4px rgba(40,6,40,.85)' }}>Pedal to the Metal</div>
              </div>
              <div className="ao-rise" style={{ ['--i' as string]: 1, ...lacquerStyle, position: 'relative', textAlign: 'center', padding: small ? '6px 14px 6px' : '8px 16px 8px', borderRadius: 10, marginTop: small ? 10 : 16 }}>
                <Brassline inset={2.5} radius={8} />
                <Lantern size={18} cord={10} style={{ left: 4, top: small ? -26 : -30 }} />
                <div style={{ position: 'relative', ...label, fontSize: 10, color: '#F3A890' }}>Room code</div>
                <div style={{ position: 'relative', fontFamily: FD, fontWeight: 800, fontSize: small ? 26 : 32, letterSpacing: 5, lineHeight: 1.05, color: C.brassLit }}>{st.roomCode}</div>
                <div style={{ position: 'relative', fontFamily: FL, fontSize: 11, fontWeight: 700, color: '#8FE0BE' }}>tap to share</div>
              </div>
            </div>

            {/* the grid: six bays */}
            <div className="ao-rise" style={{ ['--i' as string]: 2, ...lacquerStyle, position: 'relative', flex: 'none', borderRadius: 18, padding: small ? '8px 10px 10px' : '10px 12px 13px' }}>
              <Brassline inset={4} radius={14} />
              <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 5 : 8 }}>
                <span style={{ ...label, fontSize: 14, color: C.brassLit }}>The grid</span>
                <span style={{ fontFamily: FL, fontWeight: 700, fontSize: 13, letterSpacing: 1, color: '#E8B9A0' }}>{ids.length} of 6 cars</span>
              </div>
              <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 8, rowGap: small ? 5 : 8 }}>
                {slots.map((id, i) => {
                  const p = id ? st.players[id] : null
                  const stag = i % 2 === 1 ? (small ? 8 : 14) : 0
                  if (!p) return (
                    <button key={i} onClick={() => upd(addBot(st, 'medium'))} className="ao-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, borderRadius: 11, border: '2px dashed rgba(232,190,100,.6)', background: 'rgba(232,190,100,.07)', color: '#F4D8A2', fontFamily: FD, fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                      <span style={{ fontSize: 22, lineHeight: 1 }}>+</span> Add a bot
                    </button>
                  )
                  const you = p.id === me
                  const lv = p.bot === 'hard' ? 3 : p.bot === 'medium' ? 2 : 1
                  return (
                    <div key={i} className="ao-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, position: 'relative' }}>
                      <div style={{ ...washiStyle, height: '100%', borderRadius: 11, padding: '0 8px 0 6px', display: 'flex', alignItems: 'center', gap: 7, position: 'relative', boxShadow: you ? `0 0 0 2.5px ${C.brassLit}, 0 0 16px rgba(255,190,90,.65), 0 3px 0 #8A5E10` : '0 3px 0 rgba(90,50,20,.55), 0 6px 10px rgba(6,10,30,.35)' }}>
                        <span style={{ position: 'absolute', top: 2, right: 8, fontFamily: FL, fontWeight: 800, fontSize: 11, color: C.inkSoft }}>P{i + 1}</span>
                        <span style={{ width: 5, alignSelf: 'stretch', margin: '6px 0', borderRadius: 3, background: colorOf(p.seatIndex) }} />
                        <CarIcon color={colorOf(p.seatIndex)} size={small ? 30 : 36} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontFamily: FL, fontWeight: 800, fontSize: 19, lineHeight: 1.05, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                          {p.bot ? (
                            <button onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontFamily: FL, fontWeight: 800, fontSize: 12.5, letterSpacing: 1, color: C.inkSoft, textTransform: 'uppercase' }}>
                              Bot {[1, 2, 3].map((k) => <i key={k} style={{ width: 7, height: 9, borderRadius: 2, transform: 'skewX(-14deg)', background: k <= lv ? (lv === 3 ? C.maple : lv === 2 ? C.orange : C.moss) : 'rgba(90,50,20,.22)' }} />)}
                              <span style={{ color: lv === 3 ? C.maple : C.inkSoft }}>{p.bot}</span>
                            </button>
                          ) : <div style={{ fontFamily: FL, fontWeight: 800, fontSize: 12.5, letterSpacing: 1, textTransform: 'uppercase', color: C.inkSoft }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>}
                        </div>
                        {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, width: 20, height: 20, borderRadius: 20, background: 'rgba(90,50,20,.16)', color: C.inkSoft, fontWeight: 800, fontSize: 12, lineHeight: '20px', padding: 0, cursor: 'pointer' }}>×</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* the two passes */}
            <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'stretch' }}>
              {row.h > 0 && (['usa', 'gb'] as const).map((id, k) => {
                const t = HEAT_TRACKS[id], on = st.settings.track === id
                return (
                  <button key={id} onClick={() => upd(setTrack(st, id))} className={`ao-rise${on ? ' ao-lamp' : ''}`} style={{ ['--i' as string]: k + 9, ...washiStyle, flex: 1, minWidth: 0, padding: '6px 6px 5px', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative', border: 0, transform: on ? 'translateY(-3px)' : 'none', filter: on ? 'none' : 'saturate(.75) brightness(.9)', transition: 'transform .25s, filter .25s' }}>
                    <div style={{ borderRadius: 10, overflow: 'hidden', lineHeight: 0, boxShadow: '0 0 0 1.5px rgba(60,30,10,.6)' }}><Circuit state={st} w={mapW} h={mapH} trackId={id} showCars={false} minimal /></div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 15, lineHeight: 1, textTransform: 'uppercase', color: C.ink }}>{t.name}</div>
                      <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 13, letterSpacing: 0.8, color: C.inkSoft }}>{t.laps} laps · {t.corners.length} corners</div>
                    </div>
                    {on && <span style={{ position: 'absolute', top: 8, right: 8, background: C.maple, color: C.cream, borderRadius: 99, fontFamily: FL, fontWeight: 800, fontSize: 11, padding: '1px 8px', letterSpacing: 1 }}>CHOSEN</span>}
                  </button>
                )
              })}
            </div>

            <div className="ao-rise" style={{ ['--i' as string]: 11, flex: 'none' }}>
              <BrassButton big disabled={ids.length < 2} style={{ width: '100%' }}><Flame size={22} /> Lights out: start</BrassButton>
            </div>
          </div>
        )}
      </Root>
    </div>
  )
}

/* ------------------------------------------------------------------ PLAN */

function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const [gear, setGearS] = useState<HeatGear>(p.gear)
  const [sel, setSel] = useState<number[]>(() => bestSet(p.hand, p.gear))
  const [locked, setLocked] = useState(false)
  const cluttered = isCluttered(p.hand, gear)
  const chosenIdx = useMemo(() => {
    if (!cluttered) return sel.slice(0, gear)
    const play = p.hand.map((c, i) => (isPlayable(c) ? i : -1)).filter((i) => i >= 0)
    const need = Math.min(gear - play.length, p.hand.length - play.length)
    const hs = p.hand.map((c, i) => (c === 'H' ? i : -1)).filter((i) => i >= 0).slice(0, need)
    return [...play, ...hs]
  }, [cluttered, sel, gear, p.hand])
  const chosen = chosenIdx.map((i) => p.hand[i])
  const ok = planAllowed(p, gear, chosen)
  const prev = speedPreview(p, chosen)
  const shiftHeat = shiftCost(p, gear) ?? 0
  const mid = prev.stuck ? 0 : Math.round((prev.min + prev.max) / 2)
  const notes = paceNotes(state, me, mid, shiftHeat)
  const setGear = (g: HeatGear) => { if (locked) return; setGearS(g); setSel(bestSet(p.hand, g)) }
  const tap = (i: number) => {
    if (locked || cluttered || p.hand[i] === 'H') return
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length >= gear ? [...s.slice(1), i] : [...s, i]))
  }
  const others = state.seatOrder.filter((id) => id !== me).map((id) => state.players[id])
  const lockedCount = others.filter((o) => o.plan).length
  const heatLeft = Math.max(0, p.engine - shiftHeat)
  const speedTxt = prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`
  return (
    <Root hzPx={92} dim={0.4}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(64, Math.min(96, Math.round(w * 0.205)))
        const gateW = w - pad * 2 - D * 2 - 14 - 8
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={
                <div style={chip}>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', opacity: o.plan ? 1 : 0.4, display: 'flex' }}><CarIcon color={colorOf(o.seatIndex)} size={19} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: '#6AF0B4', boxShadow: '0 0 6px #6AF0B4' }} />}</span>)}
                  <span style={{ fontFamily: FL, fontWeight: 800, fontSize: 13, letterSpacing: 0.8, marginLeft: 2, color: C.brassLit }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1} LOCKED</span>
                </div>
              } />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index}
              panels={[() => <PaceCard state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, () => <Standings state={state} me={me} />]} />
            <Cockpit pad={pad}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
                <Dial value={mid} max={20} size={D} label="SPEED" display={speedTxt} sub={prev.stress > 0 ? 's' : undefined} range={prev.stress > 0 ? [prev.min, prev.max] : undefined} />
                <GearGate p={p} gear={gear} setGear={setGear} w={gateW} locked={locked} />
                <Dial value={heatLeft} max={6} size={D} label="HEAT" display={`${heatLeft}`} redTo={1} glow />
              </div>
              <Tray><Hand hand={p.hand} w={w - pad * 2 - 30 - 8} maxH={h < 700 ? 78 : 106} selected={chosenIdx} setPick={tap} dimHeat={!cluttered} /></Tray>
              <div style={{ minHeight: 16, position: 'relative', fontFamily: FL, fontWeight: 700, fontSize: 14, letterSpacing: 0.6, textAlign: 'center', color: '#F6CFA0', margin: '5px 0 6px' }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <BrassButton big tone={locked ? 'slate' : 'sun'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={19} /> Lock in · speed {speedTxt}</>}
              </BrassButton>
            </Cockpit>
          </>
        )
      }}
    </Root>
  )
}

/* ------------------------------------------------------------------ RESOLVE */

const logLine = (state: HeatState, e: HeatLogEntry): string => {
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

function NowMoving({ state, pid, pw, speedBonus }: { state: HeatState; pid: string; pw: number; speedBonus: number }) {
  const p = state.players[pid]
  const t = trackOf(state)
  const turn = state.turn
  if (!p) return null
  const crossed = turn ? cornersCrossed(t, turn.from, p.dist) : []
  const n = Math.max(1, p.played.length)
  const cw = Math.max(20, Math.min(44, Math.floor((pw - 22 - 3 * (n - 1)) / n)))
  const speed = (turn?.speed ?? 0) + speedBonus
  const next = paceNotes(state, pid, 0, 0)
  return (
    <div style={{ ...washiStyle, padding: '8px 9px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5, position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CarIcon color={colorOf(p.seatIndex)} size={28} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: FL, fontWeight: 800, fontSize: 19, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          <div style={{ ...label, fontSize: 10, color: C.maple }}>Gear {p.gear} · moving</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.85 }}>
          <div style={{ fontFamily: FN, fontWeight: 800, fontSize: 36, color: C.maple, textShadow: '0 2px 0 rgba(255,255,255,.5)' }}>{speed}</div>
          <div style={{ ...label, fontSize: 9, letterSpacing: 1.4, color: C.inkSoft }}>Speed</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '6px 0 4px', background: 'linear-gradient(#14060A, #2E0F15)', borderRadius: 10, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.7)' }}>
        {p.played.map((c, i) => <div key={`${pid}${i}`} className="ao-flip" style={{ ['--i' as string]: i }}><HeatCardFace kind={c} w={cw} still /></div>)}
      </div>
      {turn && <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 14, letterSpacing: 0.5, color: C.inkSoft, display: 'flex', justifyContent: 'space-between' }}><span>Space {turn.from} → {p.dist}</span><span style={{ color: C.maple }}>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: '1.5px dashed rgba(150,100,50,.5)', paddingTop: 4, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: C.inkSoft, minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: C.ink }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}><span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Plaque n={c.corner.limit} size={18} />{short(c.corner.name, 9)}</span><b style={{ color: heat ? C.red : C.moss, display: 'flex', alignItems: 'center', gap: 2 }}>{heat ? <><Flame size={10} still />−{heat}</> : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div className="ao-stamp" style={{ ...label, display: 'inline-block', marginTop: 3, fontSize: 13, color: C.red, border: `2px solid ${C.red}`, borderRadius: 5, padding: '0 6px' }}>Spun out</div>}
      </div>
    </div>
  )
}

function Ledger({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <div style={{ ...lacquerStyle, borderRadius: 13, padding: '7px 9px', flex: 'none', maxHeight: 118, overflow: 'hidden', position: 'relative' }}>
      <Brassline inset={3} radius={10} color="rgba(232,190,100,.4)" />
      <div style={{ ...label, fontSize: 11, color: C.brassLit, marginBottom: 2, position: 'relative' }}>This round</div>
      {rows.length === 0 && <div style={{ fontSize: 11.5, color: '#E8B9A0', position: 'relative' }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.4, fontWeight: 700, color: C.cream, position: 'relative' }}>
            <CarIcon color={colorOf(p?.seatIndex ?? 0)} size={11} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b>{short(p?.name ?? '', 7)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </div>
  )
}

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} className="ao-btn" style={{ border: 0, borderRadius: 12, display: 'flex', alignItems: 'center', gap: 2, padding: '4px 4px', textAlign: 'left', minWidth: 0, overflow: 'hidden', minHeight: 44, cursor: disabled ? 'default' : 'pointer', fontFamily: FU, position: 'relative',
    background: disabled ? 'linear-gradient(#4A3036, #35202A)' : on ? 'linear-gradient(#FFF3C0, #FFC866)' : `linear-gradient(${C.brassLit}, ${C.brass} 60%, ${C.brassDeep})`, color: disabled ? '#9A8078' : '#2D1A05',
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.45)' : `0 3px 0 ${on ? '#9A4E0E' : C.brassDeep}, 0 7px 10px rgba(6,10,30,.45), inset 0 1.5px 0 rgba(255,255,255,.8)` }}>
    <span style={{ width: 20, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: FL, fontWeight: 800, fontSize: 15, lineHeight: 1.05, textTransform: 'uppercase', letterSpacing: 0.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, opacity: 0.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
    </span>
  </button>
)

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const whoOther = hashParam('who') === 'other'
  const mine = !whoOther && (turn?.pid === me || !!stepQ)
  const p = state.players[me]
  const moverId = mine ? me : turn?.pid && turn.pid !== me ? turn.pid : state.order.find((id) => id !== me) ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [cool, setCool] = useState(0)
  const [discard, setDiscard] = useState<number[]>([])
  const cd = turn ? turn.coolLeft : 0
  const bonus = (boosted && !turn?.boosted ? 2 : 0) + (adr ? 1 : 0)
  return (
    <Root hzPx={92} dim={0.4}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(56, Math.min(78, Math.round(w * 0.165)))
        const mover = state.players[moverId]
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub={step === 'discard' ? 'Draw up' : step === 'slipstream' ? 'Slipstream' : 'The cars move'}
              right={
                <div style={{ ...chip, gap: 4, padding: '4px 8px' }}>
                  {state.order.map((id, i) => {
                    const o = state.players[id], on = id === moverId
                    return (
                      <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 5px', borderRadius: 99, background: on ? C.brassLit : 'transparent', opacity: i < state.turnIdx ? 0.5 : 1, color: on ? C.lacq : C.cream, boxShadow: on ? '0 0 10px rgba(255,190,90,.85)' : 'none' }}>
                        <CarIcon color={colorOf(o.seatIndex)} size={16} />
                        <span style={{ fontFamily: FL, fontWeight: 800, fontSize: 12.5 }}>{i + 1}</span>
                      </span>
                    )
                  })}
                </div>
              } />
            <MapZone infoH={250} state={state} me={me} pad={pad} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index}
              panels={[(pw) => <NowMoving state={state} pid={moverId} pw={pw} speedBonus={mine && step === 'react' ? bonus : 0} />, () => <Ledger state={state} />]} />
            <Cockpit pad={pad}>
              {mine && step === 'react' && turn && (
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Dial value={turn.speed + bonus} max={20} size={D} label="SPEED" display={`${turn.speed + bonus}`} />
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Chevrons size={20} />} title="Boost" sub={turn.boosted ? 'used' : boosted ? 'on · −1 Heat' : 'costs 1 Heat'} />
                    <ReactBtn on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<Pulse size={20} />} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                    <ReactBtn on={cool > 0} disabled={cd < 1} onClick={() => setCool((c) => (c >= cd ? 0 : c + 1))} icon={<Snow size={19} color={cd < 1 ? '#8A7068' : '#1E5C8C'} />} title="Cool down" sub={cd > 0 ? `${cool} of ${cd} Heat` : `none in ${p.gear}th`} />
                    <BrassButton tone="jade" style={{ minHeight: 44, fontSize: 18 }}>Go <Chevrons size={19} color="#06291F" /></BrassButton>
                  </div>
                  <Dial value={Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))} max={6} size={D} label="HEAT" display={`${Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))}`} redTo={1} glow />
                </div>
              )}
              {mine && step === 'slipstream' && (
                <div style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <div style={{ position: 'relative', width: 64, height: 64, flex: 'none', borderRadius: 14, background: 'linear-gradient(#14060A,#2E0F15)', boxShadow: 'inset 0 3px 7px rgba(0,0,0,.7), 0 0 0 1px rgba(232,190,100,.45)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {[0, 1, 2].map((k) => <span key={k} style={{ position: 'absolute', top: 6 + k * 3, left: 8 + k * 14, width: 18 - k * 3, height: 2.5, borderRadius: 3, background: `rgba(255,225,170,${0.8 - k * 0.2})` }} />)}
                      <svg width="28" height="46" viewBox="-3.4 -6.4 6.8 12.8" style={{ position: 'relative', overflow: 'visible' }}><g className="ao-flash"><path d="M-3 -6.2 L0 -9 L3 -6.2" fill="none" stroke="#FFE9A8" strokeWidth=".7" /></g><g transform="translate(0 1)"><circle className="ao-puff" cx="0" cy="6" r="1.8" fill="#EAD9F0" /><circle className="ao-puff" cx="0.8" cy="6" r="1.8" fill="#EAD9F0" style={{ ['--dl' as string]: '-.5s' }} /></g><g transform="translate(0 1)"><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g></svg>
                    </div>
                    <div>
                      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 20, lineHeight: 1, textTransform: 'uppercase', color: C.brassLit }}>Slipstream?</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 3, color: '#F6D8B8', lineHeight: 1.3 }}>You are tucked in the wake of another car: 2 more spaces for free, with no extra speed.</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <BrassButton tone="jade" big style={{ flex: 1, fontSize: 14.5, padding: '0 8px', letterSpacing: 0.6, whiteSpace: 'nowrap' }}>Yes, draft +2</BrassButton>
                    <BrassButton tone="slate" big style={{ flex: 1, fontSize: 14.5, padding: '0 8px', letterSpacing: 0.6, whiteSpace: 'nowrap' }}>No, stay</BrassButton>
                  </div>
                </div>
              )}
              {mine && step === 'discard' && (
                <div style={{ position: 'relative' }}>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 15, textTransform: 'uppercase', letterSpacing: 0.8, color: C.brassLit, marginBottom: 6 }}>Discard any cards, then draw to 7</div>
                  <Tray><Hand hand={p.hand} w={w - pad * 2 - 30 - 8} maxH={h < 700 ? 78 : 106} selected={discard} setPick={(i) => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} /></Tray>
                  <div style={{ height: 8 }} />
                  <BrassButton big style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</BrassButton>
                </div>
              )}
              {!mine && (
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Dial value={p.engine} max={6} size={D} label="HEAT" display={`${p.engine}`} redTo={1} glow />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, textTransform: 'uppercase', color: C.brassLit }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#F6D8B8', marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
                  </div>
                </div>
              )}
            </Cockpit>
          </>
        )
      }}
    </Root>
  )
}

const design = { Lobby, Plan, Resolve } satisfies HeatDesign
export default design
