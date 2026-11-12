import { describe, it, expect } from 'vitest'
import { buildErrorEntry } from './errorReport'

describe('buildErrorEntry', () => {
  it('cuts long text, drops the query from the page and omits what is absent', () => {
    const e = buildErrorEntry({ message: 'x'.repeat(500), where: 'screen' }, 'abcdef0123456789zzz', null, '#/lotr-lab?safe=1,2', 'UA')
    expect(e.message).toHaveLength(300)
    expect(e.page).toBe('#/lotr-lab')
    expect(e.build).toHaveLength(16)
    expect('stack' in e).toBe(false)
    expect('uid' in e).toBe(false)
  })
  it('keeps a stack and an account id, and has no undefined fields (Firebase rejects them)', () => {
    const e = buildErrorEntry({ message: 'boom', stack: 's'.repeat(3000), where: 'window' }, 'abc', 'uid1', '', 'UA')
    expect(e.stack).toHaveLength(2000)
    expect(e.uid).toBe('uid1')
    expect(Object.values(e).every(v => v !== undefined)).toBe(true)
  })
})
