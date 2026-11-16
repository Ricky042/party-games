// Design C "Pit Wall": the race engineer's blueprint. Drafting paper blue, white linework, safety yellow, stamped labels.
import { useLayoutEffect, useRef, useState } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../../types/heat'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { trackOf } from '../../utils/heat/heatLogic'
import { finishDist } from '../../utils/heat/heatTrack'
import type { HeatDesign, HeatDesignProps } from './types'
import { CAR, F_BIG, F_TECH, GHOST, K, Flame, Gauge, Label, PRIMARY, Sheet, Spec, Stamp, TrackDrawing, geoOf } from './c/kit'

const ord = (n: number) => `${n}${n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH'}`
const pad = (n: number) => String(n).padStart(2, '0')

// ------------------------------------------------------------------ LOBBY: the grid
function Lobby({ state, me }: HeatDesignProps) {
  const [track, setTrack] = useState(state.settings.track)
  const seats = 6
  const rows = Array.from({ length: seats }, (_, i) => state.seatOrder[i] ?? null)
  const full = state.seatOrder.length >= seats
  const box = useRef<HTMLDivElement>(null)
  const [tall, setTall] = useState(false)
  useLayoutEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => setTall(el.clientHeight > 760)); ro.observe(el); return () => ro.disconnect() }, [])
  const tk = HEAT_TRACKS[track]
  return (
    <Sheet sheet="01" title="THE GRID · DRIVER ENTRY">
      <div ref={box} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '10px 10px 10px', gap: 9 }}>
        {/* room code plate */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, border: `1.5px solid ${K.line}`, padding: '6px 10px', background: 'rgba(8,42,90,0.6)', position: 'relative', flexShrink: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Label>Room code</Label>
            <span style={{ fontFamily: F_BIG, fontSize: 'clamp(30px, 6.2vh, 44px)', fontWeight: 800, letterSpacing: 9, lineHeight: 0.95, color: K.yellow }}>{state.roomCode}</span>
          </div>
          <svg viewBox="0 0 40 40" style={{ flex: 1, height: 34, minWidth: 0 }} preserveAspectRatio="none"><line x1="0" y1="20" x2="40" y2="20" stroke={K.dim} strokeWidth="0.6" /><path d="M0 14V26M40 14V26M5 17L0 20L5 23M35 17L40 20L35 23" fill="none" stroke={K.dim} strokeWidth="0.6" /></svg>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-end' }}>
            <Label>Tell the pit crew</Label>
            <Stamp size={10} rot={3}>{state.seatOrder.length}/6 cars</Stamp>
          </div>
        </div>

        {/* grid table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Label>Table 1 / starting grid</Label><Label style={{ color: K.cyan }}>pole: front row</Label>
          </div>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: `1.5px solid ${K.line}`, background: 'rgba(8,42,90,0.5)' }}>
            {rows.map((id, i) => {
              const p = id ? state.players[id] : null
              const isMe = id === me
              const stagger = i % 2 === 1
              return (
                <div key={i} style={{ flex: 1, minHeight: 0, maxHeight: 82, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', paddingLeft: stagger ? 22 : 10, borderTop: i ? `1px solid ${K.faint}` : 'none', background: isMe ? 'rgba(255,210,31,0.1)' : 'transparent', position: 'relative' }}>
                  <span style={{ fontFamily: F_BIG, fontSize: 15, fontWeight: 800, color: K.dim, width: 22 }}>P{i + 1}</span>
                  {p ? (
                    <>
                      <span style={{ width: 24, height: 24, borderRadius: '50%', background: CAR[p.seatIndex % 6], color: K.ink, fontFamily: F_BIG, fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: isMe ? `0 0 0 2px ${K.bgDeep}, 0 0 0 3.5px ${K.line}` : 'none', flexShrink: 0 }}>{p.name[0].toUpperCase()}</span>
                      <span style={{ fontFamily: F_BIG, fontSize: 19, fontWeight: 700, letterSpacing: 1, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                      {p.isHost && <Stamp size={9} rot={-3} color={K.cyan}>Host</Stamp>}
                      {isMe && <Stamp size={9} rot={2}>You</Stamp>}
                      {p.bot && <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                        {(['easy', 'medium', 'hard'] as const).map((l, k) => <span key={l} style={{ width: 7, height: 12 + k * 3, background: (['easy', 'medium', 'hard'] as const).indexOf(p.bot!) >= k ? K.yellow : 'transparent', border: `1px solid ${K.yellow}`, alignSelf: 'flex-end' }} />)}
                        <span style={{ fontSize: 9, letterSpacing: 1.4, color: K.yellow, marginLeft: 4, width: 38 }}>BOT·{p.bot.slice(0, 3).toUpperCase()}</span>
                      </span>}
                    </>
                  ) : (
                    <button disabled={full && false} style={{ ...GHOST, flex: 1, height: '78%', maxHeight: 36, border: `1.5px dashed ${K.dim}`, background: 'transparent', color: K.dim, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Add a bot driver
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {tall && (
          <div style={{ flexShrink: 0, border: `1.5px solid ${K.line}`, background: 'rgba(8,42,90,0.5)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
            {[['Engine heat', tk.heat], ['Stress / deck', tk.stress], ['Hand', 7], ['Laps', tk.laps]].map(([l, v], i) => (
              <div key={String(l)} style={{ padding: '6px 8px', borderLeft: i ? `1px solid ${K.faint}` : 'none', display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Label>{l}</Label><span style={{ fontFamily: F_BIG, fontSize: 24, fontWeight: 800, color: K.yellow, lineHeight: 1 }}>{v}</span>
              </div>
            ))}
          </div>
        )}

        {/* track picker */}
        <div style={{ flexShrink: 0 }}>
          <Label>Table 2 / circuit</Label>
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            {(['usa', 'gb'] as const).map((id) => {
              const t = HEAT_TRACKS[id], on = id === track, geo = geoOf(t.id, t.path)
              return (
                <button key={id} onClick={() => setTrack(id)} style={{ flex: 1, display: 'flex', gap: 8, padding: 6, background: on ? 'rgba(255,210,31,0.14)' : 'rgba(8,42,90,0.6)', border: `1.5px solid ${on ? K.yellow : K.line}`, color: on ? K.yellow : K.line, textAlign: 'left', cursor: 'pointer', alignItems: 'center', position: 'relative', fontFamily: F_TECH }}>
                  <svg viewBox="-8 4 116 154" style={{ width: 34, height: 'clamp(40px, 7.4vh, 60px)', flexShrink: 0 }}><path d={geo.d} fill="none" stroke="currentColor" strokeWidth="7" strokeLinejoin="round" opacity="0.9" /><path d={geo.d} fill="none" stroke={K.bgDeep} strokeWidth="2.5" strokeDasharray="4 3" /></svg>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                    <span style={{ fontFamily: F_BIG, fontWeight: 800, fontSize: 17, letterSpacing: 1, lineHeight: 1, whiteSpace: 'nowrap' }}>{t.name.toUpperCase()}</span>
                    <span style={{ fontSize: 9, letterSpacing: 0.8, color: K.line, opacity: 0.85, lineHeight: 1.35 }}>{t.laps} LAPS · {t.corners.length} CORNERS<br />{t.spaces} SP / LAP</span>
                  </span>
                  {on && <span style={{ position: 'absolute', top: 3, right: 4 }}><Stamp size={8} rot={4}>Set</Stamp></span>}
                </button>
              )
            })}
          </div>
        </div>

        <button style={{ ...PRIMARY, height: 'clamp(44px, 7vh, 54px)', fontSize: 22, flexShrink: 0 }}>Lights out ▸</button>
      </div>
    </Sheet>
  )
}

