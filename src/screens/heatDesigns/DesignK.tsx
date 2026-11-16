// Heat design K, "Alpine Pass": a painted mountain-pass rally in cold blue light. Misty layered peaks, pine forests, a lit hut with
// string lights, drifting fog and snow; the circuit is a switchback road through the forest; cards and panels are frosted glass and
// polished steel; Heat is the one warm orange. Craft pieces live in ./k/kit.tsx. Taps are local state only.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatPlayer, HeatState } from '../../types/heat'
import { HEAT_COOLDOWN, addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { speedOf, isPlayable } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { BigButton, C, CarIcon, Eyebrow, FD, FU, Flame, Gauge, Glass, KCSS, KCard, LimitSign, PassMap, Scene, carColor, safeBottom, safeTop, useSize, type MapCar } from './k/kit'

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const short = (s: string, n = 8) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
const ell = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

/* ------------------------------------------------------------------ frame */

function Root({ children, hutY = 0.3, dark = 0.55, hutScale = 1, veil, k, hutX, moon }: { children: (s: { w: number; h: number }) => ReactNode; hutY?: number; dark?: number; hutScale?: number; veil?: number; k?: number; hutX?: number; moon?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} className="kroot" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.night }}>
      <style>{KCSS}</style>
      {s.w > 0 && <Scene w={s.w} h={s.h} hutY={hutY} dark={dark} hutScale={hutScale} veil={veil} k={k} hutX={hutX} moon={moon} />}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
    </div>
  )
}

const mapCars = (state: HeatState, me: string, activeId?: string): MapCar[] =>
  state.seatOrder.map((id) => state.players[id]).filter(Boolean).map((p) => ({ id: p.id, color: carColor(p.seatIndex), dist: p.dist, lane: p.lane, you: p.id === me, active: p.id === activeId }))

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <div className="kin" style={{ lineHeight: 1 }}>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 25, letterSpacing: 1.5, textTransform: 'uppercase', color: '#fff', textShadow: '0 2px 10px rgba(2,8,20,.7)' }}>{title}</div>
        <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 12.5, letterSpacing: 2.5, textTransform: 'uppercase', color: C.ice, marginTop: 1 }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

const pill = { display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 99, fontFamily: FD, fontWeight: 700, fontSize: 14, letterSpacing: 0.6 } as const

/** The circuit in a frosted window (portrait, as drawn) with the side panels beside it. */
function MapZone({ state, me, activeId, nextCorner, pad, panels }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8
  const mapW = Math.max(60, Math.min((h - 10) / 1.6, (w - pad * 2) * 0.58))
  const mapH = mapW * 1.6
  const t = trackOf(state)
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `2px ${pad}px 8px`, display: 'flex', gap, alignItems: 'center' }}>
      {w > 0 && (
        <>
          <div className="kin" style={{ flex: 'none', width: mapW + 8, height: mapH + 8, padding: 4, borderRadius: 18, background: 'linear-gradient(160deg,rgba(214,238,255,.55),rgba(120,170,210,.2) 50%,rgba(214,238,255,.4))', boxShadow: '0 12px 28px rgba(2,8,20,.55), inset 0 1px 0 rgba(255,255,255,.6)', ['--d' as string]: '.05s' }}>
            <PassMap trackId={t.id} w={mapW} h={mapH} spaces={t.spaces} corners={t.corners} nextCorner={nextCorner} cars={mapCars(state, me, activeId)} />
          </div>
          <div style={{ flex: 1, minWidth: 0, height: mapH + 8, maxHeight: '100%', display: 'flex', flexDirection: 'column', gap }}>{panels}</div>
        </>
      )}
    </div>
  )
}

