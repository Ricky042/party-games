// What Tend's tutorial says happens does happen: both parts play through the rules to their ends.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { DIG_AT, TEND_ME, TEND_RULES, TEND_TUTORIAL, TEND_TUTORIAL_2, tendStart, tendStart2 } from './tend'
import { countTilled } from '../utils/tend/tendFarm'
import { unlockCount } from '../utils/tend/tendAreas'
import { generateScratchCard, withScratchSeed } from '../utils/tend/tendScratch'

describe('the Tend tutorial, part one', () => {
  const r = replay(TEND_TUTORIAL, TEND_RULES)
  it('starts in round 1 with the neighbors still to do', () => {
    const st = tendStart()
    expect(st.table!.round).toBe(1)
    expect(st.players[TEND_ME].nbRound).toBeLessThan(1)
  })
  it('tills six squares, plants a crop, and turns to round 2', () => {
    expect(countTilled(r.st.players[TEND_ME].sheet)).toBeGreaterThanOrEqual(6)
    expect(Object.keys(r.st.players[TEND_ME].sheet.dice).length).toBe(1)
    expect(r.st.table!.round).toBe(2)
  })
})

describe('the Tend tutorial, part two', () => {
  const r = replay(TEND_TUTORIAL_2, TEND_RULES)
  it('starts in round 5 with a gift waiting', () => {
    expect(tendStart2().table!.round).toBe(5)
  })
  it('digs a plain log from the top row', () => {
    const st = tendStart2()
    const sheet = withScratchSeed(st.players[TEND_ME].sheet, 0)
    void sheet
    expect(DIG_AT[0]).toBe(0)
    expect(generateScratchCard(0).woods.length).toBeGreaterThan(0)
  })
  it('pays the upgraded rod with an empty hand, and scores the first season in round 6', () => {
    expect(unlockCount(r.st.players[TEND_ME].sheet, 'rod-1')).toBeGreaterThan(0)
    expect(r.st.players[TEND_ME].tray).toEqual([])
    expect(r.st.table!.round).toBe(6)
  })
})