// ------------------------------------------------------------------ shared panels
function StandingsTable({ state, me, focus }: { state: HeatState; me: string; focus?: string }) {
  const rows = standings(state)
  return (
    <div style={{ border: `1.5px solid ${K.line}`, background: 'rgba(8,42,90,0.72)', width: '100%', fontSize: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '14px 1fr 24px', gap: 4, padding: '3px 5px', borderBottom: `1.5px solid ${K.line}`, background: 'rgba(233,243,255,0.1)' }}>
        <Label>P</Label><Label>Driver</Label><Label style={{ textAlign: 'right' }}>Gr</Label>
      </div>
      {rows.map((r) => {
        const p = state.players[r.id]
        return (
          <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '14px 1fr 24px', gap: 4, padding: '4px 5px', alignItems: 'center', borderTop: `1px solid ${K.faint}`, background: r.id === focus ? 'rgba(255,210,31,0.16)' : r.id === me ? 'rgba(233,243,255,0.08)' : 'transparent' }}>
            <span style={{ fontFamily: F_BIG, fontWeight: 800, fontSize: 13, color: r.place === 1 ? K.yellow : K.line }}>{r.place}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
              <i style={{ width: 8, height: 8, borderRadius: '50%', background: CAR[p.seatIndex % 6], flexShrink: 0 }} />
              <span style={{ fontFamily: F_BIG, fontSize: 13, fontWeight: 700, letterSpacing: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: r.id === me ? K.yellow : K.line }}>{p.name}</span>
            </span>
            <span style={{ textAlign: 'right', fontFamily: F_BIG, fontWeight: 700, fontSize: 13, color: K.dim }}>G{p.gear}</span>
          </div>
        )
      })}
    </div>
  )
}

