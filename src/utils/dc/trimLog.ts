// For simulations (the "az" search and the sim harness, docs/az.md S3): every engine call copies the whole room, and
// its log (up to 120 entries) is about half of it. Nothing in the engine's rules or the net decides anything by an entry
// from before the current turn, so a search's worlds, and a self-play actor's room, keep only the entries since the turn
// began. `logCount` stays as it is (the dice are made from it). Not for a live room: the screens read further back.
// (Not in az/, since the sim harness imports it and a dev page of the app imports the harness.)
import type { DcState } from '../../types/dc'

/** `st` with its log cut to the current turn (`st` itself when there is nothing to cut). */
export function trimLog(st: DcState): DcState {
  let i = st.log.length - 1
  while (i > 0 && st.log[i].kind !== 'turn') i--
  return i > 0 ? { ...st, log: st.log.slice(i) } : st
}
