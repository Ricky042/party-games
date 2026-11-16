// Heat design M, "Neon Rain City": a painted night street-circuit through a rain-slick neon city. Layered skylines with
// glowing windows and flickering signs drift behind every screen, the wet street mirrors them, rain streaks and ripples,
// steam from vents, a blimp and a train pass by. Cards and panels are tinted glass and brushed alloy with neon edge-light;
// dials are LED arcs. Craft pieces live in ./m/ (kit, Circuit, neon.css).
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatPlayer, HeatState } from '../../types/heat'
import { addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { Bolt, Brackets, C, CarIcon, CarShape, Chevrons, Dial, FD, FU, Flame, HeatCardFace, LimitSign, NeonButton, Pulse, Scene, Snow, alloyStyle, colorOf, glassStyle, glowText, safeBottom, safeTop, useSize, wellStyle } from './m/kit'
import { Circuit } from './m/Circuit'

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

function Root({ horizon, hzPx, dim, children }: { horizon?: number; hzPx?: number; dim?: number; children: (s: { w: number; h: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} className="dm dm-noscroll" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: C.white, background: C.night }}>
      <Scene horizon={hzPx !== undefined && s.h > 0 ? hzPx / s.h : horizon ?? 0.25} dim={dim} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}

const label = { fontFamily: FD, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase' } as const

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <div className="dm-rise" style={{ ...alloyStyle, position: 'relative', padding: '4px 14px 5px 18px', borderRadius: 10 }}>
        <Bolt style={{ left: 5, top: 5, transform: 'scale(.7)' }} /><Bolt style={{ left: 5, bottom: 5, transform: 'scale(.7)' }} />
        <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 19, lineHeight: 1, letterSpacing: 1.4, textTransform: 'uppercase', color: C.night }}>{title}</div>
        <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 11, letterSpacing: 2.2, textTransform: 'uppercase', color: '#B01870' }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

const chip = { ...glassStyle, borderRadius: 99, padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 6 } as const

