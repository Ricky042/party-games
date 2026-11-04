import { describe, it, expect } from 'vitest'
import { COMMIT_CHANGES } from './changesLabData'
import { LOTR_LAB_ENTRIES } from './lotrLabScenarios'
import { DUEL_LAB_ENTRIES } from './duelLabScenarios'
import { JLD_SCENARIOS } from './dcJldLabScenarios'
import { RW_SCENARIOS } from './dcReworkLabScenarios'
import { SCENARIOS as DC_SCENARIOS } from './dcLabScenarios'
import { HARMONIES_LAB_ENTRIES } from './harmoniesLabScenarios'

const ENTRIES = { lotr: LOTR_LAB_ENTRIES, duel: DUEL_LAB_ENTRIES, jld: JLD_SCENARIOS, dc: DC_SCENARIOS, harmonies: HARMONIES_LAB_ENTRIES, rework: RW_SCENARIOS }

describe("the changes lab's list", () => {
  it('each commit has one entry, newest first', () => {
    const ids = COMMIT_CHANGES.map(c => c.decision)
    expect(new Set(ids).size).toBe(ids.length)
    expect([...ids].sort((a, b) => b - a)).toEqual(ids)
  })
  it('only the newest may be missing its hash', () => {
    for (const c of COMMIT_CHANGES.slice(1)) expect(c.hash, String(c.decision)).toBeTruthy()
  })
  it('every try opens a situation its lab still has', () => {
    for (const c of COMMIT_CHANGES) for (const ch of c.changes) {
      expect(ch.tries.length + (ch.links?.length ?? 0), ch.title).toBeGreaterThan(0)
      expect(ch.was, ch.title).toBeTruthy()
      expect(ch.what, ch.title).toBeTruthy()
      for (const t of ch.tries) expect(ENTRIES[t.lab].some(e => e.id === t.entry), `${ch.title}: ${t.entry}`).toBe(true)
    }
  })
})
