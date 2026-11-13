import { describe, expect, it } from 'vitest'
import type { WingspanState } from '../../types/wingspan'
import { DECK_KEYS } from '../../types/wingspan'
import { ALL_CARD_IDS, cardHeight, foodsOf } from './cards'
import {
  activatePower, buildInitialWingspanState, chooseCopiedGreen, chooseStartingPokemon, currentPowerAt, discardMatchingFood,
  drawCards, endTurn, greensFor, layEggs, legalAnswers, normalizeWingspan, passAction, playPokemon, resolveChoice,
  setWingspanGoals, skipPower, skipTurn, startWingspan, wingspanPatch, wingspanToLobby,
} from './wingspanLogic'
import { applyPaths, everyCard, firebaseStored, seededRng, table } from './wingspanTestKit'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** Take cards out of wherever they are (so the table still holds each card once). */
function pull(st: WingspanState, ids: string[]) {
  for (const k of DECK_KEYS) st.decks[k] = st.decks[k].filter(c => !ids.includes(c))
  st.faceUp = st.faceUp.map(c => (ids.includes(c) ? '' : c))
  st.discard = st.discard.filter(c => !ids.includes(c))
  for (const p of Object.values(st.players)) {
    p.bag = p.bag.filter(c => !ids.includes(c.card))
    p.party = p.party.filter(m => !ids.includes(m.card)).map(m => ({ ...m, xp: m.xp.filter(c => !ids.includes(c)) }))
  }
}

/** Arrange a table: `a` to move with this Party and Bag; the named cards are taken from wherever they were. */
function arrange(st: WingspanState, setup: {
  party?: { card: string; eggs?: number; xp?: string[] }[]
  birds?: string[]; food?: string[]; dayCare?: number
  tops?: (string | null)[]; faceUp?: string[]; discard?: string[]
  others?: Record<string, { party?: string[]; food?: string[] }>
}): WingspanState {
  const next = clone(st)
  const named = [
    ...(setup.party ?? []).flatMap(m => [m.card, ...(m.xp ?? [])]), ...(setup.birds ?? []), ...(setup.food ?? []),
    ...(setup.tops ?? []).filter((c): c is string => !!c), ...(setup.faceUp ?? []).filter(Boolean), ...(setup.discard ?? []),
    ...Object.values(setup.others ?? {}).flatMap(o => [...(o.party ?? []), ...(o.food ?? [])]),
  ]
  pull(next, named)
  const a = next.players.a
  // what a held before goes back to the discard, so every card is still somewhere
  next.discard.push(...a.bag.map(c => c.card), ...a.party.flatMap(m => [m.card, ...m.xp]))
  a.bag = [...(setup.birds ?? []).map(card => ({ card, side: 'bird' as const })), ...(setup.food ?? []).map(card => ({ card, side: 'food' as const }))]
  a.party = (setup.party ?? []).map(m => ({ card: m.card, eggs: m.eggs ?? 0, xp: m.xp ?? [] }))
  if (setup.dayCare != null) a.dayCareEggs = setup.dayCare
  for (const [id, o] of Object.entries(setup.others ?? {})) {
    const p = next.players[id]
    if (o.party) { next.discard.push(...p.party.map(m => m.card)); p.party = o.party.map(card => ({ card, eggs: 0, xp: [] })) }
    if (o.food) p.bag.push(...o.food.map(card => ({ card, side: 'food' as const })))
  }
  setup.tops?.forEach((c, i) => { if (c) next.decks[DECK_KEYS[i]].unshift(c) })
  if (setup.faceUp) {
    setup.faceUp.forEach((c, i) => { if (next.faceUp[i]) next.discard.push(next.faceUp[i]); next.faceUp[i] = c })
  }
  if (setup.discard) next.discard = [...next.discard.filter(c => !setup.discard!.includes(c)), ...setup.discard]
  return next
}

const ok = <T,>(v: T | null): T => { expect(v).not.toBeNull(); return v as T }
const foodCard = (food: string, not: string[] = []) => ALL_CARD_IDS.find(id => foodsOf(id).length === 1 && foodsOf(id)[0] === food && !not.includes(id))!
const foodCards = (food: string, n: number, not: string[] = []) => {
  const out: string[] = []
  for (let i = 0; i < n; i++) out.push(foodCard(food, [...not, ...out]))
  return out
}