/** The circuit in a glass frame, with two side panels (portrait map) or a row beneath (landscape): whichever is bigger. */
function MapZone({ state, me, activeId, nextCorner, pad, panels, infoH = 150 }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ((pw: number) => ReactNode)[]; infoH?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8
  const aw = w - pad * 2
  const fr = 10
  const sP = Math.min(((aw * 0.54) - fr) / 112, (h - fr - 8) / 152)
  const sL = Math.min((aw - fr) / 152, (h - infoH - gap - fr - 8) / 112)
  const land = sL > sP * 1.04
  const mapW = land ? aw - fr : Math.floor(112 * sP)
  const mapH = land ? h - infoH - gap - fr - 8 : h - fr - 8
  const asideW = land ? Math.floor((aw - gap * (panels.length - 1)) / panels.length) : aw - Math.floor(112 * sP) - fr - gap
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px 8px`, display: 'flex', flexDirection: land ? 'column' : 'row', gap, alignItems: land ? 'center' : 'stretch', justifyContent: land ? 'flex-end' : 'flex-start' }}>
      {w > 0 && (
        <>
          <div className="dm-rise" style={{ ...glassStyle, backdropFilter: 'blur(2px) saturate(1.6)', WebkitBackdropFilter: 'blur(2px) saturate(1.6)', background: 'linear-gradient(158deg, rgba(74,42,148,.22), rgba(14,8,42,.3))', flex: 'none', alignSelf: land ? 'center' : 'flex-start', padding: 5, borderRadius: 18, position: 'relative', lineHeight: 0 }}>
            <div style={{ position: 'relative', borderRadius: 13, overflow: 'hidden', boxShadow: 'inset 0 0 0 1px rgba(154,244,250,.4)' }}>
              <Circuit state={state} w={mapW} h={mapH} land={land} meId={me} activeId={activeId} nextCorner={nextCorner} />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(125deg, rgba(255,255,255,.1), transparent 34%, rgba(255,46,147,.1))', pointerEvents: 'none' }} />
            </div>
            <Brackets inset={2} size={13} />
          </div>
          <div style={{ flex: land ? '0 1 auto' : 1, maxHeight: land ? infoH : undefined, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: land ? 'row' : 'column', gap, width: land ? '100%' : undefined, alignItems: 'stretch' }}>
            {panels.map((p, i) => <div key={i} className="dm-rise" style={{ ['--i' as string]: i + 1, flex: i === panels.length - 1 ? 1 : 'none', minHeight: 0, minWidth: 0, width: land ? asideW : undefined, display: 'flex', flexDirection: 'column' }}>{p(asideW)}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

/** The bottom sheet: dense glass with a glowing lit edge along its top. */
function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ ...glassStyle, flex: 'none', position: 'relative', borderRadius: '24px 24px 0 0', padding: `13px ${pad}px calc(${safeBottom} + 10px)`, background: 'linear-gradient(180deg, rgba(50,24,110,.62), rgba(10,4,34,.86) 40%)', boxShadow: `0 -1.5px 0 ${C.cyan}, 0 -10px 30px rgba(25,227,240,.28), 0 -26px 50px rgba(255,46,147,.2), inset 0 1px 0 rgba(255,255,255,.3)` }}>
      <div style={{ position: 'absolute', left: '30%', right: '30%', top: 4, height: 3, borderRadius: 3, background: 'rgba(255,255,255,.28)' }} />
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ pace notes, standings */

const panelTitle = { ...label, fontSize: 11, color: C.cyanSoft } as const

function Standings({ state, me }: { state: HeatState; me: string }) {
  const rows = standings(state)
  return (
    <div style={{ ...glassStyle, borderRadius: 13, padding: '7px 8px 6px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <div style={{ ...label, fontSize: 11, color: C.magSoft, marginBottom: 3, textShadow: glowText(C.mag, 0.3) }}>Standings</div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
        {rows.map((r) => {
          const p = state.players[r.id], you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '1px 5px 1px 4px', borderRadius: 7, background: you ? 'linear-gradient(90deg, rgba(25,227,240,.3), rgba(25,227,240,.04))' : 'transparent', boxShadow: you ? 'inset 0 0 0 1px rgba(25,227,240,.6), 0 0 10px rgba(25,227,240,.25)' : 'none', minHeight: 20 }}>
              <span style={{ width: 12, fontFamily: FD, fontWeight: 700, fontSize: 15, color: r.place === 1 ? C.amber : C.mute, textShadow: r.place === 1 ? glowText(C.amber, 0.3) : 'none' }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={17} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 12.5, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span style={{ fontFamily: FD, fontSize: 11.5, fontWeight: 600, color: C.mute, whiteSpace: 'nowrap' }}>L{r.lap} · {r.space}</span>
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
    <div style={{ ...glassStyle, padding: '8px 9px', flex: '1 1 auto', position: 'relative', overflow: 'hidden', borderRadius: 14 }}>
      <Brackets inset={2} size={9} />
      <div style={{ ...panelTitle, display: 'flex', justifyContent: 'space-between', marginBottom: 4, whiteSpace: 'nowrap', letterSpacing: 1.2, gap: 4 }}><span>Pace notes</span><span style={{ color: C.mute }}>Lap {n.lap}/{n.laps}</span></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <LimitSign n={n.corner.limit} size={40} hot />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 16, lineHeight: 1.05, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.corner.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: C.mute }}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1px dashed rgba(154,244,250,.35)', fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: n.spin ? C.red : '#D8D0FF' }}>
        {n.spin ? 'Not enough Heat: you will spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? C.red : C.green }}>{c.heat ? `−${c.heat} Heat` : 'free'}</b></div>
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
      <div style={{ ...label, fontSize: 11, textAlign: 'center', color: C.cyanSoft, display: 'flex', justifyContent: 'center', gap: 6, alignItems: 'center' }}>
        <span>Gear</span>
        {cost > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: C.magSoft }}>shift <Flame size={10} still />−{cost}</span>}
      </div>
      <div style={{ ...wellStyle, position: 'relative', height: kn + 10, borderRadius: 99, padding: 5 }}>
        {/* the detent rail */}
        <i style={{ position: 'absolute', left: 16, right: 16, top: '50%', height: 2, marginTop: -1, background: 'linear-gradient(90deg, rgba(25,227,240,.1), rgba(255,46,147,.4))', borderRadius: 2 }} />
        <span className="dm-knob" style={{ position: 'absolute', top: 5, left: 6 + (gear - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, background: `radial-gradient(circle at 35% 28%, #FFD0EA, ${C.mag} 55%, #A5106A)`, boxShadow: `0 0 0 2px #FFB8DE, 0 0 18px 4px ${C.mag}cc, 0 3px 3px rgba(0,0,0,.5)` }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g), on = g === gear
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
              style={{ position: 'absolute', top: 5, left: 6 + (g - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, border: 0, padding: 0, background: 'transparent', cursor: ok ? 'pointer' : 'default', fontFamily: FD, fontWeight: 700, fontSize: kn * 0.58, color: on ? '#fff' : ok ? C.cyanSoft : '#5A5488', textShadow: on ? '0 0 6px #fff' : ok ? glowText(C.cyan, 0.2) : 'none' }}>
              {g}
              {ok && ok.heat > 0 && !on && <span style={{ position: 'absolute', right: -1, top: -3, width: 12, height: 12, borderRadius: 12, background: C.amber, boxShadow: `0 0 7px ${C.amber}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, lineHeight: 1, color: '#1A0B2E', fontWeight: 800 }}>1</span>}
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
    <div key={key} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: Math.round(cw * 1.42) + 10, marginTop: -12, paddingTop: 0 }}>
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
  <div style={{ ...wellStyle, borderRadius: 14, padding: '2px 6px 0', marginTop: 26 }}>{children}</div>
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
  const mapH = Math.max(40, row.h - (small ? 54 : 64))
  const mapW = Math.min(Math.floor(mapH * 0.74), cardW - 16)
  const tileH = small ? 46 : 56
  const zone = Math.round(Math.max(140, Math.min(196, h * 0.2)))
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      <Root hzPx={zone + 6} dim={0.5}>
        {() => (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 8 : 14}px) ${pad}px calc(${safeBottom} + 12px)`, gap: small ? 8 : 11 }}>
            {/* the neon sign over the skyline, and the room plate */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flex: 'none', height: zone - (small ? 8 : 14) - 4 }}>
              <div className="dm-rise">
                <div style={{ fontFamily: FD, fontWeight: 700, fontSize: small ? 56 : 76, lineHeight: 0.86, letterSpacing: 5, color: '#FFE8F4', textShadow: `0 0 4px #fff, 0 0 10px ${C.mag}, 0 0 24px ${C.mag}, 0 0 46px ${C.mag}99, 0 0 80px ${C.mag}55`, display: 'flex' }}>
                  {'HEAT'.split('').map((ch, i) => <span key={i} className={i === 1 ? 'dm-flick' : undefined} style={{ ['--dl' as string]: '-1.3s' }}>{ch}</span>)}
                </div>
                <div style={{ fontFamily: FD, fontWeight: 600, fontSize: small ? 12 : 15, letterSpacing: 4, textTransform: 'uppercase', color: '#D8FDFF', marginTop: 6, textShadow: `0 0 4px ${C.cyan}, 0 0 14px ${C.cyan}` }}>Pedal to the Metal</div>
              </div>
              <div className="dm-rise" style={{ ['--i' as string]: 1, ...alloyStyle, position: 'relative', textAlign: 'center', padding: small ? '6px 14px 6px' : '8px 16px 8px', borderRadius: 10 }}>
                <Bolt style={{ left: 4, top: 4, transform: 'scale(.65)' }} /><Bolt style={{ right: 4, top: 4, transform: 'scale(.65)' }} />
                <div style={{ ...label, fontSize: 10, color: '#B01870' }}>Room code</div>
                <div style={{ fontFamily: FD, fontWeight: 700, fontSize: small ? 27 : 33, letterSpacing: 5, lineHeight: 1, color: C.night }}>{st.roomCode}</div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#0A6A5A' }}>tap to share</div>
              </div>
            </div>

            {/* the grid: six bays */}
            <div className="dm-rise" style={{ ['--i' as string]: 2, ...glassStyle, position: 'relative', flex: 'none', borderRadius: 18, padding: small ? '8px 10px 10px' : '10px 12px 13px' }}>
              <Brackets inset={3} size={12} />
              <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 5 : 8 }}>
                <span style={{ ...label, fontSize: 15, color: C.magSoft, textShadow: glowText(C.mag, 0.4) }}>The grid</span>
                <span style={{ fontFamily: FD, fontWeight: 600, fontSize: 13, letterSpacing: 1, color: C.mute }}>{ids.length} of 6 cars</span>
              </div>
              <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 8, rowGap: small ? 5 : 8 }}>
                {slots.map((id, i) => {
                  const p = id ? st.players[id] : null
                  const stag = i % 2 === 1 ? (small ? 8 : 14) : 0
                  if (!p) return (
                    <button key={i} onClick={() => upd(addBot(st, 'medium'))} className="dm-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, borderRadius: 11, border: '1.5px dashed rgba(154,244,250,.5)', background: 'rgba(25,227,240,.06)', color: C.cyanSoft, fontFamily: FD, fontWeight: 700, fontSize: 15, letterSpacing: 1, textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer', textShadow: glowText(C.cyan, 0.2) }}>
                      <span style={{ fontSize: 22, lineHeight: 1 }}>+</span> Add a bot
                    </button>
                  )
                  const you = p.id === me
                  const lv = p.bot === 'hard' ? 3 : p.bot === 'medium' ? 2 : 1
                  const col = colorOf(p.seatIndex)
                  return (
                    <div key={i} className="dm-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, position: 'relative' }}>
                      <div className={you ? 'dm-edge' : undefined} style={{ height: '100%', borderRadius: 11, padding: '0 8px 0 7px', display: 'flex', alignItems: 'center', gap: 7, position: 'relative', background: `linear-gradient(100deg, ${col}33, rgba(14,8,42,.7) 60%)`, boxShadow: you ? undefined : `0 0 0 1px ${col}88, inset 0 1px 0 rgba(255,255,255,.18), 0 6px 12px rgba(4,0,20,.4)` }}>
                        <span style={{ position: 'absolute', top: 2, right: 8, fontFamily: FD, fontWeight: 700, fontSize: 10.5, color: C.mute }}>P{i + 1}</span>
                        <span style={{ width: 4, alignSelf: 'stretch', margin: '7px 0', borderRadius: 3, background: col, boxShadow: `0 0 8px ${col}` }} />
                        <CarIcon color={col} size={small ? 30 : 36} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 17, lineHeight: 1.05, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff' }}>{p.name}</div>
                          {p.bot ? (
                            <button onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontFamily: FD, fontWeight: 600, fontSize: 11.5, letterSpacing: 1, color: C.mute, textTransform: 'uppercase' }}>
                              Bot {[1, 2, 3].map((k) => <i key={k} style={{ width: 6, height: 9, borderRadius: 2, transform: 'skewX(-14deg)', background: k <= lv ? (lv === 3 ? C.mag : lv === 2 ? C.amber : C.cyan) : 'rgba(255,255,255,.14)', boxShadow: k <= lv ? `0 0 5px ${lv === 3 ? C.mag : lv === 2 ? C.amber : C.cyan}` : 'none' }} />)}
                              <span style={{ color: lv === 3 ? C.magSoft : C.mute }}>{p.bot}</span>
                            </button>
                          ) : <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 11.5, letterSpacing: 1, textTransform: 'uppercase', color: C.mute }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>}
                        </div>
                        {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, width: 20, height: 20, borderRadius: 20, background: 'rgba(255,255,255,.12)', color: C.white, fontWeight: 800, fontSize: 12, lineHeight: '20px', padding: 0, cursor: 'pointer' }}>×</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* the circuits */}
            <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'stretch' }}>
              {row.h > 0 && (['usa', 'gb'] as const).map((id, k) => {
                const t = HEAT_TRACKS[id], on = st.settings.track === id
                return (
                  <button key={id} onClick={() => upd(setTrack(st, id))} className={`dm-rise${on ? ' dm-edge' : ''}`} style={{ ['--i' as string]: k + 9, ...glassStyle, flex: 1, minWidth: 0, padding: '6px 6px 5px', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative', border: 0, transform: on ? 'translateY(-3px)' : 'none', filter: on ? 'none' : 'saturate(.7) brightness(.85)', transition: 'transform .25s, filter .25s', boxShadow: on ? undefined : glassStyle.boxShadow }}>
                    <div style={{ borderRadius: 10, overflow: 'hidden', lineHeight: 0, boxShadow: '0 0 0 1px rgba(154,244,250,.35)' }}><Circuit state={st} w={mapW} h={mapH} trackId={id} showCars={false} minimal /></div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 18, lineHeight: 1, textTransform: 'uppercase', color: '#fff', textShadow: on ? glowText(C.cyan, 0.3) : 'none' }}>{t.name}</div>
                      <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 12, letterSpacing: 0.8, color: C.mute }}>{t.laps} laps · {t.corners.length} corners</div>
                    </div>
                    {on && <span style={{ position: 'absolute', top: 8, right: 8, background: C.mag, color: '#fff', borderRadius: 99, fontFamily: FD, fontWeight: 700, fontSize: 10.5, padding: '1px 8px', letterSpacing: 1, boxShadow: `0 0 10px ${C.mag}` }}>CHOSEN</span>}
                  </button>
                )
              })}
            </div>

            <div className="dm-rise" style={{ ['--i' as string]: 11, flex: 'none' }}>
              <NeonButton big disabled={ids.length < 2} style={{ width: '100%', whiteSpace: 'nowrap', fontSize: w < 400 ? 17 : 20, letterSpacing: w < 400 ? 0.8 : 1.4 }}><Flame size={22} /> Lights out: start the race</NeonButton>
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
    <Root horizon={0.34} dim={0.28}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(66, Math.min(100, Math.round(w * 0.215)))
        const gateW = w - pad * 2 - D * 2 - 14
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={
                <div style={chip}>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', opacity: o.plan ? 1 : 0.4, display: 'flex' }}><CarIcon color={colorOf(o.seatIndex)} size={19} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: C.green, boxShadow: `0 0 6px ${C.green}` }} />}</span>)}
                  <span style={{ fontFamily: FD, fontWeight: 700, fontSize: 12.5, letterSpacing: 0.8, marginLeft: 2, color: C.cyanSoft }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1} LOCKED</span>
                </div>
              } />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index}
              panels={[() => <PaceCard state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, () => <Standings state={state} me={me} />]} />
            <Cockpit pad={pad}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8, marginTop: 2 }}>
                <Dial value={mid} max={20} size={D} label="SPEED" display={speedTxt} sub={prev.stress > 0 ? 's' : undefined} range={prev.stress > 0 ? [prev.min, prev.max] : undefined} />
                <GearGate p={p} gear={gear} setGear={setGear} w={gateW} locked={locked} />
                <Dial value={heatLeft} max={6} size={D} label="HEAT" display={`${heatLeft}`} redTo={1} hot />
              </div>
              <Tray><Hand hand={p.hand} w={w - pad * 2 - 30} maxH={h < 700 ? 82 : 108} selected={chosenIdx} setPick={tap} dimHeat={!cluttered} /></Tray>
              <div style={{ minHeight: 16, fontFamily: FD, fontWeight: 600, fontSize: 13.5, letterSpacing: 0.6, textAlign: 'center', color: C.cyanSoft, margin: '5px 0 6px' }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <NeonButton big tone={locked ? 'alloy' : 'hot'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={19} /> Lock in · speed {speedTxt}</>}
              </NeonButton>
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
  const col = colorOf(p.seatIndex)
  return (
    <div style={{ ...glassStyle, padding: '8px 9px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5, position: 'relative', borderRadius: 14, boxShadow: `0 0 0 1px ${col}99, 0 0 18px ${col}44, inset 0 1px 0 rgba(255,255,255,.25), 0 10px 26px rgba(4,0,20,.55)` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CarIcon color={col} size={28} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 17, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          <div style={{ ...label, fontSize: 10, letterSpacing: 1.2, whiteSpace: 'nowrap', color: C.cyanSoft }}>Gear {p.gear}</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.85 }}>
          <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 38, color: '#fff', textShadow: glowText(C.mag, 0.6) }}>{speed}</div>
          <div style={{ ...label, fontSize: 9.5, letterSpacing: 1.4, color: C.mute }}>Speed</div>
        </div>
      </div>
      <div style={{ ...wellStyle, display: 'flex', gap: 3, justifyContent: 'center', padding: '6px 0 4px', borderRadius: 10 }}>
        {p.played.map((c, i) => <div key={`${pid}${i}`} className="dm-flip" style={{ ['--i' as string]: i }}><HeatCardFace kind={c} w={cw} still /></div>)}
      </div>
      {turn && <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 13, letterSpacing: 0.5, color: C.mute, display: 'flex', justifyContent: 'space-between' }}><span>Space {turn.from} → {p.dist}</span><span style={{ color: C.magSoft }}>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: '1px dashed rgba(154,244,250,.35)', paddingTop: 4, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: '#D8D0FF', minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: '#fff' }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}><span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><LimitSign n={c.corner.limit} size={19} />{short(c.corner.name, 9)}</span><b style={{ color: heat ? C.red : C.green, display: 'flex', alignItems: 'center', gap: 2 }}>{heat ? <><Flame size={10} still />−{heat}</> : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div className="dm-stamp" style={{ ...label, display: 'inline-block', marginTop: 3, fontSize: 14, color: C.red, border: `2px solid ${C.red}`, borderRadius: 5, padding: '0 6px', textShadow: glowText(C.red, 0.3), boxShadow: `0 0 10px ${C.red}66` }}>Spun out</div>}
      </div>
    </div>
  )
}

