import { describe, expect, it } from 'vitest'
import { APP_BAR, resolveColor } from './statusBar'

describe('resolveColor', () => {
  it('reads the custom property when it is set', () => {
    expect(resolveColor('var(--dc-newsprint, #eee0c4)', () => '#fff')).toBe('#fff')
  })
  it('falls back to the default when it is not', () => {
    expect(resolveColor('var(--dc-newsprint, #eee0c4)', () => '')).toBe('#eee0c4')
  })
  it('keeps a plain colour, and gives the app colour for a var with no fallback', () => {
    expect(resolveColor('#2b2119', () => '')).toBe('#2b2119')
    expect(resolveColor('var(--nope)', () => '')).toBe(APP_BAR)
  })
})