/** a's turn, straight to the powers step with the marker on the first Pokémon. */
function toPowers(st: WingspanState, marker = 0): WingspanState {
  const next = clone(st)
  next.turn = { player: 'a', step: 'powers', action: 'eggs', marker, queue: [] }
  return next
}

describe('Wingspan: setting up', () => {
  it('deals 6 each (2 Pokémon, 4 items), an egg in Day Care, four even decks and four face-up Pokémon', () => {
    for (const n of [2, 3, 4, 5]) {
      const st = table(n, n)
      expect(st.phase).toBe('playing')
      for (const id of st.seatOrder) {
        const p = st.players[id]
        expect(p.bag.filter(c => c.side === 'bird')).toHaveLength(2)
        expect(p.bag.filter(c => c.side === 'food')).toHaveLength(4)
        expect(p.dayCareEggs).toBe(1)
      }
      const sizes = DECK_KEYS.map(k => st.decks[k].length)
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
      expect(st.faceUp.every(Boolean)).toBe(true)
      expect(everyCard(st)).toHaveLength(106)
      expect(st.turn).toEqual({ player: st.seatOrder[0], step: 'action', marker: 0, queue: [] })
      expect(st.goals).toEqual([])
    }
  })

  it('seats two to five', () => {
    const lobby = buildInitialWingspanState('ABCDEF', 'a', 'Ana')
    expect(startWingspan(lobby)).toBeNull()
  })

  it('advanced: two goals, and everyone picks their two Pokémon before anyone acts', () => {
    const st = table(3, 5, true)
    expect(st.goals).toHaveLength(2)
    expect(new Set(st.goals).size).toBe(2)
    expect(st.players.a.starting).toHaveLength(6)
    expect(layEggs(st, 'a', [-1])).toBeNull()
    const dealt = st.players.a.starting!
    expect(chooseStartingPokemon(st, 'a', [dealt[0], dealt[0]])).toBeNull()
    let next = ok(chooseStartingPokemon(st, 'a', [dealt[1], dealt[4]]))
    expect(next.players.a.bag.filter(c => c.side === 'bird').map(c => c.card)).toEqual([dealt[1], dealt[4]])
    expect(next.players.a.starting).toBeUndefined()
    expect(layEggs(next, 'a', [-1])).toBeNull()
    for (const id of ['b', 'c']) next = ok(chooseStartingPokemon(next, id, next.players[id].starting!.slice(0, 2)))
    expect(layEggs(next, 'a', [-1])).not.toBeNull()
  })

  it('advanced: the host picks the starting Pokémon for a player who is away, and for no one else', () => {
    const st = table(3, 5, true)
    expect(skipTurn(st)).toBeNull() // everyone is here and still choosing
    st.players.b.connected = false
    const dealt = st.players.b.starting!
    const next = ok(skipTurn(st))
    expect(next.players.b.starting).toBeUndefined()
    expect(next.players.b.bag.filter(c => c.side === 'bird').map(c => c.card)).toEqual([dealt[0], dealt[1]])
    expect(next.players.a.starting).toHaveLength(6) // a is here, so a still picks for themselves
  })

  it('an empty deck is rebuilt from the discard pile when the turn ends, so its Tall Grass gap fills', () => {
    const st = table(2, 7)
    st.decks.d2 = []
    st.faceUp[2] = ''
    st.discard = [...st.decks.d0.splice(0, 6)]
    const next = ok(skipTurn(st)) // the host passing over a: the same end-of-turn refill
    expect(next.faceUp[2]).not.toBe('')
    expect(everyCard(next).length).toBe(everyCard(st).length)
  })

  it('switches the advanced game in the lobby, and goes back to it keeping the players', () => {
    const lobby = buildInitialWingspanState('ABCDEF', 'a', 'Ana')
    expect(ok(setWingspanGoals(lobby, true)).settings.goals).toBe(true)
    const back = wingspanToLobby(table(3))
    expect(back.phase).toBe('lobby')
    expect(back.seatOrder).toEqual(['a', 'b', 'c'])
    expect(back.players.a.bag).toEqual([])
    expect(back.turn).toBeUndefined()
  })
})

