// Heat layout experiment Q, "Road Ahead", in the Golden Coast look. No whole-circuit map as the main element: the top half is
// a straight road strip of the next ~20 spaces (corner signs with limits, every car at its gap, a ghost car where the chosen
// speed lands and the Heat each corner would cost). A tiny circuit chip opens the full map. The gear and the 7 cards own the
// thumb zone. Resolve reuses the same strip for the moving car, the corner checks and the react panel.
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatGear, HeatLogEntry, HeatState } from '../../types/heat'
import { isCluttered, planAllowed, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import type { HeatDesign, HeatDesignProps } from './types'
import { C, CarIcon, Dial, Flame, JButton, JCard, chip, colorOf, enamel, eyebrow, lacquer, useSize } from './j/kit'
import J from './DesignJ'
import { RoadStrip, type RoadProps } from './q/road'
import { Cockpit, DraftArt, GearGate, LimitSign, MapChip, ReactBtn, Root, TopBar, bestSet, ell, hashParam, ital, ord, pop, short } from './q/parts'

/** The road panel: the strip fills it, a brief row sits underneath. */
function RoadPanel({ road, brief, lite, hero, pad }: { road: Omit<RoadProps, 'w' | 'h'>; brief: ReactNode; lite: ReactNode; hero: ReactNode; pad: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [{ w, h }, setWH] = useState({ w: 0, h: 0 })
  const outer = useRef<HTMLDivElement>(null)
  const o = useSize(outer)
  // roomy: after the strip's own 34px lanes there is still a band for the hero card
  const roomy = o.h - 70 - road.state.seatOrder.length * 34 - 58 >= 78
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setWH((p) => (p.w === el.clientWidth && p.h === el.clientHeight ? p : { w: el.clientWidth, h: el.clientHeight }))
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [roomy])
  return (
    <div style={{ flex: 1, minHeight: 0, padding: `0 ${pad}px 8px`, display: 'flex' }}>
      <div ref={outer} style={{ ...lacquer(20), flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '8px 8px 8px', gap: 6, overflow: 'hidden', ...pop(1) }}>
        {roomy && hero}
        <div ref={ref} style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}><div style={{ position: 'absolute', inset: 0 }}>{w > 0 && h > 60 && <RoadStrip {...road} w={Math.floor(w)} h={Math.floor(h)} />}</div></div>
        {roomy ? lite : brief}
      </div>
    </div>
  )
}

