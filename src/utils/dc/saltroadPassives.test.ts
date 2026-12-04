// Saltroad's ten Calamities (docs/games/dc-saltroad.md "Calamities"), each risen on top in whole games of 2 to 5 players:
// the games finish clean, and each passive is seen to work at least once. Then each one second, under the Sphinx, so
// its Rising fires when it turns over.
import { describe, expect, it } from 'vitest'
import { runGame } from '../../sim/dc/runGame'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { botFor } from './bots/drive'
import type { DcLogEntry, DcState } from '../../types/dc'
import { SR_CALAMITIES } from '../../data/dcSaltroadCards'
import { baseId, cardOf } from './core'
import { isBoon, srInPlay } from './saltroad'
import { passiveSvBase, wolPassive, wolStolenFrom } from './wolPassives'

const GAMES = 16
const UNDER = 6
const bots = [RANDOM, GREEDY, botFor('hard', 'saltroad')]

/** The dealt room with `id` on top, face up (or second, under the Sphinx), the pile's length kept. */
function put(id: string, second: boolean) {
  return (st: DcState): DcState => {
    const sv = `${id}#0`
    const rest = st.superVillains.filter(c => baseId(c) !== id)
    const n = st.superVillains.length
    st.superVillains = second ? [rest[0], sv, ...rest.slice(1)].slice(0, n) : [sv, ...rest].slice(0, n)
    st.svFaceUp = true
    return st
  }
}

/** What shows that the passive worked, from the log and the states seen while it was risen. */
type Seen = { log: DcLogEntry[]; fed: boolean; damage: boolean; cheaper: boolean; borrowed: boolean }
const SAW: Record<string, (s: Seen) => boolean> = {
  srcSphinx: s => s.log.some(e => e.note === 'riddle'),
  srcGhulrath: s => s.log.some(e => e.note === 'swallowed'),
  srcThirstMother: s => s.log.some(e => e.kind === 'pass' && !!e.card && baseId(e.card) === 'srThirst'),
  srcGluttonSands: s => s.fed,
  srcSethakar: s => s.log.some(e => e.kind === 'buy' && e.from === 'crypt'),
  srcTollDjinn: s => s.log.some(e => e.note === 'share'),
  srcZahir: s => s.cheaper,
  srcHathrax: s => s.log.some(e => e.kind === 'destroy' && e.note === 'tantrum'),
  srcUlQamar: s => s.borrowed,
  srcSimoom: s => s.damage,
}

describe('Saltroad: each Calamity risen, in whole games', () => {
  SR_CALAMITIES.forEach((c, i) => {
    it(`${c.name}: games finish clean, and its passive is seen`, () => {
      const seen: Seen = { log: [], fed: false, damage: false, cheaper: false, borrowed: false }
      const watch = (st: DcState) => {
        if (baseId(st.superVillains[0] ?? '') !== c.id || !wolPassive(st) || !st.turn) return
        if ((st.wlFed ?? 0) > 0) seen.fed = true
        if (Object.values(st.wlDamage ?? {}).some(d => d > 0)) seen.damage = true
        const base = passiveSvBase(st)
        if (base != null && base < cardOf(c.id).cost) seen.cheaper = true
        const pid = st.turn.pid, from = wolStolenFrom(st, pid)
        if (from && srInPlay(st, pid).some(l => isBoon(l) && st.players[from]?.locations.includes(l))) seen.borrowed = true
      }
      const runs = [
        ...Array.from({ length: GAMES }, (_, g) => ({ g, second: false })),
        ...Array.from({ length: UNDER }, (_, g) => ({ g: GAMES + g, second: true })),
      ]
      for (const { g, second } of runs) {
        const r = runGame({ set: 'saltroad', players: 2 + (g % 4), seed: 300 + i, game: g, bots, roundTripEvery: 7,
          prepare: put(c.id, second), onState: watch })
        const tag = `${c.id} game ${g}${second ? ' (second)' : ''}`
        expect(r.issues.map(x => `${x.kind}: ${x.message}`), tag).toEqual([])
        expect(r.winners.length, tag).toBeGreaterThan(0)
        expect(['stall', 'error'], tag).not.toContain(r.endReason)
        seen.log.push(...r.log)
      }
      expect(SAW[c.id](seen), `${c.id}: its passive was never seen`).toBe(true)
      // its Rising fired when it turned over (the second-place games)
      if (c.firstAppearance) expect(seen.log.some(e => e.kind === 'defeat' && !!e.card && baseId(e.card) === 'srcSphinx'), c.id).toBe(true)
    }, 600_000)
  })
})
