// The `game` object a watcher's DC screens are given (decision 637): what DcSituationScreen fakes for the lab, with every
// way out shut. It is the room's state as it is, seen from one seat: `myPlayerId` is that seat, `dcAmHost` is false,
// `updateRoomPaths` writes nothing (the screens also refuse to call it, see `spectator` on DcGameScreen), table talk
// is absent, `leaveGame` is "stop watching", and the Champion hints and grades are switched off for the copy of the room
// the screens read, so nothing computes advice or marks a move for a seat the watcher isn't.
import type { useGame } from '../../hooks/useGame'
import type { DcState } from '../../types/dc'

type GameHook = ReturnType<typeof useGame>

/** The room as a watcher's screens read it: the same table, with hints and grades off (they are for a player's own seat). */
export function watchedState(gs: DcState): DcState {
  const st = { ...gs }
  delete st.champHints
  delete st.champGrades
  return st
}

/**
 * `write` is where a write would go; it is never given anything by the screens. The default is nothing at all. The lab and the
 * tests pass a spy to prove it stays untouched.
 */
export function spectatorGame(gs: DcState, seat: string, onLeave: () => void, write: (paths: Record<string, unknown>) => Promise<void> = async () => {}): GameHook {
  return {
    dcGameState: watchedState(gs), myPlayerId: seat, dcAmHost: false, isSoloMode: false, roomCode: gs.roomCode,
    updateRoomPaths: write,
    leaveGame: async () => { onLeave() }, closeRoom: async () => { onLeave() },
  } as unknown as GameHook
}
