import { describe, expect, it } from 'vitest'
import { CROWD_EMOTES } from '../../hooks/talkStore'
import { CROWD_ART } from './crowdArt'

describe('the crowd emotes', () => {
  it('are the eight, each with a word, a colour and a drawing', () => {
    expect([...CROWD_EMOTES]).toEqual(['pow', 'wow', 'haha', 'oof', 'gg', 'clutch', 'boo', 'popcorn'])
    expect(Object.keys(CROWD_ART).sort()).toEqual([...CROWD_EMOTES].sort())
    for (const e of CROWD_EMOTES) {
      const a = CROWD_ART[e]
      expect(a.label && a.word && a.color).toBeTruthy()
      const svg = a.glyph('#fff', '#000')
      expect(svg.length).toBeGreaterThan(40)
      expect(svg).not.toContain('undefined')
      expect(svg).not.toContain('NaN')
    }
  })
})