function Ledger({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <div style={{ ...glassStyle, borderRadius: 13, padding: '7px 9px', flex: 'none', maxHeight: 118, overflow: 'hidden', position: 'relative' }}>
      <div style={{ ...label, fontSize: 11, color: C.magSoft, marginBottom: 2, textShadow: glowText(C.mag, 0.3) }}>This round</div>
      {rows.length === 0 && <div style={{ fontSize: 11.5, color: C.mute }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.4, fontWeight: 700, color: '#EDE8FF' }}>
            <CarIcon color={colorOf(p?.seatIndex ?? 0)} size={11} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b>{short(p?.name ?? '', 7)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </div>
  )
}

const ReactBtn = ({ icon, title, sub, disabled, onClick, on, glow }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean; glow: string }) => (
  <button disabled={disabled} onClick={onClick} className="dm-btn" style={{ border: 0, borderRadius: 12, display: 'flex', alignItems: 'center', gap: 2, padding: '4px 4px', textAlign: 'left', minWidth: 0, overflow: 'hidden', minHeight: 44, cursor: disabled ? 'default' : 'pointer', fontFamily: FU, position: 'relative',
    background: disabled ? 'linear-gradient(#2A2450, #1C1740)' : on ? `linear-gradient(180deg, ${glow}, ${glow}99)` : `linear-gradient(${C.alloyLit}, ${C.alloy} 60%, ${C.alloyDeep})`, color: disabled ? '#6C679A' : C.night,
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.45)' : on ? `0 0 0 1.5px #fff, 0 0 18px 3px ${glow}, 0 3px 0 rgba(4,0,20,.5)` : `0 0 0 1px ${glow}aa, 0 0 10px ${glow}44, 0 3px 0 #3A3566, inset 0 1.5px 0 rgba(255,255,255,.85)` }}>
    <span style={{ width: 20, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: FD, fontWeight: 700, fontSize: 11, letterSpacing: -0.2, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'clip' }}>{title}</span>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, opacity: 0.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
    </span>
  </button>
)

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = turn?.pid === me || !!stepQ
  const p = state.players[me]
  const moverId = mine ? me : turn?.pid ?? state.order[state.turnIdx] ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [cool, setCool] = useState(0)
  const [discard, setDiscard] = useState<number[]>([])
  const cd = turn ? turn.coolLeft : 0
  const bonus = (boosted && !turn?.boosted ? 2 : 0) + (adr ? 1 : 0)
  return (
    <Root horizon={0.34} dim={0.28}>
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
                    const o = state.players[id], on = id === moverId, c = colorOf(o.seatIndex)
                    return (
                      <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 5px', borderRadius: 99, background: on ? `${c}44` : 'transparent', opacity: i < state.turnIdx ? 0.5 : 1, color: C.white, boxShadow: on ? `0 0 0 1px ${c}, 0 0 12px ${c}aa` : 'none' }}>
                        <CarIcon color={c} size={16} />
                        <span style={{ fontFamily: FD, fontWeight: 700, fontSize: 12 }}>{i + 1}</span>
                      </span>
                    )
                  })}
                </div>
              } />
            <MapZone infoH={250} state={state} me={me} pad={pad} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index}
              panels={[(pw) => <NowMoving state={state} pid={moverId} pw={pw} speedBonus={mine && step === 'react' ? bonus : 0} />, () => <Ledger state={state} />]} />
            <Cockpit pad={pad}>
              {mine && step === 'react' && turn && (
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                  <Dial value={turn.speed + bonus} max={20} size={D} label="SPEED" display={`${turn.speed + bonus}`} />
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <ReactBtn glow={C.mag} on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Chevrons size={22} color={boosted ? '#fff' : C.night} />} title="Boost" sub={turn.boosted ? 'used' : boosted ? 'on · −1 Heat' : 'costs 1 Heat'} />
                    <ReactBtn glow={C.amber} on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<Pulse size={22} />} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                    <ReactBtn glow={C.cyan} on={cool > 0} disabled={cd < 1} onClick={() => setCool((c) => (c >= cd ? 0 : c + 1))} icon={<Snow size={21} color={cd < 1 ? '#6C679A' : '#0A7C9A'} />} title="Cool down" sub={cd > 0 ? `${cool} of ${cd} Heat` : `none in ${p.gear}th`} />
                    <NeonButton tone="cyan" style={{ minHeight: 44, fontSize: 20 }}>Go <Chevrons size={20} color="#04122A" /></NeonButton>
                  </div>
                  <Dial value={Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))} max={6} size={D} label="HEAT" display={`${Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))}`} redTo={1} hot />
                </div>
              )}
              {mine && step === 'slipstream' && (
                <div style={{ position: 'relative', marginTop: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <div style={{ ...wellStyle, position: 'relative', width: 64, height: 64, flex: 'none', borderRadius: 14, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {[0, 1, 2].map((k) => <span key={k} style={{ position: 'absolute', top: 6 + k * 3, left: 8 + k * 14, width: 18 - k * 3, height: 2.5, borderRadius: 3, background: `rgba(154,244,250,${0.85 - k * 0.2})`, boxShadow: `0 0 6px ${C.cyan}` }} />)}
                      <svg width="28" height="46" viewBox="-3.4 -6.4 6.8 12.8" style={{ position: 'relative', overflow: 'visible' }}><g className="dm-flash"><path d="M-3 -6.2 L0 -9 L3 -6.2" fill="none" stroke={C.cyanSoft} strokeWidth=".7" /></g><g transform="translate(0 1)"><circle className="dm-puff" cx="0" cy="6" r="1.8" fill={C.cyan} /><circle className="dm-puff" cx="0.8" cy="6" r="1.8" fill={C.cyan} style={{ ['--dl' as string]: '-.5s' }} /></g><g transform="translate(0 1)"><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g></svg>
                    </div>
                    <div>
                      <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 23, lineHeight: 1, textTransform: 'uppercase', color: C.cyanSoft, textShadow: glowText(C.cyan, 0.4) }}>Slipstream?</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 3, color: '#D8D0FF', lineHeight: 1.3 }}>You are tucked in the spray of another car: 2 more spaces for free, with no extra speed.</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <NeonButton tone="cyan" big style={{ flex: 1, whiteSpace: 'nowrap', fontSize: 17, padding: '0 8px' }}>Yes, draft +2</NeonButton>
                    <NeonButton tone="alloy" big style={{ flex: 1, whiteSpace: 'nowrap', fontSize: 17, padding: '0 8px' }}>No, stay</NeonButton>
                  </div>
                </div>
              )}
              {mine && step === 'discard' && (
                <div style={{ position: 'relative', marginTop: 2 }}>
                  <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 19, textTransform: 'uppercase', letterSpacing: 0.8, color: C.magSoft, marginBottom: 6, textShadow: glowText(C.mag, 0.3) }}>Discard any cards, then draw to 7</div>
                  <Tray><Hand hand={p.hand} w={w - pad * 2 - 30} maxH={h < 700 ? 82 : 108} selected={discard} setPick={(i) => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} /></Tray>
                  <div style={{ height: 8 }} />
                  <NeonButton big style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</NeonButton>
                </div>
              )}
              {!mine && (
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, marginTop: 2 }}>
                  <Dial value={p.engine} max={6} size={D} label="HEAT" display={`${p.engine}`} redTo={1} hot />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 21, textTransform: 'uppercase', color: C.cyanSoft, textShadow: glowText(C.cyan, 0.4) }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#D8D0FF', marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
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

const design: HeatDesign = { Lobby, Plan, Resolve }
export default design