/** The control deck at the bottom: a frosted steel-edged slab. */
function Deck({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div className="kglass kin" style={{ flex: 'none', borderRadius: '22px 22px 0 0', borderBottom: 0, padding: `10px ${pad}px calc(${safeBottom} + 10px)`, background: 'linear-gradient(180deg,rgba(26,56,86,.82),rgba(7,18,34,.94))', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.55), 0 -10px 30px rgba(2,8,20,.5)', ['--d' as string]: '.15s' }}>
      <div style={{ position: 'absolute', top: 0, left: '50%', width: 44, height: 4, marginLeft: -22, marginTop: 5, borderRadius: 4, background: 'rgba(214,238,255,.3)' }} />
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ panels */

function Standings({ state, me }: { state: HeatState; me: string }) {
  const rows = standings(state)
  return (
    <Glass delay={0.15} style={{ padding: '8px 9px 7px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <Eyebrow>Standings</Eyebrow>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-around', marginTop: 3 }}>
        {rows.map((r) => {
          const p = state.players[r.id]
          const you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '1px 5px 1px 4px', borderRadius: 8, background: you ? 'linear-gradient(90deg,rgba(191,228,245,.32),rgba(191,228,245,.05))' : 'transparent', boxShadow: you ? 'inset 2px 0 0 #fff' : undefined, minHeight: 20 }}>
              <span style={{ width: 12, fontFamily: FD, fontWeight: 800, fontSize: 16, color: r.place === 1 ? C.ember : C.ice, lineHeight: 1 }}>{r.place}</span>
              <CarIcon color={carColor(p.seatIndex)} size={19} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 13, ...ell }}>{p.name}</span>
              <span style={{ fontFamily: FD, fontWeight: 600, fontSize: 12.5, color: C.ice, opacity: 0.85, whiteSpace: 'nowrap' }}>L{r.lap}·{r.space}</span>
            </div>
          )
        })}
      </div>
    </Glass>
  )
}

function PaceCard({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <Glass delay={0.1} style={{ padding: '8px 9px', flex: 'none' }}>
      <Eyebrow right={`Lap ${n.lap}/${n.laps}`}>Pace notes</Eyebrow>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 5 }}>
        <LimitSign n={n.corner.limit} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 17, lineHeight: 1.05, letterSpacing: 0.4, ...ell }}>{n.corner.name}</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.ice, opacity: 0.85 }}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1px dashed rgba(190,225,245,.35)', fontSize: 12, fontWeight: 600, lineHeight: 1.35, color: n.spin ? C.red : C.ice }}>
        {n.spin ? 'Not enough Heat: spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? C.ember : C.green, display: 'flex', alignItems: 'center', gap: 2 }}>{c.heat ? <><Flame size={9} />{c.heat}</> : 'free'}</b></div>
        ))}
      </div>
    </Glass>
  )
}

/* ------------------------------------------------------------------ gear shifter */

function GearRail({ p, gear, setGear, w, locked }: { p: HeatPlayer; gear: HeatGear; setGear: (g: HeatGear) => void; w: number; locked: boolean }) {
  const legal = legalGears(p)
  const knob = Math.max(30, Math.min(46, Math.floor((w - 12) / 4) - 4))
  const slot = (w - 12) / 4
  return (
    <div style={{ width: w, flex: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 12, letterSpacing: 2, color: C.ice, textAlign: 'center' }}>GEAR · NOW {p.gear}</div>
      <div style={{ position: 'relative', height: knob + 10, borderRadius: 99, background: 'linear-gradient(180deg,#040A12,#10243A)', boxShadow: 'inset 0 3px 7px rgba(0,0,0,.8), 0 1px 0 rgba(190,225,245,.35)', padding: 5 }}>
        <span style={{ position: 'absolute', top: 5, left: 6 + (gear - 1) * slot + (slot - knob) / 2, width: knob, height: knob, borderRadius: knob, background: 'radial-gradient(circle,rgba(160,220,255,.9),rgba(160,220,255,0) 70%)', boxShadow: '0 0 18px 6px rgba(150,215,255,.55)', transition: 'left .3s cubic-bezier(.3,1.4,.5,1)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g, i) => {
          const ok = legal.find((l) => l.gear === g)
          const on = g === gear
          return (
            <button key={g} className="kbtn" disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
              style={{ position: 'absolute', top: 5, left: 6 + i * slot + (slot - knob) / 2, width: knob, height: knob, borderRadius: knob, padding: 0, fontFamily: FD, fontWeight: 800, fontSize: knob * 0.58, color: on ? C.ink : ok ? '#233A50' : '#51687C',
                background: on ? 'radial-gradient(circle at 35% 25%,#fff,#CFE8F7 55%,#7FA6C0)' : ok ? 'radial-gradient(circle at 35% 25%,#E6EFF5,#98B0C3 60%,#5D7790)' : 'radial-gradient(circle at 35% 25%,#394D60,#1B2A3A)',
                boxShadow: on ? '0 0 0 2px #fff, 0 3px 5px rgba(0,0,0,.6)' : '0 3px 4px rgba(0,0,0,.6), inset 0 1px 1px rgba(255,255,255,.6)', transform: on ? 'scale(1.1)' : 'none', transition: 'transform .2s cubic-bezier(.3,1.5,.5,1)' }}>
              {g}
              {ok && ok.heat > 0 && <span style={{ position: 'absolute', top: -6, right: -5, background: C.fire, color: '#fff', borderRadius: 99, fontFamily: FD, fontSize: 12, padding: '0 4px 0 2px', display: 'flex', alignItems: 'center', boxShadow: '0 0 8px rgba(255,138,42,.9)' }}><Flame size={8} color="#FFE9B0" />1</span>}
            </button>
          )
        })}
      </div>
      <div style={{ fontSize: 11.5, fontWeight: 600, textAlign: 'center', color: C.ice, opacity: 0.9, whiteSpace: 'nowrap' }}>
        {HEAT_COOLDOWN[gear] ? `Cools ${HEAT_COOLDOWN[gear]} Heat` : 'No cooling'}{(shiftCost(p, gear) ?? 0) > 0 ? ' · shift costs 1 Heat' : ''}
      </div>
    </div>
  )
}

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

