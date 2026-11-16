// Heat design T, "Chase Cam" (layout test in J's Golden Coast look): the top ~45% is a behind-the-car arcade road. The next
// corner's gantry stands as many spaces away as the rules count, rivals ahead are cars at their real gaps, rivals behind sit in
// a rear-view mirror, a ghost car and a golden band show where your chosen speed lands and what the corner line then costs. The
// whole circuit is one tap away. The lower half is the gear, the cards and the button, in thumb reach. Resolve replays the move
// as a forward run down the same road. Art and kit come from design J (./j/); the road is ./t/cam.tsx, the HUD ./t/parts.tsx.
import { useMemo, useState } from 'react'
import type { HeatCard, HeatGear } from '../../types/heat'
import { isCluttered, planAllowed, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { paceNotes, speedPreview } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import type { HeatDesign, HeatDesignProps } from './types'
import J from './DesignJ'
import { C, CarIcon, Dial, Flame, JButton, JCard, colorOf } from './j/kit'
import { ChaseCam } from './t/cam'
import { CamHud, CircuitSheet, Cockpit, DraftArt, GearRail, Ledger, ReactBtn, Readout, Root, bestSet, ell, hashParam, ital, layout, pop, short, useRun } from './t/parts'

const rail = { background: 'linear-gradient(#04121F, #0B2A44)', borderRadius: 16, boxShadow: 'inset 0 4px 10px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.3)' } as const

/** The two gauges over the road: Heat bottom-left, Speed bottom-right, like a dashboard in the frame. */
function Gauges({ speed, speedText, heat, size, pad }: { speed: number; speedText: string; heat: number; size: number; pad: number }) {
  const bottom = 46 + 22 + 8
  return (
    <>
      <div style={{ position: 'absolute', left: pad, bottom, ...pop(2) }}><Dial value={heat} max={6} size={size} label="Heat" display={`${heat}`} redFrom={5} flame /></div>
      <div style={{ position: 'absolute', right: pad, bottom, ...pop(2) }}><Dial value={speed} max={20} size={size} label="Speed" display={speedText} /></div>
    </>
  )
}

/* ------------------------------------------------------------------ PLAN */

function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const [gear, setGearS] = useState<HeatGear>(p.gear)
  const [sel, setSel] = useState<number[]>(() => bestSet(p.hand, p.gear))
  const [locked, setLocked] = useState(false)
  const [map, setMap] = useState(false)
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
  const sum = chosen.map((c) => (c === 'X' ? '?' : c === 'H' ? '0' : String(speedOf(c)))).join(' + ')
  return (
    <Root>
      {({ w, h }) => {
        const L = layout(w, h)
        const gap = w < 400 ? 4 : 6
        const cw = Math.floor((w - L.pad * 2 - 16 - gap * 6) / 7)
        const D = Math.max(54, Math.min(70, Math.round(w * 0.15)))
        return (
          <>
            <div style={{ position: 'relative', height: L.camH, flex: 'none' }}>
              <ChaseCam state={state} w={w} h={L.camH} hz={L.hz} base={L.base} mover={me} cam={p.dist} ghost={prev.stuck ? undefined : { lo: prev.min, mid, hi: prev.max, label: `Speed ${speedTxt}` }} />
              <CamHud state={state} refId={me} camAt={p.dist} pad={L.pad} onMap={() => setMap(true)} />
              <Gauges speed={mid} speedText={speedTxt} heat={heatLeft} size={D} pad={L.pad} />
              <Readout barH={L.barH} corner={notes ? { name: notes.corner.name, limit: notes.corner.limit, away: notes.corner.away } : null}>
                {!notes ? null : notes.spin ? (
                  <span style={{ color: C.coralDeep }}><b style={{ fontSize: 14 }}>Spin out!</b><br />Not enough Heat</span>
                ) : (
                  <>
                    <b style={{ fontSize: 14.5, color: notes.heat ? C.coralDeep : C.green }}>{notes.heat ? `−${notes.heat} Heat` : notes.crossed.length ? 'Free to take' : 'Clear road'}</b>
                    <br />{notes.crossed.length === 0 ? (mid > 0 ? `${notes.corner.away - mid} short of the line` : 'pick cards') : `${notes.crossed.length} corner${notes.crossed.length > 1 ? 's' : ''} at ${speedTxt}`}
                  </>
                )}
              </Readout>
            </div>
            <Cockpit pad={L.pad} top={-14}>
              <GearRail p={p} gear={gear} setGear={setGear} locked={locked} shiftHeat={shiftHeat} tall={h < 720 ? 40 : 48} />
              <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ ...rail, padding: `${Math.round(cw * 0.34) + 8}px 8px 8px`, display: 'flex', gap, alignItems: 'flex-end', justifyContent: 'center' }}>
                  {p.hand.map((c: HeatCard, i) => {
                    const picked = chosenIdx.indexOf(i)
                    const off = i - 3
                    return <JCard key={i} kind={c} w={cw} selected={picked >= 0} order={picked + 1} dim={c === 'H' && !cluttered} deal={0.25 + i * 0.07} onClick={() => tap(i)} style={picked >= 0 ? undefined : { rotate: `${off * 1.6}deg`, translate: `0 ${Math.abs(off) * 1.2}px` }} />
                  })}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 16, fontSize: 12, fontWeight: 800, color: C.goldHi }}>
                <span style={ell}>{cluttered ? 'Too few playable cards: you will stall.' : ok ? `${sum} = ${speedTxt}` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', display: 'flex', opacity: o.plan ? 1 : 0.4 }}><CarIcon color={colorOf(o.seatIndex)} size={15} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 7, height: 7, borderRadius: 7, background: C.green, border: `1.5px solid ${C.navy}` }} />}</span>)}
                  <span style={{ marginLeft: 2, color: C.ivory }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1}</span>
                </span>
              </div>
              <JButton big tone={locked ? 'ivory' : 'coral'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%', flex: 'none' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={20} color="#fff" /> Lock in · speed {speedTxt}</>}
              </JButton>
            </Cockpit>
            {map && <CircuitSheet state={state} me={me} w={w} h={h} onClose={() => setMap(false)} />}
          </>
        )
      }}
    </Root>
  )
}

