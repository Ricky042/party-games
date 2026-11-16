// Heat design I, "Speed Constructivist": a Swiss / Russian-constructivist sport poster. Signal red, ink black, off-white and
// mustard in flat fields, hard offset shadows, strong diagonals, huge condensed italic numerals as the main graphic, the
// circuit as one bold line on a colour block, cards as numeral blocks. Motion: diagonal wipes, blocks sliding in with
// overshoot, numerals counting and snapping, speed streaks on gear shifts, cars sweeping the line. Pieces live in ./i/.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../../types/heat'
import { HEAT_COOLDOWN, addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { speedOf, isPlayable } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { Btn, C, CardBlock, Flame, HeatBars, NUM, Streaks, TXT, Wipe, carColor, hard, hashParam, label, numStyle, ord, safeBottom, safeTop, short, useCount, useSize, useSweep } from './i/kit'
import { TrackSvg, Wedge } from './i/track'

/* ------------------------------------------------------------------ frame */

function Root({ children, bg = C.paper }: { children: (s: { w: number; h: number }) => ReactNode; bg?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const s = useSize(ref)
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: bg, color: C.ink, fontFamily: TXT }}>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{s.w > 0 && children(s)}</div>
      <Wipe />
    </div>
  )
}

/** A heading in the poster voice: a tiny label over a huge numeral. */
const Head = ({ kicker, big, right, pad }: { kicker: string; big: string; right?: ReactNode; pad: number }) => (
  <div style={{ flex: 'none', padding: `calc(${safeTop} + 8px) ${pad}px 6px`, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
    <div className="hi-slideL" style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
      <div style={{ background: C.ink, color: C.paper, ...label({ fontSize: 11 }), padding: '5px 8px 4px', transform: 'skewX(-12deg)', alignSelf: 'flex-start' }}><span style={{ display: 'inline-block', transform: 'skewX(12deg)' }}>HEAT</span></div>
      <div>
        <div style={label({ fontSize: 11, color: C.red })}>{kicker}</div>
        <div style={numStyle(44, { marginTop: 2 })}>{big}</div>
      </div>
    </div>
    <div className="hi-slideR">{right}</div>
  </div>
)

/** The map block: mustard field, speed-line drift, ghost place numeral, the circuit. Tapping it replays the sweep. */
function MapBlock({ state, me, activeId, nextCorner, flash, k, onTap, w, h, bg = C.mustard }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; flash?: number[]; k: number; onTap: () => void; w: number; h: number; bg?: string }) {
  const rows = standings(state)
  const mine = rows.find((r) => r.id === me)
  const t = trackOf(state)
  return (
    <div className="hi-slideL" style={{ width: w, height: h, position: 'relative', background: bg, border: `3px solid ${C.ink}`, boxShadow: hard(5), overflow: 'hidden', flex: 'none' }}>
      <div className="hi-lines" style={{ position: 'absolute', inset: 0 }} />
      <div style={{ position: 'absolute', left: '-18%', right: '-18%', top: '58%', height: '22%', background: C.red, transform: 'rotate(-24deg)', opacity: 0.92 }} />
      {mine && <div style={{ ...numStyle(Math.min(h * 0.3, w * 0.62), { color: C.ink, opacity: 0.16 }), position: 'absolute', left: 6, bottom: 4 }}>{mine.place}</div>}
      <div style={{ position: 'absolute', inset: `${Math.max(8, h * 0.035)}px ${Math.max(6, w * 0.04)}px ${Math.max(8, h * 0.035)}px` }}>
        <TrackSvg state={state} me={me} activeId={activeId} nextCorner={nextCorner} flash={flash} k={k} onTap={onTap} />
      </div>
      <div style={{ position: 'absolute', left: 6, top: 5, ...label({ fontSize: 11 }), background: C.ink, color: C.paper, padding: '3px 6px' }}>{t.name} · {mine ? `LAP ${mine.lap}/${t.laps}` : ''}</div>
      {mine && <div style={{ position: 'absolute', right: 6, bottom: 5, ...label({ fontSize: 11 }), background: C.paper, padding: '3px 6px', border: `2px solid ${C.ink}` }}>{ord(mine.place)}</div>}
    </div>
  )
}

function Standings({ state, me }: { state: HeatState; me: string }) {
  const rows = standings(state)
  return (
    <div className="hi-slideR" style={{ ['--d' as string]: '140ms', flex: 'none', background: C.ink, color: C.paper, padding: '6px 7px', display: 'flex', flexDirection: 'column', gap: 2, overflow: 'hidden', boxShadow: hard(4, C.red) }}>
      <div style={label({ fontSize: 10.5, color: C.mustard })}>Standings</div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        {rows.map((r) => {
          const p = state.players[r.id]
          const you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 5, background: you ? C.paper : 'transparent', color: you ? C.ink : C.paper, padding: '2px 4px', minHeight: 0 }}>
              <span style={numStyle(19, { width: 14, color: you ? C.red : C.mustard })}>{r.place}</span>
              <Wedge color={carColor(p.seatIndex)} size={12} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span style={label({ fontSize: 10.5, opacity: 0.75 })}>L{r.lap}·{r.space}</span>
            </div>
          )
        })}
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
    const i = hand.findIndex((h, kk) => h === c && !used.has(kk))
    if (i >= 0) { used.add(i); out.push(i) }
  }
  return out
}

