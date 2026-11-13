import { describe, expect, it } from 'vitest'
import { WINGSPAN_BIRDS, WINGSPAN_GOALS } from '../../data/wingspanCards'
import type { WingspanPartyMember, WingspanPlayer, WingspanState } from '../../types/wingspan'
import { cardGroup, cardHeight } from './cards'
import { GOAL_TESTS, goalPoints, goalPokemon, scoreWingspanPlayer, wingspanWinners } from './wingspanScore'
import { table } from './wingspanTestKit'

const m = (card: string, eggs = 0, xp: string[] = []): WingspanPartyMember => ({ card, eggs, xp })
const player = (party: WingspanPartyMember[], dayCareEggs = 0, bag = 0): WingspanPlayer => ({
  id: 'a', name: 'A', isHost: true, connected: true, seatIndex: 0, dayCareEggs, party,
  bag: WINGSPAN_BIRDS.slice(0, bag).map(b => ({ card: b.id, side: 'food' as const })),
})

describe('Wingspan scoring', () => {
  it('has a test for each of the 18 goals', () => {
    expect(GOAL_TESTS).toHaveLength(WINGSPAN_GOALS.length)
  })

  it('reads the type-group goals from the Pokémon, not the beak', () => {
    const party = WINGSPAN_BIRDS.slice(0, 12).map(b => m(b.id, 1))
    expect(goalPokemon(party, 0)).toEqual(party.map((x, i) => (cardGroup(x.card) === 'A' ? i : -1)).filter(i => i >= 0))
    expect(goalPokemon(party, 0).length + goalPokemon(party, 1).length).toBe(party.length)
  })

  it('reads every size goal from height', () => {
    const party = WINGSPAN_BIRDS.slice(20, 40).map(b => m(b.id, 1))
    expect(goalPokemon(party, 14)).toEqual(party.map((x, i) => (cardHeight(x.card) <= 50 ? i : -1)).filter(i => i >= 0))
    expect(goalPokemon(party, 15)).toEqual(party.map((x, i) => (cardHeight(x.card) >= 66 ? i : -1)).filter(i => i >= 0))
    const asc = [...WINGSPAN_BIRDS].sort((x, y) => cardHeight(x.id) - cardHeight(y.id))
    const rising = [asc[0], asc[50], asc[105]].map(b => m(b.id))
    expect(goalPokemon(rising, 12)).toEqual([0, 1, 2])
    expect(goalPokemon([...rising].reverse(), 12)).toEqual([0])
  })

  it('counts 1 per egg on the Pokémon a goal names', () => {
    // snowyOwl: 6 points, egg limit 2, Rare Candy cost · houseWren: 1 point, limit 3, Honey · kingVulture: 0, limit 1, no food
    const party = [m('snowyOwl', 2), m('houseWren', 1, ['x']), m('kingVulture', 1)]
    expect(goalPoints(party, 2)).toBe(3) // even points: Snowy Owl and King Vulture
    expect(goalPoints(party, 3)).toBe(1) // odd: House Wren
    expect(goalPoints(party, 6)).toBe(1) // Honey in cost
    expect(goalPoints(party, 9)).toBe(2) // Rare Candy or any
    expect(goalPoints(party, 7)).toBe(1) // room left: only the House Wren
    expect(goalPoints(party, 8)).toBe(1) // egg limit exactly 1
    expect(goalPoints(party, 11)).toBe(2) // more points than all to its left: only the first
    expect(goalPoints(party, 13)).toBe(1) // something trained behind it
    expect(goalPoints(party, 16)).toBe(2) // 3 points or fewer
    expect(goalPoints(party, 17)).toBe(2) // 4 or more
  })

  it('adds printed points, every egg, trained cards and the goals', () => {
    const p = player([m('snowyOwl', 2, ['x', 'y']), m('houseWren', 1)], 2)
    const st = { goals: [2, 17], settings: { goals: true } }
    expect(scoreWingspanPlayer(st, p)).toEqual({ printed: 7, eggs: 5, xp: 2, goals: [2, 2], total: 18, bag: 0 })
    expect(scoreWingspanPlayer({ goals: [2, 17], settings: { goals: false } }, p).total).toBe(14)
  })

  it('breaks a tie on points with the most cards left in the Bag, then shares it', () => {
    const st: WingspanState = table(3)
    st.players.a = { ...player([m('snowyOwl')], 0, 2), id: 'a' }
    st.players.b = { ...player([m('snowyOwl')], 0, 3), id: 'b' }
    st.players.c = { ...player([m('houseWren')], 0, 9), id: 'c' }
    expect(wingspanWinners(st).winners).toEqual(['b'])
    st.players.a.bag.push(st.players.a.bag[0])
    expect(wingspanWinners(st).winners).toEqual(['a', 'b'])
    expect(wingspanWinners(st).totals).toEqual({ a: 6, b: 6, c: 1 })
  })
})
