// Saltroad (docs/games/dc-saltroad.md): our own world on the War of Light engine.
import { describe, expect, it } from 'vitest'
import { runGame } from '../../sim/dc/runGame'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { botFor } from './bots/drive'
import type { DcState } from '../../types/dc'
import { activateDcAbility, answerDc, endTurn, answerNext, buildDcPlayer, buildInitialDcState, playCard, setDcBaseOptions, startDc, wolCycle } from '../dcLogic'

import { SR_RULES, camelsOf, caravanOf, isBoon, srBestHitch, srInPlay } from './saltroad'
import { baseId, cardOf, vpGroups } from './core'
import { SR_BOONS, SR_CALAMITIES } from '../../data/dcSaltroadCards'
import { passiveKindOf, passiveSvBase, wolAmMax, wolPassive, wolShareTo } from './wolPassives'
import { wolSweep } from './wol'
import { askingCardOf } from '../../components/dc/view'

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
  it('an empty Road starts the last round: a Line-Up nobody buys from cannot stall the game (P4 round 2)', () => {
    const s = table([])
    s.wlFirst = 'p0'
    s.mainDeck = []
    const after = endTurn(s, 'p0') as DcState
    expect(after.wlFinal).toBe(true)
    expect(after.phase).not.toBe('ended')
    let done = endTurn(after, 'p1') as DcState
    // p1's turn end asks which card to Stash first
    for (let g = 0; g < 6 && done.pending; g++) done = answerNext(done, pr => ({ cards: [], option: pr.options?.[0]?.id })) ?? done
    expect(done.phase).toBe('ended')
  })

  it("Stash's end-of-turn question is drawn as a Waterskin, not Aquaman's Trident", () => {
    const s = endTurn(table(['srWellMason#90', 'srCaravanserai#90']), 'p0') as DcState
    const pr = s.pending?.prompts.p0
    expect(pr?.cardId).toBe('_turn')
    expect(pr?.verb).toBe('KEEP')
    expect(askingCardOf(pr!)).toBe('srWaterskin')
  })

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
      // Funeral Procession: it may be Offered instead; no, so it stays in the discard pile
      expect(s.pending?.prompts.p0?.verb).toBe('OFFER')
      s = answerDc(s, 'p0', { cards: [] }) as DcState
    }
    expect(caravanOf(s, 'p0')).toHaveLength(camels)
    expect(s.players.p0.discard.filter(c => c.startsWith('srWellDigger'))).toHaveLength(2)
    expect(s.pending?.prompts?.p0?.verb).not.toBe('SEND AWAY')
  })

  it('Funeral Procession: a card a full Caravan sends away may be Offered, and sets off "When you Offer"', () => {
    let s = table(['srWellMason#90'])
    const camels = camelsOf(s, 'p0')
    s.players.p0.locations = [...s.players.p0.locations, 'srEmberTender#80', ...Array.from({ length: camels - 1 }, (_, i) => `srWellDigger#${70 + i}`)]
    s = hitch(s, 'srWellMason#90')
    const power = s.turn!.power
    s = answerDc(s, 'p0', { cards: ['srWellDigger#70'] }) as DcState
    const pr = s.pending?.prompts.p0
    expect(pr?.verb).toBe('OFFER')
    expect(pr?.cards).toEqual(['srWellDigger#70'])
    s = answerDc(s, 'p0', { cards: ['srWellDigger#70'] }) as DcState
    expect(s.players.p0.crypt).toContain('srWellDigger#70')
    expect(s.players.p0.discard).not.toContain('srWellDigger#70')
    expect(s.turn!.power).toBe(power + 1)
    expect(caravanOf(s, 'p0')).toHaveLength(camels)
  })

  it('Sefa: every Trail met on your own turn counts for the game; 2 keep the Vow (P4 round 3)', () => {
    let s = table(['srDuneRunner#90', 'srDuneRunner#91', 'srDuneRunner#92'])
    s.players.p0.hero = 'srmSefa'
    s = playCard(s, 'p0', 'srDuneRunner#90') as DcState
    expect(s.players.p0.srTrails ?? 0).toBe(0)
    s = playCard(s, 'p0', 'srDuneRunner#91') as DcState
    expect(s.players.p0.srTrails).toBe(1)
    expect(s.players.p0.srVowKept).toBeFalsy()
    s = playCard(s, 'p0', 'srDuneRunner#92') as DcState
    expect(s.players.p0.srTrails).toBe(2)
    expect(s.players.p0.srVowKept).toBe(true)
  })

  it('the Vizier: every Cache that puts Water on a card counts for the game; 4 keep the Vow, and the Boon Unearths once a turn (P4 round 4)', () => {
    const divers = ['srSandDiver#90', 'srSandDiver#91', 'srSandDiver#92', 'srSandDiver#93', 'srSandDiver#94']
    let s = table(divers)
    s.players.p0.hero = 'srmVizier'
    // an empty Caravan: the Cache has nowhere to go, and doesn't count
    s = playCard(s, 'p0', divers[0]) as DcState
    expect(s.players.p0.srCaches ?? 0).toBe(0)
    s.players.p0.locations.push('srWellDigger#80')
    for (const [i, c] of divers.slice(1).entries()) {
      expect(s.players.p0.srVowKept).toBeFalsy()
      s = playCard(s, 'p0', c) as DcState
      expect(s.players.p0.srCaches).toBe(i + 1)
    }
    expect(s.players.p0.srVowKept).toBe(true)
    expect(s.players.p0.locations).toContain('srbVizier#p0')
    const power = s.turn!.power
    s = activateDcAbility(s, 'p0', 'use:srbVizier#p0') as DcState
    expect(s.turn!.power).toBe(power + 4)
    expect(() => activateDcAbility(s, 'p0', 'use:srbVizier#p0')).not.toThrow()
    expect(activateDcAbility(s, 'p0', 'use:srbVizier#p0')).toBeNull()
  })

  it('a Cache from the bank sets off "When you Cache" (P4 round 4)', () => {
    let s = table(['srSandDiver#90'])
    s.players.p0.locations.push('srCountingHouse#80')
    s = playCard(s, 'p0', 'srSandDiver#90') as DcState
    // Sand-Diver +1, Counting House +1 on the bank Cache
    expect(s.turn!.power).toBe(2)
  })

  it('a Cache made by a "When you Cache" line sets off nothing: Merit\'s Boon can\'t feed itself (P4 round 4)', () => {
    let s = table(['srSandDiver#90'])
    s.players.p0.hero = 'srmMerit'
    s.players.p0.srVowKept = true
    s.players.p0.locations.push('srbMerit#p0', 'srWellDigger#80')
    s = playCard(s, 'p0', 'srSandDiver#90') as DcState
    // Sand-Diver's Cache 1, and Merit's 1 more once (not twice)
    expect(s.players.p0.srCaches).toBe(2)
  })

  it('the trigger lever: a Caravan line with no printed limit goes off trigLimit times a turn', () => {
    const run = () => {
      let s = table(['srWellDigger#90', 'srWellDigger#91', 'srWellDigger#92'])
      s.players.p0.locations.push('srWellMason#80')
      for (const c of ['srWellDigger#90', 'srWellDigger#91', 'srWellDigger#92']) s = hitch(s, c)
      return s.turn!.power
    }
    expect(run()).toBe(1)
    SR_RULES.trigLimit = 2
    try { expect(run()).toBe(2) } finally { SR_RULES.trigLimit = 1 }
  })

  it('the bots hitch a lasting Caravan card early, and never into a full Caravan', () => {
    const s = table(['srWellDigger#90', 'srRation#90'])
    s.turnCount = 2
    expect(srBestHitch(s, 'p0')).toBe('srWellDigger#90')
    s.players.p0.locations = [...s.players.p0.locations, ...Array.from({ length: camelsOf(s, 'p0') }, (_, i) => `srWellDigger#${70 + i}`)]
    expect(srBestHitch(s, 'p0')).toBeNull()
  })

  it('Inscriptions count in the Legend groups', () => {
    const s = table([])
    s.players.p0.srInscribed = 3
    expect(vpGroups(s.players.p0, true).find(g => g.id === 'inscribed')?.vp).toBe(3)
  })
})

