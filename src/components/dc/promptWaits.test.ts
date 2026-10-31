import { describe, it, expect } from 'vitest'
import { promptWaitsForPlay } from './view'

describe('a choice that comes with a play', () => {
  it('waits for your own play', () => {
    expect(promptWaitsForPlay([{ kind: 'turn', by: 'p0' }, { kind: 'play', by: 'p0' }], 'p0')).toBe(true)
    expect(promptWaitsForPlay([{ kind: 'play', by: 'p0' }, { kind: 'surge', by: 'p0' }], 'p0')).toBe(true)
  })
  it('not for another player\'s, nor at the start of a turn', () => {
    expect(promptWaitsForPlay([{ kind: 'play', by: 'p1' }], 'p0')).toBe(false)
    expect(promptWaitsForPlay([{ kind: 'play', by: 'p0' }, { kind: 'turn', by: 'p1' }], 'p0')).toBe(false)
  })
})