describe('Wingspan: the Nest action', () => {
  it('catches a Pokémon, paying items and an egg, and steps to its Move', () => {
    const rodents = foodCards('rodent', 3, ['snowyOwl'])
    const st = arrange(table(2), { birds: ['snowyOwl'], food: rodents, dayCare: 1 })
    expect(playPokemon(st, 'a', 0, { food: [1, 2], eggs: [-1] })).toBeNull()
    expect(playPokemon(st, 'b', 0, { food: [1, 2, 3], eggs: [-1] })).toBeNull()
    const next = ok(playPokemon(st, 'a', 0, { food: [1, 2, 3], eggs: [-1] }))
    const a = next.players.a
    expect(a.party).toEqual([{ card: 'snowyOwl', eggs: 0, xp: [] }])
    expect(a.bag).toEqual([])
    expect(a.dayCareEggs).toBe(0)
    expect([...next.discard.slice(-3)].sort()).toEqual([...rodents].sort())
    expect(next.turn).toMatchObject({ step: 'powers', action: 'play', marker: 0 })
    expect(everyCard(next)).toHaveLength(106)
    // no second action
    expect(layEggs(next, 'a', [-1])).toBeNull()
  })

  it('draws two cards: a face-up Pokémon leaves a gap the deck beside it fills at the end of the turn', () => {
    const st = table(2, 9)
    const bird = st.faceUp[2]
    const top1 = st.decks.d1[0]
    let next = ok(drawCards(st, 'a', { kind: 'faceUp', slot: 2 }))
    expect(next.faceUp[2]).toBe('')
    expect(next.turn).toMatchObject({ step: 'action', action: 'draw', drawsLeft: 1 })
    expect(layEggs(next, 'a', [-1])).toBeNull()
    next = ok(drawCards(next, 'a', { kind: 'deck', deck: 1 }))
    expect(next.players.a.bag.slice(-2)).toEqual([{ card: bird, side: 'bird' }, { card: top1, side: 'food' }])
    expect(next.turn!.step).toBe('powers')
    const refill = next.decks.d2[0]
    next = ok(endTurn(next, 'a'))
    expect(next.faceUp[2]).toBe(refill)
    expect(next.turn).toEqual({ player: 'b', step: 'action', marker: 0, queue: [] })
  })

  it('may clear 3 or more identical face-up items while drawing', () => {
    const fish = foodCards('fish', 3)
    const st = arrange(table(2), { tops: [fish[0], fish[1], fish[2], foodCard('rodent', fish)] })
    const next = ok(discardMatchingFood(st, 'a'))
    expect(next.discard.slice(-3)).toEqual(fish)
    expect(next.turn).toMatchObject({ action: 'draw', drawsLeft: 2 })
    expect(discardMatchingFood(arrange(table(2), { tops: [fish[0], fish[1], foodCard('seed'), foodCard('rodent')] }), 'a')).toBeNull()
  })

  it('lays up to 3 eggs, each on a different card with room', () => {
    const st = arrange(table(2), { party: [{ card: 'houseWren', eggs: 3 }, { card: 'barnOwl', eggs: 1 }, { card: 'bluethroat' }], dayCare: 3 })
    expect(layEggs(st, 'a', [-1])).toBeNull() // Day Care is full
    expect(layEggs(st, 'a', [0])).toBeNull() // so is the House Wren
    expect(layEggs(st, 'a', [2, 2])).toBeNull()
    expect(layEggs(st, 'a', [])).toBeNull()
    const next = ok(layEggs(st, 'a', [1, 2]))
    expect(next.players.a.party.map(m => m.eggs)).toEqual([3, 2, 1])
    expect(next.turn).toMatchObject({ step: 'powers', marker: 0 })
  })

  it('passes only when no action is possible', () => {
    expect(passAction(table(2), 'a')).toBeNull()
  })

  it('a sixth Pokémon starts the final round; the game ends when everyone has had as many turns', () => {
    const five = ['houseWren', 'bluethroat', 'barnSwallow', 'commonSwift', 'crestedLark'].map(card => ({ card }))
    let st = arrange(table(3), { party: five, birds: ['kingVulture'], dayCare: 1 })
    st.turn = { player: 'b', step: 'action', marker: 0, queue: [] }
    st.seatOrder = ['c', 'b', 'a'] // a sits last
    st = ok(skipTurn(st)) // b's turn passes: a's turn
    st = ok(playPokemon(st, 'a', 0, { food: [], eggs: [-1] }))
    expect(st.finalRound).toEqual({ by: 'a', why: 'party' })
    st = ok(endTurn(st, 'a'))
    expect(st.phase).toBe('ended')
    expect(st.turn).toBeUndefined()
  })

  it('the final round goes on round the table when the first player triggers it', () => {
    const five = ['houseWren', 'bluethroat', 'barnSwallow', 'commonSwift', 'crestedLark'].map(card => ({ card }))
    let st = arrange(table(3), { party: five, birds: ['kingVulture'], dayCare: 1 })
    st = ok(playPokemon(st, 'a', 0, { food: [], eggs: [-1] }))
    st = ok(endTurn(st, 'a'))
    expect(st.phase).toBe('playing')
    st = ok(skipTurn(st))
    expect(st.phase).toBe('playing')
    st = ok(skipTurn(st))
    expect(st.phase).toBe('ended')
  })
})