/** The track panel: standings on the left, the circuit drawn on the right, a drafting sidebar of facts. */
function TrackPanel({ state, me, route, focus, note }: { state: HeatState; me: string; route?: { pid: string; span: number }; focus?: string; note?: React.ReactNode }) {
  const t = trackOf(state)
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 6, padding: '6px 8px 0' }}>
      <div style={{ width: '33%', maxWidth: 140, display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}><Label>Table 1 / order</Label></div>
        <StandingsTable state={state} me={me} focus={focus} />
        <div style={{ flex: 1 }} />
        {note}
        <div style={{ borderTop: `1px solid ${K.dim}`, paddingTop: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Label>Circuit</Label>
          <span style={{ fontFamily: F_BIG, fontWeight: 800, fontSize: 15, letterSpacing: 1, lineHeight: 1 }}>{t.name.toUpperCase()}</span>
          <span style={{ fontSize: 8, color: K.dim, letterSpacing: 1 }}>{t.laps} LAPS · {t.spaces} SP · RD {pad(state.round)}</span>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        <TrackDrawing state={state} me={me} route={route} focus={focus} />
        <div style={{ position: 'absolute', right: 0, top: 0, opacity: 0.9 }}><Label>Fig. {pad(state.round)}</Label></div>
        <div style={{ position: 'absolute', left: 0, bottom: 2, display: 'flex', alignItems: 'center', gap: 4 }}><i style={{ width: 8, height: 8, borderRadius: '50%', border: `1.5px solid ${K.red}` }} /><Label>corner limit</Label></div>
      </div>
    </div>
  )
}

function PaceStrip({ state, pid, speed, shift = 0 }: { state: HeatState; pid: string; speed: number; shift?: number }) {
  const pn = paceNotes(state, pid, speed, shift)
  if (!pn) return null
  const bad = pn.heat > 0
  return (
    <div style={{ margin: '0 8px', border: `1.5px solid ${K.line}`, background: 'rgba(8,42,90,0.78)', display: 'flex', alignItems: 'stretch', flexShrink: 0, minHeight: 40 }}>
      <div style={{ padding: '4px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, flex: 1, minWidth: 0 }}>
        <Label>Pace notes · next corner</Label>
        <span style={{ fontFamily: F_BIG, fontSize: 16, fontWeight: 800, letterSpacing: 0.8, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pn.corner.name.toUpperCase()} <span style={{ color: K.dim, fontWeight: 600 }}>· {pn.corner.away} SP</span></span>
      </div>
      <div style={{ borderLeft: `1px solid ${K.line}`, padding: '4px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
        <Label>Limit</Label><span style={{ fontFamily: F_BIG, fontSize: 22, fontWeight: 800, color: K.red, lineHeight: 1 }}>{pn.corner.limit}</span>
      </div>
      <div style={{ borderLeft: `1px solid ${K.line}`, padding: '4px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: bad ? 'rgba(255,106,85,0.18)' : 'transparent', minWidth: 58 }}>
        <Label>At speed {speed}</Label>
        <span style={{ fontFamily: F_BIG, fontSize: 15, fontWeight: 800, color: pn.spin ? K.red : bad ? K.yellow : K.green, lineHeight: 1, display: 'flex', alignItems: 'center', gap: 3 }}>{pn.spin ? 'SPIN' : bad ? <>-{pn.heat}<Flame size={11} /></> : 'CLEAR'}</span>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ PLAN
function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const [gear, setGear] = useState<HeatGear>(p.plan?.gear ?? p.gear)
  const [picked, setPicked] = useState<number[]>([])
  const gears = legalGears(p)
  const cost = gears.find((g) => g.gear === gear)?.heat ?? 0
  const cards: HeatCard[] = picked.map((i) => p.hand[i])
  const pv = speedPreview(p, cards)
  const ready = picked.length === gear
  const maxEngine = trackOf(state).heat
  const toggle = (i: number) => setPicked((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < gear ? [...s, i] : s))
  const changeGear = (g: HeatGear) => { setGear(g); setPicked((s) => s.slice(0, g)) }
  const waiting = state.seatOrder.filter((id) => id !== me && state.players[id].plan).length
  const speedTxt = pv.stuck ? '0' : pv.stress ? `${pv.fixed + pv.stress}-${pv.max}` : String(pv.fixed)
  const tall = typeof window !== 'undefined' ? window.innerHeight > 700 : true
  void tall
  return (
    <Sheet sheet="02" title={`ROUND ${pad(state.round)} · SET YOUR GEAR`}>
      <TrackPanel state={state} me={me} route={{ pid: me, span: paceNotes(state, me, 0)?.corner.away ?? 0 }} focus={me}
        note={<div style={{ display: 'flex', alignItems: 'center', gap: 5 }}><Stamp size={9} rot={-2} color={K.green}>{waiting}/{state.seatOrder.length - 1} set</Stamp></div>} />
      <div style={{ height: 6, flexShrink: 0 }} />
      <PaceStrip state={state} pid={me} speed={pv.stuck ? 0 : pv.max} shift={cost} />

      {/* controls: gear / gauge / speed */}
      <div style={{ display: 'flex', gap: 8, padding: '8px 8px 0', alignItems: 'stretch', flexShrink: 0 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Label>Gearbox · 2 steps = 1 heat</Label>
          <div style={{ display: 'flex', gap: 4 }}>
            {([1, 2, 3, 4] as HeatGear[]).map((g) => {
              const opt = gears.find((x) => x.gear === g), on = g === gear
              return (
                <button key={g} disabled={!opt} onClick={() => changeGear(g)} style={{ flex: 1, height: 'clamp(38px, 6vh, 46px)', position: 'relative', background: on ? K.yellow : 'rgba(8,42,90,0.7)', color: on ? K.ink : K.line, border: `1.5px solid ${on ? K.yellow : K.line}`, opacity: opt ? 1 : 0.3, fontFamily: F_BIG, fontWeight: 800, fontSize: 24, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {g}
                  {g === p.gear && <span style={{ position: 'absolute', top: 1, left: 3, fontSize: 6, fontFamily: F_TECH, fontWeight: 600, letterSpacing: 0.5 }}>NOW</span>}
                  {opt && opt.heat > 0 && <span style={{ position: 'absolute', bottom: 1, right: 2, display: 'flex', alignItems: 'center' }}><Flame size={9} color={on ? K.ink : '#ff9a3c'} /><span style={{ fontSize: 8, fontFamily: F_TECH, fontWeight: 700 }}>1</span></span>}
                </button>
              )
            })}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: 84, flexShrink: 0 }}>
          <Label>Engine heat</Label>
          <Gauge value={Math.max(0, p.engine - cost)} max={maxEngine} size={80} />
        </div>
        <div style={{ width: 66, flexShrink: 0, border: `1.5px solid ${K.yellow}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, background: 'rgba(255,210,31,0.08)' }}>
          <Label style={{ color: K.yellow }}>Speed</Label>
          <span style={{ fontFamily: F_BIG, fontWeight: 800, fontSize: pv.stress ? 22 : 34, color: K.yellow, lineHeight: 1 }}>{speedTxt}</span>
          <span style={{ fontSize: 7, color: K.dim, letterSpacing: 1 }}>{pv.stress ? `${pv.stress} STRESS` : pv.stuck && picked.length ? 'STUCK' : `${picked.length}/${gear}`}</span>
        </div>
      </div>

      {/* hand */}
      <div style={{ padding: '14px 8px 0', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}><Label>Hand · pick {gear} card{gear > 1 ? 's' : ''}</Label><Label style={{ color: K.cyan }}>deck {p.deck.length} · discard {p.discard.length}</Label></div>
        <div style={{ display: 'flex', gap: 4, justifyContent: 'space-between', paddingTop: 8 }}>
          {p.hand.map((c, i) => (
            <div key={i} style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center' }}>
              <CardSlot card={c} selected={picked.includes(i)} onClick={() => toggle(i)} />
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: '8px 8px 8px', flexShrink: 0 }}>
        <button style={{ ...PRIMARY, width: '100%', height: 'clamp(42px, 6.6vh, 52px)', fontSize: 21, opacity: ready ? 1 : 0.45 }}>{ready ? `Lock in · gear ${gear}` : `Choose ${gear - picked.length} more`}</button>
      </div>
    </Sheet>
  )
}

function CardSlot({ card, selected, onClick }: { card: HeatCard; selected: boolean; onClick: () => void }) {
  const w = Math.max(40, Math.min(58, Math.floor((Math.min(window.innerWidth, 430) - 14 - 16 - 24) / 7)))
  const h = Math.round(w * 1.42)
  return <Spec card={card} w={w} h={h} selected={selected} onClick={onClick} />
}

// ------------------------------------------------------------------ RESOLVE
function logLine(state: HeatState, e: HeatLogEntry): string {
  const n = state.players[e.pid]?.name ?? '?'
  const t = trackOf(state)
  switch (e.k) {
    case 'shift': return `${n} shifts to gear ${e.v}`
    case 'move': return `${n} moves ${e.v} spaces`
    case 'stuck': return `${n} is stuck, gear 1`
    case 'adr': return `${n} takes adrenaline`
    case 'cool': return `${n} cools ${e.v}`
    case 'boost': return `${n} boosts, +${e.v}`
    case 'slip': return `${n} slipstreams ${e.v}`
    case 'corner': return `${n} pays ${e.v} at ${t.corners[e.c]?.name ?? 'corner'}`
    case 'spin': return `${n} SPINS at ${t.corners[e.c]?.name ?? 'corner'}`
    default: case 'finish': return `${n} finishes ${ord(e.v)}`
  }
}

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const [picked, setPicked] = useState<number[]>([])
  const mover = turn ? state.players[turn.pid] : null
  const mine = !!turn && turn.pid === me
  const t = trackOf(state)
  const mp = state.players[me]
  const pn = mover && turn ? paceNotes(state, turn.pid, turn.speed) : null
  const lastLog = state.log.slice(-3).reverse()
  const orderIdx = turn ? state.order.indexOf(turn.pid) : -1
  const fd = finishDist(t)
  void fd
  const col = mover ? CAR[mover.seatIndex % 6] : K.line
  const step = turn?.step ?? 'react'
  const cooldownMax = turn?.coolLeft ?? 0
  const canBoost = !!turn && !turn.boosted && (mover?.engine ?? 0) > 0
  const canAdr = !!turn && turn.adrenaline && !turn.adrUsed
  return (
    <Sheet sheet="03" title={`ROUND ${pad(state.round)} · CAR ${pad(orderIdx + 1)} OF ${pad(state.order.length)} MOVING`}>
      <TrackPanel state={state} me={me} focus={turn?.pid} route={turn && mover ? { pid: turn.pid, span: Math.max(0, turn.speed) } : undefined}
        note={mover && turn ? <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Label>Heat paid</Label>
          <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>{turn.paid > 0 ? Array.from({ length: turn.paid }, (_, i) => <Flame key={i} size={13} color={K.red} />) : <span style={{ fontSize: 10, color: K.dim }}>none yet</span>}</div>
        </div> : null} />

      {/* the mover's worksheet */}
      {mover && turn && (
        <div style={{ margin: '6px 8px 0', border: `1.5px solid ${col}`, background: 'rgba(8,42,90,0.82)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', borderBottom: `1px solid ${K.faint}` }}>
            <i style={{ width: 16, height: 16, borderRadius: '50%', background: col, color: K.ink, fontFamily: F_BIG, fontWeight: 800, fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontStyle: 'normal' }}>{mover.name[0]}</i>
            <span style={{ fontFamily: F_BIG, fontSize: 16, fontWeight: 800, letterSpacing: 1, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mine ? 'YOU' : mover.name.toUpperCase()} · GEAR {mover.gear}</span>
            <Label>Step: {step}</Label>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px' }}>
            <div style={{ display: 'flex', gap: 4, flex: 1, minWidth: 0, alignItems: 'center', overflow: 'hidden' }}>
              {mover.played.map((c, i) => <Spec key={i} card={c} w={30} h={42} />)}
              {mover.played.length === 0 && <Label>no cards revealed</Label>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', border: `1.5px solid ${K.yellow}`, padding: '3px 10px', background: 'rgba(255,210,31,0.08)' }}>
              <Label style={{ color: K.yellow }}>Speed</Label>
              <span style={{ fontFamily: F_BIG, fontSize: 32, fontWeight: 800, color: K.yellow, lineHeight: 1 }}>{turn.speed}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, width: 82 }}>
              {pn && pn.crossed.length > 0 ? pn.crossed.slice(0, 2).map((c) => (
                <div key={c.index} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9, color: c.heat > 0 ? K.red : K.green, fontFamily: F_TECH, fontWeight: 600 }}>
                  <span style={{ width: 13, height: 13, border: `1px solid currentColor`, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F_BIG, fontSize: 10 }}>{c.limit}</span>T{c.index + 1} {c.heat > 0 ? `-${c.heat}` : 'ok'}
                </div>
              )) : <Label>{pn ? `${pn.corner.name.split(' ')[0]} in ${pn.corner.away}` : ''}</Label>}
              {pn && <Label style={{ color: pn.spin ? K.red : K.dim }}>{pn.spin ? 'will spin out' : `limit ${pn.corner.limit}`}</Label>}
            </div>
          </div>
        </div>
      )}

      {/* action panel */}
      <div style={{ margin: '6px 8px 0', flexShrink: 0 }}>
        {mine && turn && step === 'react' && (
          <>
            <Label>React · {cooldownMax > 0 ? `cool ${cooldownMax}` : 'no cooldown'} · heat in engine {mp.engine}</Label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginTop: 4 }}>
              <ReactBtn title="Boost" sub="+flip · 1 heat" on={canBoost} icon={<Flame size={14} color="currentColor" />} />
              <ReactBtn title="Adrenaline" sub={canAdr ? '+1 speed, +1 cool' : 'not this round'} on={canAdr} icon={<span style={{ fontFamily: F_BIG, fontSize: 16 }}>+1</span>} />
              <ReactBtn title="Cool down" sub={cooldownMax > 0 ? `${cooldownMax} left` : 'none left'} on={cooldownMax > 0} icon={<span style={{ fontFamily: F_BIG, fontSize: 16 }}>-H</span>} />
              <button style={{ ...PRIMARY, height: 44, fontSize: 22 }}>Go ▸</button>
            </div>
          </>
        )}
        {mine && turn && step === 'slipstream' && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
            <div style={{ flex: 1 }}><Label>Slipstream open</Label><div style={{ fontFamily: F_BIG, fontSize: 18, fontWeight: 800, marginTop: 3 }}>TAKE +2 SPACES, NO SPEED?</div></div>
            <button style={{ ...PRIMARY, width: 92, height: 44, fontSize: 18 }}>Draft</button>
            <button style={{ ...GHOST, width: 70, height: 44, fontSize: 16 }}>Hold</button>
          </div>
        )}
        {mine && turn && step === 'discard' && (
          <>
            <Label>Discard any, then draw to 7 · {picked.length} marked</Label>
            <div style={{ display: 'flex', gap: 4, marginTop: 8, justifyContent: 'space-between' }}>
              {mp.hand.map((c, i) => <div key={i} style={{ flex: 1, display: 'flex', justifyContent: 'center' }}><CardSlot card={c} selected={picked.includes(i)} onClick={() => setPicked((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} /></div>)}
            </div>
            <button style={{ ...PRIMARY, width: '100%', height: 44, fontSize: 20, marginTop: 8 }}>Done · draw</button>
          </>
        )}
        {!mine && (
          <div style={{ border: `1.5px dashed ${K.dim}`, padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Stamp size={10} rot={-2} color={K.cyan}>Standby</Stamp>
            <span style={{ fontSize: 11, color: K.dim }}>{mover?.name ?? 'Next car'} is driving. Your turn is {orderIdx >= 0 ? `after car ${pad(state.order.indexOf(me) + 1)}` : 'next'}.</span>
          </div>
        )}
      </div>

      {/* race log */}
      <div style={{ margin: '6px 8px 8px', borderTop: `1.5px solid ${K.line}`, paddingTop: 4, flexShrink: 0, minHeight: 0 }}>
        <Label>Race log</Label>
        <div style={{ marginTop: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {lastLog.map((e, i) => <div key={e.n} style={{ fontSize: 10, letterSpacing: 0.3, color: i ? K.dim : K.line, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><span style={{ color: K.yellow }}>{pad(e.n % 100)}</span> {logLine(state, e)}</div>)}
        </div>
      </div>
    </Sheet>
  )
}

function ReactBtn({ title, sub, on, icon }: { title: string; sub: string; on: boolean; icon: React.ReactNode }) {
  return (
    <button style={{ ...GHOST, height: 44, display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px', textAlign: 'left', opacity: on ? 1 : 0.35, borderColor: on ? K.line : K.faint, color: on ? K.line : K.dim }}>
      <span style={{ width: 28, height: 28, border: `1.5px solid ${K.yellow}`, color: K.yellow, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 16, lineHeight: 1 }}>{title}</span>
        <span style={{ fontSize: 8, fontFamily: F_TECH, letterSpacing: 0.5, fontWeight: 500, textTransform: 'none', color: K.dim, whiteSpace: 'nowrap' }}>{sub}</span>
      </span>
    </button>
  )
}

const design = { Lobby, Plan, Resolve } satisfies HeatDesign
export default design
