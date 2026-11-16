// Heat design L, "Dust Rally": a painted desert rally in blazing light. A giant low sun with breathing rays, layered mesas and
// drifting dunes, heat shimmer and dust; the stage is a helicopter view of the desert with dust trails behind the cars; cards
// and panels are worn leather, sun-bleached canvas and riveted steel. Craft pieces live in ./l/ (kit, Circuit, dust.css).
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatPlayer, HeatState } from '../../types/heat'
import { addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { C, CarIcon, CarShape, Chevrons, Dial, Diamond, FD, FU, Flame, HeatCardFace, PlateButton, Pulse, Rivet, Scene, Snow, Stitch, canvasStyle, colorOf, leatherStyle, safeBottom, safeTop, steelStyle, useSize } from './l/kit'
import { Circuit } from './l/Circuit'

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

function Root({ horizon, hzPx, camp, dim, children }: { horizon?: number; hzPx?: number; camp?: boolean; dim?: number; children: (s: { w: number; h: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} className="dl dl-noscroll" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: C.sandLit, background: C.night }}>
      <Scene horizon={hzPx !== undefined && s.h > 0 ? hzPx / s.h : horizon ?? 0.25} camp={camp} dim={dim} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}

const label = { fontFamily: FD, fontWeight: 800, letterSpacing: 1.8, textTransform: 'uppercase' } as const

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <div className="dl-rise" style={{ ...steelStyle, position: 'relative', padding: '4px 14px 5px 18px', borderRadius: 10 }}>
        <Rivet style={{ left: 5, top: 5, transform: 'scale(.7)' }} /><Rivet style={{ left: 5, bottom: 5, transform: 'scale(.7)' }} />
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 20, lineHeight: 1, letterSpacing: 1.2, textTransform: 'uppercase', color: C.night }}>{title}</div>
        <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 11.5, letterSpacing: 2, textTransform: 'uppercase', color: C.rust }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

const chip = { ...leatherStyle, borderRadius: 99, padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 6, boxShadow: `0 3px 0 ${C.leatherDeep}, 0 8px 14px rgba(10,6,40,.45), inset 0 1px 0 rgba(255,210,150,.35)` } as const

