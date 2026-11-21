import { describe, expect, it } from 'vitest'
import { sfxCueFor } from './useDuelSfx'
import type { SfxNode } from './useDuelSfx'

const el = (tagName: string, extra: Partial<SfxNode> = {}, parentElement: SfxNode | null = null): SfxNode => ({ tagName, parentElement, dataset: {}, getAttribute: () => null, ...extra })

describe('sfxCueFor', () => {
  it('plays tap for a plain button, from a child of it too', () => {
    const b = el('BUTTON')
    expect(sfxCueFor(b)).toBe('tap')
    expect(sfxCueFor(el('SPAN', {}, b))).toBe('tap')
  })
  it('uses data-sfx, and none keeps silent', () => {
    expect(sfxCueFor(el('BUTTON', { dataset: { sfx: 'tab' } }))).toBe('tab')
    expect(sfxCueFor(el('BUTTON', { dataset: { sfx: 'none' } }))).toBeNull()
  })
  it('ignores disabled controls and non-tappable targets', () => {
    expect(sfxCueFor(el('BUTTON', { disabled: true }))).toBeNull()
    expect(sfxCueFor(el('DIV'))).toBeNull()
    expect(sfxCueFor(null)).toBeNull()
  })
  it('treats role=button and data-sfx divs as tappable', () => {
    expect(sfxCueFor(el('DIV', { getAttribute: n => (n === 'role' ? 'button' : null) }))).toBe('tap')
    expect(sfxCueFor(el('DIV', { dataset: { sfx: 'sheetClose' } }))).toBe('sheetClose')
  })
})

describe('sfxCueFor ignore', () => {
  it('is silent inside a data-sfx-ignore ancestor', () => {
    const panel = el('DIV', { dataset: { sfxIgnore: '' } })
    expect(sfxCueFor(el('BUTTON', {}, panel))).toBeNull()
  })
})
