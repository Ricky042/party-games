// Heat design N, "Volcanic Isle": a painted tropical volcano island at dusk. A lava-streaked volcano with an ash plume and rising
// embers, jungle palms, a turquoise lagoon, a pit hut with lanterns. The circuit is a little black-sand island floating in the
// lagoon (no frame: the world shows around it); panels are carved basalt with a glowing lava seam, bamboo and brass.
// Craft pieces live in ./n/ (kit, Scene, Circuit, isle.css).
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatPlayer, HeatState } from '../../types/heat'
import { addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { Bolt, C, CarIcon, CarShape, Chevrons, Dial, FD, FU, Flame, HeatCardFace, HexSign, Stud, StoneButton, Wave, colorOf, label, safeBottom, safeTop, useSize } from './n/kit'
import { Scene } from './n/Scene'
import { Circuit, mapView } from './n/Circuit'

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

function Root({ hzPx, variant, children }: { hzPx: (h: number) => number; variant?: 'lobby' | 'play'; children: (s: { w: number; h: number }) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} className="dn dn-noscroll" style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: C.bone, background: C.ink }}>
      {s.h > 0 && <Scene hz={hzPx(s.h)} variant={variant} />}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}

/** Height of the strip of painted world left clear between the top bar and the circuit. */
const windowH = (h: number) => Math.round(h < 720 ? 34 : h * 0.105)
const playHz = (h: number) => 54 + windowH(h)

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 4px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <div className="dn-rise n-bamboo" style={{ padding: '3px 16px 4px 14px', borderRadius: 12 }}>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 20, lineHeight: 1.05, letterSpacing: 0.1, color: '#2E1D06' }}>{title}</div>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 12, color: '#7A2E0E' }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

const pill = { background: 'linear-gradient(180deg, #3A322D, #17120F)', borderRadius: 99, padding: '5px 11px', display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 0 0 1.5px #0A0807, 0 8px 14px rgba(0,0,0,.5), inset 0 1.5px 0 rgba(255,200,150,.22)' } as const

/** The island map floats in the lagoon, sized to the room left between the bars (portrait or landscape, whichever is bigger). */
function IslandZone({ state, me, activeId, nextCorner, pad, children, bottom }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; children?: ReactNode; bottom?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const aw = w - pad * 2, ah = h - 6
  const vp = mapView(false), vl = mapView(true)
  const sP = Math.min(aw / vp.w, ah / vp.h), sL = Math.min(aw / vl.w, ah / vl.h)
  const land = sL > sP * 1.03
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      {w > 0 && h > 0 && <Circuit state={state} w={aw} h={ah} land={land} meId={me} activeId={activeId} nextCorner={nextCorner} />}
      {children}
      {bottom}
    </div>
  )
}

function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div className="n-basalt" style={{ flex: 'none', borderRadius: '26px 26px 0 0', padding: `15px ${pad}px calc(${safeBottom} + 10px)`, boxShadow: '0 0 0 1.5px #0A0807, 0 -12px 28px rgba(0,0,0,.55), inset 0 1.5px 0 rgba(255,200,150,.22)' }}>
      <div className="n-bamboo" style={{ position: 'absolute', left: 22, right: 22, top: -6, height: 11, borderRadius: 11 }} />
      <Stud style={{ left: 8, top: 14 }} /><Stud style={{ right: 8, top: 14 }} />
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ pace notes and standings */

