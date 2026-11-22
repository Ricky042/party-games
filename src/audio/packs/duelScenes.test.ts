import { describe, expect, it } from 'vitest'
import { DUEL_MOMENT_CUES, DUEL_WONDER_IDS } from '../derive/duelCues'
import { SCENES } from './duelScenes'
import duelPack from './duel'

describe('Duel scenes', () => {
  it('has a composed score for every moment and every Wonder, and the pack plays them', () => {
    for (const n of [...DUEL_MOMENT_CUES, ...DUEL_WONDER_IDS.map(id => 'wonder:' + id)]) {
      expect(SCENES[n], n).toBeTypeOf('function')
      expect(duelPack.cues[n], n).toBe(SCENES[n])
    }
  })
  it('is the music of one piece: the game plays the nile bed and the pack lists the recorded bank', () => {
    expect(duelPack.banks).toHaveLength(1)
    expect(Object.keys(duelPack.ambience ?? {})).toContain('nile')
  })
})
