// Saltroad (docs/games/dc-saltroad.md): our own world on the War of Light engine.
import { describe, expect, it } from 'vitest'
import { runGame } from '../../sim/dc/runGame'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { botFor } from './bots/drive'
import type { DcState } from '../../types/dc'
import { activateDcAbility, answerDc, answerNext, buildDcPlayer, buildInitialDcState, setDcBaseOptions, startDc } from '../dcLogic'
import { vpGroups } from './core'
import { camelsOf, caravanOf } from './saltroad'

describe('Saltroad: whole games', () => {
  it('whole games finish: random and greedy, 2 to 5 players', () => {
    for (const bot of [RANDOM, GREEDY]) for (const players of [2, 3, 4, 5]) for (let g = 0; g < 6; g++) {
      const r = runGame({ set: 'saltroad', players, seed: 41, game: g, bots: [bot], roundTripEvery: 7 })
      expect(r.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
      expect(r.winners.length).toBeGreaterThan(0)
    }
  }, 240_000)

  it('the Hard and Expert bots finish whole games and use the Saltroad moves', () => {
    const notes: Record<string, number> = {}
    let ends = { sv: 0, road: 0 }, beaten = 0
    for (const players of [2, 3, 4]) for (let g = 0; g < 3; g++) {
      const r = runGame({ set: 'saltroad', players, seed: 7, game: g, bots: [botFor('hard', 'saltroad'), botFor('expert', 'saltroad')], roundTripEvery: 0 })
      expect(r.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
      expect(r.winners.length).toBeGreaterThan(0)
      for (const e of r.log) if (e.kind === 'keyword' && e.note) notes[e.note] = (notes[e.note] ?? 0) + 1
      beaten += r.log.filter(e => e.kind === 'defeat').length
      ends = { sv: ends.sv + (r.endReason === 'superVillains' ? 1 : 0), road: ends.road + (r.endReason !== 'superVillains' ? 1 : 0) }
    }
    console.log('saltroad bots', notes, ends, beaten)
    for (const k of ['reserve', 'omen']) expect(notes[k] ?? 0).toBeGreaterThan(0)
    // the Calamities can be beaten (the sim test's random bots rarely make 11 Water and an Omen; these do)
    expect(beaten).toBeGreaterThan(0)
  }, 240_000)
})

// ── The rules, one at a time ────────────────────────────────────────────────────────────────────────────────────
/** A Saltroad game of two, the Master draft answered, p0 to play with an empty Caravan, Water 0, and this hand. */
function table(hand: string[]): DcState {
  const lobby = buildInitialDcState('T', 'p0', 'A')
  lobby.players.p1 = buildDcPlayer('p1', 'B', false, 1)
  lobby.seatOrder.push('p1')
  let s = startDc(setDcBaseOptions(lobby, { saltroad: true }) as DcState, 99) as DcState
  for (let g = 0; g < 12 && s.pending?.cont.card === '_draft'; g++) s = answerNext(s, pr => ({ cards: [], option: pr.options![0].id })) ?? s
  s.turn = { ...s.turn!, pid: 'p0', power: 0 }
  const p = s.players.p0
  p.hand = hand
  p.locations = p.locations.filter(l => !caravanOf(s, 'p0').includes(l))
  return s
}
const hitch = (s: DcState, inst: string) => activateDcAbility(s, 'p0', `sr:hitch:${inst}`) as DcState

describe('Saltroad: the Caravan', () => {
  it('hitching puts a card in the Caravan and plays nothing; Well-Mason fires for another card, not itself', () => {
    let s = table(['srWellMason#90', 'srCaravanserai#90'])
    s = hitch(s, 'srWellMason#90')
    expect(caravanOf(s, 'p0')).toEqual(['srWellMason#90'])
    expect(s.turn!.power).toBe(0)
    s = hitch(s, 'srCaravanserai#90')
    expect(caravanOf(s, 'p0')).toHaveLength(2)
    expect(s.turn!.power).toBe(1)
  })

  it('a full Caravan sends a card away, and asks again while it is still over its camels', () => {
    let s = table(['srWellMason#90'])
    const camels = camelsOf(s, 'p0')
    s.players.p0.locations = [...s.players.p0.locations, ...Array.from({ length: camels + 1 }, (_, i) => `srWellDigger#${70 + i}`)]
    s = hitch(s, 'srWellMason#90')
    for (let i = 0; i < 2; i++) {
      const pr = s.pending?.prompts.p0
      expect(pr?.verb).toBe('SEND AWAY')
      s = answerDc(s, 'p0', { cards: [pr!.cards[0]] }) as DcState
    }
    expect(caravanOf(s, 'p0')).toHaveLength(camels)
    expect(s.pending?.prompts?.p0?.verb).not.toBe('SEND AWAY')
  })

  it('Inscriptions count in the Legend groups', () => {
    const s = table([])
    s.players.p0.srInscribed = 3
    expect(vpGroups(s.players.p0, true).find(g => g.id === 'inscribed')?.vp).toBe(3)
  })
})
