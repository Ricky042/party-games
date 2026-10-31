import { describe, it, expect } from 'vitest'
import { LOTR_MOTION, LOTR_SITUATIONS, lotrSituation } from './lotrLabScenarios'

// Each situation is a seeded game played to its moment; slower than a unit test.
describe("Duel for Middle-earth's set situations", { timeout: 60_000 }, () => {
  it('every situation still reaches its moment through the engine', () => {
    for (const s of LOTR_SITUATIONS) expect(() => s.build(), s.id).not.toThrow()
  })
  it('each is the moment it says', () => {
    expect(lotrSituation('lobby').phase).toBe('lobby')
    expect(lotrSituation('chapter2').chapter).toBe(2)
    expect(lotrSituation('chapter3').chapter).toBe(3)
    expect(lotrSituation('priyaTurn').turn).toBe('priya')
    for (const [id, kind] of [['choiceUnits', 'units'], ['choiceMove', 'move'], ['choiceRemove', 'removeUnit'], ['choiceAlliance', 'tokens'],
      ['choiceHavens', 'raceTokens'], ['choiceIsengard', 'discardGrey'], ['choiceDiscard', 'fromDiscard'], ['choiceEnts', 'entsAction']]) {
      expect(lotrSituation(id).steps[0]?.kind, id).toBe(kind)
    }
    expect(lotrSituation('endRaces').winner?.by).toBe('races')
    expect(lotrSituation('endMost').winner?.by).toBe('regions')
  })
  it("each of the motion lab's moves builds, and its steps are legal", () => {
    for (const e of LOTR_MOTION) {
      let st = e.build()
      for (const s of e.steps) {
        const next = s.run(st)
        expect(next, e.id).not.toBeNull()
        st = next!
      }
    }
  })
  it('builds the same state every time', () => {
    expect(JSON.stringify(lotrSituation('chapter2'))).toBe(JSON.stringify(lotrSituation('chapter2')))
  })
})
