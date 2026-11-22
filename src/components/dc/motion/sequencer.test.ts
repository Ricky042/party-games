import { describe, expect, it } from 'vitest'
import { skipSteps } from './sequencer'
import type { Step } from './sequencer'

describe('a skip', () => {
  it('runs every unfinished step in order but drops the sounds', () => {
    const ran: string[] = []
    const steps: Step[] = [
      { at: 300, run: () => ran.push('c') }, { at: 100, sfx: true, run: () => ran.push('sound') }, { at: 200, run: () => ran.push('b') },
    ]
    skipSteps(steps).forEach(s => s.run())
    expect(ran).toEqual(['b', 'c'])
  })
  it('leaves the list it was given alone', () => {
    const steps: Step[] = [{ at: 2, run: () => {} }, { at: 1, sfx: true, run: () => {} }]
    skipSteps(steps)
    expect(steps.map(s => s.at)).toEqual([2, 1])
  })
})
