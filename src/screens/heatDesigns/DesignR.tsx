// Heat design R, "Hand First": Golden Coast's art, laid out around the thumb. About 64% of the height is cockpit (gear
// gate, big speed dial, Heat, a wide overlapped fan of the seven cards, the Lock in button); the top is a slim band of
// the lap unrolled (corner limits, cars, distance to the next corner), a pace line and a standings chip row. Tapping
// the band opens the whole circuit as a sheet. Lobby is design J's, unchanged.
import { useMemo, useState } from 'react'
import type { HeatCard, HeatGear, HeatState } from '../../types/heat'
import { HEAT_COOLDOWN, isCluttered, planAllowed, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import type { HeatDesign, HeatDesignProps } from './types'
import J from './DesignJ'
import { C, CarShape, Dial, FU, Flame, JButton, JCard, anim, enamel, eyebrow, lacquer, safeTop } from './j/kit'
import { Band, ChipRow, Cockpit, Fan, LimitSign, MapSheet, MapStrip, Root, clamp, ell, hashParam, ital, pop, short, useOpen } from './r/parts'

void Band

function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

/** Four gears on a rail with a sliding golden lamp; tall buttons for the thumb. */
function GearGate({ p, gear, setGear, locked, shiftHeat, hh }: { p: { gear: HeatGear; engine: number }; gear: HeatGear; setGear: (g: HeatGear) => void; locked: boolean; shiftHeat: number; hh: number }) {
  const legal = legalGears(p)
  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 5 }}>
      <div style={{ ...eyebrow, fontSize: 9.5, color: C.goldHi, textAlign: 'center' }}>Gear · now {p.gear}</div>
      <div style={{ position: 'relative', display: 'flex', borderRadius: 99, padding: 3, background: 'linear-gradient(#04121F, #0B2A44)', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.35)' }}>
        <span aria-hidden style={{ position: 'absolute', top: 3, bottom: 3, left: `calc(3px + ${gear - 1} * (100% - 6px) / 4)`, width: 'calc((100% - 6px) / 4)', borderRadius: 99, background: `radial-gradient(circle at 35% 25%, #FFF8D0, ${C.gold} 55%, ${C.goldDeep})`, boxShadow: '0 0 16px 3px rgba(255,200,87,.65), 0 2px 3px rgba(0,0,0,.5)', transition: 'left .38s cubic-bezier(.3,1.5,.5,1)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g)
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`} style={{ position: 'relative', flex: 1, height: hh, border: 0, background: 'none', cursor: ok ? 'pointer' : 'default', ...ital, fontStyle: 'normal', fontSize: 25, color: g === gear ? C.ink : ok ? C.goldHi : 'rgba(255,255,255,.28)', transition: 'color .2s' }}>
              {g}
              {ok && ok.heat > 0 && <span style={{ position: 'absolute', top: -5, right: 0, background: C.coral, color: '#fff', borderRadius: 99, fontFamily: FU, fontWeight: 900, fontSize: 10, padding: '1px 4px 1px 2px', display: 'flex', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,.5)' }}><Flame size={9} color="#fff" flicker={false} />1</span>}
            </button>
          )
        })}
      </div>
      <div style={{ fontSize: 10.5, fontWeight: 700, textAlign: 'center', opacity: 0.88 }}>{HEAT_COOLDOWN[gear] ? `Cools ${HEAT_COOLDOWN[gear]} Heat` : 'No cooling'}{shiftHeat > 0 ? ' · shift costs 1 Heat' : ''}</div>
    </div>
  )
}

/** The pace line over the band: next corner, distance, limit, and what the plan costs there. */
function PaceHead({ state, pid, speed, shiftHeat, w }: { state: HeatState; pid: string; speed: number; shiftHeat: number; w: number }) {
  const n = paceNotes(state, pid, speed, shiftHeat)
  if (!n) return null
  const small = w < 400
  const cost = n.spin ? { t: 'Spin out!', c: C.coral } : n.heat > 0 ? { t: `−${n.heat} Heat`, c: C.coral } : { t: n.crossed.length ? 'Free' : 'Clear', c: '#7FE3B5' }
  return (
    <>
      <LimitSign n={n.corner.limit} size={small ? 30 : 34} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ ...ital, fontSize: small ? 14.5 : 16, lineHeight: 1.08, ...ell }}>{n.corner.name} in {n.corner.away} {n.corner.away === 1 ? 'space' : 'spaces'}</div>
        <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.85, lineHeight: 1.2, ...ell }}>Limit {n.corner.limit} · lap {n.lap}/{n.laps} · {n.toFinish} to the flag</div>
      </div>
      <div style={{ flex: 'none', textAlign: 'center', padding: '3px 9px 4px', borderRadius: 12, background: 'rgba(4,18,31,.7)', border: `1.5px solid ${cost.c}` }}>
        <div style={{ ...ital, fontSize: 15, lineHeight: 1, color: cost.c }}>{cost.t}</div>
        <div style={{ ...eyebrow, fontSize: 8, marginTop: 2, opacity: 0.85 }}>at speed {speed}</div>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ PLAN */

function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const [gear, setGearS] = useState<HeatGear>(p.gear)
  const [sel, setSel] = useState<number[]>(() => bestSet(p.hand, p.gear))
  const [locked, setLocked] = useState(false)
  const [open, setOpen] = useOpen()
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
  const speedTxt = prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`
  const heatLeft = Math.max(0, p.engine - shiftHeat)
  return (
    <Root hz={0.115} dusk={0.9}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const cockH = Math.round(h * 0.58)
        const Sd = clamp(Math.round(h * 0.125), 76, 124)
        const Hd = Math.round(Sd * 0.78)
        const fanMaxH = cockH - 14 - (Sd + 16) - 8 - 17 - 6 - 52 - 14 - 18
        return (
          <>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: `calc(${safeTop} + 30px) ${pad}px 8px` }}>
              <MapStrip state={state} me={me} focusId={me} nextCorner={notes?.corner.index} planSpeed={mid} onOpen={() => setOpen(true)}
                head={<PaceHead state={state} pid={me} speed={mid} shiftHeat={shiftHeat} w={w} />} />
              <ChipRow state={state} me={me} w={w - pad * 2} locked={(id) => (id === me ? locked : !!state.players[id].plan)} />
            </div>
            <Cockpit pad={pad} height={cockH}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flex: 'none' }}>
                <GearGate p={p} gear={gear} setGear={setGear} locked={locked} shiftHeat={shiftHeat} hh={clamp(Math.round(Sd * 0.5), 38, 54)} />
                <Dial value={mid} max={20} size={Sd} label="Speed" display={speedTxt} />
                <Dial value={heatLeft} max={6} size={Hd} label="Heat" display={`${heatLeft}`} redFrom={5} flame />
              </div>
              <Fan hand={p.hand} w={w - pad * 2} maxH={fanMaxH} picked={(i) => chosenIdx.indexOf(i)} dimFn={(c) => c === 'H' && !cluttered} onTap={tap} />
              <div style={{ flex: 'none', minHeight: 17, fontSize: 11.5, fontWeight: 700, textAlign: 'center', color: C.goldHi, margin: '6px 0' }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <JButton big tone={locked ? 'ivory' : 'coral'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%', minHeight: 54, flex: 'none' }}>
                {locked ? <>Locked in · tap to change</> : <><Flame size={20} color="#fff" /> Lock in at speed {speedTxt}{notes && notes.heat > 0 ? `, −${notes.heat} Heat` : ''}</>}
              </JButton>
            </Cockpit>
            {open && <MapSheet state={state} me={me} nextCorner={notes?.corner.index} onClose={() => setOpen(false)} note={<>Lap {notes?.lap}/{notes?.laps} · {notes?.toFinish} to the flag</>} />}
          </>
        )
      }}
    </Root>
  )
}

