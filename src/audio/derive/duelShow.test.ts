import { describe, expect, it } from 'vitest'
import { cinemaCue, showCues } from './duelShow'
import type { ShowTimes } from './duelShow'
import duelPack from '../packs/duel'
import { sharedPack } from '../packs/shared'

const base: ShowTimes = { beat: 'any', mine: true, flyAt: 250, landAt: 760, sciAt: 250, showMs: 1400, peek: null, pawnAt: 350, tokenAt: 800, steps: 0, tokenLost: false }

describe('showCues', () => {
  it('plays a plain take as a fly then a landing, in time order', () => {
    const c = showCues(base)
    expect(c.map(x => x.cue)).toEqual(['cardFly', 'cardLand'])
    expect(c.map(x => x.at)).toEqual([250, 760])
  })
  it("adds the rise only for the opponent's card", () => {
    expect(showCues({ ...base, mine: false }).map(x => x.cue)[0]).toBe('cardRise')
    expect(showCues(base).map(x => x.cue)).not.toContain('cardRise')
  })
  it('lands by what the card is', () => {
    const land = (beat: ShowTimes['beat'], resource?: string) => { const c = showCues({ ...base, beat, resource }); return c[c.length - 1].cue }
    expect(land('coin')).toBe('coins')
    expect(land('vp')).toBe('vp')
    expect(land('discard')).toBe('discard')
    expect(land('brown', 'stone')).toBe('stone')
    expect(land('grey', 'glass')).toBe('glass')
    expect(land('brown')).toBe('wood')
  })
  it('walks the pawn one drum a step and drops a token', () => {
    const c = showCues({ ...base, beat: 'war', mine: false, peek: [700, 3000], steps: 3, tokenLost: true, landAt: 1900 })
    expect(c.filter(x => x.cue === 'pawnStep')).toHaveLength(3)
    expect(c.map(x => x.cue)).toContain('warTab')
    expect(c.map(x => x.cue)).toContain('tokenLoss')
    expect(c.map(x => x.at)).toEqual([...c.map(x => x.at)].sort((a, b) => a - b))
  })
  it('makes a Wonder tile and swell before its cinematic', () => {
    const c = showCues({ ...base, beat: 'wonder', showMs: 3000 })
    expect(c.map(x => x.cue)).toEqual(expect.arrayContaining(['wonderTile', 'wonderSwell']))
  })
})

describe('the Duel pack', () => {
  it('has every cue the show and the cinematics can ask for', () => {
    const wanted = new Set<string>()
    const beats: ShowTimes['beat'][] = ['war', 'sci', 'brown', 'grey', 'coin', 'vp', 'any', 'discard', 'wonder']
    for (const beat of beats) for (const mine of [true, false]) {
      for (const c of showCues({ ...base, beat, mine, peek: beat === 'war' ? [700, 3000] : null, steps: 2, tokenLost: true, resource: 'stone' })) wanted.add(c.cue)
    }
    for (const key of ['age1', 'age2', 'age3', 'warW', 'warL', 'sciW', 'sciL', 'civW', 'civL', 'pair', 'token', 'again', 'coins2', 'coins5', 'eighth', 'wonder:pyramids']) wanted.add(cinemaCue(key))
    for (const name of ['select', 'lift', 'yourTurn', 'draftPick']) wanted.add(name)
    const missing = [...wanted].filter(n => !duelPack.cues[n] && !sharedPack.cues[n])
    expect(missing).toEqual([])
  })
})
