import { describe, expect, it } from 'vitest'
import type { WingspanState } from '../../types/wingspan'
import { normalizeWingspan, wingspanPatch } from './wingspanLogic'
import { wingspanWinners } from './wingspanScore'
import { applyPaths, brokenInvariant, firebaseStored, randomMove, seededRng, table } from './wingspanTestKit'

/** JSON with its keys sorted, to compare two states quickly. */
const stable = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x))

/** What the games got up to, across all of them: log kinds and the kinds of question asked. */
const seen = new Set<string>()

/** Play random legal moves to the end, checking everything after each one, and the round trip through Firebase. */
function playOut(players: number, seed: number, goals: boolean) {
  let st: WingspanState = table(players, seed, goals)
  let stored = firebaseStored(JSON.parse(JSON.stringify(st)))
  const rng = seededRng(seed * 7919)
  const turnsTaken: Record<string, number> = {}
  let moves = 0
  for (; moves < 6000 && st.phase === 'playing'; moves++) {
    const before = st
    const next = randomMove(st, rng)
    if (!next) throw new Error(`seed ${seed}: no legal move (turn ${JSON.stringify(st.turn)})`)
    const broken = brokenInvariant(next)
    if (broken) throw new Error(`seed ${seed}, move ${moves}: ${broken}`)
    if (before.turn && (!next.turn || next.turn.player !== before.turn.player)) turnsTaken[before.turn.player] = (turnsTaken[before.turn.player] ?? 0) + 1
    // the patch, applied the way Firebase applies it, reads back as the same state; normalising twice changes nothing
    stored = applyPaths(stored, wingspanPatch(before, next))
    const read = normalizeWingspan(stored)
    if (stable(read) !== stable(next)) expect(read).toEqual(next)
    if (moves % 5 === 0 && JSON.stringify(normalizeWingspan(firebaseStored(read))) !== JSON.stringify(read)) throw new Error(`seed ${seed}, move ${moves}: normalising twice changed the state`)
    for (const e of next.log.slice(-4)) seen.add(e.k)
    if (next.turn?.pending) seen.add(`ask:${next.turn.pending.t}`)
    st = next
  }
  return { st, moves, turnsTaken }
}

describe('Wingspan: whole games of random legal moves', () => {
  for (const players of [2, 3, 4, 5]) {
    it(`plays ${players}-player games to the end with every rule kept`, () => {
      for (let seed = 1; seed <= 5; seed++) {
        const { st, turnsTaken } = playOut(players, seed + players * 100, seed % 2 === 0)
        expect(st.phase, `seed ${seed}`).toBe('ended')
        expect(st.finalRound).toBeTruthy()
        // everyone has had the same number of turns
        expect(new Set(st.seatOrder.map(id => turnsTaken[id] ?? 0)).size, `seed ${seed}`).toBe(1)
        if (st.finalRound!.why === 'party') expect(st.players[st.finalRound!.by].party.length).toBe(6)
        const { winners, totals } = wingspanWinners(st)
        expect(winners.length).toBeGreaterThan(0)
        expect(Object.keys(totals)).toHaveLength(players)
      }
    }, 60_000)
  }

  it('got through every kind of move and question along the way', () => {
    for (const k of ['play', 'draw', 'drawFood', 'eggs', 'power', 'tuck', 'layEgg', 'discard', 'final', 'end', 'reshuffle', 'ask:option', 'ask:pay', 'ask:atom', 'ask:allDeck', 'ask:copyOwn', 'ask:copyRight']) {
      expect(seen.has(k), k).toBe(true)
    }
  })
})
