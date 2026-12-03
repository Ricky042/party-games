// The win-chance bar (docs/ml.md "Champion hints"): the room's own Champion net's guess at each seat's share of the game,
// read on the room as nobody knows more of it (moment.ts, publicRoom), so every phone works out the same numbers and
// none of them shows anything hidden. Read from the turn player's view in a few worlds dealt by public dice, rotated to
// seat order and averaged. Worked out on each phone; nothing is written to the room.
import type { DcState } from '../../../types/dc'
import { mix, mulberry32 } from '../bots/rng'
import { decision } from './encode'
import { publicRoom } from './moment'
import type { Net } from './net'
import { publicOf, seatView } from './netBot'

/** Each seat's share of the game (in seat order, summing to 1) as the net guesses it, or null when no turn is on. `pub`
 *  is the room after publicRoom. */
export function winShares(net: Net, pub: DcState, worlds = 4): number[] | null {
  const t = pub.turn
  const n = pub.seatOrder.length
  if (pub.phase !== 'playing' || !t || n < 2) return null
  const at = pub.seatOrder.indexOf(t.pid)
  if (at < 0) return null
  const sum = new Array<number>(n).fill(0)
  for (let w = 0; w < worlds; w++) {
    const players = { ...pub.players }
    pub.seatOrder.forEach((id, i) => {
      const p = players[id]
      const rng = mulberry32(mix(pub.turnCount ?? 0, w, i, 7))
      const pool = [...p.hand, ...p.deck]
      for (let k = pool.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [pool[k], pool[j]] = [pool[j], pool[k]] }
      players[id] = { ...p, hand: pool.slice(0, p.hand.length), deck: pool.slice(p.hand.length) }
    })
    const world: DcState = { ...pub, players }
    const v = seatView(world, t.pid)
    const facts = publicOf(world, t.pid)
    const share = net.value(net.context(decision(v, facts, { kind: 'move' }, [])), n)
    // me first, then clockwise: back to seat order
    for (let k = 0; k < n; k++) sum[(at + k) % n] += share[k]
  }
  const total = sum.reduce((a, b) => a + b, 0)
  return sum.map(x => x / total)
}

/** The shares for a room as it is (publicRoom first). */
export const winSharesOf = (net: Net, st: DcState, worlds = 4): number[] | null => winShares(net, publicRoom(st), worlds)
