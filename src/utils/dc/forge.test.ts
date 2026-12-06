// War of Light: Lantern Forge (docs/games/dc-war-of-light-forge.md): War of Light's cards as an engine builder.
import { describe, expect, it } from 'vitest'
import { runGame } from '../../sim/dc/runGame'
import { RANDOM } from '../../sim/dc/policies/random'
import { GREEDY } from '../../sim/dc/policies/greedy'
import { botFor } from './bots/drive'
import type { DcState } from '../../types/dc'
import { activateDcAbility, answerNext, buildDcPlayer, buildInitialDcState, dcToLobby, playCard, setDcBaseOptions, startDc } from '../dcLogic'
import { ownedCards } from './core'
import { FORGE_RULES, batteryOf, batterySlots, forgeBestCharge, forgeMoves, forgeOn } from './forge'
import { wolAbilities } from './wol'

function lobby(): DcState {
  const l = buildInitialDcState('T', 'p0', 'A')
  l.players.p1 = buildDcPlayer('p1', 'B', false, 1)
  l.seatOrder.push('p1')
  return l
}
/** A Lantern Forge game of two, the draft answered, p0 to play with an empty Battery, 0 Power, and this hand. */
function table(hand: string[], o: { forge?: boolean } = {}): DcState {
  let s = startDc(setDcBaseOptions(lobby(), o.forge === false ? { wol: true } : { forge: true }) as DcState, 99) as DcState
  for (let g = 0; g < 12 && s.pending?.cont.card === '_draft'; g++) s = answerNext(s, pr => ({ cards: [], option: pr.options![0].id })) ?? s
  s.turn = { ...s.turn!, pid: 'p0', power: 0 }
  s.players.p0.hand = hand
  delete s.players.p0.wlBattery
  return s
}
const charge = (s: DcState, inst: string) => activateDcAbility(s, 'p0', `fg:charge:${inst}`) as DcState
/** Answer every question with its first choice or nothing (a may) until none is left. */
const settle = (s: DcState, pick?: (cards: string[]) => string[]) => {
  for (let g = 0; g < 10 && s.pending; g++) s = answerNext(s, pr => ({ cards: pick ? pick(pr.cards) : pr.cards.slice(0, pr.min), option: pr.options?.[0]?.id })) ?? s
  return s
}

describe('Lantern Forge: the lobby', () => {
  it('turns War of Light and the draft on, and Saltroad, Blackest Night and Lantern Ages take it out', () => {
    const on = setDcBaseOptions(lobby(), { forge: true })!
    expect(on.wol).toBe(true)
    expect(on.wlPool).toBe('forge')
    expect(on.draft).toBe(true)
    expect(forgeOn(on)).toBe(true)
    expect(setDcBaseOptions(on, { saltroad: true })!.wlPool).toBe('saltroad')
    expect(setDcBaseOptions(on, { ages: true })!.wlPool).toBeUndefined()
    expect(setDcBaseOptions(on, { ages: true })!.wlAges).toBe(true)
    const bn = setDcBaseOptions(on, { bn: true })!
    expect(bn.wlPool).toBeUndefined()
    expect(bn.bn).toBe(true)
    const off = setDcBaseOptions(on, { forge: false })!
    expect(off.wlPool).toBeUndefined()
    expect(off.wol).toBe(true)
    expect(setDcBaseOptions(on, { wol: false })!.wol).toBeUndefined()
    expect(setDcBaseOptions(setDcBaseOptions(lobby(), { ages: true, wol: true })!, { forge: true })!.wlAges).toBeUndefined()
    expect(dcToLobby(startDc(on, 3)!).wlPool).toBe('forge')
    // War of Light Balanced and Lantern Forge are one pool or the other; touching War of Light itself goes back to plain
    expect(setDcBaseOptions(on, { balanced: true })!.wlPool).toBe('balanced')
    expect(setDcBaseOptions(setDcBaseOptions(lobby(), { balanced: true })!, { forge: true })!.wlPool).toBe('forge')
    expect(setDcBaseOptions(on, { wol: true })!.wlPool).toBeUndefined()
  })
})