/** The cards fan out in one row, 7 across, whatever the width. */
const cardW = (w: number, pad: number, n = 7, gap = 5) => Math.max(34, Math.min(66, Math.floor((w - pad * 2 - gap * (n - 1)) / n)))

/* ------------------------------------------------------------------ LOBBY */

function Lobby({ state: initial, me }: HeatDesignProps) {
  const [st, setSt] = useState(initial)
  const upd = (n: HeatState | null) => { if (n) setSt(n) }
  const [copied, setCopied] = useState(false)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) upd(setBotLevel(st, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const sweepK = useSweep(0, 1200, 600)
  return (
    <Root>
      {({ w, h }) => {
        const small = h < 720, tiny = h < 620
        const pad = w < 400 ? 12 : 16
        const title = Math.min(w * 0.34, h * (tiny ? 0.15 : 0.16))
        const rowH = tiny ? 40 : small ? 46 : 56
        return (
          <>
            {/* the poster slab */}
            <div style={{ position: 'absolute', left: '-20%', right: '-20%', top: 0, height: h * (tiny ? 0.3 : 0.27), background: C.red, transform: 'skewY(-6deg) translateY(-26%)', boxShadow: `0 6px 0 ${C.ink}` }} />
            <div style={{ position: 'absolute', right: -w * 0.1, top: h * 0.2, width: w * 0.55, height: h * 0.8, background: C.teal, opacity: 0.0 }} />
            <div style={{ flex: 'none', padding: `calc(${safeTop} + ${tiny ? 6 : 12}px) ${pad}px 0`, position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div className="hi-slideL">
                <div style={{ ...numStyle(title, { color: C.paper, textShadow: `${title * 0.05}px ${title * 0.05}px 0 ${C.ink}`, letterSpacing: -2 }) }}>HEAT</div>
                <div style={{ ...label({ fontSize: tiny ? 10 : 12, letterSpacing: 3 }), color: C.ink, background: C.mustard, display: 'inline-block', padding: '4px 8px 3px', marginTop: 5, transform: 'skewX(-12deg)' }}>Pedal to the Metal</div>
              </div>
              <button className="hi-btn hi-slideR" onClick={() => setCopied(true)} style={{ background: C.ink, color: C.paper, border: 0, padding: `${tiny ? 5 : 8}px 10px 6px`, textAlign: 'center', cursor: 'pointer', boxShadow: hard(4, C.mustard), marginTop: 4 }}>
                <div style={label({ fontSize: 10, color: C.mustard })}>Room code</div>
                <div style={numStyle(tiny ? 28 : 36, { letterSpacing: 4, marginTop: 3 })}>{st.roomCode}</div>
                <div style={label({ fontSize: 9, opacity: 0.7, marginTop: 3 })}>{copied ? 'copied' : 'tap to share'}</div>
              </button>
            </div>

            {/* the grid: two staggered columns, each slot a big numeral */}
            <div style={{ flex: 'none', padding: `${tiny ? 22 : 34}px ${pad}px 0`, position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 5 }} className="hi-slideL">
                <span style={numStyle(tiny ? 18 : 24)}>THE GRID</span>
                <span style={label({ fontSize: 11, color: C.red })}>{ids.length} of 6 cars</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 8, rowGap: tiny ? 4 : 6 }}>
                {slots.map((id, i) => {
                  const p = id ? st.players[id] : null
                  const stag = i % 2 === 1 ? (tiny ? 8 : 14) : 0
                  const anim = i % 2 ? 'hi-slideR' : 'hi-slideL'
                  const base = { marginTop: stag, height: rowH, ['--d' as string]: `${120 + i * 70}ms` }
                  if (!p) {
                    return (
                      <button key={i} className={`hi-btn ${anim}`} onClick={() => upd(addBot(st, 'medium'))} style={{ ...base, border: `2.5px dashed ${C.ink}`, background: 'transparent', color: C.ink, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px' }}>
                        <span style={numStyle(rowH * 0.8, { opacity: 0.18 })}>{i + 1}</span>
                        <span style={numStyle(16, { textTransform: 'uppercase' })}>+ Add bot</span>
                      </button>
                    )
                  }
                  const you = p.id === me
                  const lv = p.bot === 'hard' ? 3 : p.bot === 'medium' ? 2 : 1
                  return (
                    <div key={p.id} className={anim} style={{ ...base, position: 'relative', background: you ? C.red : C.ink, color: C.paper, display: 'flex', alignItems: 'center', gap: 6, padding: '0 6px 0 4px', boxShadow: hard(3, you ? C.ink : C.mustard), overflow: 'hidden' }}>
                      <span style={numStyle(rowH * 0.96, { color: you ? C.ink : C.mustard, opacity: you ? 0.55 : 0.9, width: rowH * 0.5, textAlign: 'center' })}>{i + 1}</span>
                      <Wedge color={carColor(p.seatIndex)} size={tiny ? 20 : 26} />
                      <div style={{ minWidth: 0, flex: 1, lineHeight: 1.1 }}>
                        <div style={numStyle(tiny ? 17 : 21, { lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'uppercase' })}>{p.name}</div>
                        {p.bot ? (
                          <button onClick={() => cycle(p.id)} aria-label="Bot level" style={{ border: 0, background: 'none', padding: 0, color: C.paper, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3, marginTop: 3 }}>
                            <span style={label({ fontSize: 10 })}>{p.bot}</span>
                            {[1, 2, 3].map((n) => <i key={n} style={{ width: 8, height: 7, background: n <= lv ? C.mustard : 'rgba(255,255,255,.22)', transform: 'skewX(-20deg)', display: 'block' }} />)}
                          </button>
                        ) : <div style={{ ...label({ fontSize: 10 }), marginTop: 3, opacity: 0.85 }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>}
                      </div>
                      {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, background: 'rgba(255,255,255,.16)', color: C.paper, width: 20, height: 20, fontFamily: NUM, fontWeight: 800, fontSize: 15, lineHeight: 1, cursor: 'pointer' }}>×</button>}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* the circuits */}
            <div style={{ flex: 1, minHeight: 0, padding: `${tiny ? 10 : 16}px ${pad}px 0`, display: 'flex', gap: 8 }}>
              {(['usa', 'gb'] as const).map((id, ix) => {
                const t = HEAT_TRACKS[id]
                const on = st.settings.track === id
                const bg = id === 'usa' ? C.teal : C.mustard
                return (
                  <button key={id} className={`hi-btn ${ix ? 'hi-slideR' : 'hi-slideL'}`} onClick={() => upd(setTrack(st, id))} style={{ ['--d' as string]: '520ms', flex: 1, minWidth: 0, position: 'relative', border: `3px solid ${C.ink}`, background: bg, color: id === 'usa' ? C.paper : C.ink, padding: 0, cursor: 'pointer', overflow: 'hidden', textAlign: 'left', boxShadow: on ? hard(5, C.red) : hard(3), transform: on ? 'translateY(-4px) rotate(-.8deg)' : 'none', transition: 'transform .22s cubic-bezier(.2,1.6,.4,1), box-shadow .2s' }}>
                    <div style={{ position: 'absolute', inset: '14% 10% 22%' }}><TrackSvg state={st} trackId={id} mini showCars={false} k={sweepK} road={C.ink} line={C.paper} /></div>
                    <div style={{ position: 'absolute', left: 6, top: 4, ...numStyle(tiny ? 26 : 34, { color: id === 'usa' ? C.paper : C.ink }) }}>{id === 'usa' ? 'USA' : 'GB'}</div>
                    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, background: C.ink, color: C.paper, padding: '4px 6px 3px', display: 'flex', justifyContent: 'space-between', ...label({ fontSize: 10.5 }) }}>
                      <span>{t.laps} laps</span><span>{t.corners.length} corners</span>
                    </div>
                    {on && <div style={{ position: 'absolute', right: 0, top: 0, background: C.red, color: C.paper, ...label({ fontSize: 10 }), padding: '4px 7px 3px' }}>Chosen</div>}
                  </button>
                )
              })}
            </div>
            <div style={{ flex: 'none', padding: `${tiny ? 10 : 14}px ${pad}px calc(${safeBottom} + ${tiny ? 10 : 14}px)` }}>
              <Btn className="hi-slideU" disabled={ids.length < 2} style={{ width: '100%', minHeight: tiny ? 46 : 56, fontSize: tiny ? 26 : 32, transform: 'skewX(-6deg)' }}>
                <Flame size={24} color={C.paper} flick /> Start race &#9656;
              </Btn>
            </div>
          </>
        )
      }}
    </Root>
  )
}

/* ------------------------------------------------------------------ PLAN */

function PaceBlock({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <div className="hi-slideR" style={{ flex: 'none', background: C.red, color: C.paper, border: `3px solid ${C.ink}`, boxShadow: hard(4), padding: '5px 8px 6px', position: 'relative', overflow: 'hidden' }}>
      <div style={{ ...label({ fontSize: 10.5 }), display: 'flex', justifyContent: 'space-between' }}><span>Next corner</span><span>in {n.corner.away}</span></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div key={n.corner.limit} className="hi-snap" style={numStyle(56, { color: C.paper, textShadow: `3px 3px 0 ${C.ink}` })}>{n.corner.limit}</div>
        <div style={{ minWidth: 0 }}>
          <div style={numStyle(18, { lineHeight: 1.02, textTransform: 'uppercase' })}>{n.corner.name}</div>
          <div style={label({ fontSize: 10, marginTop: 3, opacity: 0.9 })}>speed limit</div>
        </div>
      </div>
      <div style={{ marginTop: 4, background: n.spin ? C.ink : 'rgba(20,17,15,.88)', padding: '4px 6px', ...label({ fontSize: 11, letterSpacing: 1.1 }), color: n.spin ? C.red : C.paper, lineHeight: 1.25 }}>
        {n.spin ? 'Not enough Heat: spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? C.mustard : '#7DE0A0' }}>{c.heat ? `-${c.heat} heat` : 'free'}</b></div>
        ))}
      </div>
    </div>
  )
}

function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const [gear, setGearS] = useState<HeatGear>(p.gear)
  const [sel, setSel] = useState<number[]>(() => bestSet(p.hand, p.gear))
  const [locked, setLocked] = useState(false)
  const [streak, setStreak] = useState(0)
  const [replay, setReplay] = useState(0)
  const k = useSweep(replay)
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
  const legal = legalGears(p)
  const speedShown = useCount(prev.stuck ? 0 : prev.min)
  const setGear = (g: HeatGear) => { if (locked || g === gear) return; setGearS(g); setSel(bestSet(p.hand, g)); setStreak((n) => n + 1) }
  const tap = (i: number) => {
    if (locked || cluttered || p.hand[i] === 'H') return
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length >= gear ? [...s.slice(1), i] : [...s, i]))
  }
  const others = state.seatOrder.filter((id) => id !== me).map((id) => state.players[id])
  const lockedCount = others.filter((o) => o.plan).length + (locked ? 1 : 0)
  return (
    <Root>
      {({ w, h }) => {
        const tiny = h < 620
        const pad = w < 400 ? 10 : 14
        const cw = cardW(w, pad)
        const gearH = tiny ? 40 : 50
        const panelH = 18 + gearH + 18 + 14 + Math.round(cw * 1.42 + cw * 0.55) + (tiny ? 42 : 50) + 24 + (tiny ? 10 : 14)
        return (
          <>
            <Head pad={pad} kicker="Round · plan your move" big={String(state.round).padStart(2, '0')}
              right={
                <div style={{ textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 3, justifyContent: 'flex-end' }}>
                    {[...others, p].map((o) => { const done = o.id === me ? locked : !!o.plan; return <span key={o.id} style={{ width: 16, height: 16, background: done ? C.ink : 'transparent', border: `2.5px solid ${C.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'skewX(-12deg)' }}><Wedge color={carColor(o.seatIndex)} size={10} /></span> })}
                  </div>
                  <div style={{ ...label({ fontSize: 11, marginTop: 4 }), color: C.red }}>{lockedCount}/{others.length + 1} locked in</div>
                </div>
              } />
            <PlanMap state={state} me={me} k={k} nextCorner={notes?.corner.index} onTap={() => setReplay((n) => n + 1)} pad={pad} mid={mid} shiftHeat={shiftHeat} />
            {/* the dashboard */}
            <div className="hi-slideU" style={{ ['--d' as string]: '260ms', flex: 'none', height: panelH, background: C.ink, color: C.paper, position: 'relative', padding: `${tiny ? 14 : 18}px ${pad}px calc(${safeBottom} + 10px)`, clipPath: 'polygon(0 14px, 100% 0, 100% 100%, 0 100%)', display: 'flex', flexDirection: 'column', gap: tiny ? 6 : 8 }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 5, background: C.red, transform: 'skewY(-2deg)', transformOrigin: 'left' }} />
              <div style={{ display: 'flex', gap: 8, alignItems: 'stretch', flex: 'none', position: 'relative' }}>
                <Streaks n={streak} />
                {/* gear gate */}
                <div style={{ flex: 1.15, minWidth: 0 }}>
                  <div style={{ ...label({ fontSize: 10.5, color: C.mustard }), display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}><span>Gear</span><span style={{ opacity: 0.75 }}>{shiftHeat ? 'shift costs 1 heat' : HEAT_COOLDOWN[gear] ? `cools ${HEAT_COOLDOWN[gear]}` : 'no cooling'}</span></div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {([1, 2, 3, 4] as HeatGear[]).map((g) => {
                      const lg = legal.find((l) => l.gear === g)
                      const on = g === gear
                      return (
                        <button key={g} className="hi-btn" disabled={!lg || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
                          style={{ flex: 1, height: tiny ? 40 : 50, position: 'relative', border: `2.5px solid ${on ? C.mustard : lg ? C.paper : 'rgba(242,235,220,.25)'}`, background: on ? C.mustard : 'transparent', color: on ? C.ink : lg ? C.paper : 'rgba(242,235,220,.28)', cursor: lg ? 'pointer' : 'default', transform: on ? 'skewX(-12deg) translateY(-3px)' : 'skewX(-12deg)', boxShadow: on ? hard(3, C.red) : 'none', transition: 'transform .2s cubic-bezier(.2,1.6,.4,1), box-shadow .2s', padding: 0 }}>
                          <span style={{ ...numStyle(tiny ? 34 : 42), display: 'block', transform: 'skewX(12deg)' }}>{g}</span>
                          {lg && lg.heat > 0 && <span style={{ position: 'absolute', top: -7, right: -5, background: C.red, color: C.paper, ...label({ fontSize: 10 }), padding: '2px 4px', display: 'flex', alignItems: 'center', gap: 1, transform: 'skewX(12deg)' }}><Flame size={8} color={C.paper} />1</span>}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {/* speed readout */}
                <div style={{ flex: 0.85, minWidth: 0, background: C.red, color: C.paper, border: `2.5px solid ${C.paper}`, position: 'relative', padding: '3px 8px 4px', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={label({ fontSize: 10 })}>Speed</div>
                  <div key={prev.min + '-' + prev.max} className="hi-snap" style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                    <span style={numStyle(tiny ? 52 : 66, { textShadow: `3px 3px 0 ${C.ink}` })}>{speedShown}</span>
                    {prev.stress > 0 && !prev.stuck && <span style={numStyle(tiny ? 20 : 24, { color: C.mustard })}>to {prev.max}</span>}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
                <span style={label({ fontSize: 10.5, color: C.mustard })}>Your hand</span>
                <span style={{ ...label({ fontSize: 10.5 }), flex: 1, textAlign: 'right', color: cluttered ? C.red : C.paper, opacity: cluttered ? 1 : 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {cluttered ? 'Too many Heat: you stall' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `pick ${gear} (${chosen.length}/${gear})`}
                </span>
              </div>
              <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 5, paddingBottom: 2, paddingTop: Math.round(cw * 0.5) }}>
                {p.hand.map((c, i) => {
                  const picked = chosenIdx.indexOf(i)
                  return <CardBlock key={i} kind={c} w={cw} selected={picked >= 0} order={picked + 1} dim={(c === 'H' && !cluttered) || (locked && picked < 0)} onClick={() => tap(i)} delay={300 + i * 60} />
                })}
              </div>
              <Btn disabled={!ok} bg={locked ? C.mustard : C.red} fg={locked ? C.ink : C.paper} onClick={() => setLocked((l) => !l)} style={{ flex: 'none', width: '100%', minHeight: tiny ? 42 : 50, fontSize: tiny ? 24 : 28, boxShadow: ok ? hard(4, locked ? C.paper : C.mustard) : 'none', transform: 'skewX(-6deg)' }}>
                {locked ? 'Locked in · change' : <><Flame size={20} color={C.paper} flick />Lock in · {prev.stuck ? 0 : prev.stress ? `${prev.min}-${prev.max}` : prev.fixed}</>}
              </Btn>
            </div>
          </>
        )
      }}
    </Root>
  )
}

/** The map and its two side blocks share what is left between the header and the dashboard. */
function PlanMap({ state, me, k, nextCorner, onTap, pad, mid, shiftHeat }: { state: HeatState; me: string; k: number; nextCorner?: number; onTap: () => void; pad: number; mid: number; shiftHeat: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const mapW = Math.floor(Math.min((w - pad * 2) * 0.54, (h - 12) * 0.66))
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `4px ${pad}px 12px`, display: 'flex', gap: 8, alignItems: 'stretch' }}>
      {w > 0 && (
        <>
          <MapBlock state={state} me={me} k={k} nextCorner={nextCorner} onTap={onTap} w={mapW} h={h - 16} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 4 }}>
            <PaceBlock state={state} me={me} speed={mid} shiftHeat={shiftHeat} />
            <Standings state={state} me={me} />
            <EngineBlock engine={state.players[me].engine} ghost={shiftHeat} big={h > 480} />
          </div>
        </>
      )}
    </div>
  )
}

/** The Heat in your engine: a big numeral and bars that rise. */
function EngineBlock({ engine, ghost = 0, big }: { engine: number; ghost?: number; big?: boolean }) {
  const shown = useCount(engine - ghost)
  return (
    <div className="hi-slideR" style={{ ['--d' as string]: '240ms', flex: 1, minHeight: 44, background: C.paper, border: `3px solid ${C.ink}`, boxShadow: hard(4), padding: '4px 8px', display: 'flex', flexDirection: big ? 'column' : 'row', alignItems: big ? 'flex-start' : 'center', justifyContent: big ? 'space-between' : undefined, gap: 8, overflow: 'hidden' }}>
      <div>
        {big ? <div style={label({ fontSize: 10 })}>Engine</div> : <Flame size={11} />}
        <div key={shown} className="hi-snap" style={numStyle(big ? 92 : 32, { color: shown >= 5 ? C.red : C.ink })}>{shown}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: big ? 'flex-start' : 'flex-end', alignSelf: 'stretch', alignItems: 'flex-end', padding: '4px 0' }}><HeatBars engine={engine} ghost={ghost} w={big ? 170 : 92} h={big ? 90 : 32} dark /></div>
    </div>
  )
}

/* ------------------------------------------------------------------ RESOLVE */

const logLine = (state: HeatState, e: HeatLogEntry): string => {
  const t = trackOf(state)
  const c = e.c >= 0 ? t.corners[e.c]?.name ?? 'corner' : ''
  switch (e.k) {
    case 'shift': return `gear ${e.v}`
    case 'move': return `drove ${e.v}`
    case 'stuck': return 'stalled'
    case 'adr': return 'adrenaline'
    case 'cool': return `cooled ${e.v}`
    case 'boost': return `boost +${e.v}`
    case 'slip': return `draft +${e.v}`
    case 'corner': return `${short(c, 9)}: -${e.v} heat`
    case 'spin': return `spun at ${short(c, 9)}`
    default: case 'finish': return `finished ${ord(e.v)}`
  }
}

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = turn?.pid === me
  const p = state.players[me]
  const moverId = turn?.pid ?? state.order[state.turnIdx] ?? me
  const mover = state.players[moverId]
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(!!turn?.adrUsed)
  const [cooled, setCooled] = useState(0)
  const [discard, setDiscard] = useState<number[]>([])
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null)
  const [replay, setReplay] = useState(0)
  const k = useSweep(replay, 1500, 700)
  const t = trackOf(state)
  const crossed = turn && mover ? cornersCrossed(t, turn.from, mover.dist) : []
  const speed = (turn?.speed ?? 0) + (adr && !turn?.adrUsed ? 1 : 0)
  const speedShown = useCount(speed)
  const cdLeft = (turn?.coolLeft ?? 0) - cooled
  const heatNow = Math.max(0, (p?.engine ?? 0) - cooled)
  const log = state.log.filter((e) => e.r === state.round).slice(-6).reverse()
  const next = paceNotes(state, moverId, 0, 0)
  return (
    <Root>
      {({ w, h }) => {
        const tiny = h < 620
        const pad = w < 400 ? 10 : 14
        const cw = cardW(w, pad)
        const nP = Math.max(1, mover?.played.length ?? 1)
        const mcw = Math.max(22, Math.min(44, Math.floor(((w - pad * 2) * 0.5 - 8 - 22 - 3 * (nP - 1)) / nP)))
        const panelH = tiny ? 150 : h < 760 ? 168 : 188
        const discardH = tiny ? 214 : h < 760 ? 232 : 250
        const bottomH = mine && step === 'discard' ? discardH : panelH
        return (
          <>
            <Head pad={pad} kicker={mover ? `Round ${state.round} · moving` : `Round ${state.round}`} big={mover ? short(mover.name, 9).toUpperCase() : '--'}
              right={
                <div style={{ display: 'flex', gap: 3 }}>
                  {state.order.map((id, i) => {
                    const o = state.players[id]
                    const on = i === state.turnIdx
                    return (
                      <span key={id} style={{ width: on ? 30 : 22, height: 30, background: on ? C.red : 'transparent', border: `2.5px solid ${C.ink}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: i < state.turnIdx ? 0.4 : 1, transform: 'skewX(-12deg)', transition: 'all .3s cubic-bezier(.2,1.6,.4,1)' }}>
                        <span style={{ transform: 'skewX(12deg)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}><Wedge color={carColor(o.seatIndex)} size={11} /><span style={numStyle(11, { color: on ? C.paper : C.ink })}>{i + 1}</span></span>
                      </span>
                    )
                  })}
                </div>
              } />
            <div style={{ flex: 1, minHeight: 0 }}>
              <ResolveMid state={state} me={me} moverId={moverId} k={k} nextCorner={next?.corner.index} flash={crossed.map((c) => c.index)} onTap={() => setReplay((n) => n + 1)} pad={pad}
                right={mover && (
                  <>
                    <div className="hi-slideR" style={{ flex: 'none', background: C.ink, color: C.paper, boxShadow: hard(4, C.red), padding: '6px 8px 7px', position: 'relative' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                        <div>
                          <div style={label({ fontSize: 10.5, color: C.mustard })}>Gear {mover.gear}</div>
                          <div style={{ ...label({ fontSize: 10.5 }), marginTop: 3, opacity: 0.8 }}>cards played</div>
                        </div>
                        <div key={speed} className="hi-snap" style={numStyle(tiny ? 50 : 66, { color: C.paper, textShadow: `3px 3px 0 ${C.red}`, textAlign: 'right' })}>{speedShown}<span style={label({ fontSize: 10.5, color: C.mustard, marginLeft: 4, textShadow: 'none' })}>speed</span></div>
                      </div>
                      <div style={{ display: 'flex', gap: 3, marginTop: 6 }}>
                        {mover.played.map((c, i) => <CardBlock key={`${replay}-${i}`} kind={c} w={mcw} anim="hi-flip" delay={500 + i * 160} />)}
                      </div>
                      {turn && <div style={{ ...label({ fontSize: 10.5 }), marginTop: 5, display: 'flex', justifyContent: 'space-between', opacity: 0.85 }}><span>Space {turn.from} &#9656; {mover.dist}</span><span>{boosted || turn.boosted ? 'boosted' : ''}</span></div>}
                    </div>
                    <div className="hi-slideR" style={{ ['--d' as string]: '120ms', flex: 'none', background: C.paper, border: `3px solid ${C.ink}`, boxShadow: hard(4), padding: '5px 8px', ...label({ fontSize: 11, letterSpacing: 1.1 }), lineHeight: 1.3 }}>
                      {crossed.length === 0 ? <span>No corner crossed{next ? <> · next <b style={{ color: C.red }}>{short(next.corner.name, 10)} ({next.corner.limit})</b></> : null}</span>
                        : crossed.map((c) => { const hh = Math.max(0, speed - c.corner.limit); return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{short(c.corner.name, 11)} ({c.corner.limit})</span><b style={{ color: hh ? C.red : C.teal }}>{hh ? `-${hh} heat` : 'free'}</b></div> })}
                      {turn && turn.spun >= 0 && <div style={{ color: C.red }}>Spun out!</div>}
                      {turn && turn.paid > 0 && <div>Heat paid <b style={{ color: C.red }}>{turn.paid}</b></div>}
                    </div>
                    {next && h >= 700 && <div className="hi-slideR" style={{ ['--d' as string]: '170ms', flex: 'none', background: C.red, color: C.paper, border: `3px solid ${C.ink}`, boxShadow: hard(4), padding: '3px 8px', display: 'flex', alignItems: 'center', gap: 8 }}><div style={numStyle(40, { textShadow: `2px 2px 0 ${C.ink}` })}>{next.corner.limit}</div><div style={{ minWidth: 0 }}><div style={label({ fontSize: 10 })}>Ahead · in {next.corner.away}</div><div style={numStyle(17, { lineHeight: 1.05, textTransform: 'uppercase', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' })}>{next.corner.name}</div></div></div>}
                    {h >= 800 && <Standings state={state} me={me} />}
                    <div className="hi-slideR" style={{ ['--d' as string]: '220ms', flex: 1, minHeight: 0, background: C.mustard, border: `3px solid ${C.ink}`, boxShadow: hard(4), padding: '4px 7px', overflow: 'hidden' }}>
                      <div style={label({ fontSize: 10.5 })}>This round</div>
                      {log.length === 0 && <div style={label({ fontSize: 10.5, marginTop: 3, opacity: 0.7 })}>Nobody has moved</div>}
                      {log.map((e) => { const o = state.players[e.pid]; return <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden' }}><Wedge color={carColor(o?.seatIndex ?? 0)} size={9} /><span style={label({ fontSize: 10.5, letterSpacing: 0.6 })}><b>{short(o?.name ?? '', 6)}</b> {logLine(state, e)}</span></div> })}
                    </div>
                  </>
                )} />
            </div>
            {/* your panel */}
            <div key={`${step}-${mine}`} className="hi-slideU" style={{ flex: 'none', height: bottomH, background: step === 'slipstream' && mine ? C.teal : C.ink, color: C.paper, position: 'relative', padding: `18px ${pad}px calc(${safeBottom} + 10px)`, clipPath: 'polygon(0 14px, 100% 0, 100% 100%, 0 100%)', display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 5, background: C.red, transform: 'skewY(-2deg)', transformOrigin: 'left' }} />
              {mine && turn && step === 'react' && (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8 }}>
                  <div style={{ flex: 0.72, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 6 }}>
                    <div>
                      <div style={label({ fontSize: 10.5, color: C.mustard })}>Engine · heat</div>
                      <div key={heatNow} className="hi-snap" style={numStyle(tiny ? 44 : 56, { color: heatNow >= 5 ? C.red : C.paper })}>{heatNow}</div>
                    </div>
                    <HeatBars engine={heatNow} w={Math.floor((w - pad * 2 - 8) * 0.72 / 2.72) - 6} h={tiny ? 20 : 28} />
                  </div>
                  <div style={{ flex: 2, minWidth: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 6 }}>
                    <Act on={boosted} disabled={!!turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={16} color={boosted ? C.ink : C.mustard} flick={boosted} />} title="Boost" sub={turn.boosted ? 'used' : boosted ? 'flips a card' : '1 heat'} />
                    <Act on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<span style={numStyle(20)}>+1</span>} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars'} />
                    <Act disabled={cdLeft < 1 || heatNow < 1} onClick={() => setCooled((c) => c + 1)} icon={<span style={numStyle(20)}>&minus;1</span>} title="Cool down" sub={cdLeft > 0 ? `${cdLeft} left` : `none in ${p.gear}`} />
                    <Btn bg={C.red} style={{ minHeight: 0, height: '100%', fontSize: 30, boxShadow: hard(4, C.mustard) }}>Go &#9656;</Btn>
                  </div>
                </div>
              )}
              {mine && turn && step === 'slipstream' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minHeight: 0 }}>
                    <div className="hi-snap" style={numStyle(tiny ? 66 : 92, { color: C.paper, textShadow: `4px 4px 0 ${C.ink}` })}>+2</div>
                    <div>
                      <div style={numStyle(24, { textTransform: 'uppercase' })}>Slipstream?</div>
                      <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4, lineHeight: 1.25 }}>Tucked behind a car: two free spaces, no extra speed.</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
                    <Btn bg={answer === 'yes' ? C.mustard : C.red} fg={answer === 'yes' ? C.ink : C.paper} onClick={() => setAnswer('yes')} style={{ flex: 1.3, fontSize: 26 }}>Yes, draft</Btn>
                    <Btn bg={answer === 'no' ? C.mustard : C.paper} fg={C.ink} onClick={() => setAnswer('no')} style={{ flex: 1, fontSize: 26 }}>No</Btn>
                  </div>
                </>
              )}
              {mine && turn && step === 'discard' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flex: 'none' }}>
                    <span style={numStyle(26, { textTransform: 'uppercase' })}>Discard, then draw to 7</span>
                    <span style={label({ fontSize: 11, color: C.mustard })}>{discard.length} out</span>
                  </div>
                  <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 5, paddingBottom: 2 }}>
                    {p.hand.map((c, i) => <CardBlock key={i} kind={c} w={cw} selected={discard.includes(i)} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} delay={i * 50} />)}
                  </div>
                  <Btn style={{ flex: 'none', width: '100%', fontSize: 26 }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</Btn>
                </>
              )}
              {!mine && (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div>
                    <div style={label({ fontSize: 10.5, color: C.mustard })}>Engine · heat</div>
                    <div style={numStyle(tiny ? 44 : 60)}>{p.engine}</div>
                  </div>
                  <HeatBars engine={p.engine} w={90} h={tiny ? 24 : 34} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={numStyle(22, { textTransform: 'uppercase' })} className="hi-blink">{mover ? `${short(mover.name, 9)} is driving` : 'Cars moving'}</div>
                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 3, lineHeight: 1.25 }}>You react on your turn. Gear {p.gear}.</div>
                  </div>
                </div>
              )}
            </div>
          </>
        )
      }}
    </Root>
  )
}

