// Heat design S, "Map + Sheet": a LAYOUT test in the Golden Coast look (art and components reused from J). The painted circuit
// fills the whole screen with the next corner lit; the standings run across the top and a pace-notes pill rides the sheet's edge.
// A draggable bottom sheet holds every control: peek (gear, card edges, Lock in), half (dials and the full hand), full (standings,
// log, rules). Dragging down gives the map more room; the sheet remembers its height. In Resolve it snaps to the step's height.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../../types/heat'
import { HEAT_COOLDOWN, isCluttered, planAllowed, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import J from './DesignJ'
import type { HeatDesign, HeatDesignProps } from './types'
import { C, CarIcon, CarShape, Dial, FU, Flame, JButton, JCard, anim, chip, colorOf, enamel, eyebrow, useSize } from './j/kit'
import { EASE, Floating, HANDLE, LimitSign, MapLayer, SheetShell, Stage, StandingsRow, TOP_ROW, ell, hashParam, ital, short, useSheet } from './s/parts'

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const trayBg = 'linear-gradient(#04121F, #0B2A44)'
const trayShadow = 'inset 0 4px 10px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.3)'

function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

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

/* ------------------------------------------------------------------ the sheet's detail pages (full height) */

const RULES = [
  ['Gear', 'Your gear is how many cards you play: 1st gear 1 card up to 4th gear 4. Shift one gear free; two cost 1 Heat.'],
  ['Corners', 'Cross a corner faster than its limit and you pay 1 Heat for each point over. Too little Heat in your engine and you spin out.'],
  ['Heat', 'Hot gears (3rd, 4th) fill your hand with Heat cards. Low gears cool the engine down.'],
  ['Slipstream', 'End right behind another car and you may draft 2 extra spaces for free.'],
  ['Boost and adrenaline', 'Boost costs 1 Heat for extra speed. Cars at the back get +1 adrenaline.'],
]

function Pages({ state, me, first, sb }: { state: HeatState; me: string; first: 'standings' | 'log' | 'rules'; sb: number }) {
  const [tab, setTab] = useState(first)
  const mine = state.players[me]
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: sb + 6 }}>
      <div style={{ display: 'flex', gap: 5, flex: 'none' }}>
        {(['standings', 'log', 'rules'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ ...chip(tab === t), flex: 1, justifyContent: 'center', cursor: 'pointer', ...eyebrow, fontSize: 10, padding: '5px 0' }}>{t === 'standings' ? 'Standings' : t === 'log' ? 'Log' : 'Rules'}</button>
        ))}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', background: 'rgba(4,18,31,.55)', borderRadius: 14, padding: '6px 9px', boxShadow: 'inset 0 2px 6px rgba(0,0,0,.4)' }}>
        {tab === 'standings' && standings(state).map((r) => {
          const p = state.players[r.id]
          const you = r.id === me
          const gap = p.dist - mine.dist
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '3px 4px', borderRadius: 8, background: you ? 'rgba(255,200,87,.22)' : 'transparent', fontSize: 12.5, fontWeight: 800 }}>
              <span style={{ ...ital, width: 14, fontSize: 15, color: C.goldHi }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={17} />
              <span style={{ ...ell, flex: 1, minWidth: 0 }}>{p.name}{you ? ' (you)' : ''}</span>
              <span style={{ fontSize: 11, opacity: 0.85, display: 'flex', alignItems: 'center', gap: 2 }}><Flame size={10} flicker={false} />{p.engine}</span>
              <span style={{ fontSize: 11, opacity: 0.85, width: 26, textAlign: 'right' }}>G{p.gear}</span>
              <span style={{ fontSize: 11, opacity: 0.85, width: 48, textAlign: 'right' }}>L{r.lap}·{r.space}</span>
              <span style={{ width: 28, textAlign: 'right', color: you ? C.goldHi : gap > 0 ? C.coral : C.turq }}>{you ? '-' : gap > 0 ? `+${gap}` : gap}</span>
            </div>
          )
        })}
        {tab === 'log' && (() => {
          const rows = state.log.slice(-9).reverse()
          if (!rows.length) return <div style={{ fontSize: 12, opacity: 0.8, padding: 4 }}>Nobody has moved yet.</div>
          return rows.map((e) => {
            const p = state.players[e.pid]
            return <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, lineHeight: 1.55, fontWeight: 700 }}><CarIcon color={colorOf(p?.seatIndex ?? 0)} size={12} /><span style={ell}><b>{short(p?.name ?? '', 8)}</b> {logLine(state, e)}</span><span style={{ marginLeft: 'auto', opacity: 0.55, fontSize: 10.5 }}>R{e.r}</span></div>
          })
        })()}
        {tab === 'rules' && RULES.map(([h, t]) => <div key={h} style={{ fontSize: 12, lineHeight: 1.35, fontWeight: 600, padding: '3px 0' }}><b style={{ color: C.goldHi }}>{h}.</b> {t}</div>)}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ pills that ride on the map */

