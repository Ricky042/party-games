// Heat design V, "Autumn, two worlds on Map + Sheet": design S's layout in the same two painted worlds as design U (Maple Pass at
// dusk, Ginkgo Valley at dawn). The circuit fills the screen with the next corner lit, standings run across the top, a pace-notes
// note rides the sheet's edge, and one fixed lacquer sheet holds gear, dials, hand and Lock in (nothing drags or snaps).
// In Resolve the sheet is one fixed height, big enough for every step. All scenery and kit are shared with U (./u/).
import type { HeatDesign, HeatDesignProps } from '../heatDesigns/types'
import { paceNotes } from '../../utils/heat/heatView'
import { cornerHeat, cornersCrossed } from '../../utils/heat/heatTrack'
import { trackOf } from '../../utils/heat/heatLogic'
import { FL, FN, chipOf, eyebrowOf, short, useT } from './u/theme'
import { Btn, CarIcon, Dial, Flame, HeatCardFace, colorOf } from './u/kit'
import { Lobby } from './u/Lobby'
import { usePlan, useResolve } from './u/logic'
import { RaceChip } from './u/Modes'
import { AwayNote, GearGate, ResolveControls, ell } from './u/parts'
import { CardNote, Floating, LIP, MapLayer, Note, PacePill, PopTray, SHEET_TOP, SheetShell, Stage, StandingsRow, TOP_ROW } from './u/sheet'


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
  const D = Math.max(50, Math.min(64, Math.round(w * 0.15)))
  const ch = Math.round(cw * 1.42)
  const POP = Math.round(ch * 0.4), LIFT = Math.round(cw * 0.45)
  const vis = Math.round(ch * 0.96)
  const compact = h < 720
  const ROW = D + 10, STATUS = 22, GAP = compact ? 4 : 6, AIR = compact ? 4 : 8, LOCK = 48, BOT = sb + 8
  // one fixed sheet: the hand, the Speed and Heat dials around the gear, the status line and Lock in
  const sheetH = vis + LIP - POP + GAP + ROW + STATUS + AIR + LOCK + BOT

  const mapTop = st + 8 + TOP_ROW + 6 + (compact ? 12 : 28)
  // the map ends a little above the Next corner card, which covers its foot (`cover`: the camera keeps a driving car clear of it)
  const RES = compact ? 40 : 70
  const PILL = compact ? 60 : 72
  const reserve = RES + POP + LIFT
  const mapH = Math.max(80, h - sheetH - mapTop - reserve)
  const inner = w - pad * 2
  const lockLabel = locked ? 'Locked in · tap to change' : cluttered ? 'Stalled · lock in' : ok ? `Lock in · speed ${speedTxt}` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosenIdx.length}/${gear})`

  return (
    <>
      <MapLayer state={state} me={me} w={w} top={mapTop} h={mapH} nextCorner={notes?.corner.index} cover={Math.max(0, PILL - RES)} />
      <StandingsRow state={state} me={me} pad={pad} st={st} />
      <div style={{ position: 'absolute', left: pad, top: st + 8 + TOP_ROW + 6, display: 'flex', gap: 6 }}>
        <Chip><span style={{ fontFamily: FN, color: t.accentLit }}>R{state.round}</span>Plan</Chip>
        <Chip>{lockedCount}/{others.length + 1} locked</Chip>
        <RaceChip state={state} compact={w < 400} />
      </div>
      <Floating sheetH={sheetH} pad={pad} lift={POP + LIFT}><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{pl.lastTap !== null && p.hand[pl.lastTap]?.startsWith('g') && <CardNote card={p.hand[pl.lastTap]} onClose={pl.clearTap} />}{notes && <PacePill n={notes} speed={mid} compact={compact} />}</div></Floating>
      <SheetShell h={sheetH} pad={pad} pop>
        <PopTray hand={p.hand} cw={cw} pop={POP} vis={vis} inner={inner} pad={pad} selected={chosenIdx} setPick={tap} dimHeat={!cluttered} />
        <div style={{ height: GAP, flex: 'none' }} />
        <div style={{ height: ROW, flex: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Dial value={mid} max={20} size={D} label="SPEED" display={speedTxt} sub={pl.prev.min !== pl.prev.max ? 's' : undefined} range={pl.prev.min !== pl.prev.max ? [pl.prev.min, pl.prev.max] : undefined} />
          <GearGate p={p} gear={gear} setGear={setGear} w={inner - D * 2 - 16} locked={locked} tourney={state.settings.modules.tournament} />
          <Dial value={heatLeft} max={6} size={D} label="HEAT" display={`${heatLeft}`} redTo={1} glow />
        </div>
        <div style={{ height: STATUS, flex: 'none', fontFamily: FL, fontSize: 13, fontWeight: 700, letterSpacing: 0.4, textAlign: 'center', color: t.id === 'usa' ? '#F6CFA0' : '#E6EEF4', display: 'flex', alignItems: 'center', justifyContent: 'center', whiteSpace: 'nowrap', overflow: 'hidden' }}>{status}</div>
        <div style={{ height: AIR, flex: 'none' }} />
        <Btn hook="lock" big tone={locked ? 'slate' : 'sun'} disabled={!ok && !cluttered} onClick={() => pl.toggleLock()} style={{ width: '100%', height: LOCK, minHeight: LOCK, flex: 'none', fontSize: 17 }}>
          {locked ? lockLabel : <><Flame size={19} /> {lockLabel}</>}
        </Btn>
        <div style={{ height: BOT, flex: 'none' }} />
      </SheetShell>
      <span style={{ display: 'none' }}>{shiftHeat}</span>
    </>
  )
}

export function ResolveBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
  const t = useT()
  const rs = useResolve(state, me)
  const { turn, mine, moverId, mover, step } = rs
  const track = trackOf(state)

  const pad = w < 400 ? 10 : 14
  const D = Math.max(50, Math.min(64, Math.round(w * 0.15)))
  // One fixed height for every step and every driver, sized for the fullest content (the react buttons with upgrade buttons under
  // them, the discard hand, four revealed cards plus the stats row), so nothing grows or shrinks between turns; content that
  // is taller than that (an open Salvage list) scrolls inside.
  const CH = h < 720 ? 214 : 230
  const sheetH = SHEET_TOP + CH + sb + 8
  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 2 : 28)
  const mapH = Math.max(80, h - sheetH - mapTop - (h < 720 ? 66 : 88))
  const crossed = turn ? cornersCrossed(track, turn.from, mover.dist) : []
  const speed = (turn?.speed ?? 0) + (mine && step === 'react' ? rs.bonus : 0)

  const crossedLine = (
    <div data-heat="crossed" style={{ flex: 'none', height: 34, overflow: 'hidden', fontSize: 11.5, fontWeight: 700, lineHeight: 1.35, color: '#FFF6E2', padding: '0 4px' }}>
      {crossed.length === 0 ? <span style={{ opacity: 0.85 }}>No corner crossed this move.</span> : crossed.map((c) => {
        const heat = cornerHeat(c.corner, speed, turn?.limitAdj ?? 0)
        return <span key={c.index} style={{ marginRight: 10, whiteSpace: 'nowrap' }}>{short(c.corner.name, 12)} ({c.corner.limit}) <b style={{ color: heat ? '#FF8A6A' : '#8FE0BE' }}>{heat ? `-${heat} Heat` : 'free'}</b></span>
      })}
      {turn && turn.spun >= 0 && <b className="ao-stamp" style={{ color: '#FF8A6A', display: 'inline-block' }}>Spun out!</b>}
    </div>
  )
  // the revealed cards sit in a box already as big as four cards need, so it never grows when a car plays more
  const cwP = Math.max(24, Math.min(46, Math.floor((w - pad * 2 - 20) / 4 - 4)))
  const trayH = Math.round(cwP * 1.42) + 12

  return (
    <>
      <MapLayer state={state} me={me} activeId={moverId} nextCorner={paceNotes(state, moverId)?.corner.index} w={w} top={mapTop} h={mapH} />
      <StandingsRow state={state} me={me} activeId={moverId} pad={pad} st={st} />
      <div style={{ position: 'absolute', left: pad, top: st + 8 + TOP_ROW + 6, display: 'flex', gap: 6 }}>
        <Chip><span style={{ fontFamily: FN, color: t.accentLit }}>R{state.round}</span>Cars move</Chip>
        <Chip>Turn {Math.min(state.order.length, state.turnIdx + 1)}/{state.order.length}</Chip>
        <RaceChip state={state} compact={w < 400} />
      </div>
      <Floating sheetH={sheetH} pad={pad}>
        <Note hook="mover" style={{ height: 62, boxSizing: 'border-box' }}>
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
      <SheetShell h={sheetH} pad={pad}>
        <div key={`${state.turnIdx}${turn?.pid}${step}`} className="ao-fade" style={{ flex: 'none', height: CH, overflowY: 'auto', scrollbarWidth: 'none', display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 2 }}>
          {!mine && (
            <div style={{ flex: 'none', height: trayH, display: 'flex', gap: 4, justifyContent: 'center', alignItems: 'center', background: t.tray, borderRadius: 12, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.6)' }}>
              {turn && mover.played.map((c, i) => <div key={`${moverId}${i}`} className="ao-flip" style={{ ['--i' as string]: i } as React.CSSProperties}><HeatCardFace kind={c} w={cwP} still /></div>)}
            </div>
          )}
          <ResolveControls state={state} rs={rs} w={w} h={h} pad={pad} D={D} />
          {!mine && <AwayNote state={state} />}
          {(!mine || step === 'react') && crossedLine}
        </div>
      </SheetShell>
    </>
  )
}

// labs and the design gallery mount a whole screen; the live game shares one Stage (HeatGameScreen) and uses the bodies
export function Plan(props: HeatDesignProps) {
  return <Stage track={props.state.settings.track}>{(s) => <PlanBody {...props} {...s} />}</Stage>
}
export function Resolve(props: HeatDesignProps) {
  return <Stage track={props.state.settings.track}>{(s) => <ResolveBody {...props} {...s} />}</Stage>
}

const design = { Lobby, Plan, Resolve } satisfies HeatDesign
export default design
