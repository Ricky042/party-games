import { useState } from 'react'
import type { HeatDesignProps } from '../types'
import type { HeatGear } from '../../../types/heat'
import { isCluttered, planAllowed, trackOf } from '../../../utils/heat/heatLogic'
import { legalGears, paceNotes, speedPreview, standings } from '../../../utils/heat/heatView'
import { C, F, Btn, Cap, CardFace, HeatDial, Masthead, Page, Roundel, TrackMap, livOf, ordinal } from './kit'

/** The H-gate: 1 and 2 on the left, 3 and 4 on the right, the stick leaning to the chosen slot. */
export function GearGate({ gear, now, legal, onPick }: { gear: HeatGear; now: HeatGear; legal: Map<number, number>; onPick: (g: HeatGear) => void }) {
  const pos: Record<number, [number, number]> = { 1: [28, 22], 2: [28, 92], 3: [92, 22], 4: [92, 92] }
  const [kx, ky] = pos[gear]
  return (
    <svg viewBox="0 0 120 118" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible' }}>
      <rect x="2" y="2" width="116" height="114" rx="8" fill={C.cream} stroke={C.ink} strokeWidth="2" />
      <g stroke={C.ink} strokeWidth="9" strokeLinecap="round" fill="none"><path d="M28 22 V92 M92 22 V92 M28 57 H92" /></g>
      <g stroke={C.paper3} strokeWidth="5" strokeLinecap="round" fill="none"><path d="M28 22 V92 M92 22 V92 M28 57 H92" /></g>
      <line x1="60" y1="57" x2={kx} y2={ky} stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
      {[1, 2, 3, 4].map((g) => {
        const [x, y] = pos[g]
        const cost = legal.get(g)
        const ok = cost !== undefined
        const sel = g === gear
        return (
          <g key={g} onClick={() => ok && onPick(g as HeatGear)} style={{ cursor: ok ? 'pointer' : 'default' }} opacity={ok ? 1 : 0.35}>
            <circle cx={x} cy={y} r={sel ? 15 : 12.5} fill={sel ? C.red : C.cream} stroke={C.ink} strokeWidth={2.2} />
            {sel && <circle cx={x - 4.5} cy={y - 5} r={3.4} fill="#fff" opacity={0.35} />}
            <text x={x} y={y + 0.8} textAnchor="middle" dominantBaseline="middle" fontFamily={F.disp} fontStyle="italic" fontWeight="900" fontSize={sel ? 20 : 17} fill={sel ? C.cream : C.ink}>{g}</text>
            {g === now && !sel && <circle cx={x} cy={y} r={16.5} fill="none" stroke={C.blueDeep} strokeWidth={1.6} strokeDasharray="2.5 2.5" />}
            {ok && cost > 0 && (
              <g><rect x={g > 2 ? x - 37 : x + 17} y={y - 7} width="20" height="14" rx="3" fill={C.orange} stroke={C.ink} strokeWidth="1.2" /><text x={g > 2 ? x - 27 : x + 27} y={y + 0.5} textAnchor="middle" dominantBaseline="middle" fontFamily={F.disp} fontWeight="800" fontStyle="italic" fontSize="11" fill={C.ink}>-{cost}</text></g>
            )}
          </g>
        )
      })}
    </svg>
  )
}

const Odo = ({ n, size }: { n: number; size: number }) => (
  <div style={{ display: 'flex', gap: 3 }}>
    {String(n).padStart(2, '0').split('').map((d, i) => (
      <div key={i} className="ga-disp" style={{ width: size * 0.62, height: size, background: C.ink, color: C.cream, borderRadius: 4, display: 'grid', placeItems: 'center', fontSize: size * 0.86, fontWeight: 900, lineHeight: 1, boxShadow: `inset 0 ${size * 0.06}px 0 rgba(255,255,255,.12), inset 0 -${size * 0.5}px 0 rgba(0,0,0,.28)` }}>{d}</div>
    ))}
  </div>
)