/* ------------------------------------------------------------------ RESOLVE */

function Resolve({ state, me }: HeatDesignProps) {
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const away = hashParam('who') === 'other'
  const turn0 = state.turn
  const otherId = state.order.find((id) => id !== me) ?? me
  const turn = useMemo(() => {
    if (!turn0) return turn0
    if (away) return { ...turn0, pid: otherId, from: Math.max(0, (state.players[otherId]?.dist ?? 0) - turn0.speed) }
    return stepQ ? { ...turn0, pid: me, step: stepQ } : turn0
  }, [turn0, stepQ, away, me, otherId, state.players])
  const step = turn?.step ?? 'react'
  const mine = !away && turn?.pid === me
  const p = state.players[me]
  const moverId = turn?.pid ?? state.order[state.turnIdx] ?? me
  const mover = state.players[moverId]
  const t = trackOf(state)
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [discard, setDiscard] = useState<number[]>([])
  const [pick, setPick] = useState<boolean | null>(null)
  const [map, setMap] = useState(false)
  const cd = turn ? turn.coolLeft : 0
  const from = turn?.from ?? mover.dist
  const run = useRun(from, mover.dist, `${moverId}:${from}`)
  const crossed = turn ? cornersCrossed(t, from, mover.dist) : []
  const speed = turn?.speed ?? 0
  const next = paceNotes(state, moverId, 0, 0)
  const settled = !run.moving && run.cam >= mover.dist - 0.001
  const draft = mine && step === 'slipstream' && settled
  return (
    <Root>
      {({ w, h }) => {
        const L = layout(w, h)
        const D = Math.max(54, Math.min(70, Math.round(w * 0.15)))
        const cw = Math.min(54, Math.floor((w - L.pad * 2 - 16 - 6 * 6) / 7))
        const pc = Math.max(24, Math.min(38, Math.floor((w * 0.55 - 26 - 3 * Math.max(0, mover.played.length - 1)) / Math.max(1, mover.played.length))))
        return (
          <>
            <div style={{ position: 'relative', height: L.camH, flex: 'none' }}>
              <ChaseCam state={state} w={w} h={L.camH} hz={L.hz} base={L.base} mover={moverId} cam={run.cam} moving={run.moving}
                ghost={draft ? { lo: 2, mid: 2, hi: 2, label: pick === false ? 'stay' : 'draft +2' } : undefined} />
              <CamHud state={state} refId={moverId} camAt={run.cam} pad={L.pad} onMap={() => setMap(true)} />
              <Gauges speed={speed + (boosted && turn && !turn.boosted ? 2 : 0) + (adr ? 1 : 0)} speedText={`${speed + (adr ? 1 : 0)}`} heat={mover.engine} size={D} pad={L.pad} />
              <Readout barH={L.barH} corner={!settled && next ? { name: next.corner.name, limit: next.corner.limit, away: next.corner.away } : crossed.length ? null : next ? { name: next.corner.name, limit: next.corner.limit, away: next.corner.away } : null}>
                {!settled ? <span>{mover.name} drives <b style={{ color: C.ink }}>{speed}</b>…</span>
                  : crossed.length === 0 ? <span>No corner crossed</span>
                  : crossed.map((c) => {
                    const heat = Math.max(0, speed - c.corner.limit)
                    return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><span>{short(c.corner.name, 11)} ({c.corner.limit})</span><b style={{ color: heat ? C.coralDeep : C.green }}>{heat ? `−${heat} Heat` : 'free'}</b></div>
                  })}
                {settled && turn && turn.spun >= 0 && <div style={{ color: C.coralDeep, fontWeight: 900 }}>Spun out!</div>}
              </Readout>
            </div>
            <Cockpit pad={L.pad} top={-14}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
                <CarIcon color={colorOf(mover.seatIndex)} size={24} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ ...ital, fontStyle: 'normal', fontSize: 15, lineHeight: 1.05, ...ell }}>{mine ? 'Your move' : mover.name}</div>
                  <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.85 }}>Gear {mover.gear} · space {from} → {mover.dist}</div>
                </div>
                <div style={{ display: 'flex', gap: 2, padding: '2px 4px', borderRadius: 99, background: 'rgba(8,32,54,.7)', border: '1px solid rgba(255,214,130,.4)' }}>
                  {state.order.map((id, i) => {
                    const o = state.players[id]
                    const on = i === state.turnIdx
                    return <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 1, padding: '1px 3px', borderRadius: 99, background: on ? `linear-gradient(${C.goldHi}, ${C.gold})` : 'transparent', opacity: i < state.turnIdx ? 0.45 : 1, color: on ? C.ink : C.ivory }}><CarIcon color={colorOf(o.seatIndex)} size={13} /><span style={{ fontSize: 9.5, fontWeight: 900 }}>{i + 1}</span></span>
                  })}
                </div>
                <button onClick={run.replay} aria-label="Replay the move" style={{ width: 34, height: 34, borderRadius: 34, border: '1px solid rgba(255,235,170,.7)', background: `linear-gradient(${C.goldHi}, ${C.gold})`, color: C.ink, fontWeight: 900, fontSize: 17, cursor: 'pointer', boxShadow: '0 3px 8px rgba(3,16,30,.45)' }}>↻</button>
              </div>
              {mine && turn && step === 'react' && (
                <>
                  <div style={{ ...rail, padding: '5px 6px', display: 'flex', gap: 3, justifyContent: 'center', flex: 'none' }}>
                    {mover.played.map((c, i) => <JCard key={i} kind={c} w={pc} flip={0.3 + i * 0.18} />)}
                  </div>
                  <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 7, width: '100%' }}>
                      <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={22} flicker={boosted} />} title="Boost" sub={turn.boosted ? 'used' : 'costs 1 Heat'} />
                      <ReactBtn on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<span style={{ ...ital, fontSize: 19, color: C.coralDeep }}>+1</span>} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                      <ReactBtn disabled={cd < 1} icon={<svg width={20} height={20} viewBox="0 0 24 24"><path d="M12 2v20M3.300 7l17.400 10M3.300 17L20.700 7" stroke={C.turqDeep} strokeWidth={2.600} strokeLinecap="round" /></svg>} title="Cool down" sub={cd > 0 ? `up to ${cd} Heat` : `none in ${p.gear}th`} />
                    </div>
                  </div>
                  <JButton tone="turq" big style={{ width: '100%', flex: 'none' }}>Go ›</JButton>
                </>
              )}
              {mine && turn && step === 'slipstream' && (
                <>
                  <div style={{ flex: 1, minHeight: 0 }}>
                    <div style={{ ...ital, fontSize: 21, color: C.goldHi, lineHeight: 1 }}>Slipstream?</div>
                    <DraftArt color={colorOf(p.seatIndex)} />
                    <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.92 }}>You are tucked in behind another car: 2 more spaces for free, with no extra speed. The gold road shows where you would end up.</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
                    <JButton tone={pick === true ? 'gold' : 'turq'} big onClick={() => setPick(true)} style={{ flex: 1 }}>Yes, draft +2</JButton>
                    <JButton tone="ivory" big onClick={() => setPick(false)} style={{ flex: 1 }}>No, stay</JButton>
                  </div>
                </>
              )}
              {mine && turn && step === 'discard' && (
                <>
                  <div style={{ ...ital, fontSize: 18, color: C.goldHi, flex: 'none' }}>Discard any, then draw to 7</div>
                  <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center' }}>
                    <div style={{ ...rail, padding: `${Math.round(cw * 0.34) + 8}px 8px 8px`, display: 'flex', gap: 6, justifyContent: 'center', width: '100%' }}>
                      {p.hand.map((c, i) => <JCard key={i} kind={c} w={cw} selected={discard.includes(i)} deal={0.1 + i * 0.06} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
                    </div>
                  </div>
                  <JButton big tone="coral" style={{ width: '100%', flex: 'none' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</JButton>
                </>
              )}
              {!mine && (
                <>
                  {mover.played.length > 0 && <div style={{ ...rail, padding: '5px 6px', display: 'flex', gap: 3, justifyContent: 'center', flex: 'none' }}>
                    {mover.played.map((c, i) => <JCard key={i} kind={c} w={pc} flip={0.3 + i * 0.18} />)}
                  </div>}
                  <Ledger state={state} rows={h < 720 ? 2 : h < 880 ? 4 : 7} />
                  <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.9 }}>You react when it is your turn. You are in gear {p.gear} with {p.engine} Heat.</div>
                </>
              )}
            </Cockpit>
            {map && <CircuitSheet state={state} me={me} activeId={moverId} w={w} h={h} onClose={() => setMap(false)} />}
          </>
        )
      }}
    </Root>
  )
}

const design: HeatDesign = { Lobby: J.Lobby, Plan, Resolve }
export default design
