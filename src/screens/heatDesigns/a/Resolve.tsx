import { useState } from 'react'
import type { HeatDesignProps } from '../types'
import type { HeatLogEntry, HeatState, HeatTurn } from '../../../types/heat'
import { trackOf } from '../../../utils/heat/heatLogic'
import { cornersCrossed } from '../../../utils/heat/heatTrack'
import { C, Btn, Cap, CardFace, HeatDial, Masthead, Page, Roundel, TrackMap, livOf } from './kit'

function say(st: HeatState, e: HeatLogEntry): string {
  const t = trackOf(st)
  const n = st.players[e.pid]?.name ?? '?'
  const cn = e.c >= 0 ? t.corners[e.c]?.name : ''
  switch (e.k) {
    case 'shift': return `${n} shifts to gear ${e.v}`
    case 'move': return `${n} runs ${e.v} spaces`
    case 'stuck': return `${n} stalls: no cards, 1st gear`
    case 'adr': return `${n} takes adrenaline`
    case 'cool': return `${n} cools ${e.v}`
    case 'boost': return `${n} boosts, +${e.v}`
    case 'slip': return `${n} slipstreams`
    case 'corner': return e.v ? `${n} pays ${e.v} Heat at ${cn}` : `${n} clears ${cn}`
    case 'spin': return `${n} spins out at ${cn}`
    default: case 'finish': return `${n} finishes ${e.v}`
  }
}

const Tag = ({ children, hot }: { children: React.ReactNode; hot?: boolean }) => (
  <span className="ga-disp" style={{ background: hot ? C.orange : C.cream, border: `1.5px solid ${C.ink}`, borderRadius: 3, padding: '0 5px', fontSize: 12, fontWeight: 900, lineHeight: '16px', display: 'inline-block' }}>{children}</span>
)