export default function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const t = trackOf(state)
  const [gear, setGear] = useState<HeatGear>(p.plan?.gear ?? p.gear)
  const [sel, setSel] = useState<number[]>([])
  const [locked, setLocked] = useState(false)
  const legal = new Map(legalGears(p).map((g) => [g.gear as number, g.heat]))
  const shiftHeat = legal.get(gear) ?? 0
  const cards = sel.map((i) => p.hand[i])
  const prev = speedPreview(p, cards)
  const full = cards.length === gear
  const pace = paceNotes(state, me, prev.max, shiftHeat)
  const ok = planAllowed(p, gear, cards)
  const rows = standings(state)
  const lead = rows[0]?.dist ?? 0
  const myRow = rows.find((r) => r.id === me)
  const waiting = state.seatOrder.filter((id) => !state.players[id].plan && id !== me).length
  const clutter = isCluttered(p.hand, gear)
  const pick = (g: HeatGear) => { setGear(g); setSel((s) => s.slice(0, g)) }
  const toggle = (i: number) => {
    if (locked) return
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length >= gear ? s : [...s, i]))
  }
  const crossed = pace?.crossed ?? []
  return (
    <Page>
      {({ w, compact, tight }) => {
        const cardW = Math.floor((w - 24 - 6 * 5) / 7)
        return (
          <>
            <Masthead
              left={<><span style={{ color: C.red }}>ROUND {state.round}</span></>}
              mid={`LAP ${myRow?.lap ?? 1} OF ${t.laps} · ${t.name.toUpperCase()}`}
              right={<><span>{ordinal(myRow?.place ?? 1)}</span><Roundel liv={livOf(p)} size={24} /></>}
            />
            {/* the circuit and the notes beside it */}
            <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', gap: 8, padding: '8px 12px 4px' }}>
              <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
                <TrackMap state={state} track={t} me={me} nextCorner={pace?.corner.index} lit={crossed.map((c) => c.index)} />
                <div className="ga-disp" style={{ position: 'absolute', left: 0, bottom: 0, fontSize: 10.5, fontWeight: 700, letterSpacing: '.14em', opacity: 0.7 }}>CIRCUIT · {t.spaces} SPACES</div>
              </div>
              <div style={{ width: tight ? 120 : 132, flex: 'none', display: 'flex', flexDirection: 'column', gap: 6, minHeight: 0 }}>
                {pace && (
                  <div style={{ background: C.cream, border: `2.5px solid ${C.ink}`, borderRadius: 8, padding: '5px 8px 6px', boxShadow: `0 3px 0 ${C.ink}`, flex: 'none' }}>
                    <Cap>NEXT CORNER</Cap>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                      <div className="ga-disp" style={{ width: compact ? 42 : 50, height: compact ? 42 : 50, flex: 'none', borderRadius: '50%', border: `5px solid ${C.red}`, background: '#fff', display: 'grid', placeItems: 'center', fontSize: compact ? 24 : 29, fontWeight: 900, lineHeight: 1 }}>{pace.corner.limit}</div>
                      <div style={{ minWidth: 0 }}>
                        <div className="ga-disp" style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.05 }}>{pace.corner.name}</div>
                        <div className="ga-disp" style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.8, marginTop: 1 }}>{pace.corner.away} AHEAD</div>
                      </div>
                    </div>
                    <div style={{ marginTop: 5, borderTop: `1.5px dashed ${C.ink}`, paddingTop: 4, minHeight: 20 }}>
                      {cards.length === 0 ? <div className="ga-disp" style={{ fontSize: 12, fontWeight: 700, opacity: 0.6 }}>PICK CARDS TO PREVIEW</div>
                        : pace.spin ? <div className="ga-disp" style={{ fontSize: 14, fontWeight: 900, color: C.red }}>SPIN OUT RISK</div>
                          : pace.heat > 0 ? <div className="ga-disp" style={{ fontSize: 14, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ background: C.orange, border: `1.5px solid ${C.ink}`, borderRadius: 3, padding: '0 5px' }}>-{pace.heat} HEAT</span><span style={{ fontSize: 11, opacity: 0.7 }}>IN REACH</span></div>
                            : <div className="ga-disp" style={{ fontSize: 13, fontWeight: 800, color: C.blueDeep }}>CLEAN AT {prev.max}</div>}
                    </div>
                  </div>
                )}
                <div style={{ flex: 1, minHeight: 0, background: C.paper2, border: `2px solid ${C.ink}`, borderRadius: 8, padding: '4px 6px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <Cap style={{ marginBottom: 1 }}>STANDINGS</Cap>
                  <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly' }}>
                    {rows.map((r) => {
                      const q = state.players[r.id]
                      const you = r.id === me
                      const ready = !!q.plan || you
                      return (
                        <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 5, background: you ? 'rgba(200,40,30,.14)' : undefined, borderRadius: 4, padding: '1px 2px' }}>
                          <span className="ga-disp" style={{ width: 13, fontSize: 16, fontWeight: 900, textAlign: 'center' }}>{r.place}</span>
                          <Roundel liv={livOf(q)} size={compact || tight ? 22 : 28} ring={you} />
                          <span className="ga-disp" style={{ flex: 1, fontSize: compact || tight ? 14 : 17, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{you ? 'YOU' : q.name}</span>
                          <span className="ga-disp" style={{ fontSize: 12, fontWeight: 700, opacity: 0.75 }}>{r.id === rows[0].id ? '—' : `-${lead - r.dist}`}</span>
                          <span style={{ width: 7, height: 7, borderRadius: '50%', background: ready ? C.blueDeep : 'transparent', border: `1.5px solid ${C.ink}`, flex: 'none' }} />
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* gear, heat, speed */}
            <div style={{ flex: 'none', height: compact ? 108 : 134, display: 'flex', gap: 8, padding: '4px 12px 0' }}>
              <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <Cap>GEARBOX</Cap>
                <div style={{ flex: 1, minHeight: 0 }}><GearGate gear={gear} now={p.gear} legal={legal} onPick={pick} /></div>
              </div>
              <div style={{ flex: '0.9 1 0', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <Cap>ENGINE</Cap>
                <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
                  <HeatDial engine={p.engine - shiftHeat} max={Math.max(t.heat, p.engine)} label={false} />
                  <div className="ga-disp" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, textAlign: 'center', fontSize: 12, fontWeight: 800 }}>{p.engine - shiftHeat} HEAT{shiftHeat ? ' AFTER SHIFT' : ' IN ENGINE'}</div>
                </div>
              </div>
              <div style={{ flex: '0.95 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <Cap>SPEED</Cap>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                  <Odo n={prev.fixed} size={compact ? 38 : 48} />
                  <div className="ga-disp" style={{ fontSize: 12.5, fontWeight: 800, textAlign: 'center', lineHeight: 1.1, opacity: 0.85 }}>
                    {prev.stress ? <>+ {prev.stress} STRESS<br />{prev.min}-{prev.max}</> : cards.length ? (full ? 'FIXED' : `${cards.length} OF ${gear} CARDS`) : `${gear} CARD${gear > 1 ? 'S' : ''} TO PLAY`}
                  </div>
                </div>
              </div>
            </div>

            {/* the hand */}
            <div style={{ flex: 'none', padding: `${compact ? 14 : 18}px 12px 0` }}>
              <div style={{ display: 'flex', gap: 5, justifyContent: 'center' }}>
                {p.hand.map((k, i) => (
                  <CardFace key={i} k={k} w={cardW} selected={sel.includes(i)} dim={locked || (k === 'H' && !clutter)} onClick={() => toggle(i)} />
                ))}
              </div>
            </div>

            {/* lock in */}
            <div style={{ flex: 'none', padding: `${compact ? 10 : 14}px 12px ${compact ? 8 : 12}px`, display: 'flex', gap: 10, alignItems: 'center' }}>
              <div className="ga-disp" style={{ flex: 'none', width: tight ? 92 : 104, fontSize: 12.5, fontWeight: 700, lineHeight: 1.15, opacity: 0.85 }}>
                {locked ? <>LOCKED IN.<br />WAITING ON {Math.max(waiting, 0)}</> : ok ? <>READY TO RACE<br />GEAR {gear}{shiftHeat ? ` · -${shiftHeat} HEAT` : ''}</> : <>CHOOSE {gear} CARD{gear > 1 ? 'S' : ''}<br />{cards.length} / {gear} DOWN</>}
              </div>
              <Btn disabled={!ok && !locked} onClick={() => setLocked((l) => !l)} kind={locked ? 'ink' : 'red'} style={{ flex: 1, height: compact ? 48 : 58, fontSize: compact ? 26 : 31 }}>{locked ? 'UNDO' : 'LOCK IN'}</Btn>
            </div>
          </>
        )
      }}
    </Page>
  )
}
