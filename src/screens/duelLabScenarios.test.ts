import { describe, it, expect } from 'vitest'
import { MILITARY_TOKENS } from '../utils/duelLogic'
import { DUEL_SITUATIONS, DUEL_LAB_ME, duelSituation, DUEL_MOTION } from './duelLabScenarios'

describe("7 Wonders Duel's motion lab", { timeout: 120_000 }, () => {
  it('each move builds, and its steps are legal', () => {
    for (const e of DUEL_MOTION) {
      let st = e.build()
      for (const s of e.steps) {
        const next = s.run(st)
        expect(next, e.id).not.toBeNull()
        st = next!
      }
    }
  })
})

describe("7 Wonders Duel's set situations", () => {
  it('every situation still reaches its moment through the engine', () => {
    for (const s of DUEL_SITUATIONS) expect(() => s.build(), s.id).not.toThrow()
  })
  it('each is the moment it says', () => {
    expect(duelSituation('lobby').phase).toBe('lobby')
    const draft = duelSituation('draft')
    expect([draft.phase, draft.draft?.picker]).toEqual(['draft', DUEL_LAB_ME])
    const age1 = duelSituation('ageI')
    expect([age1.age, age1.turn, age1.structure.some(s => s.taken)]).toEqual([1, DUEL_LAB_ME, false])
    expect(duelSituation('ageII').age).toBe(2)
    expect(duelSituation('ageIII').age).toBe(3)
    expect(duelSituation('progress').pending).toMatchObject({ kind: 'progress', for: DUEL_LAB_ME })
    expect(duelSituation('starter').pending).toMatchObject({ kind: 'chooseStarter', for: DUEL_LAB_ME })
    expect(duelSituation('conquestMine').turn).toBe(DUEL_LAB_ME)
    expect(duelSituation('scienceMine').turn).toBe(DUEL_LAB_ME)
    expect(duelSituation('endCivilian').winner?.by).toBe('civilian')
    expect(duelSituation('endMilitary').winner?.by).toBe('military')
    expect(duelSituation('endScience').winner?.by).toBe('science')
  })
  it('the note-round situations are what they say', () => {
    const one = duelSituation('oneCard')
    expect(one.structure.filter(s => s.faceUp && !s.taken && s.coveredBy.every(c => one.structure[c].taken)).length).toBe(1)
    expect(duelSituation('sciBoth').turn).toBe(DUEL_LAB_ME)
    expect(duelSituation('theirProgress').pending).toMatchObject({ kind: 'progress', for: 'priya' })
  })
  it('the take-show moves exist, one per colour', () => {
    for (const id of ['mTakeBrown', 'mTakeGrey', 'mTakeYellow', 'mTakeBlue', 'mTakeGreen', 'mTakeOther']) expect(DUEL_MOTION.some(e => e.id === id), id).toBe(true)
  })
  it('the round-2 situations: blue cards to lift, trade in both cities, a take that turns two cards over', () => {
    const blue = duelSituation('blueHand')
    expect(blue.turn).toBe(DUEL_LAB_ME)
    expect(blue.players[DUEL_LAB_ME].city.length).toBeGreaterThan(0)
    expect(duelSituation('tradeBoth').turn).toBe(DUEL_LAB_ME)
    expect(DUEL_MOTION.some(e => e.id === 'mRevealTwo')).toBe(true)
  })
  it('the war road has real tokens: a table the pawn has not passed has all four, a passed one lost only those', () => {
    for (const s of DUEL_SITUATIONS) {
      const st = s.build()
      if (st.phase === 'lobby') continue
      for (const t of MILITARY_TOKENS) {
        const passed = t.at > 0 ? st.pawn >= t.at : st.pawn <= t.at
        // a token the pawn has reached is gone; one it has not reached must still be on the road (the lab once showed all taken)
        expect(st.militaryTokens.some(x => x.at === t.at), s.id + ' token ' + t.at).toBe(!passed)
      }
    }
    const war = duelSituation('war')
    expect(war.militaryTokens.length).toBeGreaterThan(0)
    expect(war.militaryTokens.length).toBeLessThan(4)
  })
  it('builds the same state every time', () => {
    expect(JSON.stringify(duelSituation('ageII'))).toBe(JSON.stringify(duelSituation('ageII')))
  })
})