export default function Resolve({ state, me }: HeatDesignProps) {
  const t = trackOf(state)
  const x = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('x')
  const real = state.turn
  const other = state.order.find((id) => id !== me) ?? me
  let turn: HeatTurn | undefined = real
  if (real && x === 'slip') turn = { ...real, pid: me, step: 'slipstream' }
  else if (real && x === 'disc') turn = { ...real, pid: me, step: 'discard', paid: Math.max(real.paid, 1) }
  else if (real && x === 'react') turn = { ...real, pid: me, step: 'react', adrenaline: true, coolLeft: 2 }
  else if (real && x === 'other') turn = { ...real, pid: other, step: 'react' }
  const a = state.players[turn?.pid ?? state.order[0]]
  const mine = turn?.pid === me
  const p = state.players[me]
  const crossed = turn ? cornersCrossed(t, turn.from, a.dist).map((c) => ({ ...c, over: Math.max(0, turn!.speed - c.corner.limit) })) : []
  const flips = a.played.slice(a.gear)
  const [drop, setDrop] = useState<number[]>([])
  const [used, setUsed] = useState<{ boost?: boolean; adr?: boolean; cool?: number }>({})
  const moves = new Map(state.log.filter((e) => e.r === state.round && e.k === 'move').map((e) => [e.pid, e.v]))
  const lastLog = state.log.slice(-3).reverse()
  const heatInHand = p.hand.filter((c) => c === 'H').length

  return (
    <Page>
      {({ w, compact, tight }) => {
        const miniW = compact ? 30 : 38
        return (
          <>
            <Masthead
              left={<span style={{ color: C.red }}>ROUND {state.round}</span>}
              mid={mine ? 'YOUR TURN' : 'ON THE ROAD'}
              right={<><span>{mine ? 'YOU' : a.name.toUpperCase()}</span><Roundel liv={livOf(a)} size={24} /></>}
            />
            <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', gap: 8, padding: '8px 12px 4px' }}>
              <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
                <TrackMap state={state} track={t} me={me} active={a.id} trailFrom={turn?.from} lit={crossed.map((c) => c.index)} />
                {turn && (
                  <div style={{ position: 'absolute', left: 0, bottom: 0, background: C.ink, color: C.cream, borderRadius: 6, padding: '2px 8px 3px', display: 'flex', alignItems: 'baseline', gap: 5 }}>
                    <span className="ga-disp" style={{ fontSize: 11, letterSpacing: '.14em', opacity: 0.8 }}>SPEED</span>
                    <span className="ga-disp" style={{ fontSize: 28, fontWeight: 900, lineHeight: 1 }}>{turn.speed + (used.adr ? 1 : 0)}</span>
                  </div>
                )}
              </div>
              <div style={{ width: tight ? 112 : 124, flex: 'none', display: 'flex', flexDirection: 'column', background: C.paper2, border: `2px solid ${C.ink}`, borderRadius: 8, padding: '4px 6px', overflow: 'hidden' }}>
                <Cap>ORDER OF PLAY</Cap>
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
                  {state.order.map((id, i) => {
                    const q = state.players[id]
                    const now = id === turn?.pid
                    const done = i < state.turnIdx
                    return (
                      <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '1px 3px', borderRadius: 4, background: now ? C.ink : undefined, color: now ? C.cream : C.ink, opacity: !now && !done ? 0.62 : 1 }}>
                        <Roundel liv={livOf(q)} size={compact ? 22 : 30} dim={done} />
                        <span className="ga-disp" style={{ flex: 1, fontSize: compact ? 14 : 18, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{id === me ? 'YOU' : q.name}</span>
                        <span className="ga-disp" style={{ fontSize: 13, fontWeight: 900, color: now ? '#f0c24a' : C.ink }}>{now ? 'GO' : done ? (moves.get(id) ?? '·') : ''}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* what was revealed */}
            {turn && (
              <div style={{ flex: 'none', margin: '2px 12px 0', background: C.cream, border: `2.5px solid ${C.ink}`, borderRadius: 8, boxShadow: `0 3px 0 ${C.ink}`, padding: compact ? '4px 8px' : '6px 10px', display: 'flex', gap: 10, alignItems: 'center' }}>
                <div style={{ flex: 'none', textAlign: 'center' }}>
                  <Cap style={{ fontSize: 10 }}>GEAR</Cap>
                  <div className="ga-disp" style={{ fontSize: compact ? 32 : 38, fontWeight: 900, lineHeight: 0.95, color: C.red }}>{a.gear}</div>
                </div>
                <div style={{ display: 'flex', gap: 5, paddingTop: 2, flex: 'none' }}>
                  {a.played.map((k, i) => <CardFace key={i} k={k} w={miniW} flip={i >= a.gear && flips.length > 0 && flips.length < a.played.length + 1 && i >= a.gear} />)}
                </div>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {crossed.length === 0 ? <div className="ga-disp" style={{ fontSize: 13, fontWeight: 700, opacity: 0.7 }}>NO CORNER THIS TURN</div> : crossed.slice(0, 3).map((c) => (
                    <div key={c.index} className="ga-disp" style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 800, lineHeight: 1.1 }}>
                      <span style={{ width: 17, height: 17, borderRadius: '50%', border: `3px solid ${C.red}`, background: '#fff', display: 'grid', placeItems: 'center', fontSize: 10, flex: 'none', lineHeight: 1 }}>{c.corner.limit}</span>
                      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.corner.name}</span>
                      {c.over > 0 ? <Tag hot>-{c.over} HEAT</Tag> : <Tag>CLEAR</Tag>}
                    </div>
                  ))}
                  {turn.spun >= 0 && <div className="ga-disp" style={{ color: C.red, fontSize: 15, fontWeight: 900 }}>SPUN OUT!</div>}
                </div>
                <div style={{ flex: 'none', width: compact ? 44 : 54, height: compact ? 36 : 44, marginRight: -2 }}><HeatDial engine={a.engine} max={Math.max(t.heat, a.engine)} label={false} /></div>
              </div>
            )}

            {/* the panel: mine to act on, or someone else's turn */}
            <div style={{ flex: 'none', padding: `${compact ? 8 : 12}px 12px ${compact ? 8 : 12}px` }}>
              {mine && turn?.step === 'react' && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 7 }}>
                    {[
                      { k: 'boost', t: 'BOOST', s: 'FLIP A CARD', heat: '-1 HEAT', on: !turn.boosted && !used.boost && p.engine > 0 },
                      { k: 'adr', t: 'ADRENALINE', s: '+1 SPEED', heat: '', on: turn.adrenaline && !turn.adrUsed && !used.adr },
                      { k: 'cool', t: 'COOL', s: `${Math.max(0, turn.coolLeft - (used.cool ?? 0))} LEFT`, heat: heatInHand ? `${heatInHand} IN HAND` : 'NONE', on: turn.coolLeft - (used.cool ?? 0) > 0 && heatInHand > 0 },
                    ].map((b) => (
                      <Btn key={b.k} kind="cream" disabled={!b.on} onClick={() => setUsed((u) => ({ ...u, boost: b.k === 'boost' ? true : u.boost, adr: b.k === 'adr' ? true : u.adr, cool: b.k === 'cool' ? (u.cool ?? 0) + 1 : u.cool }))} style={{ height: compact ? 58 : 68, padding: '0 2px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                        <span style={{ fontSize: compact ? 15 : 17, lineHeight: 1, letterSpacing: 0 }}>{b.t}</span>
                        <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.06em', opacity: 0.85, lineHeight: 1 }}>{b.s}</span>
                        {b.heat && b.on && <span style={{ fontSize: 11, background: b.k === 'boost' ? C.orange : 'transparent', border: b.k === 'boost' ? `1.5px solid ${C.ink}` : 0, padding: '0 4px', borderRadius: 3, lineHeight: '14px', fontWeight: 900 }}>{b.heat}</span>}
                      </Btn>
                    ))}
                  </div>
                  <Btn style={{ width: '100%', height: compact ? 48 : 58, fontSize: compact ? 28 : 34, marginTop: compact ? 8 : 12 }}>GO &#9654;&#9654;</Btn>
                </>
              )}
              {mine && turn?.step === 'slipstream' && (
                <>
                  <div className="ga-disp" style={{ fontSize: 16, fontWeight: 800, textAlign: 'center', marginBottom: 6 }}>DRAFT BEHIND THE CAR AHEAD?</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8 }}>
                    <Btn style={{ height: compact ? 56 : 66, fontSize: compact ? 22 : 26, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>SLIPSTREAM<span style={{ fontSize: 13, letterSpacing: '.1em' }}>+2 SPACES, NO SPEED</span></Btn>
                    <Btn kind="cream" style={{ height: compact ? 56 : 66, fontSize: compact ? 20 : 24 }}>STAY PUT</Btn>
                  </div>
                </>
              )}
              {mine && turn?.step === 'discard' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: compact ? 8 : 12 }}>
                    <div className="ga-disp" style={{ fontSize: 15, fontWeight: 800 }}>DISCARD ANY, THEN DRAW TO SEVEN</div>
                    <Cap>{drop.length} OUT</Cap>
                  </div>
                  <div style={{ display: 'flex', gap: 5, justifyContent: 'center', paddingTop: 2 }}>
                    {p.hand.map((k, i) => <CardFace key={i} k={k} w={Math.floor((w - 24 - 30) / 7)} selected={drop.includes(i)} onClick={() => setDrop((d) => (d.includes(i) ? d.filter((j) => j !== i) : [...d, i]))} />)}
                  </div>
                  <Btn style={{ width: '100%', height: compact ? 44 : 54, fontSize: compact ? 24 : 30, marginTop: compact ? 8 : 12 }}>DRAW CARDS</Btn>
                </>
              )}
              {!mine && (
                <div style={{ background: C.ink, color: C.cream, borderRadius: 8, padding: '8px 12px', border: `2px solid ${C.ink}`, boxShadow: `0 4px 0 ${C.red}` }}>
                  <div className="ga-disp" style={{ fontSize: compact ? 18 : 22, fontWeight: 900, letterSpacing: '.06em', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="ga-blink" style={{ width: 9, height: 9, borderRadius: '50%', background: C.red }} />
                    {a.name.toUpperCase()} IS ON THE ROAD
                  </div>
                  {lastLog.map((e, i) => <div key={e.n} className="ga-disp" style={{ fontSize: 14, fontWeight: 700, opacity: 1 - i * 0.27, letterSpacing: '.03em' }}>{say(state, e)}</div>)}
                </div>
              )}
            </div>
          </>
        )
      }}
    </Page>
  )
}
