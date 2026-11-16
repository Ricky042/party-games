// Heat design J, "Golden Coast": a painted seaside grand prix at golden hour. A full-bleed harbour-town scene (sun, rays,
// clouds, terracotta houses, glittering water, yachts, bunting) behind lacquered navy panels and ivory enamel cards; the
// circuit is a coastal road round a sandy headland. Craft pieces live in ./j/. Motion: drifting clouds, twinkling water,
// swaying bunting, dealt and lifted cards, a sliding gear lamp, dial needles, flickering Heat, pulsing active car and corner.
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { HeatGear, HeatLogEntry, HeatState } from '../../types/heat'
import { HEAT_COOLDOWN, addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { speedOf, isPlayable } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatCard } from '../../types/heat'
import type { HeatDesign, HeatDesignProps } from './types'
import { C, CSS, CarIcon, CarShape, Dial, FD, FU, Flame, JButton, JCard, Scene, anim, chip, colorOf, enamel, eyebrow, lacquer, safeBottom, safeTop, useSize } from './j/kit'
import { JMap, MAP_RATIO } from './j/map'

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
const ital: CSSProperties = { fontFamily: FD, fontStyle: 'italic', fontWeight: 800 }
const ell: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }

/** The painted world behind a screen: measures itself, draws the scene, hands the size to its children. */
function Root({ hz, dusk, children }: { hz: number; dusk?: number; children: (s: { w: number; h: number }) => ReactNode }) {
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

const pop = (i: number): CSSProperties => ({ animation: `jc-pop .6s cubic-bezier(.2,1.1,.4,1) ${0.08 + i * 0.09}s both` })

function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

/* ------------------------------------------------------------------ shared pieces */

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 30px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none', ...pop(0) }}>
      <div style={{ ...lacquer(14), padding: '5px 13px 6px' }}>
        <div style={{ ...ital, fontSize: 18, lineHeight: 1.05, color: C.goldHi }}>{title}</div>
        <div style={{ ...eyebrow, fontSize: 9.5, opacity: 0.85 }}>{sub}</div>
      </div>
      {right}
    </div>
  )
}