function TrackRow({ st, upd, cardW }: { st: HeatState; upd: (n: HeatState | null) => void; cardW: number }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const row = useSize(rowRef)
  const trkH = Math.max(40, row.h - 4)
  const mapH = Math.max(40, Math.min(trkH - 86, (cardW - 14) * 1.6))
  return (
            <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'center' }}>
              {row.h > 0 && (['usa', 'gb'] as const).map((id, k) => {
                const t = HEAT_TRACKS[id]
                const on = st.settings.track === id
                return (
                  <button key={id} className="kbtn kglass kin" onClick={() => upd(setTrack(st, id))} style={{ ['--d' as string]: `${0.4 + k * 0.1}s`, flex: 1, minWidth: 0, height: trkH, borderRadius: 16, padding: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'inherit', textAlign: 'center', position: 'relative',
                    transform: on ? 'translateY(-3px)' : 'none', opacity: on ? 1 : 0.85, boxShadow: on ? 'inset 0 0 0 2px #fff, 0 0 24px rgba(160,220,255,.55), 0 12px 24px rgba(2,8,20,.5)' : undefined, transition: 'transform .25s cubic-bezier(.3,1.5,.5,1), box-shadow .2s, opacity .2s' }}>
                    <div style={{ flex: 'none', borderRadius: 11, overflow: 'hidden', lineHeight: 0, boxShadow: '0 4px 10px rgba(2,8,20,.5)' }}>
                      <PassMap trackId={id} w={mapH / 1.6} h={mapH} spaces={t.spaces} corners={t.corners} minimal runners={on ? 3 : 1} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 19, lineHeight: 1, letterSpacing: 0.6, textTransform: 'uppercase', ...ell }}>{t.name}</div>
                      <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 13, color: C.ice, letterSpacing: 0.5 }}>{t.laps} laps · {t.corners.length} corners</div>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'center', marginTop: 5 }}>{t.corners.map((c, ci) => <LimitSign key={ci} n={c.limit} size={21} />)}</div>
                    </div>
                    {on && <span style={{ position: 'absolute', top: 8, right: 8, width: 20, height: 20, borderRadius: 20, background: '#fff', color: C.ink, fontWeight: 900, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 10px rgba(160,220,255,.9)', animation: 'kpop .35s ease-out' }}>✓</span>}
                  </button>
                )
              })}
            </div>
  )
}


