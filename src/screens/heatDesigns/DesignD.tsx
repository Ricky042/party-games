// Design D, "Cartographer's Map": an illustrated parchment atlas. The circuit is an inked map with a compass rose and
// corner banners, cars are wax seals, cards are printed playing cards, the cockpit is leather and brass.
import { useMemo, useState } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../../types/heat'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { HEAT_MAX_PLAYERS, planAllowed, trackOf } from '../../utils/heat/heatLogic'
import { isPlayable } from '../../utils/heat/heatDeck'
import { legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import type { HeatDesign, HeatDesignProps } from './types'
import { BrassButton, F, HeatLamps, Leather, P, Page, PlayCard, Seal, TrackMap, geoOf, leatherBg, safeBottom, safeTop, sealColor } from './d/atlas'

const LEVEL = { easy: 'Easy', medium: 'Steady', hard: 'Hard' } as const
const initial = (n: string) => n[0]?.toUpperCase() ?? '?'

/** A heading in the margin of the atlas: small capitals between two ruled lines. */
function Margin({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ font: `700 11px ${F.title}`, letterSpacing: '.16em', color: P.sepia, whiteSpace: 'nowrap' }}>{children}</span>
      <span style={{ flex: 1, height: 5, borderTop: `1px solid ${P.sepia}`, borderBottom: `.5px solid ${P.sepia}`, opacity: 0.6 }} />
      {right}
    </div>
  )
}

/** A hand-inked plaque (parchment slip with a double rule). */
const plaque = (extra: React.CSSProperties = {}): React.CSSProperties => ({
  position: 'relative', background: 'linear-gradient(170deg, rgba(251,243,218,.85), rgba(229,210,160,.75))', border: `1px solid ${P.ink}`, borderRadius: 7,
  boxShadow: `inset 0 0 0 2px rgba(251,243,218,.7), inset 0 0 0 3px rgba(106,71,39,.45), 0 2px 4px rgba(60,35,10,.35)`, ...extra,
})

// ── Lobby: the grid ─────────────────────────────────────────────────────────────────────────────────────────────

function MiniTrack({ id, on }: { id: 'usa' | 'gb'; on: boolean }) {
  const t = HEAT_TRACKS[id], g = geoOf(t)
  const d = 'M' + g.pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L') + 'Z'
  return (
    <svg viewBox="0 0 100 160" style={{ height: '100%', width: 'auto', display: 'block' }}>
      <path d={d} fill="none" stroke={P.ink} strokeWidth={13} strokeLinejoin="round" />
      <path d={d} fill="none" stroke={on ? P.parchHi : P.parchLo} strokeWidth={9} strokeLinejoin="round" />
      {t.corners.map((c, i) => { const a = g.pts[Math.floor(((c.at - 1) / t.spaces) * g.pts.length)]; return <circle key={i} cx={a[0]} cy={a[1]} r={7.5} fill={P.wax} stroke={P.ink} strokeWidth={2} /> })}
      <circle cx={g.pts[0][0]} cy={g.pts[0][1]} r={6} fill={P.ink} />
    </svg>
  )
}