function PacePill({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  const total = n.crossed.reduce((a, c) => a + c.heat, 0)
  const cost = n.spin ? { t: 'Spin out!', c: C.coralDeep } : n.crossed.length === 0 ? { t: 'Clear road', c: C.green } : total > 0 ? { t: `-${total} Heat`, c: C.coralDeep } : { t: 'Free', c: C.green }
  return (
    <div style={{ ...enamel(20), padding: '6px 12px 6px 8px', display: 'flex', alignItems: 'center', gap: 9, boxShadow: '0 8px 18px rgba(3,16,30,.5), 0 2px 0 rgba(150,100,20,.35), inset 0 1.5px 0 #fff' }}>
      <LimitSign n={n.corner.limit} size={36} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ ...eyebrow, fontSize: 8.5, color: C.inkSoft }}>Next corner · lap {n.lap}/{n.laps}</div>
        <div style={{ ...ital, fontSize: 15.5, lineHeight: 1.05, ...ell }}>{n.corner.name}</div>
        <div style={{ fontSize: 11, fontWeight: 700, color: C.inkSoft }}>{n.corner.away} spaces ahead{n.crossed.length > 1 ? ` · ${n.crossed.length} corners at this speed` : ''}</div>
      </div>
      <div style={{ textAlign: 'right', flex: 'none' }}>
        <div style={{ ...ital, fontSize: 18, lineHeight: 1, color: cost.c }}>{cost.t}</div>
        <div style={{ fontSize: 10.5, fontWeight: 800, color: C.inkSoft, marginTop: 2 }}>{speed > 0 ? `at speed ${speed}` : 'pick cards'}</div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ gear rail */

function Gate({ p, gear, setGear, locked, shiftHeat, roomy }: { p: { gear: HeatGear; engine: number }; gear: HeatGear; setGear: (g: HeatGear) => void; locked: boolean; shiftHeat: number; roomy: boolean }) {
  const legal = legalGears(p)
  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
      {roomy && <div style={{ ...eyebrow, fontSize: 9.5, color: C.goldHi, textAlign: 'center' }}>Gear · now {p.gear}</div>}
      <div style={{ position: 'relative', display: 'flex', borderRadius: 99, padding: 3, background: 'linear-gradient(#04121F, #0B2A44)', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.6), 0 1px 0 rgba(255,230,160,.35)' }}>
        <span aria-hidden style={{ position: 'absolute', top: 3, bottom: 3, left: `calc(3px + ${gear - 1} * (100% - 6px) / 4)`, width: 'calc((100% - 6px) / 4)', borderRadius: 99, background: `radial-gradient(circle at 35% 25%, #FFF8D0, ${C.gold} 55%, ${C.goldDeep})`, boxShadow: '0 0 16px 3px rgba(255,200,87,.65), 0 2px 3px rgba(0,0,0,.5)', transition: 'left .38s cubic-bezier(.3,1.5,.5,1)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g)
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`} style={{ position: 'relative', flex: 1, height: 34, border: 0, background: 'none', cursor: ok ? 'pointer' : 'default', ...ital, fontStyle: 'normal', fontSize: 20, color: g === gear ? C.ink : ok ? C.goldHi : 'rgba(255,255,255,.28)', transition: 'color .2s' }}>
              {g}
              {ok && ok.heat > 0 && <span style={{ position: 'absolute', top: -4, right: 1, background: C.coral, color: '#fff', borderRadius: 99, fontFamily: FU, fontWeight: 900, fontSize: 9.5, padding: '1px 4px 1px 2px', display: 'flex', alignItems: 'center', boxShadow: '0 1px 3px rgba(0,0,0,.5)' }}><Flame size={9} color="#fff" flicker={false} />1</span>}
            </button>
          )
        })}
      </div>
      {roomy && <div style={{ fontSize: 10.5, fontWeight: 700, textAlign: 'center', opacity: 0.88 }}>{HEAT_COOLDOWN[gear] ? `Cools ${HEAT_COOLDOWN[gear]} Heat` : 'No cooling'}{shiftHeat > 0 ? ' · shift costs 1 Heat' : ''}</div>}
    </div>
  )
}

/* ------------------------------------------------------------------ PLAN */

type Mode = 'peek' | 'half' | 'full'

function PlanBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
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
  const speedTxt = prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`
  const heatLeft = Math.max(0, p.engine - shiftHeat)
  const others = state.seatOrder.filter((id) => id !== me).map((id) => state.players[id])
  const lockedCount = others.filter((o) => o.plan).length + (locked ? 1 : 0)

  const pad = w < 400 ? 10 : 14
  const gap = w < 400 ? 4 : 6
  const cw = Math.floor((w - pad * 2 - 16 - gap * 6) / 7)
  const D = Math.max(58, Math.min(80, Math.round(w * 0.18)))
  const lift = Math.round(cw * 0.3)
  const trayPeek = lift + Math.round(cw * 0.95) + 2
  const trayFull = lift + Math.round(cw * 1.44) + 8
  const GEAR_PEEK = 44, ROW_HALF = D + 14, LOCK = 48, STATUS = 20, GAP = 8, BOT = sb + 8
  const peek = HANDLE + GEAR_PEEK + GAP + trayPeek + GAP + LOCK + BOT
  const half = HANDLE + ROW_HALF + GAP + trayFull + STATUS + LOCK + BOT
  const full = Math.max(half + 120, Math.min(Math.round(h * 0.74), half + 320))
  const snaps = [peek, half, full]
  const forced = hashParam('sheet')
  const sheet = useSheet(snaps, { key: 'heatS.plan', start: 1, force: forced !== null ? Math.max(0, Math.min(2, +forced)) : null })
  const mode: Mode = sheet.h < (peek + half) / 2 ? 'peek' : sheet.h < (half + full) / 2 ? 'half' : 'full'

  const mapTop = st + 28 + TOP_ROW + 6
  const reserve = 70
  const h0 = Math.max(80, h - peek - mapTop - reserve)
  const hNow = Math.max(60, h - sheet.h - mapTop - (mode === 'full' ? 6 : reserve))
  const speedChip = <span style={{ ...chip(), flex: 'none', gap: 4, padding: '5px 9px' }}><span style={{ ...eyebrow, fontSize: 8.5, color: C.goldHi }}>Spd</span><b style={{ ...ital, fontStyle: 'normal', fontSize: 15 }}>{speedTxt}</b></span>
  const heatChip = <span style={{ ...chip(), flex: 'none', gap: 3, padding: '5px 9px' }}><Flame size={13} color={C.coral} /><b style={{ ...ital, fontStyle: 'normal', fontSize: 15, color: heatLeft <= 1 ? C.coral : C.ivory }}>{heatLeft}</b></span>
  const lockLabel = locked ? 'Locked in · tap to change' : cluttered ? 'Stalled · lock in' : ok ? `Lock in · speed ${speedTxt}` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`

  return (
    <>
      <MapLayer state={state} me={me} w={w} top={mapTop} h0={h0} h={hNow} dragging={sheet.dragging} nextCorner={notes?.corner.index} />
      <StandingsRow state={state} me={me} pad={pad} st={st} />
      <div style={{ position: 'absolute', left: pad, top: st + 28 + TOP_ROW + 6, display: 'flex', gap: 6 }}>
        <span style={{ ...chip(), gap: 5 }}><span style={{ ...ital, fontSize: 13, color: C.goldHi }}>R{state.round}</span>Plan</span>
        <span style={{ ...chip(), gap: 5 }}>{lockedCount}/{others.length + 1} locked</span>
      </div>
      <Floating sheetH={sheet.h} dragging={sheet.dragging} pad={pad} hidden={mode === 'full'}><PacePill state={state} me={me} speed={mid} shiftHeat={shiftHeat} /></Floating>
      <SheetShell h={sheet.h} dragging={sheet.dragging} handlers={sheet.handlers} pad={pad}>
        {mode === 'peek' ? (
          <div style={{ height: GEAR_PEEK, flex: 'none', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Gate p={p} gear={gear} setGear={setGear} locked={locked} shiftHeat={shiftHeat} roomy={false} />{heatChip}{speedChip}
          </div>
        ) : (
          <div style={{ height: ROW_HALF, flex: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Dial value={mid} max={20} size={D} label="Speed" display={speedTxt} />
            <Gate p={p} gear={gear} setGear={setGear} locked={locked} shiftHeat={shiftHeat} roomy />
            <Dial value={heatLeft} max={6} size={D} label="Heat" display={`${heatLeft}`} redFrom={5} flame />
          </div>
        )}
        <div style={{ height: mode === 'peek' ? trayPeek : trayFull, flex: 'none', marginTop: GAP, overflow: 'hidden', background: trayBg, borderRadius: 16, padding: `${lift}px 8px 0`, display: 'flex', gap, justifyContent: 'center', alignItems: 'flex-start', boxShadow: trayShadow, transition: `height .3s ${EASE}` }}>
          {p.hand.map((c, i) => {
            const picked = chosenIdx.indexOf(i)
            return <JCard key={i} kind={c} w={cw} selected={picked >= 0} order={picked + 1} dim={c === 'H' && !cluttered} deal={0.2 + i * 0.06} onClick={() => tap(i)} />
          })}
        </div>
        {mode !== 'peek' ? <div style={{ height: STATUS, flex: 'none', fontSize: 11.5, fontWeight: 700, textAlign: 'center', color: C.goldHi, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set` : `Pick ${gear} card${gear === 1 ? '' : 's'}`}</div> : <div style={{ height: GAP, flex: 'none' }} />}
        <JButton big tone={locked ? 'ivory' : 'coral'} disabled={!ok && !cluttered} onClick={() => setLocked((l) => !l)} style={{ width: '100%', height: LOCK, minHeight: LOCK, flex: 'none', fontSize: 19 }}>
          {locked ? lockLabel : <><Flame size={19} color="#fff" /> {lockLabel}</>}
        </JButton>
        {mode === 'full' ? <div style={{ height: 8, flex: 'none' }} /> : <div style={{ height: BOT, flex: 'none' }} />}
        {mode === 'full' && <Pages state={state} me={me} first="standings" sb={sb} />}
      </SheetShell>
    </>
  )
}

function Plan(props: HeatDesignProps) {
  return <Stage>{(s) => <PlanBody {...props} {...s} />}</Stage>
}

/* ------------------------------------------------------------------ RESOLVE */

const ReactBtn = ({ icon, title, sub, disabled, onClick, on }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean }) => (
  <button disabled={disabled} onClick={onClick} style={{ position: 'relative', overflow: 'hidden', border: '1px solid rgba(255,235,170,.6)', borderRadius: 14, padding: '5px 6px', display: 'flex', alignItems: 'center', gap: 4, textAlign: 'left', minWidth: 0, minHeight: 42, cursor: disabled ? 'default' : 'pointer', fontFamily: FU,
    background: disabled ? 'linear-gradient(#27465D, #1B3548)' : on ? `linear-gradient(${C.goldHi}, ${C.gold})` : 'linear-gradient(180deg, #FFFDF4, #F8E6BF)', color: disabled ? 'rgba(255,255,255,.4)' : C.ink,
    boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.4)' : `0 3px 0 rgba(150,100,20,.55), 0 6px 10px rgba(3,16,30,.4), inset 0 1px 0 #fff${on ? ', 0 0 14px rgba(255,200,87,.8)' : ''}`, transform: on ? 'translateY(1px)' : 'none', transition: 'all .2s' }}>
    <span style={{ width: 22, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', ...ital, fontSize: 12.5, lineHeight: 1.05, whiteSpace: 'nowrap' }}>{title}</span>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, opacity: 0.8, whiteSpace: 'nowrap' }}>{sub}</span>
    </span>
  </button>
)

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

function ResolveBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = hashParam('who') === 'other' ? false : turn?.pid === me
  const p = state.players[me]
  const moverId = turn?.pid ?? state.order[state.turnIdx] ?? me
  const mover = state.players[moverId]
  const track = trackOf(state)
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [adr, setAdr] = useState(false)
  const [discard, setDiscard] = useState<number[]>([])
  const [pick, setPick] = useState<boolean | null>(null)
  const cd = turn ? turn.coolLeft : 0
  const mainRef = useRef<HTMLDivElement>(null)
  const mh = useSize(mainRef).h

  const pad = w < 400 ? 10 : 14
  const D = Math.max(54, Math.min(76, Math.round(w * 0.16)))
  const cw = Math.min(54, Math.floor((w - pad * 2 - 16 - 6 * 6) / 7))
  const need = HANDLE + mh
  const lo = Math.max(HANDLE + 60, need)
  const hi = Math.max(lo + 140, Math.min(Math.round(h * 0.78), lo + 320))
  const snaps = [lo, Math.max(hi, lo + 140)]
  const sheet = useSheet(snaps, { start: 0, force: hashParam('sheet') !== null ? Math.min(1, +(hashParam('sheet') ?? 0)) : null })
  const full = sheet.idx === 1

  const mapTop = st + 28 + TOP_ROW + 6
  const reserve = 70
  const h0 = Math.max(80, h - lo - mapTop - reserve)
  const hNow = Math.max(60, h - sheet.h - mapTop - (full ? 6 : reserve))
  const crossed = turn ? cornersCrossed(track, turn.from, mover.dist) : []
  const speed = turn?.speed ?? 0
  const nextC = paceNotes(state, moverId)?.corner.index

  const crossedLine = (
    <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.35, color: C.ivory, minHeight: 16 }}>
      {crossed.length === 0 ? <span style={{ opacity: 0.85 }}>No corner crossed this move.</span> : crossed.map((c) => {
        const heat = Math.max(0, speed - c.corner.limit)
        return <span key={c.index} style={{ marginRight: 10, whiteSpace: 'nowrap' }}>{short(c.corner.name, 12)} ({c.corner.limit}) <b style={{ color: heat ? C.coral : C.turq }}>{heat ? `-${heat} Heat` : 'free'}</b></span>
      })}
      {turn && turn.spun >= 0 && <b style={{ color: C.coral }}>Spun out!</b>}
    </div>
  )

  return (
    <>
      <MapLayer state={state} me={me} activeId={moverId} nextCorner={nextC} w={w} top={mapTop} h0={h0} h={hNow} dragging={sheet.dragging} />
      <StandingsRow state={state} me={me} activeId={moverId} pad={pad} st={st} />
      <div style={{ position: 'absolute', left: pad, top: st + 28 + TOP_ROW + 6, display: 'flex', gap: 6 }}>
        <span style={{ ...chip(), gap: 5 }}><span style={{ ...ital, fontSize: 13, color: C.goldHi }}>R{state.round}</span>Cars move</span>
        <span style={{ ...chip(), gap: 5 }}>Turn {Math.min(state.order.length, state.turnIdx + 1)}/{state.order.length}</span>
      </div>
      <Floating sheetH={sheet.h} dragging={sheet.dragging} pad={pad} hidden={full}>
        <div style={{ ...enamel(20), padding: '6px 12px 6px 9px', display: 'flex', alignItems: 'center', gap: 9, boxShadow: '0 8px 18px rgba(3,16,30,.5), 0 2px 0 rgba(150,100,20,.35), inset 0 1.5px 0 #fff' }}>
          <CarIcon color={colorOf(mover.seatIndex)} size={30} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ ...eyebrow, fontSize: 8.5, color: C.inkSoft }}>Now moving · gear {mover.gear}</div>
            <div style={{ ...ital, fontSize: 15.5, lineHeight: 1.05, ...ell }}>{mover.name}{mover.id === me ? ' (you)' : ''}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.inkSoft }}>{turn ? `Space ${turn.from} → ${mover.dist}` : 'Waiting'}</div>
          </div>
          <div style={{ textAlign: 'right', lineHeight: 0.9 }}>
            <div style={{ ...ital, fontSize: 30, color: C.coralDeep }}>{speed}</div>
            <div style={{ ...eyebrow, fontSize: 8.5, color: C.inkSoft }}>Speed</div>
          </div>
        </div>
      </Floating>
      <SheetShell h={sheet.h} dragging={sheet.dragging} handlers={sheet.handlers} pad={pad}>
        <div ref={mainRef} style={{ flex: 'none', paddingBottom: sb + 8, paddingTop: 2, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {mine && turn && step === 'react' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Dial value={turn.speed + (boosted && !turn.boosted ? 2 : 0) + (adr ? 1 : 0)} max={20} size={D} label="Speed" display={`${turn.speed + (adr ? 1 : 0)}`} />
                <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <ReactBtn on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={22} flicker={boosted} />} title="Boost" sub={turn.boosted ? 'used' : 'costs 1 Heat'} />
                  <ReactBtn on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => setAdr((a) => !a)} icon={<span style={{ ...ital, fontSize: 19, color: C.coralDeep }}>+1</span>} title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars'} />
                  <ReactBtn disabled={cd < 1} icon={<svg width={20} height={20} viewBox="0 0 24 24"><path d="M12 2v20M3.300 7l17.400 10M3.300 17L20.700 7" stroke={C.turqDeep} strokeWidth={2.600} strokeLinecap="round" /></svg>} title="Cool down" sub={cd > 0 ? `up to ${cd} Heat` : `none in ${p.gear}th`} />
                  <JButton tone="turq" style={{ minHeight: 42, fontSize: 19 }}>Go ›</JButton>
                </div>
                <Dial value={p.engine} max={6} size={D} label="Heat" display={`${p.engine}`} redFrom={5} flame />
              </div>
              {crossedLine}
            </>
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
              <div style={{ background: trayBg, borderRadius: 16, padding: `${Math.round(cw * 0.34) + 8}px 8px 8px`, display: 'flex', gap: 6, justifyContent: 'center', boxShadow: trayShadow, margin: '6px 0 9px' }}>
                {p.hand.map((c, i) => <JCard key={i} kind={c} w={cw} selected={discard.includes(i)} deal={0.1 + i * 0.06} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
              </div>
              <JButton big tone="coral" style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</JButton>
            </div>
          )}
          {!mine && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Dial value={p.engine} max={6} size={D} label="Heat" display={`${p.engine}`} redFrom={5} flame />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ ...ital, fontSize: 19, color: C.goldHi, ...ell }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.9, marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
                </div>
              </div>
              {turn && mover.played.length > 0 && (
                <div style={{ display: 'flex', gap: 4, justifyContent: 'center', padding: '5px 0 4px', background: trayBg, borderRadius: 12, boxShadow: trayShadow }}>
                  {mover.played.map((c, i) => <JCard key={i} kind={c} w={Math.max(24, Math.min(40, Math.floor((w - pad * 2) / (mover.played.length + 1) - 6)))} flip={0.2 + i * 0.15} />)}
                </div>
              )}
              {crossedLine}
            </>
          )}
        </div>
        <Pages state={state} me={me} first="log" sb={sb} />
      </SheetShell>
    </>
  )
}

function Resolve(props: HeatDesignProps) {
  return <Stage>{(s) => <ResolveBody {...props} {...s} />}</Stage>
}

const design: HeatDesign = { Lobby: J.Lobby, Plan, Resolve }
export default design