function Lobby({ state: initial, me }: HeatDesignProps) {
  const [st, setSt] = useState(initial)
  const [copied, setCopied] = useState(false)
  const upd = (n: HeatState | null) => { if (n) setSt(n) }
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) upd(setBotLevel(st, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  return (
    <Root hutY={0.36} moon={false} dark={0.5} hutScale={0.9}>
      {({ w, h }) => {
        const small = h < 720
        const pad = w < 400 ? 14 : 18
        const gap = small ? 7 : 10
        return (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 6 : 12}px) ${pad}px calc(${safeBottom} + 12px)`, gap }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flex: 'none' }}>
              <div className="kin" style={{ lineHeight: 0.84 }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
                  <span style={{ fontFamily: FD, fontWeight: 800, fontStyle: 'italic', fontSize: small ? 54 : 70, letterSpacing: 3, background: 'linear-gradient(180deg,#fff 10%,#BFE4F5 55%,#6FA6C6 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 4px 10px rgba(2,8,20,.7))', paddingRight: 6 }}>HEAT</span>
                  <Flame size={small ? 24 : 32} style={{ marginBottom: small ? 6 : 8, filter: 'drop-shadow(0 0 10px rgba(255,138,42,.9))' }} />
                </div>
                <div style={{ fontFamily: FD, fontWeight: 600, fontSize: small ? 13 : 15.5, letterSpacing: 5, textTransform: 'uppercase', color: C.ice, marginTop: 4 }}>Pedal to the Metal</div>
              </div>
              <button className="kbtn kglass kin" onClick={() => { setCopied(true); setTimeout(() => setCopied(false), 1400) }} style={{ ['--d' as string]: '.1s', borderRadius: 14, padding: small ? '6px 12px' : '8px 14px', textAlign: 'center', color: 'inherit' }}>
                <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 12, letterSpacing: 2.4, color: C.ice }}>ROOM CODE</div>
                <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 28 : 34, letterSpacing: 5, lineHeight: 1, color: '#fff', paddingLeft: 5 }}>{st.roomCode}</div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: copied ? C.green : C.ember }}>{copied ? 'copied!' : 'tap to share'}</div>
              </button>
            </div>

            <Glass delay={0.12} style={{ flex: 'none', padding: small ? '7px 9px 9px' : '9px 10px 11px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 5 : 7 }}>
                <Eyebrow>The grid</Eyebrow>
                <span style={{ fontFamily: FD, fontWeight: 600, fontSize: 13, color: C.ice }}>{ids.length} of 6 cars</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 8, rowGap: small ? 5 : 8 }}>
                {slots.map((id, i) => {
                  const p = id ? st.players[id] : null
                  const stag = i % 2 === 1 ? (small ? 8 : 14) : 0
                  const hh = small ? 42 : 50
                  if (!p) {
                    return (
                      <button key={i} className="kbtn" onClick={() => upd(addBot(st, 'medium'))} style={{ marginTop: stag, height: hh, borderRadius: 12, border: '1.5px dashed rgba(191,228,245,.55)', background: 'rgba(191,228,245,.07)', color: C.ice2, fontFamily: FD, fontWeight: 700, fontSize: 16, letterSpacing: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <span style={{ fontSize: 22, lineHeight: 1 }}>+</span> Add a bot
                      </button>
                    )
                  }
                  const you = p.id === me
                  const lv = p.bot === 'hard' ? 3 : p.bot === 'medium' ? 2 : 1
                  return (
                    <div key={i} className="kin" style={{ marginTop: stag, height: hh, position: 'relative', borderRadius: 12, padding: '0 8px 0 10px', display: 'flex', alignItems: 'center', gap: 8, background: you ? 'linear-gradient(135deg,rgba(234,246,255,.34),rgba(191,228,245,.1))' : 'linear-gradient(135deg,rgba(214,238,255,.16),rgba(214,238,255,.05))', boxShadow: you ? 'inset 0 0 0 1.5px rgba(255,255,255,.85), 0 0 14px rgba(160,220,255,.4)' : 'inset 0 0 0 1px rgba(214,238,255,.28)', ['--d' as string]: `${0.15 + i * 0.07}s` }}>
                      <span style={{ position: 'absolute', left: 0, top: 7, bottom: 7, width: 3.5, borderRadius: 3, background: carColor(p.seatIndex), boxShadow: `0 0 8px ${carColor(p.seatIndex)}` }} />
                      <CarIcon color={carColor(p.seatIndex)} size={small ? 32 : 38} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 18, lineHeight: 1.05, letterSpacing: 0.4, ...ell }}>{p.name}</div>
                        {p.bot ? (
                          <button className="kbtn" onClick={() => cycle(p.id)} style={{ background: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: 4, color: C.ice, fontFamily: FD, fontWeight: 700, fontSize: 13, letterSpacing: 0.5 }}>
                            BOT {[1, 2, 3].map((n) => <i key={n} style={{ width: 5, height: 5 + n * 2, borderRadius: 1.5, alignSelf: 'flex-end', background: n <= lv ? (lv === 3 ? C.orange : C.ice) : 'rgba(191,228,245,.25)' }} />)} <span style={{ textTransform: 'uppercase', opacity: 0.85 }}>{p.bot}</span>
                          </button>
                        ) : (
                          <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 13, letterSpacing: 1, color: p.isHost ? C.ember : C.ice }}>{p.isHost ? 'HOST' : 'DRIVER'}{you ? ' · YOU' : ''}</div>
                        )}
                      </div>
                      {p.bot && <button className="kbtn" aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ width: 22, height: 22, borderRadius: 22, background: 'rgba(191,228,245,.16)', color: C.ice, fontWeight: 800, fontSize: 13, lineHeight: 1 }}>×</button>}
                    </div>
                  )
                })}
              </div>
            </Glass>

            <TrackRow st={st} upd={upd} cardW={Math.floor((w - pad * 2 - 8) / 2)} />

            <BigButton disabled={ids.length < 2} style={{ flex: 'none', minHeight: small ? 48 : 56, fontSize: small ? 22 : 26 }}><Flame size={22} color="#fff3c4" /> Lights out · start</BigButton>
          </div>
        )
      }}
    </Root>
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
  const spd = prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`
  return (
    <Root hutX={0.47} hutY={0.125} hutScale={0.75} dark={0.62} veil={0.08} k={0.7}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const gap = w < 400 ? 4 : 6
        const cw = Math.floor((w - pad * 2 - gap * 6) / 7)
        const small = h < 720
        const D = Math.max(60, Math.min(92, Math.round(w * 0.2)))
        const gateW = w - pad * 2 - D * 2 - 16
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={
                <div className="kglass kin" style={{ ...pill, borderRadius: 99 }}>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', opacity: o.plan ? 1 : 0.4, display: 'flex' }}><CarIcon color={carColor(o.seatIndex)} size={20} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -3, width: 8, height: 8, borderRadius: 8, background: C.green, boxShadow: '0 0 6px #3DDC97' }} />}</span>)}
                  <span style={{ fontSize: 13, marginLeft: 2 }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1}</span>
                </div>
              } />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index}
              panels={[<PaceCard key="n" state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, <Standings key="s" state={state} me={me} />]} />
            <Deck pad={pad}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: small ? 6 : 10 }}>
                <GearRail p={p} gear={gear} setGear={setGear} w={gateW} locked={locked} />
                <Gauge value={mid} max={20} size={D} label="SPEED" display={spd} sub={prev.stress > 0} />
                <Gauge value={Math.max(0, p.engine - shiftHeat)} max={6} size={D} label="HEAT" display={`${Math.max(0, p.engine - shiftHeat)}`} redFrom={5} warm />
              </div>
              <div style={{ display: 'flex', gap, alignItems: 'flex-end', justifyContent: 'center', paddingTop: Math.round(cw * 0.3) + 12, marginBottom: 2 }}>
                {p.hand.map((c, i) => {
                  const picked = chosenIdx.indexOf(i)
                  return <KCard key={i} kind={c} w={cw} deal i={i} rot={(i - 3) * 1.6} selected={picked >= 0} order={picked + 1} dim={c === 'H' && !cluttered} onClick={() => tap(i)} />
                })}
              </div>
              <div style={{ minHeight: 16, fontSize: 12, fontWeight: 600, textAlign: 'center', color: C.ice, margin: '6px 0 6px' }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <BigButton tone={locked ? 'steel' : 'fire'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%', minHeight: small ? 46 : 52 }}>
                {locked ? 'Locked in · tap to change' : <><Flame size={20} color="#fff3c4" /> Lock in · speed {spd}</>}
              </BigButton>
            </Deck>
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

function NowMoving({ state, pid }: { state: HeatState; pid: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const pw = useSize(boxRef).w || 130
  const p = state.players[pid]
  const t = trackOf(state)
  const turn = state.turn
  if (!p) return null
  const crossed = turn ? cornersCrossed(t, turn.from, p.dist) : []
  const n = Math.max(1, p.played.length)
  const cw = Math.max(20, Math.min(40, Math.floor((pw - 6 * (n - 1)) / n)))
  const speed = turn?.speed ?? 0
  const next = paceNotes(state, pid, 0, 0)
  return (
    <Glass delay={0.1} style={{ padding: '8px 9px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div ref={boxRef} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CarIcon color={carColor(p.seatIndex)} size={28} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 17, lineHeight: 1, letterSpacing: 0.4, ...ell }}>{p.name}</div>
          <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 12, letterSpacing: 1.4, color: C.ember }}>GEAR {p.gear}</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.85 }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 36, color: '#fff', textShadow: '0 0 14px rgba(160,220,255,.7)' }}>{speed}</div>
          <div style={{ fontFamily: FD, fontWeight: 700, fontSize: 11, letterSpacing: 1.5, color: C.ice }}>SPEED</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '6px 0 4px', background: 'rgba(3,10,22,.4)', borderRadius: 10, boxShadow: 'inset 0 2px 6px rgba(0,0,0,.5)', perspective: 600 }}>
        {p.played.map((c, i) => <KCard key={i} kind={c} w={cw} flip i={i} />)}
      </div>
      {turn && <div style={{ fontFamily: FD, fontWeight: 600, fontSize: 13.5, color: C.ice, display: 'flex', justifyContent: 'space-between' }}><span>Space {turn.from} → {p.dist}</span><span style={{ color: C.ember }}>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: '1px dashed rgba(190,225,245,.35)', paddingTop: 4, fontSize: 12, fontWeight: 600, lineHeight: 1.35, color: C.ice, minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: '#fff' }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{short(c.corner.name, 11)} ({c.corner.limit})</span><b style={{ color: heat ? C.ember : C.green, display: 'flex', alignItems: 'center', gap: 2 }}>{heat ? <><Flame size={9} />{heat}</> : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div style={{ color: C.red, fontWeight: 800 }}>Spun out!</div>}
        {turn && turn.paid > 0 && <div>Heat paid: <b style={{ color: C.ember }}>{turn.paid}</b></div>}
      </div>
    </Glass>
  )
}

