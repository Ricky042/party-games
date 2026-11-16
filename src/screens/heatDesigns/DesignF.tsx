// Heat design F, "Painted Valley": a warm painted countryside; the circuit is a dirt-and-asphalt road through hills, hedgerows
// and farmland; cars are lacquered toys; cards are printed on warm paper; the driver sits at a wooden dashboard with brass dials.
// Static renders of the state, with local taps so it feels alive. Craft pieces live in ./f/.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatPlayer, HeatState } from '../../types/heat'
import { HEAT_COOLDOWN, addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { speedOf, isPlayable } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { CarIcon, Dial, FD, FU, Flame, P, PaintedButton, PrintedCard, Scene, Screw, colorOf, paperStyle, safeBottom, safeTop, useSize, woodStyle } from './f/kit'
import { TrackMap } from './f/trackArt'

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)

/* ------------------------------------------------------------------ shared frame pieces */

function Root({ children, road, horizon, onSize }: { children: (s: { w: number; h: number }) => ReactNode; road?: boolean; horizon?: number; onSize?: never }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  void onSize
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontFamily: FU, color: P.ink, background: '#5E5AA6' }}>
      <Scene road={road} horizon={horizon} />
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}

const chipStyle = (on = false) => ({ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 99, fontFamily: FD, fontWeight: 800, fontSize: 11.5, letterSpacing: 0.3, background: on ? P.gold : 'rgba(43,34,51,.72)', color: on ? P.ink : P.cream, boxShadow: '0 2px 0 rgba(0,0,0,.25)' }) as const

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 4px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <div style={{ ...woodStyle, borderRadius: 12, padding: '5px 12px 6px', position: 'relative', boxShadow: `0 3px 0 ${P.woodDeep}, 0 8px 12px rgba(30,16,40,.35), inset 0 0 0 1.5px ${P.brass}` }}>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, lineHeight: 1.05, color: P.brassLit, letterSpacing: 0.2 }}>{title}</div>
        <div style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.8, letterSpacing: 0.5, textTransform: 'uppercase' }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