describe('Wingspan: empty decks', () => {
  it('rebuilds an empty deck from the bottom half of the discard pile, at once', () => {
    const st = table(2, 4)
    const rest = st.decks.d0.splice(1) // d0 keeps one card; the discard holds 4
    st.discard = rest.slice(0, 4)
    st.decks.d3.push(...rest.slice(4))
    const bottom = st.discard.slice(0, 2)
    const next = ok(drawCards(st, 'a', { kind: 'deck', deck: 0 }))
    expect([...next.decks.d0].sort()).toEqual([...bottom].sort())
    expect(next.discard).toHaveLength(2)
    expect(everyCard(next)).toHaveLength(106)
  })

  it('with no discard, takes the bottom half of the largest deck', () => {
    const st = table(2, 4)
    st.discard = []
    const rest = st.decks.d0.splice(1)
    st.decks.d3.push(...rest)
    const size = st.decks.d3.length
    const bottom = st.decks.d3.slice(size - Math.floor(size / 2))
    const next = ok(drawCards(st, 'a', { kind: 'deck', deck: 0 }))
    expect([...next.decks.d0].sort()).toEqual([...bottom].sort())
    expect(next.finalRound).toBeUndefined()
  })

  it('with no discard and no deck over 2 cards, triggers the end', () => {
    const st = table(2, 4)
    const spare = DECK_KEYS.flatMap(k => st.decks[k].splice(k === 'd0' ? 1 : 2))
    st.players.b.bag.push(...spare.map(card => ({ card, side: 'food' as const })))
    st.discard = []
    const next = ok(drawCards(st, 'a', { kind: 'deck', deck: 0 }))
    expect(next.decks.d0).toEqual([])
    expect(next.finalRound).toEqual({ by: 'a', why: 'decks' })
  })
})