/** The stage in a riveted leather frame, with two side panels (portrait map) or a row beneath (landscape): whichever is bigger. */
function MapZone({ state, me, activeId, nextCorner, pad, panels, infoH = 150 }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ((pw: number) => ReactNode)[]; infoH?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8
  const aw = w - pad * 2
  const fr = 12 // frame thickness for both sides
  const sP = Math.min(((aw * 0.54) - fr) / 112, (h - fr - 8) / 152)
  const sL = Math.min((aw - fr) / 152, (h - infoH - gap - fr - 8) / 112)
  const land = sL > sP * 1.04
  const mapW = land ? aw - fr : Math.floor(112 * sP)
  const mapH = land ? h - infoH - gap - fr - 8 : h - fr - 8
  const asideW = land ? Math.floor((aw - gap * (panels.length - 1)) / panels.length) : aw - Math.floor(112 * sP) - fr - gap
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px 8px`, display: 'flex', flexDirection: land ? 'column' : 'row', gap, alignItems: land ? 'center' : 'stretch', justifyContent: land ? 'center' : 'flex-start' }}>
      {w > 0 && (
        <>
          <div className="dl-rise" style={{ ...leatherStyle, flex: 'none', alignSelf: land ? 'center' : 'flex-start', padding: 6, borderRadius: 18, position: 'relative', lineHeight: 0 }}>
            <Stitch inset={2.5} radius={16} />
            <Rivet style={{ left: 2, top: 2, transform: 'scale(.6)' }} /><Rivet style={{ right: 2, top: 2, transform: 'scale(.6)' }} /><Rivet style={{ left: 2, bottom: 2, transform: 'scale(.6)' }} /><Rivet style={{ right: 2, bottom: 2, transform: 'scale(.6)' }} />
            <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', boxShadow: 'inset 0 0 0 1.5px rgba(30,10,0,.7)' }}>
              <Circuit state={state} w={mapW} h={mapH} land={land} meId={me} activeId={activeId} nextCorner={nextCorner} />
              {/* heat shimmer and light across the map */}
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(120deg, rgba(255,240,190,.2), transparent 40%, rgba(40,20,100,.22))', pointerEvents: 'none' }} />
              <div className="dl-haze" style={{ top: '30%', height: 10, ['--d' as string]: '6s', opacity: 0.8 }} />
              <div className="dl-haze" style={{ top: '66%', height: 12, ['--d' as string]: '8s', ['--dl' as string]: '-3s' }} />
            </div>
          </div>
          <div style={{ flex: land ? '0 1 auto' : 1, maxHeight: land ? infoH : undefined, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: land ? 'row' : 'column', gap, width: land ? '100%' : undefined, alignItems: 'stretch' }}>
            {panels.map((p, i) => <div key={i} className="dl-rise" style={{ ['--i' as string]: i + 1, flex: i === panels.length - 1 ? 1 : 'none', minHeight: 0, minWidth: 0, width: land ? asideW : undefined, display: 'flex', flexDirection: 'column' }}>{p(asideW)}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ ...leatherStyle, flex: 'none', position: 'relative', borderRadius: '24px 24px 0 0', padding: `13px ${pad}px calc(${safeBottom} + 10px)`, boxShadow: `0 -3px 0 ${C.steel}, 0 -6px 0 ${C.steelDeep}, 0 -14px 30px rgba(10,6,40,.55), inset 0 2px 0 rgba(255,210,150,.4)` }}>
      <Stitch inset={5} radius={19} />
      <Rivet style={{ top: 5, left: 9 }} /><Rivet style={{ top: 5, right: 9 }} />
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ pace notes, standings */

const panelTitle = { ...label, fontSize: 11.5, color: C.rust } as const

function Standings({ state, me }: { state: HeatState; me: string }) {
  const rows = standings(state)
  return (
    <div style={{ ...leatherStyle, borderRadius: 13, padding: '7px 8px 6px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <Stitch inset={3} radius={10} color="rgba(255,214,150,.3)" />
      <div style={{ ...label, fontSize: 11.5, color: C.gold, marginBottom: 3, position: 'relative' }}>Standings</div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', position: 'relative' }}>
        {rows.map((r) => {
          const p = state.players[r.id], you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '1px 5px 1px 4px', borderRadius: 7, background: you ? 'linear-gradient(90deg, rgba(255,200,87,.38), rgba(255,200,87,.12))' : 'transparent', boxShadow: you ? 'inset 0 0 0 1px rgba(255,214,110,.6)' : 'none', minHeight: 20 }}>
              <span style={{ width: 12, fontFamily: FD, fontWeight: 800, fontSize: 15, color: r.place === 1 ? C.gold : '#D9B88A' }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={17} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 12.5, color: '#FFF3D6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span style={{ fontFamily: FD, fontSize: 12, fontWeight: 700, color: '#D9B88A', whiteSpace: 'nowrap' }}>L{r.lap} · {r.space}</span>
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
    <div style={{ ...canvasStyle, padding: '8px 9px', flex: '1 1 auto', position: 'relative', overflow: 'hidden' }}>
      <div style={{ ...panelTitle, display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span>Pace notes</span><span>Lap {n.lap}/{n.laps}</span></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Diamond n={n.corner.limit} size={40} hot />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 17, lineHeight: 1.05, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.corner.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1.5px dashed rgba(120,70,30,.45)', fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: n.spin ? C.red : C.inkSoft }}>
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
      <div style={{ ...label, fontSize: 11.5, textAlign: 'center', color: C.gold, display: 'flex', justifyContent: 'center', gap: 6, alignItems: 'center' }}>
        <span>Gear</span>
        {cost > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#FFB07A' }}>shift <Flame size={10} still />−{cost}</span>}
      </div>
      <div style={{ position: 'relative', height: kn + 10, borderRadius: 99, background: 'linear-gradient(#1A0E08, #3A1D10)', boxShadow: 'inset 0 3px 7px rgba(0,0,0,.75), 0 1px 0 rgba(255,210,150,.35)', padding: 5 }}>
        <span className="dl-knob" style={{ position: 'absolute', top: 5, left: 6 + (gear - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, background: 'radial-gradient(circle at 35% 28%, #FFFBE0, #FFC857 55%, #E8903A)', boxShadow: '0 0 0 2px #FFE9A8, 0 0 16px 4px rgba(255,190,80,.8), 0 3px 3px rgba(0,0,0,.5)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g), on = g === gear
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
              style={{ position: 'absolute', top: 5, left: 6 + (g - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, border: 0, padding: 0, background: 'transparent', cursor: ok ? 'pointer' : 'default', fontFamily: FD, fontWeight: 800, fontSize: kn * 0.6, color: on ? '#3A1606' : ok ? C.steelLit : '#6D5A55', textShadow: on ? '0 1px 0 rgba(255,255,255,.6)' : '0 -1px 0 rgba(0,0,0,.6)' }}>
              {g}
              {ok && ok.heat > 0 && !on && <span style={{ position: 'absolute', right: -1, top: -3, width: 12, height: 12, borderRadius: 12, background: '#FF7A3A', boxShadow: '0 0 6px rgba(255,120,50,.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, lineHeight: 1, color: '#fff' }}>1</span>}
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
  <div style={{ background: 'linear-gradient(180deg, #24120B, #3A1D10)', borderRadius: 14, padding: '2px 6px 0', marginTop: 26, boxShadow: 'inset 0 5px 10px rgba(0,0,0,.7), 0 1px 0 rgba(255,210,150,.3)' }}>{children}</div>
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
  const mapH = Math.max(40, row.h - (small ? 56 : 66))
  const mapW = Math.min(Math.floor(mapH * 0.74), cardW - 16)
  const tileH = small ? 46 : 56
  const zone = Math.round(Math.max(140, Math.min(196, h * 0.2)))
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      <Root hzPx={zone - 6} camp dim={0.5}>
        {() => (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 8 : 14}px) ${pad}px calc(${safeBottom} + 12px)`, gap: small ? 8 : 11 }}>
            {/* title in the sky + the service tag */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flex: 'none', height: zone - (small ? 8 : 14) - 8 }}>
              <div className="dl-rise">
                <div style={{ fontFamily: FD, fontWeight: 800, fontStyle: 'italic', fontSize: small ? 54 : 74, lineHeight: 0.84, letterSpacing: 2, color: C.sunHot, textShadow: '0 3px 0 #C8602A, 0 6px 0 #6E2A1E, 0 12px 22px rgba(60,10,60,.65), 0 0 30px rgba(255,214,120,.85)' }}>HEAT</div>
                <div style={{ fontFamily: FD, fontWeight: 700, fontSize: small ? 13 : 16, letterSpacing: 3.2, textTransform: 'uppercase', color: '#FFE9B8', marginTop: 4, textShadow: '0 2px 4px rgba(60,10,60,.8)' }}>Pedal to the Metal</div>
              </div>
              <div className="dl-rise" style={{ ['--i' as string]: 1, ...steelStyle, position: 'relative', textAlign: 'center', padding: small ? '6px 14px 6px' : '8px 16px 8px', borderRadius: 10 }}>
                <Rivet style={{ left: 4, top: 4, transform: 'scale(.65)' }} /><Rivet style={{ right: 4, top: 4, transform: 'scale(.65)' }} />
                <div style={{ ...label, fontSize: 10.5, color: C.rust }}>Service tag</div>
                <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 28 : 34, letterSpacing: 5, lineHeight: 1, color: C.night }}>{st.roomCode}</div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#0E5A3A' }}>tap to share</div>
              </div>
            </div>

            {/* the grid: six bays in the camp */}
            <div className="dl-rise" style={{ ['--i' as string]: 2, ...leatherStyle, position: 'relative', flex: 'none', borderRadius: 18, padding: small ? '8px 10px 10px' : '10px 12px 13px' }}>
              <Stitch inset={4} radius={14} />
              <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 5 : 8 }}>
                <span style={{ ...label, fontSize: 16, color: C.gold }}>The grid</span>
                <span style={{ fontFamily: FD, fontWeight: 700, fontSize: 13, letterSpacing: 1, color: '#E8C99A' }}>{ids.length} of 6 cars</span>
              </div>
              <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 8, rowGap: small ? 5 : 8 }}>
                {slots.map((id, i) => {
                  const p = id ? st.players[id] : null
                  const stag = i % 2 === 1 ? (small ? 8 : 14) : 0
                  if (!p) return (
                    <button key={i} onClick={() => upd(addBot(st, 'medium'))} className="dl-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, borderRadius: 11, border: '2px dashed rgba(255,214,150,.55)', background: 'rgba(255,214,150,.07)', color: '#F0D2A2', fontFamily: FD, fontWeight: 800, fontSize: 16, letterSpacing: 1, textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                      <span style={{ fontSize: 22, lineHeight: 1 }}>+</span> Add a bot
                    </button>
                  )
                  const you = p.id === me
                  const lv = p.bot === 'hard' ? 3 : p.bot === 'medium' ? 2 : 1
                  return (
                    <div key={i} className="dl-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, position: 'relative' }}>
                      <div style={{ ...canvasStyle, height: '100%', borderRadius: 11, padding: '0 8px 0 6px', display: 'flex', alignItems: 'center', gap: 7, position: 'relative', boxShadow: you ? `0 0 0 2.5px ${C.gold}, 0 0 16px rgba(255,200,87,.6), 0 3px 0 #9A5E0A` : '0 3px 0 rgba(90,50,20,.55), 0 6px 10px rgba(10,6,40,.35)' }}>
                        <span style={{ position: 'absolute', top: 2, right: 8, fontFamily: FD, fontWeight: 800, fontSize: 11, color: C.inkSoft }}>P{i + 1}</span>
                        <span style={{ width: 6, alignSelf: 'stretch', margin: '6px 0', borderRadius: 3, background: colorOf(p.seatIndex) }} />
                        <CarIcon color={colorOf(p.seatIndex)} size={small ? 30 : 36} />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 18, lineHeight: 1.05, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                          {p.bot ? (
                            <button onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontFamily: FD, fontWeight: 800, fontSize: 12, letterSpacing: 1, color: C.inkSoft, textTransform: 'uppercase' }}>
                              Bot {[1, 2, 3].map((k) => <i key={k} style={{ width: 7, height: 9, borderRadius: 2, transform: 'skewX(-14deg)', background: k <= lv ? (lv === 3 ? C.red : lv === 2 ? C.ochre : '#7B9B58') : 'rgba(90,50,20,.22)' }} />)}
                              <span style={{ color: lv === 3 ? C.red : C.inkSoft }}>{p.bot}</span>
                            </button>
                          ) : <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: C.inkSoft }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>}
                        </div>
                        {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, width: 20, height: 20, borderRadius: 20, background: 'rgba(90,50,20,.16)', color: C.inkSoft, fontWeight: 800, fontSize: 12, lineHeight: '20px', padding: 0, cursor: 'pointer' }}>×</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* the stages */}
            <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'stretch' }}>
              {row.h > 0 && (['usa', 'gb'] as const).map((id, k) => {
                const t = HEAT_TRACKS[id], on = st.settings.track === id
                return (
                  <button key={id} onClick={() => upd(setTrack(st, id))} className="dl-rise" style={{ ['--i' as string]: k + 9, ...canvasStyle, flex: 1, minWidth: 0, padding: '6px 6px 5px', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative', border: 0, transform: on ? 'translateY(-3px)' : 'none', boxShadow: on ? `0 0 0 3px ${C.gold}, 0 0 22px 4px rgba(255,200,87,.55), 0 6px 0 rgba(90,50,20,.55)` : undefined, filter: on ? 'none' : 'saturate(.8) brightness(.93)', transition: 'transform .25s, filter .25s' }}>
                    <div style={{ borderRadius: 10, overflow: 'hidden', lineHeight: 0, boxShadow: '0 0 0 1.5px rgba(60,30,10,.6)' }}><Circuit state={st} w={mapW} h={mapH} trackId={id} showCars={false} minimal /></div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 19, lineHeight: 1, textTransform: 'uppercase', color: C.ink }}>{t.name}</div>
                      <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 12.5, letterSpacing: 0.8, color: C.inkSoft }}>{t.laps} laps · {t.corners.length} corners</div>
                    </div>
                    {on && <span style={{ position: 'absolute', top: 8, right: 8, background: C.gold, color: C.night, borderRadius: 99, fontFamily: FD, fontWeight: 800, fontSize: 11, padding: '1px 8px', letterSpacing: 1 }}>CHOSEN</span>}
                  </button>
                )
              })}
            </div>

            <div className="dl-rise" style={{ ['--i' as string]: 11, flex: 'none' }}>
              <PlateButton big disabled={ids.length < 2} style={{ width: '100%' }}><Flame size={24} /> Lights out: start the race</PlateButton>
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
    <Root hzPx={92} dim={0.45}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(66, Math.min(100, Math.round(w * 0.215)))
        const gateW = w - pad * 2 - D * 2 - 14
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={
                <div style={chip}>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', opacity: o.plan ? 1 : 0.4, display: 'flex' }}><CarIcon color={colorOf(o.seatIndex)} size={19} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: '#5BE0A0', boxShadow: '0 0 6px #5BE0A0' }} />}</span>)}
                  <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 13, letterSpacing: 0.8, marginLeft: 2 }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1} LOCKED</span>
                </div>
              } />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index}
              panels={[() => <PaceCard state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, () => <Standings state={state} me={me} />]} />
            <Cockpit pad={pad}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
                <Dial value={mid} max={20} size={D} label="SPEED" display={speedTxt} sub={prev.stress > 0 ? 's' : undefined} range={prev.stress > 0 ? [prev.min, prev.max] : undefined} />
                <GearGate p={p} gear={gear} setGear={setGear} w={gateW} locked={locked} />
                <Dial value={heatLeft} max={6} size={D} label="HEAT" display={`${heatLeft}`} redTo={1} glow />
              </div>
              <Tray><Hand hand={p.hand} w={w - pad * 2 - 30} maxH={h < 700 ? 82 : 108} selected={chosenIdx} setPick={tap} dimHeat={!cluttered} /></Tray>
              <div style={{ minHeight: 16, fontFamily: FD, fontWeight: 700, fontSize: 14, letterSpacing: 0.6, textAlign: 'center', color: '#F3C98A', margin: '5px 0 6px' }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <PlateButton big tone={locked ? 'steel' : 'sun'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={20} /> Lock in · speed {speedTxt}</>}
              </PlateButton>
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
    <div style={{ ...canvasStyle, padding: '8px 9px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5, position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CarIcon color={colorOf(p.seatIndex)} size={28} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 18, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          <div style={{ ...label, fontSize: 11, color: C.rust }}>Gear {p.gear} · moving</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.85 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 38, color: C.rust, textShadow: '0 2px 0 rgba(255,255,255,.5)' }}>{speed}</div>
          <div style={{ ...label, fontSize: 10, letterSpacing: 1.4, color: C.inkSoft }}>Speed</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '6px 0 4px', background: 'linear-gradient(#24120B, #3A1D10)', borderRadius: 10, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.65)' }}>
        {p.played.map((c, i) => <div key={`${pid}${i}`} className="dl-flip" style={{ ['--i' as string]: i }}><HeatCardFace kind={c} w={cw} still /></div>)}
      </div>
      {turn && <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 13.5, letterSpacing: 0.5, color: C.inkSoft, display: 'flex', justifyContent: 'space-between' }}><span>Space {turn.from} → {p.dist}</span><span style={{ color: C.rust }}>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: '1.5px dashed rgba(120,70,30,.45)', paddingTop: 4, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: C.inkSoft, minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: C.ink }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}><span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Diamond n={c.corner.limit} size={18} />{short(c.corner.name, 9)}</span><b style={{ color: heat ? C.red : C.green, display: 'flex', alignItems: 'center', gap: 2 }}>{heat ? <><Flame size={10} still />−{heat}</> : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div className="dl-stamp" style={{ ...label, display: 'inline-block', marginTop: 3, fontSize: 14, color: C.red, border: `2px solid ${C.red}`, borderRadius: 5, padding: '0 6px' }}>Spun out</div>}
      </div>
    </div>
  )
}