/** The map in a gap of its own, with side panels (portrait map) or a row of panels underneath (landscape map): whichever fits bigger. */
function MapZone({ state, me, activeId, nextCorner, pad, panels, infoH = 150 }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ((pw: number) => ReactNode)[]; infoH?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8
  const aw0 = w - pad * 2
  const ah0 = h
  const sP = Math.min((aw0 * 0.54) / 112, ah0 / 152)
  const sL = Math.min(aw0 / 152, (ah0 - infoH - gap) / 112)
  const land = sL > sP * 1.04
  const mapW = land ? aw0 : Math.floor(112 * sP)
  const mapH = land ? ah0 - infoH - gap : ah0
  const asideW = land ? Math.floor((aw0 - gap * (panels.length - 1)) / panels.length) : aw0 - Math.floor(112 * sP) - gap
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px`, display: 'flex', flexDirection: land ? 'column' : 'row', gap, alignItems: land ? 'center' : 'stretch', justifyContent: land ? 'safe center' : 'flex-start' }}>
      {w > 0 && (
        <>
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', width: land ? '100%' : mapW }}>
            <div style={{ borderRadius: 18, padding: 4, background: P.cream, boxShadow: '0 3px 0 rgba(150,112,60,.5), 0 12px 22px rgba(46,30,70,.4)', lineHeight: 0 }}>
              <TrackMap state={state} w={mapW - 8} h={mapH - 8} land={land} meId={me} activeId={activeId} nextCorner={nextCorner} />
            </div>
          </div>
          <div style={{ flex: land ? 'none' : 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: land ? 'row' : 'column', gap, width: land ? '100%' : undefined, paddingBottom: 10 }}>
            {panels.map((p, i) => <div key={i} style={{ flex: i === panels.length - 1 ? 1 : 'none', minHeight: 0, minWidth: 0, width: land ? asideW : undefined, display: 'flex', flexDirection: 'column' }}>{p(asideW)}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ ...woodStyle, flex: 'none', position: 'relative', borderRadius: '22px 22px 0 0', padding: `12px ${pad}px calc(${safeBottom} + 10px)`, boxShadow: `0 -4px 0 ${P.brass}, 0 -10px 22px rgba(30,16,40,.45), inset 0 3px 0 rgba(255,235,200,.25)` }}>
      <Screw style={{ top: 6, left: 8 }} /><Screw style={{ top: 6, right: 8 }} />
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ standings, pace notes */

function Standings({ state, me, compact }: { state: HeatState; me: string; compact?: boolean }) {
  const rows = standings(state)
  return (
    <div style={{ ...paperStyle, padding: '7px 8px 6px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: P.inkSoft, marginBottom: 3 }}>Standings</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 1 : 2, flex: 1, justifyContent: 'space-between' }}>
        {rows.map((r) => {
          const p = state.players[r.id]
          const you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '1px 5px 1px 4px', borderRadius: 8, background: you ? 'rgba(255,226,122,.65)' : 'transparent', minHeight: 20 }}>
              <span style={{ width: 13, fontFamily: FD, fontWeight: 800, fontSize: 13, color: P.inkSoft }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={17} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span style={{ fontSize: 10.5, fontWeight: 700, color: P.inkSoft, whiteSpace: 'nowrap' }}>L{r.lap} · {r.space}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const LimitSign = ({ n, size = 38 }: { n: number; size?: number }) => (
  <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: P.cream, border: `${Math.max(3, size * 0.1)}px solid ${P.red}`, boxShadow: '0 2px 0 rgba(0,0,0,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FD, fontWeight: 800, fontSize: size * 0.46, color: P.ink }}>{n}</span>
)

function PaceCard({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <div style={{ ...paperStyle, padding: '8px 9px', flex: 'none' }}>
      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: P.inkSoft, marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
        <span>Pace notes</span><span>Lap {n.lap}/{n.laps}</span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <LimitSign n={n.corner.limit} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 14.5, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.corner.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: P.inkSoft }}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: `1.5px dashed ${P.edge}`, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: n.spin ? P.red : P.inkSoft }}>
        {n.spin ? 'Not enough Heat: spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? P.red : '#3E8A55' }}>{c.heat ? `−${c.heat} Heat` : 'free'}</b></div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ the gear gate */

function GearGate({ p, gear, setGear, w, locked }: { p: HeatPlayer; gear: HeatGear; setGear: (g: HeatGear) => void; w: number; locked: boolean }) {
  const legal = legalGears(p)
  const knob = Math.max(30, Math.min(44, Math.floor((w - 16 - 18) / 4)))
  return (
    <div style={{ width: w, flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5 }}>
      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 10.5, letterSpacing: 2, color: P.brassLit, textAlign: 'center' }}>GEAR · NOW {p.gear}</div>
      <div style={{ background: `linear-gradient(${P.woodDeep}, #24140D)`, borderRadius: 99, padding: '7px 8px', display: 'flex', justifyContent: 'space-between', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.6), 0 1px 0 rgba(255,235,200,.25)' }}>
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g)
          const on = g === gear
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
              style={{ position: 'relative', width: knob, height: knob, borderRadius: knob, border: 0, padding: 0, cursor: ok ? 'pointer' : 'default', fontFamily: FD, fontWeight: 800, fontSize: knob * 0.5, color: on ? P.ink : ok ? P.brassDark : '#6A5238',
                background: on ? `radial-gradient(circle at 35% 28%, #FFF6C8, ${P.gold} 55%, ${P.brass})` : ok ? `radial-gradient(circle at 35% 28%, ${P.brassLit}, ${P.brass} 60%, ${P.brassDark})` : 'radial-gradient(circle at 35% 28%, #7A6248, #4A3724)',
                boxShadow: on ? `0 0 0 2.5px ${P.gold}, 0 0 14px 3px rgba(255,226,122,.7), 0 3px 3px rgba(0,0,0,.5)` : '0 3px 3px rgba(0,0,0,.5), inset 0 1px 1px rgba(255,255,255,.4)', transform: on ? 'scale(1.1)' : 'none', transition: 'all .15s' }}>
              {g}
              {ok && ok.heat > 0 && <span style={{ position: 'absolute', top: -5, right: -5, background: P.red, color: '#fff', borderRadius: 99, fontSize: 9.5, padding: '1px 4px 1px 2px', display: 'flex', alignItems: 'center', boxShadow: '0 1px 2px rgba(0,0,0,.5)' }}><Flame size={9} color="#fff" />1</span>}
            </button>
          )
        })}
      </div>
      <div style={{ fontSize: 10.5, fontWeight: 700, textAlign: 'center', opacity: 0.85 }}>
        {HEAT_COOLDOWN[gear] ? `Cools ${HEAT_COOLDOWN[gear]} Heat` : 'No cooling'}{(shiftCost(p, gear) ?? 0) > 0 ? ' · Shift costs 1 Heat' : ''}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ cards */

