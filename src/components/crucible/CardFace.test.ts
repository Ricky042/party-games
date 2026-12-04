import { describe, expect, it } from 'vitest'
import { CR_ALL, crText } from '../../data/crucible'
import { fitText } from './CardFace'

const cutAt = (w: number) => {
  const cut: string[] = []
  for (const c of CR_ALL) {
    if (c.kind === 'commission') continue
    const fs0 = Math.max(9.5, Math.min(12.5, w * 0.095)), nameFs = Math.max(11, Math.min(15, w * 0.118))
    const { fs, lines } = fitText(crText(c), c.name, w, Math.round(w * 1.38), fs0, nameFs)
    expect(fs).toBeGreaterThanOrEqual(9)
    const perLine = Math.max(6, Math.floor((w - 14) / (fs * 0.52)))
    const need = crText(c).split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / perLine)), 0)
    if (need > lines) cut.push(c.name)
  }
  return cut
}

describe('a card face fits its words', () => {
  it('steps the text down rather than running onto the cost row', () => {
    expect(cutAt(104)).toEqual([])
    expect(cutAt(120)).toEqual([])
    // the narrowest grid (96 px) clamps at most a line off the three longest cards
    expect(cutAt(96).length).toBeLessThanOrEqual(3)
  })
})