/** Map in a gold-rimmed frame on the left, panels on the right; the map takes the biggest size that fits. */
function MapZone({ state, me, activeId, nextCorner, pad, panels, infoH = 160 }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ReactNode[]; infoH?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8
  const aw = w - pad * 2
  const ah = h - 10
  const sideH = Math.min(ah, Math.floor((aw * 0.56) / MAP_RATIO))
  const stackH = Math.min(ah - infoH - gap, Math.floor(aw / MAP_RATIO))
  const stack = stackH > sideH * 0.95
  const mapH = stack ? stackH : sideH
  const mapW = Math.floor(mapH * MAP_RATIO)
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px 10px`, display: 'flex', flexDirection: stack ? 'column' : 'row', gap, alignItems: stack ? 'center' : 'center', justifyContent: 'center' }}>
      {w > 0 && h > 40 && stack && (
        <>
          <div style={{ flex: 'none', padding: 3, borderRadius: 20, background: `linear-gradient(145deg, ${C.goldHi}, ${C.goldDeep} 60%, ${C.gold})`, boxShadow: '0 12px 26px rgba(3,16,30,.55)', lineHeight: 0, ...pop(1) }}>
            <div style={{ borderRadius: 17, overflow: 'hidden', lineHeight: 0, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.4)' }}>
              <JMap state={state} w={mapW - 6} h={mapH - 6} meId={me} activeId={activeId} nextCorner={nextCorner} />
            </div>
          </div>
          <div style={{ flex: 'none', width: '100%', height: infoH, display: 'flex', flexDirection: 'row', gap }}>
            {panels.map((p, i) => <div key={i} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>{p}</div>)}
          </div>
        </>
      )}
      {w > 0 && h > 40 && !stack && (
        <>
          <div style={{ flex: 'none', padding: 3, borderRadius: 20, background: `linear-gradient(145deg, ${C.goldHi}, ${C.goldDeep} 60%, ${C.gold})`, boxShadow: '0 12px 26px rgba(3,16,30,.55)', lineHeight: 0, ...pop(1) }}>
            <div style={{ borderRadius: 17, overflow: 'hidden', lineHeight: 0, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.4)' }}>
              <JMap state={state} w={mapW - 6} h={mapH - 6} meId={me} activeId={activeId} nextCorner={nextCorner} />
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0, height: mapH, display: 'flex', flexDirection: 'column', gap }}>
            {panels.map((p, i) => <div key={i} style={{ display: 'contents' }}>{p}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

function Cockpit({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ ...lacquer(26), borderRadius: '26px 26px 0 0', flex: 'none', padding: `12px ${pad}px calc(${safeBottom} + 10px)`, borderBottom: 0, boxShadow: '0 -10px 28px rgba(3,16,30,.55), inset 0 2px 0 rgba(255,255,255,.35), 0 -2px 0 rgba(255,200,87,.7)', ...pop(3) }}>
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: 4, width: 36, height: 3, marginLeft: -18, borderRadius: 3, background: 'rgba(255,230,160,.5)' }} />
      {children}
    </div>
  )
}

const LimitSign = ({ n, size = 38 }: { n: number; size?: number }) => (
  <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: 'radial-gradient(circle at 35% 30%, #fff, #FFF1D2)', border: `${Math.max(3, size * 0.1)}px solid ${C.coral}`, boxShadow: '0 3px 6px rgba(3,16,30,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...ital, fontStyle: 'normal', fontSize: size * 0.48, color: C.ink }}>{n}</span>
)

function Standings({ state, me }: { state: HeatState; me: string }) {
  return (
    <div style={{ ...lacquer(16), padding: '7px 8px 6px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', ...pop(3) }}>
      <div style={{ ...eyebrow, fontSize: 9.5, color: C.goldHi, marginBottom: 3 }}>Standings</div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', minHeight: 0 }}>
        {standings(state).map((r) => {
          const p = state.players[r.id]
          const you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '1px 5px 1px 4px', borderRadius: 8, background: you ? 'rgba(255,200,87,.25)' : 'transparent', boxShadow: you ? 'inset 0 0 0 1px rgba(255,200,87,.6)' : 'none', minHeight: 20 }}>
              <span style={{ ...ital, width: 12, fontSize: 14, color: C.goldHi }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={16} />
              <span style={{ ...ell, flex: 1, minWidth: 0, fontWeight: 800, fontSize: 12.5 }}>{p.name}</span>
              <span style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.8, whiteSpace: 'nowrap' }}>L{r.lap}·{r.space}</span>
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
    <div style={{ ...enamel(16), padding: '8px 9px', flex: 'none', ...pop(2) }}>
      <div style={{ ...eyebrow, fontSize: 9.5, color: C.inkSoft, marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}><span>Pace notes</span><span>Lap {n.lap}/{n.laps}</span></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <LimitSign n={n.corner.limit} />
        <div style={{ minWidth: 0 }}>
          <div style={{ ...ital, fontSize: 15, lineHeight: 1.1, ...ell }}>{n.corner.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: C.inkSoft }}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: '1.5px dashed rgba(183,128,28,.5)', fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: n.spin ? C.coralDeep : C.inkSoft }}>
        {n.spin ? 'Not enough Heat: spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? C.coralDeep : C.green }}>{c.heat ? `−${c.heat} Heat` : 'free'}</b></div>
        ))}
      </div>
    </div>
  )
}

/** Four gears on a lacquered rail, with a golden lamp that slides to the chosen one. */
function GearGate({ p, gear, setGear, locked, shiftHeat }: { p: { gear: HeatGear; engine: number }; gear: HeatGear; setGear: (g: HeatGear) => void; locked: boolean; shiftHeat: number }) {
  const legal = legalGears(p)
  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5 }}>
      <div style={{ ...eyebrow, fontSize: 9.5, color: C.goldHi, textAlign: 'center' }}>Gear · now {p.gear}</div>
      <div style={{ position: 'relative', display: 'flex', borderRadius: 99, padding: 3, background: 'linear-gradient(#04121F, #0B2A44)', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.35)' }}>
        <span aria-hidden style={{ position: 'absolute', top: 3, bottom: 3, left: `calc(3px + ${gear - 1} * (100% - 6px) / 4)`, width: 'calc((100% - 6px) / 4)', borderRadius: 99, background: `radial-gradient(circle at 35% 25%, #FFF8D0, ${C.gold} 55%, ${C.goldDeep})`, boxShadow: '0 0 16px 3px rgba(255,200,87,.65), 0 2px 3px rgba(0,0,0,.5)', transition: 'left .38s cubic-bezier(.3,1.5,.5,1)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g)
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`} style={{ position: 'relative', flex: 1, height: 36, border: 0, background: 'none', cursor: ok ? 'pointer' : 'default', ...ital, fontStyle: 'normal', fontSize: 21, color: g === gear ? C.ink : ok ? C.goldHi : 'rgba(255,255,255,.28)', transition: 'color .2s' }}>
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

/* ------------------------------------------------------------------ LOBBY */

function Lobby({ state: initial, me }: HeatDesignProps) {
  const [st, setSt] = useState(initial)
  const upd = (n: HeatState | null) => { if (n) setSt(n) }
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) upd(setBotLevel(st, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  return (
    <Root hz={0.4}>
      {({ w, h }) => {
        const small = h < 720
        const pad = w < 400 ? 12 : 16
        const thumbH = small ? 66 : 84
        return (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 28 : 34}px) ${pad}px calc(${safeBottom} + 12px)`, gap: small ? 8 : 10 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, flex: 'none', ...pop(0) }}>
              <div>
                <div style={{ ...ital, fontSize: small ? 46 : 60, lineHeight: 0.9, letterSpacing: 4, background: `linear-gradient(180deg, #FFFBE0 10%, ${C.gold} 55%, #E58B2A)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextStroke: '1.6px #F2A93A', filter: 'drop-shadow(0 3px 0 rgba(120,50,20,.55)) drop-shadow(0 8px 10px rgba(60,20,10,.35))' }}>HEAT</div>
                <div style={{ ...eyebrow, fontSize: small ? 9.5 : 10.5, marginTop: 4, color: '#FFF6E2', textShadow: '0 1px 3px rgba(60,20,10,.7)' }}>{w < 400 ? 'Pedal to the Metal' : 'Pedal to the Metal · Golden Coast'}</div>
              </div>
              <div style={{ ...lacquer(14), padding: '6px 10px 7px', textAlign: 'center' }}>
                <div style={{ ...eyebrow, fontSize: 8.5, color: C.goldHi }}>Room code</div>
                <div style={{ display: 'flex', gap: 3, marginTop: 3 }}>
                  {st.roomCode.split('').map((ch, i) => <span key={i} style={{ ...ital, fontStyle: 'normal', width: small ? 20 : 23, height: small ? 26 : 30, borderRadius: 6, background: `linear-gradient(#fff, ${C.ivory2})`, color: C.ink, fontSize: small ? 17 : 20, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 0 rgba(150,100,20,.5)' }}>{ch}</span>)}
                </div>
              </div>
            </div>

            <div style={{ flex: 1, minHeight: 0 }} />

            <div style={{ ...lacquer(20), flex: 'none', padding: small ? '8px 9px 9px' : '10px 11px 12px', ...pop(2) }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 5 : 7 }}>
                <span style={{ ...ital, fontSize: 17, color: C.goldHi }}>The grid</span>
                <span style={{ ...eyebrow, fontSize: 9.5, opacity: 0.85 }}>{ids.length} of 6 cars</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 8, rowGap: small ? 5 : 7 }}>
                {slots.map((id, i) => {
                  const p = id ? st.players[id] : null
                  const stag = i % 2 === 1 ? (small ? 9 : 14) : 0
                  const hh = small ? 42 : 50
                  if (!p) return (
                    <button key={i} onClick={() => upd(addBot(st, 'medium'))} style={{ marginTop: stag, height: hh, borderRadius: 13, border: '1.5px dashed rgba(255,230,160,.6)', background: 'rgba(255,255,255,.05)', color: C.goldHi, ...eyebrow, fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                      <span style={{ fontSize: 20, lineHeight: 1 }}>+</span> Add a bot
                    </button>
                  )
                  const you = p.id === me
                  return (
                    <div key={i} style={{ marginTop: stag, height: hh, ...enamel(13), padding: '0 7px 0 6px', display: 'flex', alignItems: 'center', gap: 7, position: 'relative', boxShadow: you ? `0 0 0 2.5px ${C.gold}, 0 0 16px rgba(255,200,87,.6), 0 3px 0 rgba(150,100,20,.4)` : '0 3px 0 rgba(150,100,20,.4), 0 6px 10px rgba(3,16,30,.3)', animation: `jc-pop .5s ease-out ${0.2 + i * 0.07}s both` }}>
                      <span style={{ position: 'absolute', top: 2, right: 8, ...ital, fontSize: 10, color: C.inkSoft }}>P{i + 1}</span>
                      <CarIcon color={colorOf(p.seatIndex)} size={small ? 30 : 36} style={{ transform: 'rotate(90deg)', margin: '0 2px' }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ ...ital, fontStyle: 'normal', fontSize: 15, lineHeight: 1.1, ...ell }}>{p.name}</div>
                        {p.bot ? (
                          <button onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, fontSize: 11, fontWeight: 800, color: C.inkSoft, cursor: 'pointer' }}>Bot · <span style={{ color: p.bot === 'hard' ? C.coralDeep : p.bot === 'medium' ? '#B7801C' : C.green }}>{p.bot}</span> ⟳</button>
                        ) : <div style={{ fontSize: 11, fontWeight: 800, color: C.inkSoft }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>}
                      </div>
                      {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, width: 20, height: 20, borderRadius: 20, background: 'rgba(20,40,58,.12)', color: C.inkSoft, fontWeight: 800, fontSize: 12, lineHeight: 1, cursor: 'pointer' }}>×</button>}
                    </div>
                  )
                })}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flex: 'none', paddingTop: 4, ...pop(3) }}>
              {(['usa', 'gb'] as const).map((id) => {
                const t = HEAT_TRACKS[id]
                const on = st.settings.track === id
                return (
                  <button key={id} onClick={() => upd(setTrack(st, id))} style={{ ...enamel(18), flex: 1, minWidth: 0, padding: 4, display: 'flex', gap: 7, alignItems: 'center', textAlign: 'left', cursor: 'pointer', position: 'relative', transform: on ? 'translateY(-4px)' : 'none', transition: 'transform .25s cubic-bezier(.3,1.5,.5,1), box-shadow .25s', boxShadow: on ? `0 0 0 3px ${C.gold}, 0 0 22px rgba(255,200,87,.6), 0 12px 20px rgba(3,16,30,.5)` : enamel().boxShadow, opacity: on ? 1 : 0.9 }}>
                    <span style={{ borderRadius: 14, overflow: 'hidden', lineHeight: 0, flex: 'none', boxShadow: '0 0 0 1px rgba(183,128,28,.5)' }}><JMap state={st} w={thumbH * 0.74} h={thumbH} trackId={id} showCars={false} minimal /></span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: 'block', ...ital, fontSize: small ? 14.5 : 16, lineHeight: 1.05 }}>{t.name}</span>
                      <span style={{ display: 'block', fontSize: 11, fontWeight: 700, color: C.inkSoft, marginTop: 3, lineHeight: 1.3 }}>{t.laps} laps<br />{t.corners.length} corners</span>
                    </span>
                    {on && <span style={{ position: 'absolute', top: 5, right: 7, background: `linear-gradient(${C.goldHi}, ${C.gold})`, color: C.ink, borderRadius: 99, ...eyebrow, fontSize: 8, padding: '2px 6px' }}>Chosen</span>}
                  </button>
                )
              })}
            </div>

            <JButton big disabled={ids.length < 2} style={{ flex: 'none', ...pop(4) }}><Flame size={22} color="#fff" /> Lights out: start the race</JButton>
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
  const tap = (i: number) => { if (locked || cluttered || p.hand[i] === 'H') return; setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length >= gear ? [...s.slice(1), i] : [...s, i])) }
  const others = state.seatOrder.filter((id) => id !== me).map((id) => state.players[id])
  const lockedCount = others.filter((o) => o.plan).length
  const speedTxt = prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`
  const heatLeft = Math.max(0, p.engine - shiftHeat)
  return (
    <Root hz={0.115} dusk={0.9}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const gap = w < 400 ? 4 : 6
        const cw = Math.floor((w - pad * 2 - 16 - gap * 6) / 7)
        const D = Math.max(60, Math.min(84, Math.round(w * 0.19)))
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move" right={
              <div style={{ ...chip(), gap: 6, padding: '5px 10px' }}>
                {others.map((o) => <span key={o.id} style={{ position: 'relative', display: 'flex', opacity: o.plan ? 1 : 0.4, transition: 'opacity .3s' }}><CarIcon color={colorOf(o.seatIndex)} size={19} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: C.green, border: `1.5px solid ${C.navy}` }} />}</span>)}
                <span style={{ fontSize: 11, marginLeft: 2 }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1}</span>
              </div>
            } />
            <MapZone infoH={168} state={state} me={me} pad={pad} nextCorner={notes?.corner.index} panels={[<PaceCard key="p" state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, <Standings key="s" state={state} me={me} />]} />
            <Cockpit pad={pad}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <GearGate p={p} gear={gear} setGear={setGear} locked={locked} shiftHeat={shiftHeat} />
                <Dial value={mid} max={20} size={D} label="Speed" display={speedTxt} />
                <Dial value={heatLeft} max={6} size={D} label="Heat" display={`${heatLeft}`} redFrom={5} flame />
              </div>
              <div style={{ background: 'linear-gradient(#04121F, #0B2A44)', borderRadius: 16, padding: `${Math.round(cw * 0.34) + 8}px 8px 8px`, display: 'flex', gap, alignItems: 'flex-end', justifyContent: 'center', boxShadow: 'inset 0 4px 10px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.3)', marginBottom: 7 }}>
                {p.hand.map((c, i) => {
                  const picked = chosenIdx.indexOf(i)
                  const off = i - 3
                  return <JCard key={i} kind={c} w={cw} selected={picked >= 0} order={picked + 1} dim={c === 'H' && !cluttered} deal={0.25 + i * 0.07} onClick={() => tap(i)} style={picked >= 0 ? undefined : { rotate: `${off * 1.6}deg`, translate: `0 ${Math.abs(off) * 1.2}px` }} />
                })}
              </div>
              <div style={{ minHeight: 15, fontSize: 11.5, fontWeight: 700, textAlign: 'center', color: C.goldHi, marginBottom: 6 }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <JButton big tone={locked ? 'ivory' : 'coral'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={20} color="#fff" /> Lock in · speed {speedTxt}</>}
              </JButton>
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
  const cw = Math.max(20, Math.min(40, Math.floor((pw - 26 - 3 * (n - 1)) / n)))
  const speed = turn?.speed ?? 0
  const next = paceNotes(state, pid, 0, 0)
  return (
    <div style={{ ...enamel(16), padding: '8px 9px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5, ...pop(2) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CarIcon color={colorOf(p.seatIndex)} size={26} style={{ filter: 'drop-shadow(0 0 0 #000)' }} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ ...ital, fontStyle: 'normal', fontSize: 15, lineHeight: 1.05, ...ell }}>{p.name}</div>
          <div style={{ ...eyebrow, fontSize: 9, color: C.inkSoft }}>Gear {p.gear} · moving</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.9 }}>
          <div style={{ ...ital, fontSize: 34, color: C.coralDeep }}>{speed}</div>
          <div style={{ ...eyebrow, fontSize: 8.5, color: C.inkSoft }}>Speed</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '5px 0 4px', background: 'linear-gradient(#0B2A44, #123F61)', borderRadius: 11, boxShadow: 'inset 0 2px 6px rgba(0,0,0,.5)' }}>
        {p.played.map((c, i) => <JCard key={i} kind={c} w={cw} flip={0.3 + i * 0.18} />)}
      </div>
      {turn && <div style={{ fontSize: 11.5, fontWeight: 800, color: C.inkSoft, display: 'flex', justifyContent: 'space-between' }}><span>Space {turn.from} → {p.dist}</span><span>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: '1.5px dashed rgba(183,128,28,.5)', paddingTop: 4, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: C.inkSoft, minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: C.ink }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{short(c.corner.name, 11)} ({c.corner.limit})</span><b style={{ color: heat ? C.coralDeep : C.green }}>{heat ? `−${heat} Heat` : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div style={{ color: C.coralDeep, fontWeight: 800 }}>Spun out!</div>}
        {turn && turn.paid > 0 && <div>Heat paid: <b style={{ color: C.coralDeep }}>{turn.paid}</b></div>}
      </div>
    </div>
  )
}

function Ledger({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <div style={{ ...lacquer(16), padding: '7px 9px', flex: 'none', maxHeight: 108, overflow: 'hidden', ...pop(3) }}>
      <div style={{ ...eyebrow, fontSize: 9.5, color: C.goldHi, marginBottom: 2 }}>This round</div>
      {rows.length === 0 && <div style={{ fontSize: 11.5, opacity: 0.8 }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.35, fontWeight: 700 }}>
            <CarIcon color={colorOf(p?.seatIndex ?? 0)} size={11} />
            <span style={ell}><b>{short(p?.name ?? '', 7)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </div>
  )
}

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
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

/** Two cars nose to tail, chevrons running between them: you are in the draft. */
function DraftArt({ color }: { color: string }) {
  return (
    <svg width="100%" height={46} viewBox="0 0 200 46" style={{ display: 'block' }}>
      <path d="M0 23H200" stroke="rgba(255,230,160,.25)" strokeWidth={1.5} strokeDasharray="4 6" />
      <g transform="translate(150 23) rotate(90) scale(2.2)"><CarShape color="#F7F3EA" /></g>
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${70 + i * 16} 14l8 9l-8 9`} fill="none" stroke={C.gold} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="jc-a" style={anim('jc-flash', 1.1, -i * 0.22)} />)}
      <g transform="translate(34 23) rotate(90) scale(2.2)"><CarShape color={color} /></g>
    </svg>
  )
}

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = turn?.pid === me
  const p = state.players[me]
  const moverId = turn?.pid ?? state.order[state.turnIdx] ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [discard, setDiscard] = useState<number[]>([])
  const [pick, setPick] = useState<boolean | null>(null)
  const cd = turn ? turn.coolLeft : 0
  return (
    <Root hz={0.115} dusk={0.9}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const D = Math.max(50, Math.min(76, Math.round(w * 0.14)))
        const cw = Math.min(54, Math.floor((w - pad * 2 - 16 - 6 * 6) / 7))
        const mover = state.players[moverId]
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="The cars move" right={
              <div style={{ ...chip(), gap: 3, padding: '5px 7px' }}>
                {state.order.map((id, i) => {
                  const o = state.players[id]
                  const on = i === state.turnIdx
                  return (
                    <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 4px', borderRadius: 99, background: on ? `linear-gradient(${C.goldHi}, ${C.gold})` : 'transparent', opacity: i < state.turnIdx ? 0.45 : 1, color: on ? C.ink : C.ivory, transform: on ? 'scale(1.1)' : 'none', transition: 'all .3s' }}>
                      <CarIcon color={colorOf(o.seatIndex)} size={15} /><span style={{ fontSize: 9.5, fontWeight: 900 }}>{i + 1}</span>
                    </span>
                  )
                })}
              </div>
            } />
            <MapZone infoH={184} state={state} me={me} pad={pad} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index}
              panels={[<NowMoving key="n" state={state} pid={moverId} pw={Math.floor(w * 0.45)} />, <Ledger key="l" state={state} />]} />
            <Cockpit pad={pad}>
              {mine && turn && step === 'react' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Dial value={turn.speed + (boosted && !turn.boosted ? 2 : 0) + (adr ? 1 : 0)} max={20} size={D} label="Speed" display={`${turn.speed + (adr ? 1 : 0)}`} />
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={22} flicker={boosted} />} title="Boost" sub={turn.boosted ? 'used' : 'costs 1 Heat'} />
                    <ReactBtn on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<span style={{ ...ital, fontSize: 19, color: C.coralDeep }}>+1</span>} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                    <ReactBtn disabled={cd < 1} icon={<svg width={20} height={20} viewBox="0 0 24 24"><path d="M12 2v20M3.300 7l17.400 10M3.300 17L20.700 7" stroke={C.turqDeep} strokeWidth={2.600} strokeLinecap="round" /></svg>} title="Cool down" sub={cd > 0 ? `up to ${cd} Heat` : `none in ${p.gear}th`} />
                    <JButton tone="turq" style={{ minHeight: 42, fontSize: 19 }}>Go ›</JButton>
                  </div>
                  <Dial value={p.engine} max={6} size={D} label="Heat" display={`${p.engine}`} redFrom={5} flame />
                </div>
              )}
              {mine && turn && step === 'slipstream' && (
                <div>
                  <div style={{ ...ital, fontSize: 21, color: C.goldHi, lineHeight: 1 }}>Slipstream?</div>
                  <DraftArt color={colorOf(p.seatIndex)} />
                  <div style={{ fontSize: 12.5, fontWeight: 700, margin: '0 0 9px', opacity: 0.92 }}>You are tucked in behind another car: 2 more spaces for free, with no extra speed.</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <JButton tone={pick === true ? 'gold' : 'turq'} big onClick={() => setPick(true)} style={{ flex: 1 }}>Yes, draft +2</JButton>
                    <JButton tone="ivory" big onClick={() => setPick(false)} style={{ flex: 1 }}>No, stay</JButton>
                  </div>
                </div>
              )}
              {mine && turn && step === 'discard' && (
                <div>
                  <div style={{ ...ital, fontSize: 18, color: C.goldHi, marginBottom: 2 }}>Discard any, then draw to 7</div>
                  <div style={{ background: 'linear-gradient(#04121F, #0B2A44)', borderRadius: 16, padding: `${Math.round(cw * 0.34) + 8}px 8px 8px`, display: 'flex', gap: 6, justifyContent: 'center', boxShadow: 'inset 0 4px 10px rgba(0,0,0,.6)', margin: '6px 0 9px' }}>
                    {p.hand.map((c, i) => <JCard key={i} kind={c} w={cw} selected={discard.includes(i)} deal={0.1 + i * 0.06} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
                  </div>
                  <JButton big tone="coral" style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</JButton>
                </div>
              )}
              {!mine && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Dial value={p.engine} max={6} size={D} label="Heat" display={`${p.engine}`} redFrom={5} flame />
                  <div style={{ flex: 1 }}>
                    <div style={{ ...ital, fontSize: 19, color: C.goldHi }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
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