const Card = ({ children, flex = 1, tone = 'enamel' }: { children: ReactNode; flex?: number; tone?: 'enamel' | 'dark' }) => (
  <div style={{ ...(tone === 'enamel' ? enamel(14) : { ...lacquer(14), background: 'rgba(5,24,42,.7)', boxShadow: 'inset 0 0 0 1px rgba(255,214,130,.3)' }), flex, minWidth: 0, padding: '5px 8px', display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden' }}>{children}</div>
)

function placeText(state: HeatState, me: string) {
  const rows = standings(state)
  const i = rows.findIndex((r) => r.id === me)
  const ahead = i > 0 ? rows[i - 1] : null
  const behind = i < rows.length - 1 ? rows[i + 1] : null
  const my = state.players[me]
  return {
    place: i + 1, total: rows.length,
    ahead: ahead ? { name: state.players[ahead.id].name, gap: Math.max(0, ahead.dist - my.dist) } : null,
    behind: behind ? { name: state.players[behind.id].name, gap: Math.max(0, my.dist - behind.dist) } : null,
  }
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
  const pl = placeText(state, me)
  const span = Math.max(21, Math.min(32, Math.max((notes?.corner.away ?? 0) + 4, prev.max + 5)))
  return (
    <Root hz={0.115} dusk={0.9}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const small = h < 720
        const gap = w < 400 ? 4 : 6
        const cw = Math.floor((w - pad * 2 - 16 - gap * 6) / 7)
        const D = small ? 54 : Math.max(60, Math.min(78, Math.round(w * 0.18)))
        const brief = (
          <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
            <MapChip state={state} me={me} nextCorner={notes?.corner.index} size={small ? 50 : 58} />
            <Card flex={1.35}>
              {notes && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <LimitSign n={notes.corner.limit} size={small ? 30 : 34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ ...ital, fontSize: 14, lineHeight: 1.05, ...ell }}>{notes.corner.name}</div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: C.inkSoft, lineHeight: 1.25 }}>{notes.corner.away} ahead · limit {notes.corner.limit}</div>
                    <div style={{ fontSize: 11, fontWeight: 900, lineHeight: 1.25, color: notes.spin ? C.coralDeep : notes.crossed.length && notes.heat ? C.coralDeep : C.green }}>
                      {notes.spin ? 'Spin out!' : notes.crossed.length === 0 ? `Clear at ${mid}` : notes.heat ? `${notes.crossed.length > 1 ? 'Total ' : ''}-${notes.heat} Heat at ${mid}` : `Free at ${mid}`}
                    </div>
                  </div>
                </div>
              )}
            </Card>
            <Card tone="dark">
              <div style={{ ...ital, fontSize: 17, color: C.goldHi, lineHeight: 1 }}>{ord(pl.place)}<span style={{ fontFamily: 'inherit', fontStyle: 'normal', fontSize: 10.5, opacity: 0.8, fontWeight: 700 }}> of {pl.total}</span></div>
              {pl.ahead && <div style={{ fontSize: 10.5, fontWeight: 700, ...ell }}>▲ {short(pl.ahead.name, 6)} <b>{pl.ahead.gap}</b></div>}
              {pl.behind && <div style={{ fontSize: 10.5, fontWeight: 700, ...ell }}>▼ {short(pl.behind.name, 6)} <b>{pl.behind.gap}</b></div>}
            </Card>
          </div>
        )
        const hero = notes && (
          <div style={{ ...enamel(16), flex: 'none', padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 12, minHeight: 74 }}>
            <LimitSign n={notes.corner.limit} size={54} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ ...eyebrow, fontSize: 9.5, color: C.inkSoft }}>Next corner · lap {notes.lap}/{notes.laps}</div>
              <div style={{ ...ital, fontSize: 23, lineHeight: 1.05, ...ell }}>{notes.corner.name}</div>
              <div style={{ fontSize: 12, fontWeight: 800, color: C.inkSoft }}>{notes.corner.away} spaces ahead · limit {notes.corner.limit}</div>
            </div>
            <div style={{ textAlign: 'center', lineHeight: 1, flex: 'none' }}>
              <div style={{ ...ital, fontSize: 30, color: notes.spin || notes.heat ? C.coralDeep : C.green, display: 'flex', alignItems: 'center', gap: 3, justifyContent: 'center' }}>{notes.spin ? 'SPIN' : notes.heat ? <><Flame size={20} />-{notes.heat}</> : 'free'}</div>
              <div style={{ ...eyebrow, fontSize: 8.5, color: C.inkSoft, marginTop: 3 }}>{notes.crossed.length ? `at speed ${mid}` : `clear at ${mid}`}</div>
            </div>
          </div>
        )
        const lite = (
          <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
            <MapChip state={state} me={me} nextCorner={notes?.corner.index} size={46} />
            <Card tone="dark">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ ...ital, fontSize: 20, color: C.goldHi, lineHeight: 1 }}>{ord(pl.place)}<span style={{ fontFamily: 'inherit', fontStyle: 'normal', fontSize: 11, opacity: 0.8, fontWeight: 700 }}> of {pl.total}</span></div>
                <div style={{ fontSize: 11.5, fontWeight: 700, minWidth: 0 }}>
                  {pl.ahead && <div style={ell}>▲ {short(pl.ahead.name, 8)} <b>{pl.ahead.gap}</b> ahead</div>}
                  {pl.behind && <div style={ell}>▼ {short(pl.behind.name, 8)} <b>{pl.behind.gap}</b> behind</div>}
                </div>
              </div>
            </Card>
          </div>
        )
        return (
          <>
            <TopBar pad={pad} small={small} title={`Round ${state.round}`} sub="Plan your move" right={
              <div style={{ ...chip(), gap: 6, padding: '5px 10px' }}>
                {others.map((o) => <span key={o.id} style={{ position: 'relative', display: 'flex', opacity: o.plan ? 1 : 0.4, transition: 'opacity .3s' }}><CarIcon color={colorOf(o.seatIndex)} size={19} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: C.green, border: `1.5px solid ${C.navy}` }} />}</span>)}
                <span style={{ fontSize: 11, marginLeft: 2 }}>{locked ? lockedCount + 1 : lockedCount}/{others.length + 1}</span>
              </div>
            } />
            <RoadPanel pad={pad} brief={brief} lite={lite} hero={hero} road={{ state, me, start: p.dist - 4, span, ghost: mid > 0 ? { from: p.dist, min: prev.min, max: prev.max, mid, spin: notes?.spin } : undefined }} />
            <Cockpit pad={pad}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: small ? 6 : 8 }}>
                <GearGate p={p} gear={gear} setGear={setGear} locked={locked} shiftHeat={shiftHeat} compact={small} />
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
              <JButton big tone={locked ? 'ivory' : 'coral'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? <>Locked in · tap to change</> : !ok ? <>{cluttered ? 'Stalling: tap to lock' : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}</> : <><Flame size={20} color="#fff" /> Lock in · speed {speedTxt}</>}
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
  const mover = state.players[moverId]
  const t = trackOf(state)
  const from = turn?.from ?? mover.dist
  const crossed = turn ? cornersCrossed(t, from, mover.dist) : []
  const speed = turn?.speed ?? 0
  const lastLog = state.log.filter((e) => e.r === state.round).slice(-2).reverse()
  return (
    <Root hz={0.115} dusk={0.9}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const small = h < 720
        const D = small ? 50 : Math.max(52, Math.min(74, Math.round(w * 0.14)))
        const cw = Math.min(54, Math.floor((w - pad * 2 - 16 - 6 * 6) / 7))
        const n = Math.max(1, mover.played.length)
        const pcw = Math.max(18, Math.min(30, Math.floor((w * 0.4 - 16 - 3 * (n - 1)) / n)))
        const next = paceNotes(state, moverId)
        const brief = (
          <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
            <MapChip state={state} me={me} activeId={moverId} nextCorner={next?.corner.index} size={small ? 50 : 58} />
            <Card flex={1.25}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <CarIcon color={colorOf(mover.seatIndex)} size={20} />
                <div style={{ ...ital, fontStyle: 'normal', fontSize: 14, ...ell, flex: 1 }}>{mover.name}</div>
                <div style={{ ...ital, fontSize: 22, lineHeight: 1, color: C.coralDeep }}>{speed}</div>
              </div>
              <div style={{ display: 'flex', gap: 3, marginTop: 3, justifyContent: 'flex-start', minHeight: pcw * 1.2 }}>
                {mover.played.map((c, i) => <JCard key={i} kind={c} w={pcw} flip={0.3 + i * 0.18} />)}
              </div>
            </Card>
            <Card tone="dark">
              <div style={{ ...eyebrow, fontSize: 9, color: C.goldHi }}>Space {from} → {mover.dist}</div>
              <div style={{ fontSize: 11, fontWeight: 800, lineHeight: 1.3 }}>
                {crossed.length === 0 ? <span style={{ opacity: 0.85 }}>No corner crossed</span> : crossed.slice(0, 2).map((c) => {
                  const heat = Math.max(0, speed - c.corner.limit)
                  return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 3 }}><span style={ell}>{short(c.corner.name, 9)} {c.corner.limit}</span><b style={{ color: heat ? '#FF9A8A' : '#7DE0B4' }}>{heat ? `-${heat}` : 'free'}</b></div>
                })}
                {turn && turn.spun >= 0 && <div style={{ color: '#FF9A8A' }}>Spun out!</div>}
                {!small && lastLog[0] && <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.75, ...ell }}>{short(state.players[lastLog[0].pid]?.name ?? '', 5)} {logLine(state, lastLog[0])}</div>}
              </div>
            </Card>
          </div>
        )
        const results = (
          <>
            <div style={{ ...eyebrow, fontSize: 9, color: C.goldHi }}>Space {from} → {mover.dist}</div>
            <div style={{ fontSize: 11, fontWeight: 800, lineHeight: 1.3 }}>
              {crossed.length === 0 ? <span style={{ opacity: 0.85 }}>No corner crossed</span> : crossed.slice(0, 3).map((c) => {
                const heat = Math.max(0, speed - c.corner.limit)
                return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 3 }}><span style={ell}>{short(c.corner.name, 12)} ({c.corner.limit})</span><b style={{ color: heat ? '#FF9A8A' : '#7DE0B4' }}>{heat ? `-${heat} Heat` : 'free'}</b></div>
              })}
              {turn && turn.spun >= 0 && <div style={{ color: '#FF9A8A' }}>Spun out!</div>}
              {lastLog[0] && <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.75, ...ell }}>{short(state.players[lastLog[0].pid]?.name ?? '', 5)} {logLine(state, lastLog[0])}</div>}
            </div>
          </>
        )
        const hero = (
          <div style={{ ...enamel(16), flex: 'none', padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 10, minHeight: 74 }}>
            <CarIcon color={colorOf(mover.seatIndex)} size={34} style={{ transform: 'rotate(90deg)' }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ ...ital, fontStyle: 'normal', fontSize: 20, lineHeight: 1.05, ...ell }}>{mover.name}</div>
              <div style={{ ...eyebrow, fontSize: 9, color: C.inkSoft, whiteSpace: 'nowrap' }}>Gear {mover.gear}</div>
            </div>
            <div style={{ display: 'flex', gap: 3, flex: 1, justifyContent: 'center', padding: '4px 5px', background: 'linear-gradient(#0B2A44, #123F61)', borderRadius: 11 }}>
              {mover.played.map((c, i) => <JCard key={i} kind={c} w={Math.max(20, Math.min(34, Math.floor((w * 0.42 - 3 * n) / n)))} flip={0.3 + i * 0.18} />)}
            </div>
            <div style={{ textAlign: 'center', lineHeight: 0.9 }}><div style={{ ...ital, fontSize: 38, color: C.coralDeep }}>{speed}</div><div style={{ ...eyebrow, fontSize: 8.5, color: C.inkSoft }}>Speed</div></div>
          </div>
        )
        const lite = (
          <div style={{ display: 'flex', gap: 6, alignItems: 'stretch' }}>
            <MapChip state={state} me={me} activeId={moverId} nextCorner={next?.corner.index} size={50} />
            <Card tone="dark">{results}</Card>
          </div>
        )
        return (
          <>
            <TopBar pad={pad} small={small} title={`Round ${state.round}`} sub="The cars move" right={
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
            <RoadPanel pad={pad} brief={brief} lite={lite} hero={hero} road={{ state, me, start: from - 3, span: Math.max(21, Math.min(32, Math.max(speed + 6, (next ? next.corner.away + mover.dist - from : 0) + 5))), mover: { id: moverId, from, speed } }} />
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

export default { Lobby: J.Lobby, Plan, Resolve } satisfies HeatDesign