function ResolveMid({ state, me, moverId, k, nextCorner, flash, onTap, pad, right }: { state: HeatState; me: string; moverId: string; k: number; nextCorner?: number; flash: number[]; onTap: () => void; pad: number; right: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const mapW = Math.floor(Math.min((w - pad * 2) * 0.5, (h - 12) * 0.66))
  return (
    <div ref={ref} style={{ height: '100%', padding: `4px ${pad}px 12px`, display: 'flex', gap: 8, alignItems: 'stretch' }}>
      {w > 0 && (
        <>
          <MapBlock state={state} me={me} activeId={moverId} k={k} nextCorner={nextCorner} flash={flash} onTap={onTap} w={mapW} h={h - 16} bg={C.teal} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 4 }}>{right}</div>
        </>
      )}
    </div>
  )
}

function Act({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) {
  return (
    <button className="hi-btn" disabled={disabled} onClick={onClick} style={{ border: `2.5px solid ${disabled ? 'rgba(242,235,220,.3)' : C.paper}`, background: on ? C.mustard : disabled ? 'repeating-linear-gradient(135deg, transparent 0 6px, rgba(242,235,220,.1) 6px 9px)' : 'transparent', color: on ? C.ink : disabled ? 'rgba(242,235,220,.4)' : C.paper, padding: '0 6px', display: 'flex', alignItems: 'center', gap: 6, textAlign: 'left', cursor: disabled ? 'default' : 'pointer', minWidth: 0, boxShadow: on ? hard(3, C.red) : 'none' }}>
      <span style={{ width: 24, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
      <span style={{ minWidth: 0 }}>
        <span style={{ ...numStyle(17), lineHeight: 1, display: 'block', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{title}</span>
        <span style={{ ...label({ fontSize: 9.5, letterSpacing: 0.8 }), display: 'block', marginTop: 2, opacity: 0.8, whiteSpace: 'nowrap' }}>{sub}</span>
      </span>
    </button>
  )
}

const design: HeatDesign = { Lobby, Plan, Resolve }
export default design
