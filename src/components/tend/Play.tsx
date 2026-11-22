// Tend's play frame. The live look is the Valley Road (decision 377: ValleyPlay, phase by phase, then ValleyStage); the
// old farm-ledger shell below (a ledger strip, the farm sheet, Finish then the host's Next round) is kept only for the
// lab's `?ledger` comparison. Presentational, so the real screen and the lab (/#/tend-lab) both feed it.
import { useState, type ReactNode } from 'react'
import { TendFrame } from './Lobby'
import { FarmSheet, type FarmNeighbors, type PlayChange } from './FarmSheet'
import { NeighborPhase, type NeighborPhaseProps } from './NeighborCards'
import { TaskPicker } from './TaskCards'
import { TEND, TEND_FONT } from './theme'
import type { TendSheet, TendWork } from '../../types/tend'
import { ValleyStage, type ValleyStart } from './valley/ValleyStage'
import { NeighborsPhase } from './valley/phases/NeighborsPhase'
import { MorningPost } from './valley/phases/MorningPost'
import { FinalResults, SeasonScoring, type TendSeatView } from './valley/phases/Scoring'
import type { FinalScore } from '../../utils/tend/tendRound'
import { seasonSeenKey, seasonToShow } from '../../utils/tend/tendPhases'

/** Valley only: the table, for the Round done sheet, season scoring and the results. */
export interface TendTableView {
  seats: TendSeatView[]
  /** The three objective cards, one per season. */
  objectives: string[]
  /** The game is over (after round 12 and the last gifts). */
  ended: boolean
  /** finalScores, in seat order, once ended. */
  final?: FinalScore[]
  /** The host starts a new game. */
  onPlayAgain?: () => void
  /** What this game is called in sessionStorage (the room code and the deal), so a season's scoring shows once even across a reload. */
  memory?: string
}

/** sessionStorage, wrapped: private mode or blocked storage just forgets (the scoring then shows again after a reload). */
function seenBefore(key: string | null): boolean {
  if (!key) return false
  try { return window.sessionStorage.getItem(key) === '1' } catch { return false }
}
function rememberSeen(key: string | null) {
  if (!key) return
  try { window.sessionStorage.setItem(key, '1') } catch { /* not kept */ }
}

export interface TendPlayProps {
  round: number
  season: 1 | 2 | 3
  sheet: TendSheet
  tray: string[]
  work: TendWork | null
  cards: string
  free: string[]
  onPlay: (change: PlayChange) => void
  /** This player has finished the round. */
  done: boolean
  amHost: boolean
  /** Everyone has finished, so the host may turn the round. */
  allDone: boolean
  doneCount: number
  seatCount: number
  /** The five task cards face up, and the two this player chose (empty until they do). */
  faceUp: string[]
  picks: string[]
  onPick: (ids: string[]) => void
  /** The neighbor phase, while this player still has to finish it (it comes before the tasks). the goods go straight into the tray. */
  nb?: NeighborPhaseProps | null
  /** Giving neighbor cards away from the sheets. */
  neighbors?: FarmNeighbors
  /** Round 13 (the extra neighbor phase after the last round): no tasks. */
  final?: boolean
  onFinish: () => void
  onNext: () => void
  onExit: () => void
  exitLabel: string
  /** The lab's own control, placed in the header. */
  extra?: ReactNode
  /** Which shell plays the round: the Valley Road stage (decision 377, the default) or the old farm ledger (the lab's `?ledger`, to compare). */
  look?: 'ledger' | 'valley'
  /** Valley only: the lab's deep links (a stop, a sheet). */
  valleyStart?: ValleyStart
  /** Valley only: the table (seats, objectives, the end). */
  table?: TendTableView
}

