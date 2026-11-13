// A watcher's choice of whose board to look at: by default the seat whose turn it is (following), until they tap
// another seat (browsing); "Follow turn" goes back. Pure, so every game's watch screen can share it.
import { useCallback, useState } from 'react'

export interface FollowState { following: boolean; picked: string | null }

export const FOLLOWING: FollowState = { following: true, picked: null }

/** The seat to show: the turn seat while following (the first seat when nobody has the turn), else the picked one if it's still at the table. */
export function shownSeat(f: FollowState, turn: string | undefined, order: string[]): string {
  if (!f.following && f.picked && order.includes(f.picked)) return f.picked
  return turn && order.includes(turn) ? turn : order[0] ?? ''
}

/** Tapping a seat browses it; tapping the one whose turn it is goes back to following. */
export function pick(_f: FollowState, seat: string, turn: string | undefined): FollowState {
  return seat === turn ? FOLLOWING : { following: false, picked: seat }
}

export function useFollow(turn: string | undefined, order: string[]) {
  const [f, setF] = useState<FollowState>(FOLLOWING)
  const shown = shownSeat(f, turn, order)
  return {
    shown,
    following: f.following || shown === turn,
    onPick: useCallback((seat: string) => setF(cur => pick(cur, seat, turn)), [turn]),
    follow: useCallback(() => setF(FOLLOWING), []),
  }
}