function Ledger({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <Glass delay={0.2} style={{ padding: '7px 9px', flex: 'none', maxHeight: 112, overflow: 'hidden' }}>
      <Eyebrow>This round</Eyebrow>
      {rows.length === 0 && <div style={{ fontSize: 12, color: C.ice }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, lineHeight: 1.4, fontWeight: 600 }}>
            <CarIcon color={carColor(p?.seatIndex ?? 0)} size={13} />
            <span style={ell}><b>{short(p?.name ?? '', 7)}</b> <span style={{ color: C.ice }}>{logLine(state, e)}</span></span>
          </div>
        )
      })}
    </Glass>
  )
}

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button className={`kbtn ${on ? 'kfire' : 'ksteel'}`} disabled={disabled} onClick={onClick}
    style={{ borderRadius: 13, padding: '4px 6px', display: 'flex', alignItems: 'center', gap: 4, textAlign: 'left', minWidth: 0, minHeight: 44, filter: disabled ? 'grayscale(.8) brightness(.5)' : undefined }}>
    <span style={{ width: 22, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: FD, fontWeight: 800, fontSize: 16, lineHeight: 1, letterSpacing: 0.3, whiteSpace: 'nowrap' }}>{title}</span>
      <span style={{ display: 'block', fontFamily: FU, fontSize: 10.5, fontWeight: 700, lineHeight: 1.25, opacity: 0.8, whiteSpace: 'nowrap' }}>{sub}</span>
    </span>
  </button>
)

