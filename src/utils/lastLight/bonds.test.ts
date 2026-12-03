import { describe, expect, it } from 'vitest'
import type { LlBond, LlPlayer, LlState } from '../../types/lastLight'
import { bondN, playsLeft, readBond } from './bonds'
import { buildInitialLlState, buildLlPlayer } from './llLogic'
import { emptyTally } from './ops'

function pl(id: string, t: Partial<LlPlayer['tally']>, o: Partial<LlPlayer> = {}): LlPlayer {
  return { ...buildLlPlayer(id, id, false, 0), tally: { ...emptyTally(), ...t }, ...o }
}
const team = (k: LlBond['k'], n: LlBond['n'], o: Partial<LlBond> = {}): LlBond => ({ k, n, who: 'team', ...o })

describe('Last Light Bonds', () => {
  it('TEAM adds everyone up; ONE takes the best single player', () => {
    const ps = [pl('a', { power: 5 }), pl('b', { power: 4 })]
    expect(readBond(team('will', [5, 8, 11, 14]), ps)).toMatchObject({ value: 9, need: 8, met: true, by: { a: 5, b: 4 } })
    expect(readBond({ k: 'champion', n: [6, 6, 7, 7], who: 'one' }, ps)).toMatchObject({ value: 5, need: 6, met: false })
  })
  it('the number scales with the players', () => {
    const b = team('will', [5, 8, 11, 14])
    expect([1, 2, 3, 4].map(n => bondN(b, n))).toEqual([5, 8, 11, 14])
  })
  it('LIGHT counts a colour; SPECTRUM counts colours across the team, not twice', () => {
    const ps = [pl('a', { colours: { yellow: 2, red: 1 } }), pl('b', { colours: { yellow: 1, blue: 1 } })]
    expect(readBond({ k: 'light', n: [1, 3, 3, 3], who: 'team', colour: 'yellow' }, ps).value).toBe(3)
    expect(readBond(team('spectrum', [2, 3, 4, 5]), ps)).toMatchObject({ value: 3, met: true })
  })
  it("MILL counts players who met Mill 4; Relic's WILL is 2 less a colour", () => {
    const ps = [pl('a', { mill: 4 }), pl('b', { mill: 3 })]
    expect(readBond(team('mill', [1, 1, 2, 2], { at: 4 }), ps).value).toBe(1)
    const qs = [pl('a', { power: 10, colours: { red: 1, blue: 1, white: 1 } })]
    expect(readBond(team('will', [12, 18, 24, 30], { lessPerColour: 2 }), qs)).toMatchObject({ need: 6, met: true })
  })
  it('RAID adds up across rounds', () => {
    const b = team('raid', [11, 22, 33, 44])
    expect(readBond(b, [pl('a', { raid: 4 })], 6)).toMatchObject({ value: 10, met: false })
    expect(readBond(b, [pl('a', { raid: 5 })], 6)).toMatchObject({ value: 11, met: true })
  })
  it("Krona's Shared Clock counts every player's plays", () => {
    const st: LlState = { ...buildInitialLlState('ABCD', 'a', 'A'), fight: { foe: 'wlSvKrona', round: 1, clock: 6, broken: [], raid: 0, riders: [], overcharged: false } }
    st.players = { a: pl('a', { played: 4 }), b: pl('b', { played: 5 }) }
    st.seatOrder = ['a', 'b']
    expect(playsLeft(st)).toBe(1)
    st.players.b.tally.played = 6
    expect(playsLeft(st)).toBe(0)
    expect(playsLeft({ ...st, fight: { ...st.fight!, foe: 'wlArkillo' } })).toBe(Infinity)
  })
})
