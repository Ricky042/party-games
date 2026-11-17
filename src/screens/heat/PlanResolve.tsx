// Heat design V, "Autumn, two worlds on Map + Sheet": design S's layout in the same two painted worlds as design U (Maple Pass at
// dusk, Ginkgo Valley at dawn). The circuit fills the screen with the next corner lit, standings run across the top, a pace-notes
// note rides the sheet's edge, and a draggable lacquer sheet (peek / half / full) holds gear, dials, hand and Lock in.
// In Resolve the sheet is sized to each step. All scenery and kit are shared with U (./u/).
import { useRef } from 'react'
import type { HeatDesign, HeatDesignProps } from '../heatDesigns/types'
import { paceNotes } from '../../utils/heat/heatView'
import { cornerHeat, cornersCrossed } from '../../utils/heat/heatTrack'
import { trackOf } from '../../utils/heat/heatLogic'
import { BRASS_LIT, FL, FN, chipOf, eyebrowOf, hashParam, short, useT } from './u/theme'
import { Btn, CarIcon, Dial, Flame, HeatCardFace, colorOf, useSize } from './u/kit'
import { Lobby } from './u/Lobby'
import { usePlan, useResolve } from './u/logic'
import { RaceChip } from './u/Modes'
import { AwayNote, GearGate, ResolveControls, ell } from './u/parts'
import { CardNote, Floating, HANDLE, LIP, MapLayer, Note, PacePill, PopTray, Pages, SheetShell, Stage, StandingsRow, TOP_ROW, useSheet } from './u/sheet'

type Mode = 'peek' | 'half' | 'full'

function Chip({ children }: { children: React.ReactNode }) {
  const t = useT()
  return <span style={{ ...chipOf(t), gap: 5, padding: '4px 10px', fontFamily: FL, fontWeight: 800, fontSize: 13, letterSpacing: 0.6, whiteSpace: 'nowrap' }}>{children}</span>
}

