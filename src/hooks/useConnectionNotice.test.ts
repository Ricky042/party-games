import { describe, it, expect } from 'vitest'
import { nextNotice } from './useConnectionNotice'

describe('connection notice', () => {
  it('a drop becomes "lost" only after the timer; coming back from lost says "back"', () => {
    expect(nextNotice('ok', false, 'change')).toBe('ok')
    expect(nextNotice('ok', false, 'timer')).toBe('lost')
    expect(nextNotice('lost', true, 'change')).toBe('back')
  })
  it('a blip that returns before the timer says nothing', () => {
    expect(nextNotice('ok', true, 'change')).toBe('ok')
    expect(nextNotice('ok', true, 'timer')).toBe('ok')
  })
})