function PaceBanner({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <div className="n-basalt dn-rise" style={{ padding: '6px 10px', display: 'flex', alignItems: 'center', gap: 10, background: 'linear-gradient(180deg, rgba(58,50,45,.88), rgba(21,17,15,.9))', backdropFilter: 'blur(3px)' }}>
      <HexSign n={n.corner.limit} size={42} hot />
      <div style={{ minWidth: 0, flex: '1 1 40%' }}>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 18, lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.glow }}>{n.corner.name}</div>
        <div style={{ fontSize: 12, fontWeight: 700, color: C.boneDim, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.corner.away} ahead · lap {n.lap}/{n.laps}</div>
      </div>
      <div style={{ flex: '1 1 46%', minWidth: 0, borderLeft: '1.5px solid rgba(255,180,90,.25)', paddingLeft: 10, fontSize: 12, fontWeight: 700, lineHeight: 1.3, color: n.spin ? C.red : C.boneDim }}>
        {n.spin ? 'Not enough Heat: you will spin out!' : n.crossed.length === 0 ? `Clear road at speed ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? '#FF8A5A' : C.green }}>{c.heat ? `−${c.heat} Heat` : 'free'}</b></div>
        ))}
      </div>
    </div>
  )
}

function StandingsRow({ state, me }: { state: HeatState; me: string }) {
  const rows = standings(state)
  return (
    <div className="dn-rise" style={{ ['--i' as string]: 1, display: 'flex', gap: 4 }}>
      {rows.map((r) => {
        const p = state.players[r.id], you = r.id === me
        return (
          <div key={r.id} className="n-basalt" style={{ flex: 1, minWidth: 0, borderRadius: 11, padding: '3px 2px 3px', textAlign: 'center', boxShadow: you ? '0 0 0 2px #FFB63A, 0 0 14px 2px rgba(255,140,40,.6), 0 6px 10px rgba(0,0,0,.5)' : undefined }}>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
              <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, lineHeight: 1, color: r.place === 1 ? C.glow : C.boneDim, textShadow: r.place === 1 ? '0 0 8px rgba(255,180,60,.9)' : 'none' }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={16} />
            </div>
            <div style={{ fontSize: 10.5, fontWeight: 800, lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: you ? C.glow : C.bone }}>{short(p.name, 7)}</div>
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ gear track */

function GearTrack({ p, gear, setGear, w, locked }: { p: HeatPlayer; gear: HeatGear; setGear: (g: HeatGear) => void; w: number; locked: boolean }) {
  const legal = legalGears(p)
  const cost = legal.find((l) => l.gear === gear)?.heat ?? 0
  const innerW = w - 14
  const kw = innerW / 4
  const kn = Math.min(40, kw - 4)
  return (
    <div style={{ width: w, flex: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ ...label, fontSize: 13, textAlign: 'center', color: C.glow, display: 'flex', justifyContent: 'center', gap: 6, alignItems: 'center' }}>
        <span>Gear</span>
        {cost > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#FF9A6A' }}>shift <Flame size={10} still />−{cost}</span>}
      </div>
      <div style={{ position: 'relative', height: kn + 12, borderRadius: 99, padding: 6, background: 'linear-gradient(180deg, #0C0908, #231C18)', boxShadow: 'inset 0 3px 8px rgba(0,0,0,.85), 0 0 0 3px #B88F40, 0 0 0 4.5px #4A300C, 0 4px 8px rgba(0,0,0,.5)' }}>
        {([1, 2, 3, 4] as HeatGear[]).map((g) => <span key={g} style={{ position: 'absolute', top: 6 + (kn - 24) / 2 + 0, left: 7 + (g - 1) * kw + (kw - 24) / 2, width: 24, height: 24, borderRadius: 24, background: '#050403', boxShadow: 'inset 0 2px 4px #000, 0 1px 0 rgba(255,200,140,.25)' }} />)}
        <span className="dn-knob" style={{ position: 'absolute', top: 6, left: 7 + (gear - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, background: 'radial-gradient(circle at 36% 28%, #FFF8D0, #FFC040 40%, #FF6A1A 78%, #C8300A)', boxShadow: '0 0 0 2px #FFE9A8, 0 0 18px 5px rgba(255,130,30,.85), 0 3px 3px rgba(0,0,0,.6)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g), on = g === gear
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
              style={{ position: 'absolute', top: 6, left: 7 + (g - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, border: 0, padding: 0, background: 'transparent', cursor: ok ? 'pointer' : 'default', fontFamily: FD, fontWeight: 800, fontSize: kn * 0.58, color: on ? '#3A1204' : ok ? '#E8D4A8' : '#5A4E45', textShadow: on ? '0 1px 0 rgba(255,255,255,.6)' : '0 -1px 0 rgba(0,0,0,.7)' }}>
              {g}
              {ok && ok.heat > 0 && !on && <span style={{ position: 'absolute', right: -2, top: -5, width: 13, height: 13, borderRadius: 13, background: '#FF5A1A', boxShadow: '0 0 7px rgba(255,100,30,.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, lineHeight: 1, color: '#fff' }}>1</span>}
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
  return (
    <div key={hand.join('')} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: Math.round(cw * 1.42) + 10, marginTop: -12 }}>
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
  <div style={{ background: 'linear-gradient(180deg, #0A0706, #1C1613)', borderRadius: 16, padding: '2px 6px 0', marginTop: 26, boxShadow: 'inset 0 6px 12px rgba(0,0,0,.85), 0 0 0 2px #8F6B2A, 0 0 0 3.5px #3F2A0B' }}>{children}</div>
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
  const mapH = Math.max(40, row.h - (small ? 40 : 46))
  const mapW = Math.min(Math.floor(mapH * 0.74), cardW - 14)
  const tileH = small ? 46 : 56
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      <Root variant="lobby" hzPx={(hh) => Math.round(Math.max(150, Math.min(250, hh * 0.27)))}>
        {({ h: hh }) => {
          const zone = Math.round(Math.max(150, Math.min(250, hh * 0.27)))
          return (
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 8 : 14}px) ${pad}px calc(${safeBottom} + 12px)`, gap: small ? 8 : 11 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flex: 'none', height: zone - (small ? 8 : 14) - 6 }}>
                <div className="dn-rise">
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 58 : 80, lineHeight: 1, paddingBottom: 2, letterSpacing: 1, background: 'linear-gradient(180deg, #FFF8D0 8%, #FFC040 40%, #FF5A1A 78%, #A8200A)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 3px 0 #4A1204) drop-shadow(0 0 16px rgba(255,100,30,.85))' }}>HEAT</div>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 14 : 17, color: '#FFE9B8', marginTop: 6, textShadow: '0 2px 6px rgba(0,0,0,.9)' }}>Pedal to the Metal</div>
                </div>
                <div className="dn-rise" style={{ ['--i' as string]: 1, position: 'relative', paddingTop: 16 }}>
                  <i style={{ position: 'absolute', left: 14, top: 0, width: 2, height: 18, background: '#5A3F16' }} /><i style={{ position: 'absolute', right: 14, top: 0, width: 2, height: 18, background: '#5A3F16' }} />
                  <div className="n-bamboo" style={{ textAlign: 'center', padding: small ? '4px 16px 6px' : '6px 18px 8px', borderRadius: 14 }}>
                    <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 12, color: '#7A2E0E' }}>Room code</div>
                    <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 28 : 34, letterSpacing: w < 400 ? 2 : 4, lineHeight: 1, color: '#2E1D06' }}>{st.roomCode}</div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#14583A' }}>tap to share</div>
                  </div>
                </div>
              </div>

              <div className="n-basalt dn-rise" style={{ ['--i' as string]: 2, flex: 'none', borderRadius: 20, padding: small ? '8px 10px 11px' : '10px 12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 5 : 8 }}>
                  <span style={{ ...label, fontSize: 18, color: C.glow }}>The grid</span>
                  <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 13, color: C.boneDim }}>{ids.length} of 6 cars</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 8, rowGap: small ? 5 : 8 }}>
                  {slots.map((id, i) => {
                    const p = id ? st.players[id] : null
                    const stag = i % 2 === 1 ? (small ? 6 : 12) : 0
                    if (!p) return (
                      <button key={i} onClick={() => upd(addBot(st, 'medium'))} className="dn-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, borderRadius: 13, border: '2px dashed rgba(221,191,112,.55)', background: 'rgba(221,191,112,.06)', color: '#E8D4A0', fontFamily: FD, fontWeight: 800, fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                        <span style={{ fontSize: 22, lineHeight: 1 }}>+</span> Add a bot
                      </button>
                    )
                    const you = p.id === me
                    const lv = p.bot === 'hard' ? 3 : p.bot === 'medium' ? 2 : 1
                    return (
                      <div key={i} className="dn-rise" style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH }}>
                        <div style={{ height: '100%', borderRadius: 13, padding: '0 9px 0 8px', display: 'flex', alignItems: 'center', gap: 8, position: 'relative', background: 'linear-gradient(180deg, #4A403A, #2A231F)', boxShadow: you ? '0 0 0 2.5px #FFB63A, 0 0 16px 3px rgba(255,140,40,.6), inset 0 1.5px 0 rgba(255,200,150,.25)' : '0 0 0 1.5px #0A0807, inset 0 1.5px 0 rgba(255,200,150,.2), 0 3px 6px rgba(0,0,0,.5)' }}>
                          <span style={{ width: 5, alignSelf: 'stretch', margin: '7px 0', borderRadius: 3, background: colorOf(p.seatIndex), boxShadow: `0 0 8px ${colorOf(p.seatIndex)}` }} />
                          <CarIcon color={colorOf(p.seatIndex)} size={small ? 30 : 36} />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 18, lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.bone }}>{p.name}</div>
                            {p.bot ? (
                              <button onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: 3, cursor: 'pointer', fontWeight: 800, fontSize: 12, color: C.boneDim }}>
                                Bot {[1, 2, 3].map((k) => <span key={k} style={{ opacity: k <= lv ? 1 : 0.25, display: 'flex' }}><Flame size={9} still /></span>)}
                                <span style={{ color: lv === 3 ? '#FF8A5A' : C.boneDim }}>{p.bot}</span>
                              </button>
                            ) : <div style={{ fontWeight: 800, fontSize: 12, color: C.boneDim }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>}
                          </div>
                          {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, width: 20, height: 20, borderRadius: 20, background: 'rgba(255,255,255,.1)', color: C.boneDim, fontWeight: 800, fontSize: 12, lineHeight: '20px', padding: 0, cursor: 'pointer' }}>×</button>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'stretch' }}>
                {row.h > 0 && (['usa', 'gb'] as const).map((id, k) => {
                  const t = HEAT_TRACKS[id], on = st.settings.track === id
                  return (
                    <button key={id} onClick={() => upd(setTrack(st, id))} className="dn-rise" style={{ ['--i' as string]: k + 9, flex: 1, minWidth: 0, padding: '6px 6px 5px', display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative', border: 0, borderRadius: 18, background: 'linear-gradient(180deg, #123C46, #082630)', transform: on ? 'translateY(-3px)' : 'none', boxShadow: on ? '0 0 0 3px #FFB63A, 0 0 22px 5px rgba(255,130,30,.6), 0 8px 12px rgba(0,0,0,.5)' : '0 0 0 1.5px #0A0807, 0 6px 10px rgba(0,0,0,.5)', filter: on ? 'none' : 'saturate(.7) brightness(.85)', transition: 'transform .25s, filter .25s' }}>
                      <div style={{ lineHeight: 0 }}><Circuit state={st} w={mapW} h={mapH} trackId={id} showCars={false} minimal /></div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 19, lineHeight: 1, color: on ? C.glow : C.bone }}>{t.name}</div>
                        <div style={{ fontWeight: 700, fontSize: 12.5, color: C.boneDim }}>{t.laps} laps · {t.corners.length} corners</div>
                      </div>
                      {on && <span className="n-brass" style={{ position: 'absolute', top: 7, right: 8, borderRadius: 99, fontFamily: FD, fontWeight: 800, fontSize: 11, padding: '1px 8px', color: '#3A2509' }}>Chosen</span>}
                    </button>
                  )
                })}
              </div>

              <div className="dn-rise" style={{ ['--i' as string]: 11, flex: 'none' }}>
                <StoneButton big disabled={ids.length < 2} style={{ width: '100%' }}><Flame size={24} /> Start the race</StoneButton>
              </div>
            </div>
          )
        }}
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
    <Root hzPx={playHz}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(66, Math.min(100, Math.round(w * 0.215)))
        const gateW = w - pad * 2 - D * 2 - 14
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={
                <div style={pill}>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', opacity: o.plan ? 1 : 0.4, display: 'flex' }}><CarIcon color={colorOf(o.seatIndex)} size={19} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: '#4DFFB0', boxShadow: '0 0 6px #4DFFB0' }} />}</span>)}
                  <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 13, marginLeft: 2 }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1} locked</span>
                </div>
              } />
            <div style={{ height: windowH(h), flex: 'none' }} />
            <div style={{ padding: `0 ${pad}px 0`, flex: 'none' }}><PaceBanner state={state} me={me} speed={mid} shiftHeat={shiftHeat} /></div>
            <IslandZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index} />
            <div style={{ padding: `0 ${pad}px 8px`, flex: 'none' }}><StandingsRow state={state} me={me} /></div>
            <Cockpit pad={pad}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
                <Dial value={mid} max={20} size={D} label="Speed" display={speedTxt} sub={prev.stress > 0 ? 's' : undefined} range={prev.stress > 0 ? [prev.min, prev.max] : undefined} />
                <GearTrack p={p} gear={gear} setGear={setGear} w={gateW} locked={locked} />
                <Dial value={heatLeft} max={6} size={D} label="Heat" display={`${heatLeft}`} redTo={1} glow />
              </div>
              <Tray><Hand hand={p.hand} w={w - pad * 2 - 30} maxH={h < 700 ? 82 : 108} selected={chosenIdx} setPick={tap} dimHeat={!cluttered} /></Tray>
              <div style={{ minHeight: 16, fontFamily: FD, fontWeight: 800, fontSize: 14, textAlign: 'center', color: '#F3C98A', margin: '5px 0 6px' }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <StoneButton big tone={locked ? 'bamboo' : 'lava'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={20} /> Lock in · speed {speedTxt}</>}
              </StoneButton>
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
void logLine

function NowMoving({ state, pid, w, speedBonus }: { state: HeatState; pid: string; w: number; speedBonus: number }) {
  const p = state.players[pid]
  const t = trackOf(state)
  const turn = state.turn
  if (!p) return null
  const crossed = turn ? cornersCrossed(t, turn.from, p.dist) : []
  const n = Math.max(1, p.played.length)
  const cw = Math.max(26, Math.min(48, Math.floor((w * 0.5 - 3 * (n - 1)) / n)))
  const speed = (turn?.speed ?? 0) + speedBonus
  const next = paceNotes(state, pid, 0, 0)
  return (
    <div className="n-basalt dn-rise" style={{ padding: '7px 10px 8px', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <CarIcon color={colorOf(p.seatIndex)} size={30} />
        <div style={{ minWidth: 0, overflow: 'hidden', flex: '0 1 34%' }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 18, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.bone }}>{p.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.2, color: C.boneDim, whiteSpace: 'nowrap' }}>Gear {p.gear}{turn && <><br />space {turn.from}→{p.dist}</>}</div>
        </div>
        <div style={{ flex: 1, display: 'flex', justifyContent: 'center', gap: 3, padding: '4px 4px 2px', background: 'linear-gradient(#0A0706, #1C1613)', borderRadius: 10, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.8), 0 0 0 1.5px #5C3F13' }}>
          {p.played.length === 0 && <span style={{ alignSelf: 'center', fontSize: 12, fontWeight: 700, color: C.boneDim, padding: '8px 0' }}>Cards not shown yet</span>}
          {p.played.map((c, i) => <div key={`${pid}${i}`} className="dn-flip" style={{ ['--i' as string]: i }}><HeatCardFace kind={c} w={cw} still /></div>)}
        </div>
        <div style={{ textAlign: 'center', lineHeight: 0.85, minWidth: 46 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 40, color: C.hot, textShadow: '0 0 12px rgba(255,120,30,.95), 0 2px 0 #7A2A08' }}>{speed}</div>
          <div style={{ ...label, fontSize: 11, color: '#F3B76B', marginTop: 2 }}>speed{turn?.boosted ? ' · boost' : ''}</div>
        </div>
      </div>
      <div style={{ borderTop: '1.5px solid rgba(255,180,90,.22)', paddingTop: 5, fontSize: 12, fontWeight: 700, color: C.boneDim, display: 'flex', flexWrap: 'wrap', gap: '3px 14px', alignItems: 'center', minHeight: 24 }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: C.glow }}>{short(next.corner.name, 14)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <span key={c.index} style={{ display: 'flex', alignItems: 'center', gap: 5 }}><HexSign n={c.corner.limit} size={22} /><span style={{ color: C.bone }}>{short(c.corner.name, 12)}</span><b style={{ color: heat ? '#FF8A5A' : C.green, display: 'flex', alignItems: 'center', gap: 2 }}>{heat ? <><Flame size={11} still />−{heat} Heat</> : 'free'}</b></span>
        })}
        {turn && turn.spun >= 0 && <span className="dn-stamp" style={{ ...label, display: 'inline-block', fontSize: 15, color: '#FF6A4A', border: '2px solid #FF6A4A', borderRadius: 6, padding: '0 7px', boxShadow: '0 0 10px rgba(255,80,40,.5)' }}>Spun out</span>}
      </div>
    </div>
  )
}

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} className="dn-btn" style={{ border: 0, borderRadius: 13, display: 'flex', alignItems: 'center', gap: 2, padding: '4px 5px', textAlign: 'left', minWidth: 0, overflow: 'hidden', minHeight: 44, cursor: disabled ? 'default' : 'pointer', position: 'relative',
    background: disabled ? 'linear-gradient(#3A3430, #231E1B)' : on ? 'linear-gradient(#FFF0A8, #FFB63A 50%, #FF7A1F)' : 'linear-gradient(#F6E3A0, #DDBF70 50%, #A27A32)', color: disabled ? '#7A6E64' : '#3A1E06',
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.6), 0 0 0 1.5px #0A0807' : `0 0 0 1.5px #0A0807, 0 4px 0 ${on ? '#7A2A08' : '#5C3F13'}, 0 9px 12px rgba(0,0,0,.45), inset 0 1.5px 0 rgba(255,255,255,.75)${on ? ', 0 0 16px 3px rgba(255,130,30,.6)' : ''}` }}>
    <span style={{ width: 20, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: FD, fontWeight: 800, fontSize: 13, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, opacity: 0.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
    </span>
  </button>
)

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = hashParam('who') === 'other' ? false : turn?.pid === me || !!stepQ
  const p = state.players[me]
  const moverId = mine ? me : turn?.pid && turn.pid !== me ? turn.pid : state.order.find((id) => id !== me) ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [cool, setCool] = useState(0)
  const [discard, setDiscard] = useState<number[]>([])
  const cd = turn ? turn.coolLeft : 0
  const bonus = (boosted && !turn?.boosted ? 2 : 0) + (adr ? 1 : 0)
  return (
    <Root hzPx={playHz}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(52, Math.min(78, Math.round(w * 0.155)))
        const mover = state.players[moverId]
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub={step === 'discard' && mine ? 'Draw up' : step === 'slipstream' && mine ? 'Slipstream' : 'The cars move'}
              right={
                <div style={{ ...pill, gap: 4, padding: '4px 8px' }}>
                  {state.order.map((id, i) => {
                    const o = state.players[id], on = id === moverId
                    return (
                      <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 5px', borderRadius: 99, background: on ? 'linear-gradient(#FFF0A8, #FFB63A)' : 'transparent', opacity: i < state.turnIdx ? 0.5 : 1, color: on ? '#3A1204' : C.bone, boxShadow: on ? '0 0 12px rgba(255,160,50,.9)' : 'none' }}>
                        <CarIcon color={colorOf(o.seatIndex)} size={16} />
                        <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 12 }}>{i + 1}</span>
                      </span>
                    )
                  })}
                </div>
              } />
            <div style={{ height: windowH(h), flex: 'none' }} />
            <IslandZone state={state} me={me} pad={pad} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index} />
            <div style={{ padding: `0 ${pad}px 8px`, flex: 'none' }}><NowMoving state={state} pid={moverId} w={w - pad * 2} speedBonus={mine && step === 'react' ? bonus : 0} /></div>
            <Cockpit pad={pad}>
              {mine && step === 'react' && turn && (
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Dial value={turn.speed + bonus} max={20} size={D} label="Speed" display={`${turn.speed + bonus}`} />
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Chevrons size={22} color="#3A1E06" />} title="Boost" sub={turn.boosted ? 'used' : boosted ? 'on · −1 Heat' : 'costs 1 Heat'} />
                    <ReactBtn on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<Bolt size={20} color={!turn.adrenaline || turn.adrUsed ? '#7A6E64' : '#3A1E06'} />} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                    <ReactBtn on={cool > 0} disabled={cd < 1} onClick={() => setCool((c) => (c >= cd ? 0 : c + 1))} icon={<Wave size={21} color={cd < 1 ? '#7A6E64' : '#0E5A66'} />} title="Cool down" sub={cd > 0 ? `${cool} of ${cd} Heat` : `none in ${p.gear}th`} />
                    <StoneButton tone="lagoon" style={{ minHeight: 44, fontSize: 21 }}>Go <Chevrons size={20} color="#033A34" /></StoneButton>
                  </div>
                  <Dial value={Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))} max={6} size={D} label="Heat" display={`${Math.max(0, p.engine - (boosted && !turn.boosted ? 1 : 0))}`} redTo={1} glow />
                </div>
              )}
              {mine && step === 'slipstream' && (
                <div style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <div style={{ position: 'relative', width: 66, height: 66, flex: 'none', borderRadius: 16, background: 'linear-gradient(#0A0706,#1C1613)', boxShadow: 'inset 0 3px 8px rgba(0,0,0,.85), 0 0 0 2px #8F6B2A', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {[0, 1, 2].map((k) => <span key={k} style={{ position: 'absolute', top: 8 + k * 3, left: 8 + k * 14, width: 18 - k * 3, height: 2.5, borderRadius: 3, background: `rgba(127,232,214,${0.8 - k * 0.2})` }} />)}
                      <svg width="28" height="46" viewBox="-3.4 -6.4 6.8 12.8" style={{ position: 'relative', overflow: 'visible' }}><g className="dn-flash"><path d="M-3 -6.2 L0 -9 L3 -6.2" fill="none" stroke="#7FE8D6" strokeWidth=".7" /></g><g transform="translate(0 1)"><circle className="dn-puff" cx="0" cy="6" r="1.8" fill="#B9ADA4" /><circle className="dn-puff" cx="0.8" cy="6" r="1.8" fill="#B9ADA4" style={{ ['--dl' as string]: '-.5s' }} /></g><g transform="translate(0 1)"><CarShape color={colorOf(p.seatIndex)} number={p.seatIndex + 1} /></g></svg>
                    </div>
                    <div>
                      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 24, lineHeight: 1, color: C.glow }}>Slipstream?</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 3, color: '#E8D8B0', lineHeight: 1.3 }}>You are tucked in the ash of another car: 2 more spaces for free, with no extra speed.</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <StoneButton tone="lagoon" big style={{ flex: 1 }}>Draft +2</StoneButton>
                    <StoneButton tone="bamboo" big style={{ flex: 1 }}>Stay put</StoneButton>
                  </div>
                </div>
              )}
              {mine && step === 'discard' && (
                <div style={{ position: 'relative' }}>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 20, color: C.glow, marginBottom: 6 }}>Discard any cards, then draw to 7</div>
                  <Tray><Hand hand={p.hand} w={w - pad * 2 - 30} maxH={h < 700 ? 82 : 108} selected={discard} setPick={(i) => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} /></Tray>
                  <div style={{ height: 8 }} />
                  <StoneButton big style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</StoneButton>
                </div>
              )}
              {!mine && (
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Dial value={p.engine} max={6} size={D} label="Heat" display={`${p.engine}`} redTo={1} glow />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 22, color: C.glow }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#E8D8B0', marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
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