function Resolve({ state, me }: HeatDesignProps) {
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const away = hashParam('who') === 'other'
  const turn0 = state.turn
  const turn = useMemo(() => (turn0 && stepQ && !away ? { ...turn0, pid: me, step: stepQ } : turn0), [turn0, stepQ, away, me])
  const step = turn?.step ?? 'react'
  const mine = !away && turn?.pid === me
  const p = state.players[me]
  const moverId = away ? (state.order.find((id) => id !== me) ?? me) : turn?.pid ?? state.order[state.turnIdx] ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [discard, setDiscard] = useState<number[]>([])
  const [drafted, setDrafted] = useState<boolean | null>(null)
  const cd = turn ? turn.coolLeft : 0
  const viewState = useMemo(() => (turn && turn !== turn0 ? { ...state, turn } : state), [state, turn, turn0])
  return (
    <Root hutX={0.47} hutY={0.125} hutScale={0.75} dark={0.62} veil={0.08} k={0.7}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const small = h < 720
        const D = Math.max(56, Math.min(80, Math.round(w * 0.17)))
        const cw = Math.min(54, Math.floor((w - pad * 2 - 6 * 6) / 7))
        const mover = state.players[moverId]
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="The cars move"
              right={
                <div className="kglass kin" style={{ ...pill, gap: 3, padding: '4px 7px' }}>
                  {state.order.map((id, i) => {
                    const o = state.players[id]
                    const on = i === state.turnIdx
                    return (
                      <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 4px', borderRadius: 99, background: on ? 'linear-gradient(180deg,#FFD08A,#FF8A2A)' : 'transparent', boxShadow: on ? '0 0 10px rgba(255,138,42,.7)' : undefined, opacity: i < state.turnIdx ? 0.45 : 1, color: on ? '#2A0E02' : C.ice2 }}>
                        <CarIcon color={carColor(o.seatIndex)} size={17} />
                        <span style={{ fontSize: 12, fontWeight: 800 }}>{i + 1}</span>
                      </span>
                    )
                  })}
                </div>
              } />
            <MapZone state={viewState} me={me} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index} pad={pad}
              panels={[<NowMoving key="m" state={viewState} pid={moverId} />, <Ledger key="l" state={state} />]} />
            <Deck pad={pad}>
              {mine && turn && step === 'react' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Gauge value={turn.speed + (boosted && !turn.boosted ? 2 : 0)} max={20} size={D} label="SPEED" display={`${turn.speed}`} />
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={20} color={boosted ? '#fff3c4' : C.fire} />} title="Boost" sub={turn.boosted ? 'used' : 'costs 1 Heat'} />
                    <ReactBtn disabled={!turn.adrenaline || turn.adrUsed} icon={<span style={{ fontFamily: FD, fontWeight: 800, fontSize: 21 }}>+1</span>} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                    <ReactBtn disabled={cd < 1} icon={<span style={{ fontSize: 19 }}>❄</span>} title="Cool down" sub={cd > 0 ? `up to ${cd} Heat` : `none in gear ${p.gear}`} />
                    <BigButton style={{ minHeight: 44, fontSize: 22, borderRadius: 13 }}>Go ›</BigButton>
                  </div>
                  <Gauge value={p.engine} max={6} size={D} label="HEAT" display={`${p.engine}`} redFrom={5} warm />
                </div>
              )}
              {mine && turn && step === 'slipstream' && (
                <div>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 23, letterSpacing: 1, textTransform: 'uppercase', color: '#fff', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <svg width="38" height="22" viewBox="0 0 38 22" aria-hidden><g stroke={C.ice} strokeWidth="2" strokeLinecap="round" fill="none"><path d="M2 5H18M6 11H26M2 17H20" opacity=".7" /></g><g transform="translate(24 3) scale(.42)"><CarIcon color={carColor(p.seatIndex)} size={34} /></g></svg>
                    Slipstream?
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, margin: '4px 0 10px', color: C.ice, lineHeight: 1.35 }}>You are tucked in behind another car: two more spaces, no extra speed. It can change which corners you cross.</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <BigButton style={{ flex: 1, minHeight: small ? 48 : 54 }} onClick={() => setDrafted(true)}>{drafted === true ? 'Drafting ✓' : 'Draft +2'}</BigButton>
                    <BigButton tone="steel" style={{ flex: 1, minHeight: small ? 48 : 54 }} onClick={() => setDrafted(false)}>{drafted === false ? 'Staying ✓' : 'No, stay'}</BigButton>
                  </div>
                </div>
              )}
              {mine && turn && step === 'discard' && (
                <div>
                  <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 20, letterSpacing: 1, textTransform: 'uppercase', color: '#fff' }}>Discard, then draw to 7</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.ice, marginBottom: 2 }}>Tap any cards you want to throw away.</div>
                  <div style={{ display: 'flex', gap: 5, justifyContent: 'center', paddingTop: Math.round(cw * 0.3) + 12, marginBottom: 8 }}>
                    {p.hand.map((c, i) => <KCard key={i} kind={c} w={cw} deal i={i} rot={(i - 3) * 1.4} selected={discard.includes(i)} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
                  </div>
                  <BigButton style={{ width: '100%', minHeight: small ? 46 : 52 }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</BigButton>
                </div>
              )}
              {!mine && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Gauge value={p.engine} max={6} size={D + 8} label="HEAT" display={`${p.engine}`} redFrom={5} warm />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 24, letterSpacing: 0.8, textTransform: 'uppercase', color: '#fff', lineHeight: 1 }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: C.ice, marginTop: 4, lineHeight: 1.35 }}>You react when it is your turn. You are in gear {p.gear}.</div>
                  </div>
                </div>
              )}
            </Deck>
          </>
        )
      }}
    </Root>
  )
}

export default { Lobby, Plan, Resolve } satisfies HeatDesign