export function PlanBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
  const t = useT()
  const pl = usePlan(state, me)
  const { p, gear, setGear, locked, cluttered, chosenIdx, ok, mid, notes, tap, others, lockedCount, heatLeft, speedTxt, status, shiftHeat } = pl

  const pad = w < 400 ? 10 : 14
  const cw = Math.min(70, Math.floor((w - pad * 2 - 16) / 6.04))
  const D = Math.max(58, Math.min(80, Math.round(w * 0.18)))
  const ch = Math.round(cw * 1.42)
  const POP = Math.round(ch * 0.4), LIFT = Math.round(cw * 0.45)
  const visPeek = Math.round(ch * 0.72), visHalf = Math.round(ch * 0.96)
  const NOTE = pl.upNotes ? 16 : 0
  const GEAR_PEEK = 44 + NOTE, ROW_HALF = D + 14, LOCK = 48, STATUS = 24, GAP = 8, AIR = 14, BOT = sb + 8
  const slotPeek = visPeek + LIP - POP, slotHalf = visHalf + LIP - POP
  const peek = slotPeek + GAP + GEAR_PEEK + AIR + LOCK + BOT
  const half = slotHalf + GAP + ROW_HALF + STATUS + AIR + LOCK + BOT
  // the full sheet stops below the top row, so the hand that pops out of it never covers the chips or the menu button
  const fullCap = h - (st + 8 + TOP_ROW + 6 + 28 + POP + LIFT + 10)
  const full = Math.max(half + 40, Math.min(fullCap, Math.round(h * 0.74), half + 320))
  const forced = hashParam('sheet')
  const sheet = useSheet([peek, half, full], { key: 'heatU.plan', start: h < 720 ? 0 : 1, force: forced !== null ? Math.max(0, Math.min(2, +forced)) : null })
  const mode: Mode = sheet.h < (peek + half) / 2 ? 'peek' : sheet.h < (half + full) / 2 ? 'half' : 'full'

  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 12 : 28)
  const reserve = (h < 720 ? 46 : 70) + POP + LIFT
  const h0 = Math.max(80, h - peek - mapTop - reserve)
  const hNow = Math.max(60, h - sheet.h - mapTop - (mode === 'full' ? 6 : reserve))
  const speedChip = <span style={{ ...chipOf(t), flex: 'none', gap: 4, padding: '5px 9px' }}><span style={{ ...eyebrowOf(t, 8.5), color: BRASS_LIT }}>Spd</span><b style={{ fontFamily: FN, fontSize: 15 }}>{speedTxt}</b></span>
  const heatChip = <span style={{ ...chipOf(t), flex: 'none', gap: 3, padding: '5px 9px' }}><Flame size={13} /><b style={{ fontFamily: FN, fontSize: 15, color: heatLeft <= 1 ? '#FF8A6A' : '#FFF6E2' }}>{heatLeft}</b></span>
  const lockLabel = locked ? 'Locked in · tap to change' : cluttered ? 'Stalled · lock in' : ok ? `Lock in · speed ${speedTxt}` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosenIdx.length}/${gear})`
  const inner = w - pad * 2

  return (
    <>
      <MapLayer state={state} me={me} w={w} top={mapTop} h0={h0} h={hNow} dragging={sheet.dragging} nextCorner={notes?.corner.index} />
      <StandingsRow state={state} me={me} pad={pad} st={st} />
      <div style={{ position: 'absolute', left: pad, top: st + 8 + TOP_ROW + 6, display: 'flex', gap: 6 }}>
        <Chip><span style={{ fontFamily: FN, color: t.accentLit }}>R{state.round}</span>Plan</Chip>
        <Chip>{lockedCount}/{others.length + 1} locked</Chip>
        <RaceChip state={state} compact={w < 400} />
      </div>
      <Floating sheetH={sheet.h} dragging={sheet.dragging} pad={pad} hidden={mode === 'full'} lift={POP + LIFT}><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{pl.lastTap !== null && p.hand[pl.lastTap]?.startsWith('g') && <CardNote card={p.hand[pl.lastTap]} onClose={pl.clearTap} />}{notes && <PacePill n={notes} speed={mid} />}</div></Floating>
      <SheetShell h={sheet.h} dragging={sheet.dragging} handlers={sheet.handlers} pad={pad} pop>
        <PopTray hand={p.hand} cw={cw} pop={POP} vis={mode === 'peek' ? visPeek : visHalf} inner={inner} pad={pad} selected={chosenIdx} setPick={tap} dimHeat={!cluttered} handlers={sheet.handlers} />
        <div style={{ height: GAP, flex: 'none' }} />
        {mode === 'peek' ? (
          <div style={{ height: GEAR_PEEK, flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 0 }}>
          <div style={{ height: 44, flex: 'none', display: 'flex', alignItems: 'center', gap: 7 }}>
            <GearGate p={p} gear={gear} setGear={setGear} w={inner - 104 - speedTxt.length * 9} locked={locked} compact tourney={state.settings.modules.tournament} />{heatChip}{speedChip}
          </div>
          {NOTE > 0 && <div style={{ height: NOTE, fontFamily: FL, fontWeight: 700, fontSize: 12, letterSpacing: 0.3, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', color: t.id === 'usa' ? '#F6CFA0' : '#E6EEF4' }}>{pl.upNotes}</div>}
          </div>
        ) : (
          <div style={{ height: ROW_HALF, flex: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Dial value={mid} max={20} size={D} label="SPEED" display={speedTxt} sub={pl.prev.min !== pl.prev.max ? 's' : undefined} range={pl.prev.min !== pl.prev.max ? [pl.prev.min, pl.prev.max] : undefined} />
            <GearGate p={p} gear={gear} setGear={setGear} w={inner - D * 2 - 16} locked={locked} tourney={state.settings.modules.tournament} />
            <Dial value={heatLeft} max={6} size={D} label="HEAT" display={`${heatLeft}`} redTo={1} glow />
          </div>
        )}
        {mode !== 'peek' && <div style={{ height: STATUS, flex: 'none', fontFamily: FL, fontSize: 14, fontWeight: 700, letterSpacing: 0.5, textAlign: 'center', color: t.id === 'usa' ? '#F6CFA0' : '#E6EEF4', display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap', overflow: 'hidden' }}>{status}</div>}
        <div style={{ height: AIR, flex: 'none' }} />
        <Btn big tone={locked ? 'slate' : 'sun'} disabled={!ok && !cluttered} onClick={() => pl.toggleLock()} style={{ width: '100%', height: LOCK, minHeight: LOCK, flex: 'none', fontSize: 17 }}>
          {locked ? lockLabel : <><Flame size={19} /> {lockLabel}</>}
        </Btn>
        {mode === 'full' ? <div style={{ height: 8, flex: 'none' }} /> : <div style={{ height: BOT, flex: 'none' }} />}
        {mode === 'full' && <Pages state={state} me={me} first="standings" sb={sb} />}
      </SheetShell>
      <span style={{ display: 'none' }}>{shiftHeat}</span>
    </>
  )
}

export function Plan(props: HeatDesignProps) {
  return <Stage track={props.state.settings.track}>{(s) => <PlanBody {...props} {...s} />}</Stage>
}

export function ResolveBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
  const t = useT()
  const rs = useResolve(state, me)
  const { turn, mine, moverId, mover, step } = rs
  const track = trackOf(state)
  const mainRef = useRef<HTMLDivElement>(null)
  const mh = useSize(mainRef).h

  const pad = w < 400 ? 10 : 14
  const D = Math.max(54, Math.min(76, Math.round(w * 0.16)))
  // never shorter than the controls need above the safe area (the measure can lag a card animation)
  const lo = Math.max(HANDLE + 60, HANDLE + mh, HANDLE + (mine ? 150 : 172) + sb)
  const hi = Math.max(lo + 140, Math.min(Math.round(h * 0.78), lo + 320))
  const forced = hashParam('sheet')
  const sheet = useSheet([lo, hi], { start: 0, force: forced !== null ? Math.min(1, +forced) : null })
  const full = sheet.idx === 1

  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 12 : 28)
  const reserve = h < 720 ? 66 : 80
  const h0 = Math.max(80, h - lo - mapTop - reserve)
  const hNow = Math.max(60, h - sheet.h - mapTop - (full ? 6 : reserve))
  const crossed = turn ? cornersCrossed(track, turn.from, mover.dist) : []
  const speed = (turn?.speed ?? 0) + (mine && step === 'react' ? rs.bonus : 0)

  const crossedLine = (
    <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.35, color: '#FFF6E2', minHeight: 16, padding: '0 4px 4px' }}>
      {crossed.length === 0 ? <span style={{ opacity: 0.85 }}>No corner crossed this move.</span> : crossed.map((c) => {
        const heat = cornerHeat(c.corner, speed, turn?.limitAdj ?? 0)
        return <span key={c.index} style={{ marginRight: 10, whiteSpace: 'nowrap' }}>{short(c.corner.name, 12)} ({c.corner.limit}) <b style={{ color: heat ? '#FF8A6A' : '#8FE0BE' }}>{heat ? `-${heat} Heat` : 'free'}</b></span>
      })}
      {turn && turn.spun >= 0 && <b className="ao-stamp" style={{ color: '#FF8A6A', display: 'inline-block' }}>Spun out!</b>}
    </div>
  )
  const cwP = Math.max(24, Math.min(40, Math.floor((w - pad * 2) / (mover.played.length + 1) - 6)))

  return (
    <>
      <MapLayer state={state} me={me} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index} w={w} top={mapTop} h0={h0} h={hNow} dragging={sheet.dragging} />
      <StandingsRow state={state} me={me} activeId={moverId} pad={pad} st={st} />
      <div style={{ position: 'absolute', left: pad, top: st + 8 + TOP_ROW + 6, display: 'flex', gap: 6 }}>
        <Chip><span style={{ fontFamily: FN, color: t.accentLit }}>R{state.round}</span>Cars move</Chip>
        <Chip>Turn {Math.min(state.order.length, state.turnIdx + 1)}/{state.order.length}</Chip>
        <RaceChip state={state} compact={w < 400} />
      </div>
      <Floating sheetH={sheet.h} dragging={sheet.dragging} pad={pad} hidden={full}>
        <Note>
          <CarIcon color={colorOf(mover.seatIndex)} size={30} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ ...eyebrowOf(t, 8.5), color: t.tag }}>Now moving · gear {mover.gear}</div>
            <div style={{ ...ell, fontFamily: FL, fontWeight: 800, fontSize: 19, lineHeight: 1.05, textTransform: 'uppercase' }}>{mover.name}{mover.id === me ? ' (you)' : ''}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: t.inkSoft }}>{turn ? `Space ${turn.from} → ${mover.dist}` : 'Waiting'}</div>
          </div>
          <div style={{ textAlign: 'right', lineHeight: 0.9 }}>
            <div key={speed} style={{ fontFamily: FN, fontWeight: 800, fontSize: 30, color: t.tag, animation: 'ao-rise .4s both' }}>{speed}</div>
            <div style={{ ...eyebrowOf(t, 8.5), color: t.inkSoft }}>Speed</div>
          </div>
        </Note>
      </Floating>
      <SheetShell h={sheet.h} dragging={sheet.dragging} handlers={sheet.handlers} pad={pad}>
        <div ref={mainRef} style={{ flex: 'none', paddingBottom: sb + 8, paddingTop: 2, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <ResolveControls state={state} rs={rs} w={w} h={h} pad={pad} D={D} />
          {!mine && <AwayNote state={state} />}
          {!mine && turn && mover.played.length > 0 && (
            <div style={{ display: 'flex', gap: 4, justifyContent: 'center', padding: '5px 0 4px', background: t.tray, borderRadius: 12, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.6)' }}>
              {mover.played.map((c, i) => <div key={`${moverId}${i}`} className="ao-flip" style={{ ['--i' as string]: i } as React.CSSProperties}><HeatCardFace kind={c} w={cwP} still /></div>)}
            </div>
          )}
          {(!mine || step === 'react') && crossedLine}
        </div>
        {full && <Pages state={state} me={me} first="log" sb={sb} />}
      </SheetShell>
    </>
  )
}

export function Resolve(props: HeatDesignProps) {
  return <Stage track={props.state.settings.track}>{(s) => <ResolveBody {...props} {...s} />}</Stage>
}

const design = { Lobby, Plan, Resolve } satisfies HeatDesign
export default design