describe('Wingspan: Moves', () => {
  it('steps left to right past Abilities, each Move optional, then ends the turn', () => {
    const st = arrange(table(2), { party: [{ card: 'osprey' }, { card: 'blackKite' }, { card: 'houseWren' }, { card: 'bluethroat' }] })
    let next = ok(layEggs(st, 'a', [-1]))
    expect(currentPowerAt(next)).toBe(2)
    next = ok(activatePower(next, 'a'))
    expect(next.turn!.pending).toMatchObject({ t: 'atom', at: 2, card: 'houseWren' })
    expect(endTurn(next, 'a')).toBeNull()
    expect(skipPower(next, 'a')).toBeNull()
    next = ok(resolveChoice(next, 'a', { kind: 'egg', target: 2 }))
    expect(next.players.a.party[2].eggs).toBe(1)
    expect(currentPowerAt(next)).toBe(3)
    next = ok(skipPower(next, 'a'))
    expect(currentPowerAt(next)).toBe(-1)
    expect(ok(endTurn(next, 'a')).turn!.player).toBe('b')
  })

  it('"or": choose one option, then do it', () => {
    const honey = foodCard('invertebrate')
    let st = toPowers(arrange(table(2), { party: [{ card: 'americanRedstart' }], tops: [honey] }))
    st = ok(activatePower(st, 'a'))
    expect(st.turn!.pending).toMatchObject({ t: 'option' })
    expect(legalAnswers(st, 'a')).toContainEqual({ kind: 'option', index: 0 })
    expect(legalAnswers(st, 'b')).toEqual([])
    st = ok(resolveChoice(st, 'a', { kind: 'option', index: 0 }))
    expect(legalAnswers(st, 'a')).toContainEqual({ kind: 'deck', deck: 0 })
    st = ok(resolveChoice(st, 'a', { kind: 'deck', deck: 0 }))
    expect(st.players.a.bag.slice(-1)[0]).toEqual({ card: honey, side: 'food' })
    expect(st.turn!.pending).toBeUndefined()
  })

  it('an arrow: pay first; skipping the cost drops the benefit; no way to pay skips the Move', () => {
    const fish = foodCard('fish')
    const base = arrange(table(2), { party: [{ card: 'baldEagle' }, { card: 'houseWren' }], food: [fish] })
    let st = ok(activatePower(toPowers(base), 'a'))
    expect(st.turn!.pending).toMatchObject({ t: 'pay' })
    st = ok(resolveChoice(st, 'a', { kind: 'bag', index: 0 }))
    expect(st.discard.slice(-1)[0]).toBe(fish)
    expect(st.turn!.pending).toMatchObject({ t: 'atom' })
    st = ok(resolveChoice(st, 'a', { kind: 'egg', target: 1 }))
    expect(st.players.a.party[1].eggs).toBe(1)

    const skipped = ok(resolveChoice(ok(activatePower(toPowers(base), 'a')), 'a', { kind: 'skip' }))
    expect(skipped.turn!.pending).toBeUndefined()
    expect(skipped.turn!.queue).toEqual([])
    expect(skipped.players.a.bag).toHaveLength(1)

    const broke = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'baldEagle' }] })), 'a'))
    expect(broke.turn!.pending).toBeUndefined()
    expect(broke.turn!.queue).toEqual([])
  })

  it('a Battle trains a short enough Pokémon and discards a taller one (height, not wingspan)', () => {
    const short = ALL_CARD_IDS.find(id => cardHeight(id) < 75 && id !== 'eurasianKestrel')!
    const tall = ALL_CARD_IDS.find(id => cardHeight(id) >= 75 && id !== 'eurasianKestrel')!
    let st = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'eurasianKestrel' }], tops: [short, tall] })), 'a'))
    st = ok(resolveChoice(st, 'a', { kind: 'deck', deck: 0 }))
    expect(st.players.a.party[0].xp).toEqual([short])
    st = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'eurasianKestrel' }], tops: [short, tall] })), 'a'))
    st = ok(resolveChoice(st, 'a', { kind: 'deck', deck: 1 }))
    expect(st.players.a.party[0].xp).toEqual([])
    expect(st.discard.slice(-1)[0]).toBe(tall)
  })

  it('"all players" lay an egg: you first, then each player answers for themselves', () => {
    let st = toPowers(arrange(table(3), { party: [{ card: 'rockPigeon' }], others: { b: { party: ['houseWren'] } } }))
    st.players.a.dayCareEggs = 0
    st.players.c.dayCareEggs = 3 // c has nowhere to lay: passed over
    st = ok(activatePower(st, 'a'))
    st = ok(resolveChoice(st, 'a', { kind: 'egg', target: 0 }))
    expect(st.turn!.pending).toMatchObject({ who: 'a' })
    st = ok(resolveChoice(st, 'a', { kind: 'egg', target: -1 }))
    expect(st.turn!.pending).toMatchObject({ who: 'b' })
    expect(resolveChoice(st, 'a', { kind: 'egg', target: -1 })).toBeNull()
    st = ok(resolveChoice(st, 'b', { kind: 'egg', target: 0 }))
    expect(st.players.b.party[0].eggs).toBe(1)
    expect(st.turn!.pending).toBeUndefined()
    expect(st.players.a.party[0].eggs + st.players.a.dayCareEggs).toBe(2)
  })

  it('"all players" draw from the deck you choose, in turn, you first; the blind one takes Pokémon', () => {
    let st = ok(activatePower(toPowers(arrange(table(3), { party: [{ card: 'rubyThroatedHummingbird' }] })), 'a'))
    const tops = st.decks.d2.slice(0, 3)
    st = ok(resolveChoice(st, 'a', { kind: 'deck', deck: 2 }))
    expect(['a', 'b', 'c'].map(id => st.players[id].bag.slice(-1)[0])).toEqual(tops.map(card => ({ card, side: 'food' })))
    let blind = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'indianPeafowl' }] })), 'a'))
    blind = ok(resolveChoice(blind, 'a', { kind: 'deck', deck: 1 }))
    expect(blind.players.b.bag.slice(-1)[0]!.side).toBe('bird')
  })

  it('draws filtered Pokémon: the shortest, with ties for the player to choose', () => {
    // the shortest height two Pokémon share, with two taller ones beside them
    const byHeight = [...ALL_CARD_IDS].filter(id => id !== 'beeHummingbird').sort((x, y) => cardHeight(x) - cardHeight(y))
    const h = byHeight.map(cardHeight).find((x, i, all) => all.indexOf(x) !== i)!
    const tied = byHeight.filter(id => cardHeight(id) === h).slice(0, 2)
    const taller = byHeight.filter(id => cardHeight(id) > h).slice(-2)
    let st = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'beeHummingbird' }], faceUp: [tied[0], taller[0], tied[1], taller[1]] })), 'a'))
    const answers = legalAnswers(st, 'a').filter(x => x.kind === 'faceUp')
    expect(answers).toEqual([{ kind: 'faceUp', slot: 0 }, { kind: 'faceUp', slot: 2 }])
    st = ok(resolveChoice(st, 'a', answers[0]))
    expect(st.players.a.bag.slice(-1)[0]!.side).toBe('bird')
  })

  it('copies: one of your own Moves, any Move on your right, the rightmost on your left (never a copy)', () => {
    let st = ok(activatePower(toPowers(arrange(table(3), { party: [{ card: 'commonMyna' }, { card: 'houseSparrow' }, { card: 'eurasianMagpie' }] })), 'a'))
    expect(legalAnswers(st, 'a').filter(x => x.kind === 'party')).toEqual([{ kind: 'party', index: 1 }])
    st = ok(resolveChoice(st, 'a', { kind: 'party', index: 1 }))
    expect(st.turn!.pending).toMatchObject({ t: 'atom', at: 0, card: 'houseSparrow' })

    // right of a (first seat) is the last seat, c; left is b
    st = ok(activatePower(toPowers(arrange(table(3), { party: [{ card: 'europeanGoldfinch' }], others: { c: { party: ['houseWren', 'blueJay'] } } })), 'a'))
    expect(legalAnswers(st, 'a').filter(x => x.kind === 'party')).toEqual([{ kind: 'party', index: 0 }])

    st = ok(activatePower(toPowers(arrange(table(3), { party: [{ card: 'blueJay' }], others: { b: { party: ['houseWren', 'osprey'] } } })), 'a'))
    expect(st.turn!.pending).toMatchObject({ card: 'houseWren', at: 0 })
    st = ok(activatePower(toPowers(arrange(table(3), { party: [{ card: 'blueJay' }], others: { b: { party: ['houseWren', 'andeanCockOfTheRock'] } } })), 'a'))
    expect(st.turn!.pending).toBeUndefined()
  })

  it('Abilities: a food in powers is any, ignore 1 in costs, and copying one from another Party once a turn', () => {
    const seed = foodCard('seed')
    let st = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'atlanticPuffin' }, { card: 'emperorPenguin' }], tops: [seed] }), 1), 'a'))
    expect(legalAnswers(st, 'a')).toContainEqual({ kind: 'deck', deck: 0 })

    const rodents = foodCards('rodent', 2, ['snowyOwl'])
    st = arrange(table(2), { party: [{ card: 'superbLyrebird' }], birds: ['snowyOwl'], food: rodents, dayCare: 1, others: { b: { party: ['blackKite'] } } })
    expect(playPokemon(st, 'a', 0, { food: [1, 2], eggs: [-1] })).toBeNull()
    expect(chooseCopiedGreen(st, 'a', 'a', 0)).toBeNull()
    st = ok(chooseCopiedGreen(st, 'a', 'b', 0))
    expect(greensFor(st, 'a').ignore).toEqual(['rodent'])
    expect(chooseCopiedGreen(st, 'a', 'b', 0)).toBeNull()
    st = ok(playPokemon(st, 'a', 0, { food: [1, 2], eggs: [-1] }))
    // only on your own turn
    expect(greensFor(st, 'b')).toEqual({ ignore: [], useAsAny: [], powersAny: [] })
  })

  it('lays on this Pokémon or another, and takes from the discard pile', () => {
    let st = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'commonCuckoo' }, { card: 'houseWren' }] })), 'a'))
    expect(legalAnswers(st, 'a')).toEqual([{ kind: 'egg', target: 1 }, { kind: 'skip' }])
    st = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'houseWren' }, { card: 'greaterRhea' }] }), 1), 'a'))
    expect(legalAnswers(st, 'a')).toEqual([{ kind: 'egg', target: 1 }, { kind: 'skip' }])

    const honey = foodCard('invertebrate')
    st = ok(activatePower(toPowers(arrange(table(2), { party: [{ card: 'tropicalRoyalFlycatcher' }], discard: [honey] })), 'a'))
    st = ok(resolveChoice(st, 'a', { kind: 'discard', index: st.discard.length - 1 }))
    expect(st.players.a.bag.slice(-1)[0]).toEqual({ card: honey, side: 'food' })
  })
})