function Ledger({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <div style={{ ...leatherStyle, borderRadius: 13, padding: '7px 9px', flex: 'none', maxHeight: 118, overflow: 'hidden', position: 'relative' }}>
      <Stitch inset={3} radius={10} color="rgba(255,214,150,.3)" />
      <div style={{ ...label, fontSize: 11.5, color: C.gold, marginBottom: 2, position: 'relative' }}>This round</div>
      {rows.length === 0 && <div style={{ fontSize: 11.5, color: '#E8C99A', position: 'relative' }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.4, fontWeight: 700, color: '#FFF0D2', position: 'relative' }}>
            <CarIcon color={colorOf(p?.seatIndex ?? 0)} size={11} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b>{short(p?.name ?? '', 7)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </div>
  )
}

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} className="dl-btn" style={{ border: 0, borderRadius: 12, display: 'flex', alignItems: 'center', gap: 2, padding: '4px 4px', textAlign: 'left', minWidth: 0, overflow: 'hidden', minHeight: 44, cursor: disabled ? 'default' : 'pointer', fontFamily: FU, position: 'relative',
    background: disabled ? 'linear-gradient(#5A4234, #46301F)' : on ? 'linear-gradient(#FFF3C0, #FFC857)' : `linear-gradient(${C.steelLit}, ${C.steel} 60%, ${C.steelDeep})`, color: disabled ? '#A58C70' : C.night,
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.45)' : `0 3px 0 ${on ? '#9A4E0E' : C.steelDeep}, 0 7px 10px rgba(10,6,40,.45), inset 0 1.5px 0 rgba(255,255,255,.8)` }}>
    <span style={{ width: 20, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: FD, fontWeight: 800, fontSize: 14, lineHeight: 1, textTransform: 'uppercase', letterSpacing: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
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
    <Root hzPx={92} dim={0.45}>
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
                      <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 5px', borderRadius: 99, background: on ? C.gold : 'transparent', opacity: i < state.turnIdx ? 0.5 : 1, color: on ? C.night : C.sandLit, boxShadow: on ? '0 0 10px rgba(255,200,87,.8)' : 'none' }}>
                        <CarIcon color={colorOf(o.seatIndex)} size={16} />
                        <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 12 }}>{i + 1}</span>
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
                    <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Chevrons size={22} />} title="Boost" sub={turn.boosted ? 'used' : boosted ? 'on · −1 Heat' : 'costs 1 Heat'} />
                    <ReactBtn on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<Pulse size={22} />} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                    <ReactBtn on={cool > 0} disabled={cd < 1} onClick={() => setCool((c) => (c >= cd ? 0 : c + 1))} icon={<Snow size={21} color={cd < 1 ? '#8A7660' : '#1E5C8C'} />} title="Cool down" sub={cd > 0 ? `${cool} of ${cd} Heat` : `none in ${p.gear}th`} />
                    <PlateButton tone="green" style={{ minHeight: 44, fontSize: 21 }}>Go <Chevrons size={20} color="#052A22" /></PlateButton>
                  </div>
                  <Dial value={Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))} max={6} size={D} label="HEAT" display={`${Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))}`} redTo={1} glow />
                </div>
              )}
              {mine && step === 'slipstream' && (
                <div style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <div style={{ position: 'relative', width: 64, height: 64, flex: 'none', borderRadius: 14, background: 'linear-gradient(#24120B,#3A1D10)', boxShadow: 'inset 0 3px 7px rgba(0,0,0,.65)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {[0, 1, 2].map((k) => <span key={k} style={{ position: 'absolute', top: 6 + k * 3, left: 8 + k * 14, width: 18 - k * 3, height: 2.5, borderRadius: 3, background: `rgba(255,233,168,${0.8 - k * 0.2})` }} />)}
                      <svg width="28" height="46" viewBox="-3.4 -6.4 6.8 12.8" style={{ position: 'relative', overflow: 'visible' }}><g className="dl-flash"><path d="M-3 -6.2 L0 -9 L3 -6.2" fill="none" stroke="#FFE9A8" strokeWidth=".7" /></g><g transform="translate(0 1)"><circle className="dl-puff" cx="0" cy="6" r="1.8" fill="#F7E3B8" /><circle className="dl-puff" cx="0.8" cy="6" r="1.8" fill="#F7E3B8" style={{ ['--dl' as string]: '-.5s' }} /></g><g transform="translate(0 1)"><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g></svg>
                    </div>
                    <div>
                      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 24, lineHeight: 1, textTransform: 'uppercase', color: C.gold }}>Slipstream?</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 3, color: '#F3DDB0', lineHeight: 1.3 }}>You are tucked in the dust of another car: 2 more spaces for free, with no extra speed.</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <PlateButton tone="green" big style={{ flex: 1 }}>Yes, draft +2</PlateButton>
                    <PlateButton tone="steel" big style={{ flex: 1 }}>No, stay</PlateButton>
                  </div>
                </div>
              )}
              {mine && step === 'discard' && (
                <div style={{ position: 'relative' }}>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 20, textTransform: 'uppercase', letterSpacing: 0.8, color: C.gold, marginBottom: 6 }}>Discard any cards, then draw to 7</div>
                  <Tray><Hand hand={p.hand} w={w - pad * 2 - 30} maxH={h < 700 ? 82 : 108} selected={discard} setPick={(i) => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} /></Tray>
                  <div style={{ height: 8 }} />
                  <PlateButton big style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</PlateButton>
                </div>
              )}
              {!mine && (
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Dial value={p.engine} max={6} size={D} label="HEAT" display={`${p.engine}`} redTo={1} glow />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 22, textTransform: 'uppercase', color: C.gold }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#F3DDB0', marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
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
