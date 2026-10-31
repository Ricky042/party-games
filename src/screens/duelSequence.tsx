// 7 Wonders Duel: a turn's consequences, one at a time (HANDOFF_SEVENWONDERS.md §5.3, §5.4, §9 step 10).
// `sequenceBetween` reads what a move changed (from the state before and after, on each phone, so the opponent's
// turn replays the same way); `Ghost` draws the card that left the front row on its way out. Everything else is a
// class on a part of the table (the building rising, the coins' plate, the pawn, a token, the cards turning over and
// rising into the front row). Each class carries its own place on the timeline in motion-sevenwonders.css, so the
// whole sequence starts together and plays in order: the card at 0, the building at 380 ms, coins at 520, the pawn
// at 760, a token at 900, the flips at 1020, the rise at 1320. A tap skips it (pg-7w-skip).

import type { CSSProperties } from 'react'
import type { DuelState } from '../types/duel'
import { CARDS } from '../data/duelCards'
import { isAccessible } from '../utils/duelLogic'
import { FrontCard } from '../components/duel/Faces'
import { frontRowRects } from '../components/duel/Pieces'
import { useTableGeo } from '../components/duel/Play'
import type { TablePlan } from '../components/duel/Play'

/** The lifted card's height to width (LiftedCard). */
const LIFTED_RATIO = 1.3

/** The whole sequence, start to settled (the rise ends at 1320 + 420 ms). */
export const SEQUENCE_MS = 1800

export interface Sequence {
  /** who moved */
  actor: string
  what: 'construct' | 'discard' | 'wonder'
  /** the slot the card left, and the card */
  slot: number
  cardId: string
  /** the front row's slots before the move, in order (where the card was drawn) */
  openBefore: number[]
  /** the card now standing in a city (built, or built from the discard pile) */
  built?: string
  /** the pawn before, from the viewer's side; and the tokens before, with the ones taken */
  pawnFrom: number
  tokensBefore: { at: number; coins: 2 | 5 }[]
  tokensLost: number[]
  /** slots that turned face up, and slots newly in the front row */
  flipped: number[]
  risen: number[]
  /** whose coins changed */
  coins: { you: boolean; them: boolean }
}

/** What the last move did, from `me`'s side; null when nothing was taken from the structure (or the Age changed). */
export function sequenceBetween(prev: DuelState, next: DuelState, me: string): Sequence | null {
  if (prev.phase !== 'playing' || next.phase === 'draft' || next.age !== prev.age || !next.last || !next.players[me]) return null
  if (JSON.stringify(prev.last) === JSON.stringify(next.last)) return null
  const taken = next.structure.map((_, i) => i).filter(i => slotOf(i, next).taken && !slotOf(i, prev).taken)
  if (taken.length !== 1) return null
  const slot = taken[0]
  const dir = me === next.seatOrder[0] ? 1 : -1
  const actor = next.last.by
  const them = next.seatOrder.find(id => id !== me)!
  const cityGrew = (id: string) => next.players[id].city.find(c => !prev.players[id].city.includes(c))
  return {
    actor, what: next.last.what === 'wonder' ? 'wonder' : next.last.what === 'discard' ? 'discard' : 'construct',
    slot, cardId: prev.structure[slot].cardId,
    openBefore: prev.structure.map((_, i) => i).filter(i => isAccessible(prev, i)),
    built: cityGrew(actor),
    pawnFrom: dir * prev.pawn || 0,
    tokensBefore: prev.militaryTokens.map(t => ({ ...t, at: dir * t.at })),
    tokensLost: prev.militaryTokens.filter(t => !next.militaryTokens.some(u => u.at === t.at)).map(t => dir * t.at),
    flipped: next.structure.map((_, i) => i).filter(i => next.structure[i].faceUp && !prev.structure[i].faceUp),
    risen: next.structure.map((_, i) => i).filter(i => isAccessible(next, i) && !isAccessible(prev, i)),
    coins: { you: next.players[me].coins !== prev.players[me].coins, them: next.players[them].coins !== prev.players[them].coins },
  }
}
const slotOf = (i: number, st: DuelState) => st.structure[i]

/**
 * The card that left the front row, drawn where it was and sent where it went: into the mover's skyline (built),
 * thrown off the edge (discarded), or folded under the mover's status plate (under a Wonder). Drawn over the whole
 * table (FrontRowTable's `full`) with the table's own geometry (useTableGeo), so it starts exactly where the card was.
 */
export function Ghost({ seq, me }: { seq: Sequence; me: string }) {
  const P = useTableGeo()
  const W = P.W
  const card = CARDS[seq.cardId]
  const R = frontRowRects(seq.openBefore.length, P.row.w, P.row.h)
  const k = seq.openBefore.indexOf(seq.slot)
  const r = R.rects[k]
  if (!card || !r) return null
  const x = P.row.x + r.x, y = P.row.y + r.y
  const cx = x + r.w / 2, cy = y + r.h / 2
  const mine = seq.actor === me
  const dest = seq.what === 'wonder'
    ? (mine ? P.yourStatus : P.theirStatus)
    : mine ? (P.short ? P.yourStatus : P.yourSkyline) : (P.short ? P.theirStatus : P.theirSkyline)
  const to = seq.what === 'discard'
    ? { x: W - cx + r.w, y: 40 }
    : { x: dest.x + dest.w / 2 - cx, y: dest.y + dest.h / 2 - cy }
  const cls = seq.what === 'discard' ? 'pg-7w-discard' : seq.what === 'wonder' ? 'pg-7w-tuck' : 'pg-7w-fly'
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 20 }}>
      <div style={{ position: 'absolute', left: x, top: y, width: r.w, height: r.h }}>
        <FrontCard card={card} width={r.w} className={cls} style={{ ['--7w-to-x' as string]: `${to.x}px`, ['--7w-to-y' as string]: `${to.y}px` } as CSSProperties} />
      </div>
    </div>
  )
}

/** Where a card lifted from the tree starts: its mini's box, as offsets and a scale from the lifted card's place (LiftView). */
export function liftFromBox(P: TablePlan, box: { cx: number; cy: number; w: number }, liftTop = 64, liftW = 196): CSSProperties {
  const liftCx = P.W / 2, liftCy = liftTop + (liftW * LIFTED_RATIO) / 2
  return { ['--7w-from-x' as string]: `${Math.round(box.cx - liftCx)}px`, ['--7w-from-y' as string]: `${Math.round(box.cy - liftCy)}px`, ['--7w-from-s' as string]: (box.w / liftW).toFixed(3) } as CSSProperties
}

/** Where a lifted card starts: its front-row rect, as offsets and a scale from the lifted card's place (LiftView). */
export function liftFrom(P: TablePlan, openSlots: number[], slot: number, liftTop = 64, liftW = 196): CSSProperties {
  const W = P.W
  const R = frontRowRects(openSlots.length, P.row.w, P.row.h)
  const r = R.rects[openSlots.indexOf(slot)]
  if (!r) return {}
  const cx = P.row.x + r.x + r.w / 2, cy = P.row.y + r.y + r.h / 2
  const liftCx = W / 2, liftCy = liftTop + (liftW * LIFTED_RATIO) / 2
  return { ['--7w-from-x' as string]: `${Math.round(cx - liftCx)}px`, ['--7w-from-y' as string]: `${Math.round(cy - liftCy)}px`, ['--7w-from-s' as string]: (r.w / liftW).toFixed(3) } as CSSProperties
}
