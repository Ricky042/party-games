// One moment of a Champion hint (advice.ts), kept apart from the net so the screen can name the moment and hide what the
// seat can't know without loading any of it.
import { SUPER_VILLAINS } from '../../../data/dcCards'
import { WL_SUPER_VILLAINS } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { baseId, knownTopOf } from '../core'
import { mix, mulberry32 } from '../bots/rng'
import type { NetSet } from './weights'

/** After a failure this long passes before hints are tried again. */
export const HINT_RETRY_MS = 30_000

/** The Champion net a room's hints and grades come from: War of Light's in a War of Light room, the base set's in a
 *  plain base-set room (no Blackest Night, no Justice League Dark), none elsewhere. As drive.ts' botSetOf, without the
 *  bots. */
export function netSetOf(st: Pick<DcState, 'wol' | 'bn' | 'set'>): NetSet | null {
  if (st.wol) return 'wol'
  return !st.bn && !st.set ? 'base' : null
}

/** Whether a room's hint or grade may be worked out on a net for `set`: only its own set's (hints.worker.ts). */
export const fitsNet = (st: Pick<DcState, 'wol' | 'bn' | 'set'>, set: NetSet | null): boolean => !!set && netSetOf(st) === set

const sorted = (xs: readonly string[]) => [...xs].sort()

/** The face-down Super-Villains as far as anyone can tell. War of Light and the base set leave some of their
 *  Super-Villains out of the game and nobody knows which, so which are in the stack is hidden too: that many are dealt,
 *  by public dice (`deal`), from every one not seen (not face up, not already somebody's, not destroyed). */
function faceDown(st: DcState, from: number, deal: number): string[] {
  const hidden = st.superVillains.slice(from)
  const all = st.wol ? WL_SUPER_VILLAINS : netSetOf(st) === 'base' ? SUPER_VILLAINS : null
  if (!all) return sorted(hidden)
  const seen = new Set([
    ...st.superVillains.slice(0, from), ...st.destroyed, ...(st.wlHoard ?? []), ...(st.wlWeapons ?? []),
    ...(st.turn ? [...st.turn.played, ...st.turn.borrowed.map(b => b.inst)] : []),
    ...st.seatOrder.flatMap(id => {
      const p = st.players[id]
      return [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...p.underHero, ...p.scorePile, ...(p.crypt ?? []), ...(p.wlTrophies ?? [])]
    }),
  ].map(baseId))
  const pool = sorted(all.map(c => c.id).filter(id => !seen.has(id)))
  if (pool.length < hidden.length) return sorted(hidden)
  const rng = mulberry32(deal)
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]] }
  return sorted(pool.slice(0, hidden.length).map(id => `${id}#0`))
}

/** The room with every pile `pid` can't know in a fixed order, so nothing worked out from it can depend on the real one:
 *  its own deck under any top it saw go there, each foe's hand and deck dealt again from the two together, the main
 *  deck, the face-down Super-Villains (which of them are in the game too, picked by `deal`), and the dice. */
export function redactFor(st: DcState, pid: string, deal = mix(st.logCount, 52363)): DcState {
  const players = { ...st.players }
  for (const id of st.seatOrder) {
    const p = players[id]
    if (id === pid) {
      const k = knownTopOf(st, pid).length
      players[id] = { ...p, deck: [...p.deck.slice(0, k), ...sorted(p.deck.slice(k))] }
    } else {
      const pool = sorted([...p.hand, ...p.deck])
      const q = { ...p, hand: pool.slice(0, p.hand.length), deck: pool.slice(p.hand.length) }
      delete q.topKnown
      players[id] = q
    }
  }
  const from = st.svFaceUp ? 1 : 0
  return {
    ...st, seed: mix(st.logCount, 52361), mainDeck: sorted(st.mainDeck), players,
    superVillains: [...st.superVillains.slice(0, from), ...faceDown(st, from, deal)],
  }
}

/** The room as nobody at the table knows more of it: every seat's hand and deck pooled and sorted (any top seen dropped),
 *  the main deck sorted, the face-down Super-Villains dealt by public dice as `redactFor` does, the dice replaced. What
 *  is worked out from it (the win-chance bar, odds.ts) is the same on every phone, whoever's it is. */
export function publicRoom(st: DcState, deal = mix(st.logCount, 52363)): DcState {
  const players = { ...st.players }
  for (const id of st.seatOrder) {
    const p = players[id]
    const pool = sorted([...p.hand, ...p.deck])
    const q = { ...p, hand: pool.slice(0, p.hand.length), deck: pool.slice(p.hand.length) }
    delete q.topKnown
    players[id] = q
  }
  const from = st.svFaceUp ? 1 : 0
  return {
    ...st, seed: mix(st.logCount, 52361), mainDeck: sorted(st.mainDeck), players,
    superVillains: [...st.superVillains.slice(0, from), ...faceDown(st, from, deal)],
  }
}

/** One moment of one seat's game: the same moment (an Undo goes back to one) gets the same advice. Public facts and the
 *  seat's own cards only. */
export function momentKey(st: DcState, pid: string, picked: readonly string[]): string {
  const p = st.players[pid]
  const t = st.turn
  return [
    st.roomCode, pid, st.turnCount ?? 0, st.logCount, st.promptCount, st.pending?.id ?? -1, st.bg?.pending?.id ?? -1,
    t?.power ?? 0, st.lineUp.join(), t?.played.join() ?? '', p?.hand.join() ?? '', p?.discard.join() ?? '', p?.locations.join() ?? '', picked.join(),
  ].join(':')
}