// ── The Calamities' passives (phase 3) ──────────────────────────────────────────────────────────────────────────
/** table(), with this Calamity risen on top (face up), the rest under it. */
function risen(id: string, hand: string[] = []): DcState {
  const s = table(hand)
  const sv = `${id}#0`
  s.superVillains = [sv, ...s.superVillains.filter(c => baseId(c) !== id)]
  s.svFaceUp = true
  s.turn!.mem = {}
  return s
}

describe('Saltroad: the Calamities', () => {
  it('every Calamity has a passive, and it is the one on top that works', () => {
    for (const c of SR_CALAMITIES) expect(wolPassive(risen(c.id)), c.id).toBe(passiveKindOf(c.id))
  })

  it('the Sphinx: +1 Water on the first Align line met in your turn, once', () => {
    const play = (s: DcState, inst: string) => playCard(s, 'p0', inst) as DcState
    let s = risen('srcSphinx', ['srTentPegger#1', 'srTentPegger#2', 'srTentPegger#3'])
    s = play(s, 'srTentPegger#1')
    const one = s.turn!.power
    s = play(s, 'srTentPegger#2')
    expect(s.turn!.power - one).toBe(3)
    expect(s.log.filter(e => e.note === 'riddle')).toHaveLength(1)
    const two = s.turn!.power
    s = play(s, 'srTentPegger#3')
    expect(s.turn!.power - two).toBe(2)
    expect(s.log.filter(e => e.note === 'riddle')).toHaveLength(1)
  })

  it('Ghulrath: the end-of-turn sweep goes under it; a paid Cycle does not', () => {
    let s = risen('srcGhulrath')
    const before = s.lineUp.filter(Boolean).length
    wolSweep(s)
    expect(s.wlHoard?.length ?? 0).toBe(Math.min(2, before))
    expect(s.log.filter(e => e.note === 'swallowed').length).toBe(s.wlHoard?.length ?? 0)
    s = risen('srcGhulrath')
    s.turn!.power = 5
    s = wolCycle(s, 'p0') as DcState
    expect(s.wlHoard ?? []).toEqual([])
  })

  it('the Glutton: feeding gives Water and raises its price, and is not an Offer', () => {
    let s = risen('srcGluttonSands', ['srDust#1', 'srDust#2'])
    s = activateDcAbility(s, 'p0', 'pv:feed') as DcState
    if (s.pending?.prompts?.p0) s = answerDc(s, 'p0', { cards: [s.pending.prompts.p0.cards[0]] }) as DcState
    expect(s.wlFed).toBe(1)
    expect(s.turn!.power).toBe(3)
    expect(s.turn!.mem?.offer ?? 0).toBe(0)
  })

  it('the Toll-Djinn: nobody is paid while no foe has less Legend than the maker', () => {
    const s = risen('srcTollDjinn')
    expect(wolShareTo(s, 'p0')).toBeUndefined()
  })

  it('Zahir: costs 2 less for each House aligned (3 or more) this turn', () => {
    const s = risen('srcZahir')
    const printed = cardOf('srcZahir').cost
    expect(passiveSvBase(s)).toBe(printed)
    s.turn!.playedIds = ['srTentPegger', 'srTentPegger', 'srTentPegger']
    expect(passiveSvBase(s)).toBe(printed - 2)
  })

  it('Ul-Qamar: you use the Boon of the player on your left, not your own', () => {
    const s = risen('srcUlQamar')
    // both Boons unlocked (in play)
    s.players.p0.locations.push(`${SR_BOONS[0].id}#p0`)
    s.players.p1.locations.push(`${SR_BOONS[1].id}#p1`)
    const mine = s.players.p0.locations.filter(isBoon), theirs = s.players.p1.locations.filter(isBoon)
    expect(theirs.length).toBeGreaterThan(0)
    expect(mine.length).toBeGreaterThan(0)
    const inPlay = srInPlay(s, 'p0')
    for (const b of theirs) expect(inPlay).toContain(b)
    for (const b of mine) expect(inPlay).not.toContain(b)
  })

  it('the Simoom: 10 health for each seated player', () => {
    expect(wolAmMax(risen('srcSimoom'))).toBe(20)
  })
})