function Lobby({ state, me }: HeatDesignProps) {
  const [track, setTrack] = useState(state.settings.track)
  const seats = state.seatOrder.map((id) => state.players[id])
  const slots = Array.from({ length: HEAT_MAX_PLAYERS }, (_, i) => seats[i] ?? null)
  const isHost = state.hostId === me
  return (
    <Page>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + 14px) 16px 12px`, gap: 'clamp(8px, 1.8vh, 18px)' }}>
        {/* title cartouche */}
        <div style={{ textAlign: 'center', position: 'relative' }}>
          <div style={{ font: `600 italic 13px ${F.hand}`, color: P.sepia, letterSpacing: '.04em' }}>An atlas of the circuit and its corners</div>
          <div style={{ font: `700 clamp(46px, 7.6vh, 66px) ${F.title}`, letterSpacing: '.2em', paddingLeft: '.2em', lineHeight: 1.05, color: P.ink, textShadow: `0 1px 0 ${P.parchHi}, 0 2px 0 rgba(106,71,39,.35)` }}>HEAT</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
            <span style={{ width: 54, borderTop: `1px solid ${P.ink}`, borderBottom: `.5px solid ${P.ink}`, height: 4 }} />
            <span style={{ font: `600 italic 16px ${F.hand}`, color: P.wax }}>Pedal to the Metal</span>
            <span style={{ width: 54, borderTop: `1px solid ${P.ink}`, borderBottom: `.5px solid ${P.ink}`, height: 4 }} />
          </div>
        </div>
        {/* room code */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <span style={{ font: `italic 600 13px ${F.hand}`, color: P.sepia }}>Room</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {state.roomCode.split('').map((ch, i) => (
              <span key={i} style={{ ...plaque({ borderRadius: 4 }), width: 32, height: 40, display: 'grid', placeItems: 'center', font: `700 22px ${F.title}`, color: P.ink }}>{ch}</span>
            ))}
          </div>
        </div>
        {/* the grid */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Margin right={<span style={{ font: `italic 600 12px ${F.hand}`, color: P.sepia }}>{seats.length} of {HEAT_MAX_PLAYERS} cars</span>}>THE GRID</Margin>
          <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'repeat(3, 1fr)', gap: '8px 10px', maxHeight: 330 }}>
            {slots.map((p, i) => {
              const you = p?.id === me
              return (
                <div key={i} style={{ marginTop: i % 2 ? 'clamp(8px, 2vh, 22px)' : 0, marginBottom: i % 2 ? 'calc(-1 * clamp(8px, 2vh, 22px))' : 0, minHeight: 0 }}>
                  {p ? (
                    <div style={{ ...plaque({ height: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px', outline: you ? `2px solid ${P.brass}` : 'none', outlineOffset: 1 }) }}>
                      <Seal color={sealColor(p.seatIndex)} letter={initial(p.name)} size={34} ring={you} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ font: `700 14px ${F.title}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                        <div style={{ font: `italic 600 12px ${F.hand}`, color: p.isHost ? P.wax : P.sepia }}>{p.isHost ? (you ? 'You, host' : 'Host') : p.bot ? `Driver, ${LEVEL[p.bot]}` : you ? 'You' : 'Driver'}</div>
                      </div>
                      <span style={{ font: `700 10px ${F.title}`, color: P.sepiaSoft }}>{i + 1}</span>
                    </div>
                  ) : (
                    <div style={{ height: '100%', border: `1.5px dashed ${P.sepiaSoft}`, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: P.sepia, font: `italic 600 13px ${F.hand}` }}>
                      <span style={{ width: 22, height: 22, borderRadius: '50%', border: `1.5px solid ${P.sepia}`, display: 'grid', placeItems: 'center', font: `700 15px ${F.title}`, lineHeight: 1 }}>+</span>Add a bot
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        {/* choose the circuit */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, height: 'clamp(116px, 17vh, 156px)', flex: 'none', marginTop: 'clamp(0px, .8vh, 8px)' }}>
          <Margin>THE CIRCUIT</Margin>
          <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {(['usa', 'gb'] as const).map((id) => {
              const t = HEAT_TRACKS[id], on = track === id
              return (
                <button key={id} onClick={() => setTrack(id)} style={{ ...plaque({ display: 'flex', gap: 8, padding: 8, textAlign: 'left', cursor: 'pointer', outline: on ? `2.5px solid ${P.wax}` : 'none', outlineOffset: 1, opacity: on ? 1 : 0.78 }) }}>
                  <div style={{ height: '100%', flex: 'none' }}><MiniTrack id={id} on={on} /></div>
                  <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
                    <div style={{ font: `700 15px ${F.title}`, lineHeight: 1.1 }}>{t.name}</div>
                    <div style={{ font: `italic 600 12px ${F.hand}`, color: P.sepia, marginTop: 4 }}>{t.laps} laps</div>
                    <div style={{ font: `italic 600 12px ${F.hand}`, color: P.sepia }}>{t.corners.length} corners</div>
                    <div style={{ font: `italic 600 12px ${F.hand}`, color: P.wax }}>tightest {Math.min(...t.corners.map((c) => c.limit))}</div>
                  </div>
                  {on && <span style={{ position: 'absolute', top: -7, right: -7 }}><Seal color={P.wax} letter="✓" size={22} /></span>}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <Leather style={{ flex: 'none', padding: `12px 16px calc(${safeBottom} + 12px)`, display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ color: P.brassHi, flex: 1, minWidth: 0 }}>
          <div style={{ font: `700 14px ${F.title}`, letterSpacing: '.04em' }}>{seats.length} on the grid</div>
          <div style={{ font: `italic 600 12px ${F.hand}`, opacity: 0.8 }}>{isHost ? 'Lights out when you say' : 'Waiting for the host'}</div>
        </div>
        <BrassButton disabled={!isHost || seats.length < 2} style={{ padding: '0 26px', height: 46, fontSize: 15 }}>Start the race</BrassButton>
      </Leather>
    </Page>
  )
}


function OrderStrip({ state, me, mode }: { state: HeatState; me: string; mode: 'race' | 'play' }) {
  const rows = mode === 'race'
    ? standings(state).map((r) => ({ id: r.id, sub: r.finished ? 'home' : `L${r.lap} · ${r.space}`, cur: false, past: false }))
    : state.order.map((id, i) => ({ id, sub: i === state.turnIdx ? 'driving' : i < state.turnIdx ? 'moved' : 'waiting', cur: i === state.turnIdx, past: i < state.turnIdx }))
  return (
    <div style={{ flex: 'none', margin: '2px 10px 6px', ...plaque({ display: 'flex', padding: '5px 2px', borderRadius: 8 }) }}>
      {rows.map((r) => {
        const p = state.players[r.id]
        return (
          <div key={r.id} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, opacity: r.past ? 0.5 : 1, background: r.cur ? 'rgba(155,43,34,.14)' : r.id === me ? 'rgba(199,154,71,.22)' : 'transparent', borderRadius: 5, padding: '2px 0' }}>
            <Seal color={sealColor(p.seatIndex)} letter={initial(p.name)} size={26} ring={r.cur} />
            <span style={{ font: `${r.id === me ? 700 : 400} 11px/1.1 ${F.body}`, maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
            <span style={{ font: `italic 600 10px/1 ${F.hand}`, color: r.cur ? P.wax : P.sepia }}>{r.sub}</span>
          </div>
        )
      })}
    </div>
  )
}

function Header({ state }: { state: HeatState }) {
  const t = trackOf(state)
  return (
    <div style={{ flex: 'none', padding: `calc(${safeTop} + 10px) 14px 4px`, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <div>
        <div style={{ font: `700 19px ${F.title}`, letterSpacing: '.06em', lineHeight: 1 }}>{t.name}</div>
        <div style={{ font: `italic 600 12px ${F.hand}`, color: P.sepia }}>Round {state.round}, {t.laps} laps</div>
      </div>
      <div style={{ font: `700 12px ${F.title}`, letterSpacing: '.18em', color: P.sepia }}>{state.roomCode}</div>
    </div>
  )
}

const gearNote = (h: number) => (h ? `${h} Heat` : 'free')

// ── Plan ────────────────────────────────────────────────────────────────────────────────────────────────────────

function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const t = trackOf(state)
  const [gear, setGear] = useState<HeatGear>(p.gear)
  const [sel, setSel] = useState<number[]>([])
  const gears = legalGears(p)
  const shift = gears.find((g) => g.gear === gear)?.heat ?? 0
  const picked: HeatCard[] = sel.map((i) => p.hand[i])
  const playable = p.hand.filter(isPlayable).length
  const fill = playable < gear ? Array<HeatCard>(Math.min(gear - playable, p.hand.length - playable)).fill('H') : []
  const cards = [...picked, ...fill]
  const ok = planAllowed(p, gear, cards)
  const prev = useMemo(() => speedPreview(p, picked), [p, picked.join()])  // eslint-disable-line react-hooks/exhaustive-deps
  const done = picked.length > 0 && ok
  const pace = paceNotes(state, me, done ? prev.max : 0, shift)!
  const target = p.dist + (done ? prev.max : 0)
  const toggle = (i: number) => {
    if (!isPlayable(p.hand[i])) return
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < gear ? [...s, i] : s))
  }
  return (
    <Page>
      <Header state={state} />
      <OrderStrip state={state} me={me} mode="race" />
      <div style={{ flex: 'none', margin: '0 10px 4px', ...plaque({ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px' }) }}>
        <span style={{ width: 26, height: 26, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${P.waxHi}, ${P.wax})`, border: `1px solid ${P.ink}`, color: '#F6E7C6', display: 'grid', placeItems: 'center', font: `700 15px ${F.title}`, flex: 'none' }}>{pace.corner.limit}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ font: `italic 600 14px/1.1 ${F.hand}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pace.corner.name}</div>
          <div style={{ font: `12px ${F.body}`, color: P.sepia }}>{pace.corner.away} spaces on, limit {pace.corner.limit}</div>
        </div>
        <div style={{ font: `700 12px/1.15 ${F.body}`, textAlign: 'right', color: !done ? P.sepiaSoft : pace.spin ? P.wax : pace.heat ? '#9A5A12' : P.green, maxWidth: '42%' }}>
          {!done ? 'Pick cards to see the cost' : pace.spin ? 'Spin out at this speed' : pace.heat ? `${pace.heat} Heat at the corner` : 'Clear through the corners'}
        </div>
      </div>
      <div style={{ flex: 1, minHeight: 0, padding: '0 10px 8px' }}><TrackMap state={state} track={t} focus={me} ghost={done ? target : undefined} /></div>
      <Leather style={{ flex: 'none', padding: `12px 10px calc(${safeBottom} + 10px)`, display: 'flex', flexDirection: 'column', gap: 'clamp(8px, 1.4vh, 14px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, flex: 1 }}>
            {([1, 2, 3, 4] as HeatGear[]).map((gr) => {
              const g = gears.find((x) => x.gear === gr)
              const on = gear === gr
              return (
                <button key={gr} disabled={!g} onClick={() => { setGear(gr); setSel([]) }} style={{
                  flex: 1, height: 44, borderRadius: 10, position: 'relative', cursor: g ? 'pointer' : 'default', opacity: g ? 1 : 0.35,
                  background: on ? `linear-gradient(180deg, ${P.brassHi}, ${P.brass} 50%, ${P.brassLo})` : 'linear-gradient(180deg, rgba(255,235,190,.12), rgba(255,235,190,.03))',
                  border: `1px solid ${on ? P.leatherLo : P.brassLo}`, color: on ? P.leatherLo : P.brassHi,
                  boxShadow: on ? 'inset 0 1px 0 rgba(255,244,210,.6), 0 2px 0 #5C3F12' : 'inset 0 0 6px rgba(0,0,0,.5)',
                }}>
                  <div style={{ font: `700 20px/1 ${F.title}` }}>{gr}</div>
                  <div style={{ font: `italic 600 10px ${F.hand}`, opacity: 0.85 }}>{g ? (gr === p.gear ? 'stay' : gearNote(g.heat)) : 'too far'}</div>
                </button>
              )
            })}
          </div>
          <div style={{ flex: 'none', textAlign: 'center', paddingLeft: 4 }}>
            <HeatLamps n={Math.max(0, p.engine - shift)} of={6} size={12} />
            <div style={{ font: `italic 600 11px ${F.hand}`, color: P.brassHi, marginTop: 2 }}>engine Heat {Math.max(0, p.engine - shift)}</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5, paddingTop: 12 }}>
          {p.hand.map((c, i) => <PlayCard key={i} card={c} selected={sel.includes(i)} dim={!isPlayable(c)} onClick={() => toggle(i)} />)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ flex: 1, color: P.brassHi, display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
            <span style={{ font: `italic 600 13px ${F.hand}`, opacity: 0.85 }}>Speed</span>
            <span style={{ font: `700 34px/1 ${F.title}`, color: P.brassHi, textShadow: '0 0 12px rgba(235,203,130,.45)' }}>{done ? (prev.min === prev.max ? prev.max : `${prev.min}-${prev.max}`) : '-'}</span>
            <span style={{ font: `italic 600 12px ${F.hand}`, opacity: 0.8, whiteSpace: 'nowrap' }}>{done ? (prev.stress ? `${prev.stress} Stress to flip` : 'certain') : `${sel.length} of ${gear} cards`}</span>
          </div>
          <BrassButton disabled={!done} style={{ height: 44, padding: '0 22px', fontSize: 15 }}>Lock in</BrassButton>
        </div>
      </Leather>
    </Page>
  )
}

// ── Resolve ─────────────────────────────────────────────────────────────────────────────────────────────────────

function logLine(st: HeatState, e: HeatLogEntry): string {
  const n = st.players[e.pid]?.name ?? 'Someone'
  const c = trackOf(st).corners[e.c]?.name ?? 'the corner'
  switch (e.k) {
    case 'shift': return `${n} shifts to gear ${e.v}`
    case 'move': return `${n} drives ${e.v} spaces`
    case 'stuck': return `${n} is stuck, no move`
    case 'adr': return `${n} takes adrenaline`
    case 'cool': return `${n} cools ${e.v}`
    case 'boost': return `${n} boosts for ${e.v}`
    case 'slip': return `${n} drafts ${e.v} spaces`
    case 'corner': return `${n} pays ${e.v} Heat at ${c}`
    case 'spin': return `${n} spins out at ${c}`
    default: case 'finish': return `${n} finishes ${e.v}`
  }
}

function Resolve({ state, me }: HeatDesignProps) {
  const t = trackOf(state)
  const turn = state.turn
  const mine = state.players[me]
  const act = turn ? state.players[turn.pid] : undefined
  const [discard, setDiscard] = useState<number[]>([])
  const myTurn = !!turn && turn.pid === me
  const lastLines = state.log.slice(-3)
  const ownCool = mine.hand.filter((c) => c === 'H').length
  const btn: React.CSSProperties = { height: 48, padding: '0 2px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.1 }
  return (
    <Page>
      <Header state={state} />
      <OrderStrip state={state} me={me} mode="play" />
      <div style={{ flex: 1, minHeight: 0, padding: '0 10px 8px' }}>
        <TrackMap state={state} track={t} focus={act?.id} trail={turn && act ? { from: turn.from, to: act.dist } : undefined} />
      </div>
      <Leather style={{ flex: 'none', padding: `12px 12px calc(${safeBottom} + 10px)`, display: 'flex', flexDirection: 'column', gap: 'clamp(8px, 1.3vh, 12px)' }}>
        {turn && act ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Seal color={sealColor(act.seatIndex)} letter={initial(act.name)} size={34} ring />
              <div style={{ flex: 1, minWidth: 0, color: P.brassHi }}>
                <div style={{ font: `700 15px ${F.title}`, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{myTurn ? 'Your move' : `${act.name} drives`}</div>
                <div style={{ font: `italic 600 12px ${F.hand}`, opacity: 0.85 }}>
                  {turn.spun >= 0 ? `Spun out at ${t.corners[turn.spun]?.name}` : turn.paid ? `${turn.paid} Heat paid at corners` : 'Gear ' + act.gear + (turn.adrenaline ? ', adrenaline ready' : '')}
                </div>
              </div>
              <div style={{ textAlign: 'right', color: P.brassHi }}>
                <div style={{ font: `700 34px/1 ${F.title}`, textShadow: '0 0 12px rgba(235,203,130,.45)' }}>{turn.speed}</div>
                <div style={{ font: `italic 600 11px ${F.hand}`, opacity: 0.85 }}>speed</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center', minHeight: 0 }}>
              {act.played.map((c, i) => <div key={i} style={{ width: 'clamp(38px, 11vw, 52px)' }}><PlayCard card={c} /></div>)}
              {act.played.length === 0 && <div style={{ font: `italic 600 13px ${F.hand}`, color: P.brassHi, opacity: 0.7, padding: 12 }}>No cards down</div>}
            </div>
            {myTurn && turn.step === 'react' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.1fr 1fr 1.1fr', gap: 5 }}>
                <BrassButton kind="ghost" disabled={turn.boosted || mine.engine < 1} style={btn}><span>Boost</span><span style={{ font: `italic 600 10px ${F.hand}`, opacity: 0.8 }}>1 Heat</span></BrassButton>
                <BrassButton kind="ghost" disabled={!turn.adrenaline || turn.adrUsed} style={btn}><span style={{ fontSize: 11.5 }}>Adrenaline</span><span style={{ font: `italic 600 10px ${F.hand}`, opacity: 0.8 }}>+1 speed</span></BrassButton>
                <BrassButton kind="ghost" disabled={turn.coolLeft < 1 || ownCool < 0} style={btn}><span>Cool down</span><span style={{ font: `italic 600 10px ${F.hand}`, opacity: 0.8 }}>{turn.coolLeft} left</span></BrassButton>
                <BrassButton kind="wax" style={{ ...btn, fontSize: 17 }}>Go</BrassButton>
              </div>
            )}
            {myTurn && turn.step === 'slipstream' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1, color: P.brassHi, font: `italic 600 13px/1.2 ${F.hand}` }}>A car is just ahead. Draft behind it for 2 spaces, no Speed spent.</div>
                <BrassButton kind="ghost" style={{ height: 46, padding: '0 14px' }}>Hold</BrassButton>
                <BrassButton style={{ height: 46, padding: '0 18px' }}>Draft</BrassButton>
              </div>
            )}
            {myTurn && turn.step === 'discard' && (
              <>
                <div style={{ color: P.brassHi, font: `italic 600 13px ${F.hand}` }}>Discard any cards you do not want to keep, then end your turn.</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, paddingTop: 10 }}>
                  {mine.hand.map((c, i) => <PlayCard key={i} card={c} selected={discard.includes(i)} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
                </div>
                <BrassButton style={{ height: 44 }}>{discard.length ? `Discard ${discard.length}` : 'Keep all'}</BrassButton>
              </>
            )}
            {!myTurn && (
              <div style={{ ...leatherBg, background: 'rgba(0,0,0,.28)', borderRadius: 8, padding: '7px 10px', color: P.brassHi, font: `italic 600 12.5px/1.35 ${F.hand}` }}>
                {lastLines.map((e) => <div key={e.n} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: 0.55 + 0.45 * (e === lastLines[lastLines.length - 1] ? 1 : 0) }}>{logLine(state, e)}</div>)}
                {lastLines.length === 0 && <div>Lights out. The first car is about to move.</div>}
              </div>
            )}
          </>
        ) : (
          <div style={{ color: P.brassHi, font: `700 15px ${F.title}`, textAlign: 'center', padding: 14 }}>Round over</div>
        )}
      </Leather>
    </Page>
  )
}

const design = { Lobby, Plan, Resolve } satisfies HeatDesign
export default design