function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) {
    const i = hand.findIndex((h, k) => h === c && !used.has(k))
    if (i >= 0) { used.add(i); out.push(i) }
  }
  return out
}

/* ------------------------------------------------------------------ LOBBY */

function Lobby({ state: initial, me }: HeatDesignProps) {
  const [st, setSt] = useState(initial)
  const upd = (n: HeatState | null) => { if (n) setSt(n) }
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const small = h < 720
  const pad = w < 400 ? 12 : 16
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) upd(setBotLevel(st, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  const trackSel = st.settings.track
  const rowRef = useRef<HTMLDivElement>(null)
  const row = useSize(rowRef)
  const cardW = Math.floor((w - pad * 2 - 8) / 2)
  const mapW = Math.max(30, Math.min(cardW - 12, Math.floor((row.h - 64) * 0.74)))
  const mapH = Math.floor(mapW / 0.74)
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      <Root road horizon={0.46}>
        {() => (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 6 : 12}px) ${pad}px calc(${safeBottom} + 12px)`, gap: small ? 7 : 10 }}>
            {/* the signboard */}
            <div style={{ display: 'flex', alignItems: 'stretch', gap: 8, flex: 'none' }}>
              <div style={{ ...woodStyle, flex: 1, borderRadius: 16, padding: small ? '6px 12px 8px' : '9px 14px 11px', position: 'relative', boxShadow: `0 4px 0 ${P.woodDeep}, 0 12px 18px rgba(30,16,40,.4), inset 0 0 0 2px ${P.brass}` }}>
                <Screw style={{ top: 5, left: 6 }} /><Screw style={{ top: 5, right: 6 }} />
                <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 30 : 38, lineHeight: 0.95, letterSpacing: 1.5, color: P.gold, textShadow: `0 3px 0 ${P.goldShadow}, 0 6px 8px rgba(0,0,0,.35)` }}>HEAT</div>
                <div style={{ fontFamily: FD, fontWeight: 700, fontSize: small ? 11.5 : 13, letterSpacing: 0.8, color: P.brassLit, marginTop: 3 }}>Pedal to the Metal</div>
              </div>
              <div style={{ ...paperStyle, width: small ? 108 : 124, padding: '8px 10px', textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.4, color: P.inkSoft, textTransform: 'uppercase' }}>Room code</div>
                <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 25 : 30, letterSpacing: 4, lineHeight: 1.05, color: P.ink }}>{st.roomCode}</div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#3E8A55' }}>tap to share</div>
              </div>
            </div>

            {/* the grid */}
            <div style={{ ...woodStyle, flex: 'none', borderRadius: 18, padding: 3, background: P.asphalt, boxShadow: '0 4px 0 #3F3544, 0 12px 20px rgba(30,16,40,.4)' }}>
              <div style={{ borderRadius: 15, padding: small ? '6px 8px 8px' : '9px 10px 10px', background: `repeating-linear-gradient(0deg, rgba(255,255,255,.035) 0 2px, transparent 2px 6px), ${P.asphalt}`, boxShadow: `inset 0 0 0 2px ${P.cream}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 4 : 6, color: P.cream }}>
                  <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 13.5, letterSpacing: 1.6 }}>THE GRID</span>
                  <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.85 }}>{ids.length} of 6 cars</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 8, rowGap: small ? 5 : 7 }}>
                  {slots.map((id, i) => {
                    const p = id ? st.players[id] : null
                    const stag = i % 2 === 1 ? (small ? 10 : 16) : 0
                    if (!p) {
                      return (
                        <button key={i} onClick={() => upd(addBot(st, 'medium'))} style={{ marginTop: stag, height: small ? 44 : 54, borderRadius: 11, border: `2px dashed ${P.cream}99`, background: 'rgba(255,255,255,.06)', color: P.cream, fontFamily: FD, fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                          <span style={{ fontSize: 20, lineHeight: 1 }}>+</span> Add a bot
                        </button>
                      )
                    }
                    const you = p.id === me
                    return (
                      <div key={i} style={{ marginTop: stag, height: small ? 44 : 54, position: 'relative' }}>
                        <div style={{ ...paperStyle, height: '100%', borderRadius: 11, padding: '0 8px 0 6px', display: 'flex', alignItems: 'center', gap: 7, boxShadow: you ? `0 0 0 2.5px ${P.gold}, 0 3px 0 ${P.goldShadow}` : '0 3px 0 rgba(150,112,60,.45)', background: you ? 'linear-gradient(#FFF6CC, #FBE9A8)' : paperStyle.background }}>
                          <span style={{ fontFamily: FD, fontWeight: 800, fontSize: 10.5, color: P.inkSoft, position: 'absolute', top: 2, right: 8 }}>P{i + 1}</span>
                          <CarIcon color={colorOf(p.seatIndex)} size={small ? 32 : 38} />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 14.5, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                            {p.bot ? (
                              <button onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, fontSize: 11, fontWeight: 800, color: P.inkSoft, cursor: 'pointer' }}>Bot · <span style={{ color: p.bot === 'hard' ? P.red : p.bot === 'medium' ? '#C98A1E' : '#3E8A55' }}>{p.bot}</span> ⟳</button>
                            ) : (
                              <div style={{ fontSize: 11, fontWeight: 800, color: P.inkSoft }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>
                            )}
                          </div>
                          {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, width: 20, height: 20, borderRadius: 20, background: 'rgba(43,34,51,.12)', color: P.inkSoft, fontWeight: 800, fontSize: 12, lineHeight: 1, cursor: 'pointer' }}>×</button>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* the track postcards */}
            <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'center' }}>
              {row.h > 0 && (['usa', 'gb'] as const).map((id) => {
                const t = HEAT_TRACKS[id]
                const on = trackSel === id
                return (
                  <button key={id} onClick={() => upd(setTrack(st, id))} style={{ ...paperStyle, flex: 1, minWidth: 0, padding: 5, display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'center', cursor: 'pointer', textAlign: 'left', transform: on ? 'translateY(-3px) rotate(-.6deg)' : 'none', transition: 'transform .18s cubic-bezier(.3,1.4,.5,1)', boxShadow: on ? `0 0 0 3px ${P.gold}, 0 5px 0 ${P.goldShadow}, 0 12px 18px rgba(30,16,40,.4)` : paperStyle.boxShadow, opacity: on ? 1 : 0.88, overflow: 'hidden', position: 'relative' }}>
                    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', lineHeight: 0 }}>
                      <TrackMap state={st} w={mapW} h={mapH} trackId={id} showCars={false} minimal />
                    </div>
                    <div style={{ minWidth: 0, textAlign: 'center', paddingBottom: 3 }}>
                      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, lineHeight: 1.05 }}>{t.name}</div>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: P.inkSoft, marginTop: 2 }}>{t.laps} laps · {t.corners.length} corners</div>
                    </div>
                    {on && <span style={{ position: 'absolute', top: 10, right: 10, background: P.gold, color: P.ink, borderRadius: 99, fontFamily: FD, fontWeight: 800, fontSize: 9.5, padding: '2px 7px', letterSpacing: 0.6 }}>CHOSEN</span>}
                  </button>
                )
              })}
            </div>

            <PaintedButton big disabled={ids.length < 2} style={{ flex: 'none' }}><Flame size={22} /> Lights out: start the race</PaintedButton>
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
  const trk = trackOf(state)
  void trk
  return (
    <Root horizon={0.3}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const gap = w < 400 ? 4 : 6
        const cw = Math.floor((w - pad * 2 - gap * 6) / 7)
        const D = Math.max(64, Math.min(98, Math.round(w * 0.2)))
        const gateW = w - pad * 2 - D * 2 - 16
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={
                <div style={{ ...chipStyle(false), gap: 6, padding: '5px 10px' }}>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', opacity: o.plan ? 1 : 0.4, display: 'flex' }}><CarIcon color={colorOf(o.seatIndex)} size={20} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: P.green, border: `1.5px solid ${P.ink}` }} />}</span>)}
                  <span style={{ fontSize: 11, marginLeft: 2 }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1} locked</span>
                </div>
              } />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index}
              panels={[() => <PaceCard state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, () => <Standings state={state} me={me} />]} />
            <Cockpit pad={pad}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <GearGate p={p} gear={gear} setGear={setGear} w={gateW} locked={locked} />
                <Dial value={mid} max={20} size={D} label="SPEED" display={prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`} sub={prev.stress > 0} />
                <Dial value={Math.max(0, p.engine - shiftHeat)} max={6} size={D} label="HEAT" display={`${Math.max(0, p.engine - shiftHeat)}`} redFrom={5} />
              </div>
              <div style={{ background: 'linear-gradient(#2A1A12, #3A2519)', borderRadius: 14, padding: `${Math.round(cw * 0.3) + 8}px ${gap + 2}px 8px`, display: 'flex', gap, alignItems: 'flex-end', justifyContent: 'center', boxShadow: 'inset 0 4px 8px rgba(0,0,0,.55), 0 1px 0 rgba(255,235,200,.25)', marginBottom: 10 }}>
                {p.hand.map((c, i) => {
                  const picked = chosenIdx.indexOf(i)
                  return <PrintedCard key={i} kind={c} w={cw} selected={picked >= 0} order={picked + 1} dim={c === 'H' && !cluttered} onClick={() => tap(i)} />
                })}
              </div>
              <div style={{ minHeight: 14, fontSize: 11.5, fontWeight: 700, textAlign: 'center', color: P.brassLit, marginBottom: 6, marginTop: -4 }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <PaintedButton big tone={locked ? 'paper' : 'gold'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={20} /> Lock in · speed {prev.stuck ? 0 : prev.stress ? `${prev.min}-${prev.max}` : prev.fixed}</>}
              </PaintedButton>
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

function NowMoving({ state, pid, pw }: { state: HeatState; pid: string; pw: number }) {
  const p = state.players[pid]
  const t = trackOf(state)
  const turn = state.turn
  if (!p) return null
  const crossed = turn ? cornersCrossed(t, turn.from, p.dist) : []
  const n = Math.max(1, p.played.length)
  const cw = Math.max(20, Math.min(44, Math.floor((pw - 24 - 3 * (n - 1)) / n)))
  const speed = turn?.speed ?? 0
  const next = paceNotes(state, pid, 0, 0)
  return (
    <div style={{ ...paperStyle, padding: '8px 9px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CarIcon color={colorOf(p.seatIndex)} size={26} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 14.5, lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: P.inkSoft, letterSpacing: 0.5 }}>GEAR {p.gear} · MOVING</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.9 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 32, color: P.ink }}>{speed}</div>
          <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: 1, color: P.inkSoft }}>SPEED</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '5px 0 4px', background: 'rgba(110,70,40,.12)', borderRadius: 10 }}>
        {p.played.map((c, i) => <PrintedCard key={i} kind={c} w={cw} />)}
      </div>
      {turn && <div style={{ fontSize: 11.5, fontWeight: 800, color: P.inkSoft, display: 'flex', justifyContent: 'space-between' }}><span>Space {turn.from} → {p.dist}</span><span>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: `1.5px dashed ${P.edge}`, paddingTop: 4, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: P.inkSoft, minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: P.ink }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{short(c.corner.name, 11)} ({c.corner.limit})</span><b style={{ color: heat ? P.red : '#3E8A55' }}>{heat ? `−${heat} Heat` : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div style={{ color: P.red, fontWeight: 800 }}>Spun out!</div>}
        {turn && turn.paid > 0 && <div>Heat paid: <b style={{ color: P.red }}>{turn.paid}</b></div>}
      </div>
    </div>
  )
}

function Ledger({ state, pw }: { state: HeatState; pw: number }) {
  void pw
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <div style={{ ...paperStyle, padding: '7px 9px', flex: 'none', maxHeight: 112, overflow: 'hidden' }}>
      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: P.inkSoft, marginBottom: 2 }}>This round</div>
      {rows.length === 0 && <div style={{ fontSize: 11.5, color: P.inkSoft }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.35, fontWeight: 700 }}>
            <CarIcon color={colorOf(p?.seatIndex ?? 0)} size={11} />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b>{short(p?.name ?? '', 7)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </div>
  )
}

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} style={{ border: 0, borderRadius: 13, padding: '5px 6px', display: 'flex', alignItems: 'center', gap: 4, textAlign: 'left', minWidth: 0, minHeight: 42, cursor: disabled ? 'default' : 'pointer', fontFamily: FU,
    background: disabled ? 'linear-gradient(#5A4234, #4A3528)' : on ? `linear-gradient(${P.gold}, #F4C94E)` : `linear-gradient(${P.brassLit}, ${P.brass})`, color: disabled ? '#A58C70' : P.ink,
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 3px 0 ${P.brassDark}, 0 6px 10px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.6)`, opacity: disabled ? 0.8 : 1 }}>
    <span style={{ width: 22, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: FD, fontWeight: 800, fontSize: 13.5, lineHeight: 1.05, whiteSpace: 'nowrap' }}>{title}</span>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, opacity: 0.85, whiteSpace: 'nowrap' }}>{sub}</span>
    </span>
  </button>
)

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = turn?.pid === me
  const p = state.players[me]
  const moverId = turn?.pid ?? state.order[state.turnIdx] ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [discard, setDiscard] = useState<number[]>([])
  const cd = turn ? turn.coolLeft : 0
  const t = trackOf(state)
  void t
  return (
    <Root horizon={0.28}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(54, Math.min(76, Math.round(w * 0.155)))
        const cw = Math.min(56, Math.floor((w - pad * 2 - 6 * 6) / 7))
        const mover = state.players[moverId]
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="The cars move"
              right={
                <div style={{ ...chipStyle(false), gap: 4, padding: '5px 8px' }}>
                  {state.order.map((id, i) => {
                    const o = state.players[id]
                    const on = i === state.turnIdx
                    return (
                      <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 4px', borderRadius: 99, background: on ? P.gold : 'transparent', opacity: i < state.turnIdx ? 0.5 : 1, color: on ? P.ink : P.cream }}>
                        <CarIcon color={colorOf(o.seatIndex)} size={16} />
                        <span style={{ fontSize: 9.5, fontWeight: 800 }}>{i + 1}</span>
                      </span>
                    )
                  })}
                </div>
              } />
            <MapZone infoH={175} state={state} me={me} pad={pad} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index}
              panels={[(pw) => <NowMoving state={state} pid={moverId} pw={pw} />, (pw) => <Ledger state={state} pw={pw} />]} />
            <Cockpit pad={pad}>
              {mine && turn && step === 'react' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Dial value={turn.speed + (boosted && !turn.boosted ? 2 : 0)} max={20} size={D} label="SPEED" display={`${turn.speed}`} />
                    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={22} />} title="Boost" sub={turn.boosted ? 'used' : 'costs 1 Heat'} />
                      <ReactBtn disabled={!turn.adrenaline || turn.adrUsed} icon={<span style={{ fontFamily: FD, fontWeight: 800, fontSize: 19 }}>+1</span>} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                      <ReactBtn disabled={cd < 1} icon={<span style={{ fontFamily: FD, fontWeight: 800, fontSize: 19 }}>❄</span>} title="Cool down" sub={cd > 0 ? `up to ${cd} Heat` : `none in ${p.gear}th`} />
                      <PaintedButton tone="green" style={{ minHeight: 44, fontSize: 19 }}>Go ›</PaintedButton>
                    </div>
                    <Dial value={p.engine} max={6} size={D} label="HEAT" display={`${p.engine}`} redFrom={5} />
                  </div>
                </>
              )}
              {mine && turn && step === 'slipstream' && (
                <div>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 18, color: P.brassLit, display: 'flex', alignItems: 'center', gap: 8 }}><CarIcon color={colorOf(p.seatIndex)} size={26} /> Slipstream?</div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, margin: '3px 0 9px', opacity: 0.92 }}>You are tucked behind another car: 2 more spaces for free, with no extra speed.</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <PaintedButton tone="green" big style={{ flex: 1 }}>Yes, draft +2</PaintedButton>
                    <PaintedButton tone="paper" big style={{ flex: 1 }}>No, stay</PaintedButton>
                  </div>
                </div>
              )}
              {mine && turn && step === 'discard' && (
                <div>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, color: P.brassLit, marginBottom: 6 }}>Discard any cards, then draw to 7</div>
                  <div style={{ background: 'linear-gradient(#2A1A12, #3A2519)', borderRadius: 14, padding: `${Math.round(cw * 0.3) + 8}px 8px 8px`, display: 'flex', gap: 6, justifyContent: 'center', boxShadow: 'inset 0 4px 8px rgba(0,0,0,.55)', marginBottom: 9 }}>
                    {p.hand.map((c, i) => <PrintedCard key={i} kind={c} w={cw} selected={discard.includes(i)} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
                  </div>
                  <PaintedButton big style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</PaintedButton>
                </div>
              )}
              {!mine && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Dial value={p.engine} max={6} size={D} label="HEAT" display={`${p.engine}`} redFrom={5} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 17, color: P.brassLit }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.9, marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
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