describe('Wingspan: saving to Firebase', () => {
  it('sends only what changed, never a player\'s connection, and reads back the same', () => {
    const st = table(3, 2)
    const next = ok(drawCards(st, 'a', { kind: 'faceUp', slot: 0 }))
    const patch = wingspanPatch(st, next)
    expect(Object.keys(patch).sort()).toEqual(['faceUp', 'log', 'players/a/bag', 'turn'])
    const stored = applyPaths(firebaseStored(st), patch)
    expect(normalizeWingspan(stored)).toEqual(next)
  })

  it('puts back every empty list Firebase drops', () => {
    const lobby = buildInitialWingspanState('ABCDEF', 'a', 'Ana')
    expect(normalizeWingspan(firebaseStored(lobby))).toEqual(lobby)
    const st = table(2, 3)
    st.decks.d1 = []
    st.discard = []
    st.faceUp[1] = ''
    expect(normalizeWingspan(firebaseStored(st))).toEqual(st)
    expect(normalizeWingspan(undefined).players).toEqual({})
  })

  it('shuffles mid-game the same way on every phone (the seed is in the state)', () => {
    const st = table(2, 4)
    const rest = st.decks.d0.splice(1)
    st.discard = rest.slice(0, 6)
    st.decks.d3.push(...rest.slice(6))
    const one = ok(drawCards(st, 'a', { kind: 'deck', deck: 0 }))
    const two = ok(drawCards(clone(st), 'a', { kind: 'deck', deck: 0 }))
    expect(one.decks.d0).toEqual(two.decks.d0)
    expect(one.seed).not.toBe(st.seed)
  })

  it('starts the same game from the same random numbers', () => {
    const lobby = buildInitialWingspanState('ABCDEF', 'a', 'Ana')
    lobby.players.b = { ...lobby.players.a, id: 'b', name: 'B', isHost: false, seatIndex: 1 }
    lobby.seatOrder.push('b')
    expect(startWingspan(lobby, seededRng(3))).toEqual(startWingspan(lobby, seededRng(3)))
  })
})
