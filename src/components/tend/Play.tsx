// Tend's play frame: the round and season on a ledger strip, the farm sheet, and the round's end (Finish, then the
// host's Next round). Presentational, so the real screen and the lab (/#/tend-lab) both feed it.
import { useState, type ReactNode } from 'react'
import { TendFrame } from './Lobby'
import { FarmSheet, type FarmNeighbors, type PlayChange } from './FarmSheet'
import { NeighborPhase, type NeighborPhaseProps } from './NeighborCards'
import { TaskPicker } from './TaskCards'
import { TEND, TEND_FONT } from './theme'
import type { TendSheet, TendWork } from '../../types/tend'
import { ValleyStage, type ValleyStart } from './valley/ValleyStage'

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
  /** Which shell plays the round: the farm ledger (the live game) or the Valley Road stage (decision 377, being built). */
  look?: 'ledger' | 'valley'
  /** Valley only: the lab's deep links (a stop, a sheet). */
  valleyStart?: ValleyStart
}

export function TendPlay(p: TendPlayProps) {
  const last = p.round >= 12
  const [confirmLose, setConfirmLose] = useState(false)
  // The neighbor phase and choosing tasks stay full screens; the rest of the round plays on the chosen shell.
  const picking = !p.final && p.picks.length < 2 && !p.done
  if (p.look === 'valley' && !p.nb && !picking) return <ValleyStage {...p} start={p.valleyStart} />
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
          <button type="button" onClick={p.onNext} style={{ appearance: 'none', minHeight: 44, padding: '0 16px', borderRadius: 10, cursor: 'pointer', background: TEND.you, color: TEND.ink, border: 0, fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14 }}>{last || p.final ? 'Score the game' : 'Next round'}</button>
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