/* ------------------------------------------------------------------ RESOLVE */

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: React.ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} style={{ position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,235,170,.6)', borderRadius: 16, padding: '6px 9px', display: 'flex', alignItems: 'center', gap: 7, textAlign: 'left', minWidth: 0, minHeight: 52, cursor: disabled ? 'default' : 'pointer', fontFamily: FU,
    background: disabled ? 'linear-gradient(#27465D, #1B3548)' : on ? `linear-gradient(${C.goldHi}, ${C.gold})` : 'linear-gradient(180deg, #FFFDF4, #F8E6BF)', color: disabled ? 'rgba(255,255,255,.4)' : C.ink,
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 3px 0 rgba(150,100,20,.55), 0 6px 10px rgba(3,16,30,.4), inset 0 1px 0 #fff${on ? ', 0 0 14px rgba(255,200,87,.8)' : ''}`, transform: on ? 'translateY(1px)' : 'none', transition: 'all .2s' }}>
    <span style={{ width: 24, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', ...ital, fontSize: 15, lineHeight: 1.05, whiteSpace: 'nowrap' }}>{title}</span>
      <span style={{ display: 'block', fontSize: 11, fontWeight: 700, lineHeight: 1.2, opacity: 0.8, whiteSpace: 'nowrap' }}>{sub}</span>
    </span>
  </button>
)

function DraftArt({ color }: { color: string }) {
  return (
    <svg width="100%" height={84} viewBox="0 0 200 46" style={{ display: 'block' }}>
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
  const otherQ = hashParam("who") === "other"
  const mine = !otherQ && turn?.pid === me
  const p = state.players[me]
  const moverId = otherQ ? (state.order.find((id) => id !== me) ?? me) : turn?.pid ?? state.order[state.turnIdx] ?? me
  const mover = state.players[moverId]
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [discard, setDiscard] = useState<number[]>([])
  const [pick, setPick] = useState<boolean | null>(null)
  const [open, setOpen] = useOpen()
  const cd = turn ? turn.coolLeft : 0
  const t = trackOf(state)
  const tv = turn && turn.pid === moverId ? turn : undefined
  const crossed = tv && mover ? cornersCrossed(t, tv.from, mover.dist) : []
  const next = paceNotes(state, moverId, 0, 0)
  return (
    <Root hz={0.115} dusk={0.9}>
      {({ w, h }) => {
        const pad = w < 400 ? 10 : 14
        const cockH = Math.round(h * 0.58)
        const Sd = clamp(Math.round(h * 0.125), 76, 124)
        const Hd = Math.round(Sd * 0.78)
        const played = mover?.played ?? []
        const head = (
          <>
            {mover && <svg width={26} height={30} viewBox="-5.5 -7.5 11 15" style={{ flex: 'none', overflow: 'visible' }}><CarShape color={['#FF5A4F', '#FFC21A', '#F7F3EA', '#2C4FA8', '#D6458F', '#2FB36B'][mover.seatIndex % 6]} /></svg>}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ ...ital, fontSize: w < 400 ? 14.5 : 16, lineHeight: 1.08, ...ell }}>{mover?.name} {tv ? `drove ${tv.speed}` : 'is up'}</div>
              <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.88, lineHeight: 1.2, ...ell }}>
                {tv && tv.spun >= 0 ? 'Spun out!' : crossed.length ? crossed.map((c) => `${short(c.corner.name, 11)} (${c.corner.limit}) ${Math.max(0, tv!.speed - c.corner.limit) ? `−${Math.max(0, tv!.speed - c.corner.limit)} Heat` : 'free'}`).join(' · ') : next ? `Next: ${short(next.corner.name, 12)} (${next.corner.limit}) in ${next.corner.away}` : ''}
              </div>
            </div>
            <div style={{ flex: 'none', textAlign: 'center', padding: '3px 9px 4px', borderRadius: 12, background: 'rgba(4,18,31,.7)', border: `1.5px solid ${C.gold}` }}>
              <div style={{ ...ital, fontSize: 15, lineHeight: 1, color: C.goldHi }}>Turn {Math.min(state.turnIdx + 1, state.order.length)}/{state.order.length}</div>
              <div style={{ ...eyebrow, fontSize: 8, marginTop: 2, opacity: 0.85 }}>Round {state.round}</div>
            </div>
          </>
        )
        return (
          <>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: `calc(${safeTop} + 30px) ${pad}px 8px` }}>
              <MapStrip state={state} me={me} focusId={moverId} activeId={moverId} nextCorner={next?.corner.index} trail={tv ? { from: tv.from, to: mover.dist } : undefined} onOpen={() => setOpen(true)} head={head} />
              <ChipRow state={state} me={me} w={w - pad * 2} activeId={moverId} />
            </div>
            <Cockpit pad={pad} height={cockH}>
              {mine && turn && step === 'react' && (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, flex: 'none' }}>
                    <Dial value={turn.speed + (boosted && !turn.boosted ? 2 : 0) + (adr ? 1 : 0)} max={20} size={Sd + 10} label="Speed" display={`${turn.speed + (adr ? 1 : 0) + (boosted && !turn.boosted ? 2 : 0)}`} />
                    <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
                      <div style={{ ...ital, fontSize: 20, color: C.goldHi, lineHeight: 1.1 }}>Your move</div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.9, marginTop: 3 }}>{played.length} cards, space {turn.from} to {mover.dist}</div>
                    </div>
                    <Dial value={p.engine} max={6} size={Hd} label="Heat" display={`${p.engine}`} redFrom={5} flame />
                  </div>
                  <div style={{ flex: 1, minHeight: 0, background: 'linear-gradient(#04121F, #0B2A44)', borderRadius: 18, boxShadow: 'inset 0 4px 10px rgba(0,0,0,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: 8 }}>
                    {played.map((c, i) => <JCard key={i} kind={c} w={clamp(Math.floor(Math.min((w - pad * 2 - 16) / Math.max(1, played.length) - 5, (cockH * 0.3) / 1.44)), 30, 80)} flip={0.2 + i * 0.15} />)}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, flex: 'none' }}>
                    <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={24} flicker={boosted} />} title="Boost" sub={turn.boosted ? 'used' : 'costs 1 Heat'} />
                    <ReactBtn on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<span style={{ ...ital, fontSize: 20, color: C.coralDeep }}>+1</span>} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars only'} />
                    <ReactBtn disabled={cd < 1} icon={<svg width={22} height={22} viewBox="0 0 24 24"><path d="M12 2v20M3.300 7l17.400 10M3.300 17L20.700 7" stroke={C.turqDeep} strokeWidth={2.600} strokeLinecap="round" /></svg>} title="Cool down" sub={cd > 0 ? `up to ${cd} Heat` : `none in ${p.gear}th`} />
                    <JButton tone="turq" big style={{ minHeight: 52 }}>Go</JButton>
                  </div>
                </div>
              )}
              {mine && turn && step === 'slipstream' && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
                  <div style={{ ...ital, fontSize: 24, color: C.goldHi, lineHeight: 1 }}>Slipstream?</div>
                  <DraftArt color={['#FF5A4F', '#FFC21A', '#F7F3EA', '#2C4FA8', '#D6458F', '#2FB36B'][p.seatIndex % 6]} />
                  <div style={{ fontSize: 15, fontWeight: 700, opacity: 0.92 }}>You are tucked in behind another car: 2 more spaces for free, with no extra speed.</div>
                  <div style={{ flex: 1, minHeight: 0 }} />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <JButton tone={pick === true ? 'gold' : 'turq'} big onClick={() => setPick(true)} style={{ flex: 1, minHeight: 58 }}>Yes, draft +2</JButton>
                    <JButton tone="ivory" big onClick={() => setPick(false)} style={{ flex: 1, minHeight: 58 }}>No, stay</JButton>
                  </div>
                </div>
              )}
              {mine && turn && step === 'discard' && (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ ...ital, fontSize: 19, color: C.goldHi, flex: 'none' }}>Discard any, then draw to 7</div>
                  <Fan hand={p.hand} w={w - pad * 2} maxH={cockH - 14 - 24 - 54 - 18} picked={(i) => (discard.includes(i) ? discard.indexOf(i) : -1)} onTap={(i) => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />
                  <JButton big tone="coral" style={{ width: '100%', minHeight: 54, flex: 'none' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</JButton>
                </div>
              )}
              {!mine && (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
                    <Dial value={p.engine} max={6} size={Sd} label="Heat" display={`${p.engine}`} redFrom={5} flame />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ ...ital, fontSize: 21, color: C.goldHi, lineHeight: 1.1 }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                      <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.9, marginTop: 3 }}>You react on your turn. You are in gear {p.gear}.</div>
                    </div>
                  </div>
                  <div style={{ flex: 1, minHeight: 0, background: 'linear-gradient(#04121F, #0B2A44)', borderRadius: 18, boxShadow: 'inset 0 4px 10px rgba(0,0,0,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: 8 }}>
                    {played.length ? played.map((c, i) => <JCard key={i} kind={c} w={clamp(Math.floor(Math.min((w - pad * 2 - 40) / played.length - 5, (cockH * 0.28) / 1.44)), 30, 78)} flip={0.2 + i * 0.15} />) : <span style={{ fontSize: 13, opacity: 0.8 }}>Nobody has played yet.</span>}
                  </div>
                  <RoundLog state={state} />
                </div>
              )}
            </Cockpit>
            {open && <MapSheet state={state} me={me} activeId={moverId} nextCorner={next?.corner.index} onClose={() => setOpen(false)} note={<>{mover?.name} · space {mover ? mover.dist : 0}</>} />}
          </>
        )
      }}
    </Root>
  )
}

function RoundLog({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-2).reverse()
  return (
    <div style={{ ...lacquer(14), flex: 'none', padding: '6px 10px', minHeight: 40, fontSize: 12, fontWeight: 700, lineHeight: 1.35, boxShadow: 'none', background: 'rgba(4,18,31,.55)' }}>
      {rows.length === 0 && <div style={{ opacity: 0.8 }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const pl = state.players[e.pid]
        const what = ({ shift: `shifted to gear ${e.v}`, move: `drove ${e.v}`, stuck: 'stalled', adr: 'took adrenaline', cool: `cooled ${e.v}`, boost: `boosted +${e.v}`, slip: `slipstream +${e.v}`, corner: `paid ${e.v} Heat at a corner`, spin: 'spun out', finish: `finished ${e.v}` } as Record<string, string>)[e.k] ?? ''
        return <div key={e.n} style={ell}><b>{short(pl?.name ?? '', 8)}</b> {what}</div>
      })}
    </div>
  )
}

void pop
void enamel

const design: HeatDesign = { Lobby: J.Lobby, Plan, Resolve }
export default design