export function TendPlay(p: TendPlayProps) {
  const last = p.round >= 12
  const [confirmLose, setConfirmLose] = useState(false)
  // The neighbor phase and choosing tasks stay full screens; the rest of the round plays on the chosen shell.
  const picking = !p.final && p.picks.length < 2 && !p.done
  if (p.look !== 'ledger') return <ValleyPlay {...p} picking={picking} />
  return (
    <TendFrame>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px 8px', flex: 'none' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 22, lineHeight: 1.05 }}>{p.final ? 'Last neighbors' : <>Round {p.round} <span style={{ color: TEND.paperTextSoft, fontSize: 15 }}>of 12</span></>}</div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: TEND.mint }}>Season {p.season} · Your sheets</div>
        </div>
        {p.extra}
        <button type="button" onClick={p.onExit} style={{ appearance: 'none', minHeight: 44, padding: '0 12px', borderRadius: 10, cursor: 'pointer', background: 'transparent', color: TEND.paperTextSoft, border: `1.5px solid ${TEND.fieldEdge}`, fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 13 }}>{p.exitLabel}</button>
        {p.nb ? null : !p.done ? (
          <button type="button" onClick={() => { if (p.tray.length && !confirmLose) setConfirmLose(true); else { setConfirmLose(false); p.onFinish() } }} style={{ appearance: 'none', minHeight: 44, padding: '0 16px', borderRadius: 10, cursor: 'pointer', background: confirmLose ? TEND.you : TEND.mint, color: confirmLose ? TEND.ink : TEND.field, border: 0, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14 }}>{confirmLose ? `Lose ${p.tray.length} good${p.tray.length === 1 ? '' : 's'}?` : 'Finish round'}</button>
        ) : p.amHost && p.allDone ? (
          <button type="button" data-sfx="none" onClick={p.onNext} style={{ appearance: 'none', minHeight: 44, padding: '0 16px', borderRadius: 10, cursor: 'pointer', background: TEND.you, color: TEND.ink, border: 0, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14 }}>{last || p.final ? 'Score the game' : 'Next round'}</button>
        ) : (
          <span style={{ fontSize: 12, fontWeight: 700, color: TEND.paperTextSoft, maxWidth: 96, textAlign: 'right', lineHeight: 1.2 }}>Done. {p.doneCount}/{p.seatCount} finished</span>
        )}
      </div>
      {p.nb
        ? <NeighborPhase {...p.nb} />
        : picking
          ? <TaskPicker key={p.round} faceUp={p.faceUp} round={p.round} onConfirm={p.onPick} />
          : <FarmSheet sheet={p.sheet} tray={p.tray} work={p.work} cards={p.cards} free={p.free} onPlay={p.onPlay} disabled={p.done} picks={p.picks} neighbors={p.final ? undefined : p.neighbors} />}
    </TendFrame>
  )
}

/**
 * The Valley Road's round, phase by phase: season scoring (once per season, at the start of rounds 6 and 10 and when
 * the game ends), the results, the neighbor phase, the Morning post, then the stage.
 */
function ValleyPlay(p: TendPlayProps & { picking: boolean }) {
  const t = p.table
  const ended = !!t?.ended
  const [seen, setSeen] = useState<number[]>([])
  const [viewSheets, setViewSheets] = useState(false)
  const common = { onExit: p.onExit, exitLabel: p.exitLabel, extra: p.extra }
  const season = t ? seasonToShow(p.round, ended) : 0
  const seenKey = t?.memory && season ? seasonSeenKey(t.memory, p.round, season) : null
  if (t && season && !seen.includes(season) && !seenBefore(seenKey) && (ended || (p.picking && !p.nb))) {
    return <SeasonScoring key={season} season={season} seats={t.seats} objectives={t.objectives} round={Math.min(p.round, 12)} {...common}
      doneLabel={season === 3 ? 'See the results' : `On to round ${p.round}`} onDone={() => { rememberSeen(seenKey); setSeen([...seen, season]) }} />
  }
  if (t && ended && t.final && !viewSheets) {
    return <FinalResults seats={t.seats} scores={t.final} sheet={p.sheet} amHost={p.amHost} onSheets={() => setViewSheets(true)} onPlayAgain={t.onPlayAgain} {...common} />
  }
  if (p.nb) {
    const names: Partial<Record<'left' | 'right', string>> = {}
    if (t) {
      const ids = t.seats.map((s) => s.id), me = t.seats.find((s) => s.you)?.id
      if (me && ids.length > 1) for (const side of ['left', 'right'] as const) { const i = ids.indexOf(me), id = ids[(i + (side === 'left' ? ids.length - 1 : 1)) % ids.length]; const s = t.seats.find((x) => x.id === id); if (s && id !== me) names[side] = s.name }
    }
    return <NeighborsPhase {...p.nb} names={names} {...common} />
  }
  if (p.picking) return <MorningPost key={p.round} faceUp={p.faceUp} round={p.round} sheet={p.sheet} onConfirm={p.onPick} {...common} />
  // keyed on the round so Undo history never carries across a round (round 13 has no choosing phase to remount it)
  return <ValleyStage key={`${p.round}${p.final ? 'f' : ''}`} {...p} start={p.valleyStart} onResults={ended && t?.final ? () => setViewSheets(false) : undefined} />
}
