// Bad Moon Rising's part: you are the Exorcist, you name the Demon on the second night, and nobody dies.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import { BMR_SEED, BOTC_TUTORIAL_BMR, bmrDemon } from './botcBmr'
import { BOTC_RULES } from './botc'
import { botcDeal } from './botcCore'

describe('the Bad Moon Rising tutorial', () => {
  const r = replay(BOTC_TUTORIAL_BMR, BOTC_RULES)
  it('deals the pinned table, with you as the Exorcist and a Shabaloth', () => {
    const st = botcDeal(BMR_SEED, 'badMoonRising')
    expect(st.players.sam.role).toBe('exorcist')
    expect(st.players[bmrDemon(st)].role).toBe('shabaloth')
  })
  it('stops the Demon: nobody dies on the second night', () => {
    expect(r.at.dawn4.killedLastNightIds ?? []).toEqual([])
    expect(r.at.dawn4.nightChoices ?? {}).toBeTruthy()
    expect(Object.values(r.st.players).every(p => p.alive)).toBe(true)
  })
})