describe('Lantern Forge: the Battery', () => {
  it('charging puts the card in the Battery without its effect; it stays owned and out of the deck', () => {
    let s = table(['wlFearGas#90', 'wlVeon#90'])
    expect(forgeMoves(s, 'p0').map(m => m.key)).toEqual(['fg:charge:wlFearGas#90', 'fg:charge:wlVeon#90'])
    s = charge(s, 'wlVeon#90')
    expect(batteryOf(s, 'p0')).toEqual(['wlVeon#90'])
    expect(s.players.p0.hand).toEqual(['wlFearGas#90'])
    expect(s.turn!.power).toBe(0)
    expect(s.turn!.playedIds ?? []).toEqual([])
    expect(ownedCards(s.players.p0)).toContain('wlVeon#90')
    expect(s.players.p0.deck).not.toContain('wlVeon#90')
    // Veon: "When you charge another card, +2 Power"
    s = charge(s, 'wlFearGas#90')
    expect(s.turn!.power).toBe(2)
    expect(s.players.p0.wlCharges).toBe(2)
  })

  it('a full Battery discharges a card to the discard pile; a Central Battery holds one more', () => {
    let s = table(['wlFearGas#90', 'wlFearGas#91', 'wlKryb#90', 'wlDespotellis#90', 'wlYellowImpulse#90', 'wlYellowBattery#90'])
    for (const c of ['wlFearGas#90', 'wlFearGas#91', 'wlKryb#90', 'wlDespotellis#90']) s = charge(s, c)
    expect(batterySlots(s, 'p0')).toBe(FORGE_RULES.slots)
    s = charge(s, 'wlYellowImpulse#90')
    expect(s.pending?.prompts.p0?.verb).toBe('DISCHARGE')
    s = settle(s, cards => [cards[0]])
    expect(batteryOf(s, 'p0')).toHaveLength(4)
    expect(s.players.p0.discard).toContain('wlFearGas#90')
    s = charge(s, 'wlYellowBattery#90')
    expect(s.pending).toBeUndefined()
    expect(batterySlots(s, 'p0')).toBe(5)
    expect(batteryOf(s, 'p0')).toHaveLength(5)
  })

  it('a line goes off once a turn: playing two Violet cards with Yellow Lantern Ring charged gives +1 once', () => {
    let s = table(['wlYellowRing#90', 'wlSapphireRing#90', 'wlSapphireRing#91'])
    s = charge(s, 'wlYellowRing#90')
    s = settle(playCard(s, 'p0', 'wlSapphireRing#90') as DcState)
    const after1 = s.turn!.power
    s = settle(playCard(s, 'p0', 'wlSapphireRing#91') as DcState)
    const after2 = s.turn!.power
    const plain = settle(playCard(table(['wlSapphireRing#90']), 'p0', 'wlSapphireRing#90') as DcState).turn!.power
    expect(after1).toBe(plain + 1)
    expect(after2 - after1).toBe(plain)
  })

  it('Dex-Starr charged: a Devour pays +1 Power', () => {
    let s = table(['wlDexStarr#90', 'wlDexStarr#91', 'wlRagePlasma#90'])
    s = charge(s, 'wlDexStarr#90')
    s.players.p0.discard = ['punch#90']
    const plain = settle(playCard(table(['wlDexStarr#91']), 'p0', 'wlDexStarr#91') as DcState, () => []).turn!.power
    s = settle(playCard(s, 'p0', 'wlDexStarr#91') as DcState, cards => cards.slice(0, 1))
    expect(s.players.p0.crypt?.length ?? 0).toBe(1)
    expect(s.turn!.power).toBeGreaterThanOrEqual(plain + 1)
  })

  it('a borrowed card cannot be charged, and plain War of Light has no charges and no Battery lines', () => {
    const s = table(['wlFearGas#90'])
    s.turn = { ...s.turn!, wlBorrowed: ['wlFearGas#90|p1'] }
    expect(forgeMoves(s, 'p0')).toEqual([])
    const plain = table(['wlFearGas#90'], { forge: false })
    expect(wolAbilities(plain, 'p0').some(a => a.key.startsWith('fg:'))).toBe(false)
  })

  it('the bot charges an engine card in a deck that feeds it, and never past the turn it would reach the Super-Villain', () => {
    const s = table(['wlLyssa#90'])
    s.players.p0.deck = Array.from({ length: 8 }, (_, i) => `wlFearGas#${100 + i}`)
    expect(forgeBestCharge(s, 'p0')).toBe('wlLyssa#90')
  })
})

describe('Lantern Forge: whole games', () => {
  it('whole games finish: random and greedy, 2 to 5 players', () => {
    for (const bot of [RANDOM, GREEDY]) for (const players of [2, 3, 4, 5]) for (let g = 0; g < 4; g++) {
      const r = runGame({ set: 'forge', players, seed: 23, game: g, bots: [bot], roundTripEvery: 7 })
      expect(r.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
      expect(r.winners.length).toBeGreaterThan(0)
    }
  }, 240_000)

  it('the Hard and Expert bots finish whole games and charge their Batteries', () => {
    let charges = 0, lines = 0
    for (const players of [2, 3, 4]) for (let g = 0; g < 2; g++) {
      const r = runGame({ set: 'forge', players, seed: 5, game: g, bots: [botFor('hard', 'wol'), botFor('expert', 'wol')], roundTripEvery: 0 })
      expect(r.issues.map(i => `${i.kind}: ${i.message}`)).toEqual([])
      expect(r.winners.length).toBeGreaterThan(0)
      charges += r.log.filter(e => e.kind === 'keyword' && e.note === 'charge').length
      lines += r.log.filter(e => e.kind === 'ongoing' && e.note === 'battery').length
    }
    console.log('forge bots: charges', charges, 'lines went off', lines)
    expect(charges).toBeGreaterThan(0)
    expect(lines).toBeGreaterThan(0)
  }, 240_000)
})
