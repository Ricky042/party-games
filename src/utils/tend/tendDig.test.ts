import { describe, expect, it } from 'vitest'
import { digCell, digIndex, digLook, FIND, newlyOpened, openCount } from './tendDig'
import { newSheet } from './tendSheet'
import { reveal, withScratchSeed, type ScratchCell } from './tendScratch'

const fresh = () => withScratchSeed(newSheet(), 11)

describe('tendDig', () => {
  it('top row can be dug with a task, reachable without one, deeper rows covered', () => {
    const s = fresh()
    expect(digLook(s, 'woods', 0, 3, 2)).toBe('can')
    expect(digLook(s, 'woods', 0, 3, null)).toBe('reachable')
    expect(digLook(s, 'woods', 0, 3, 0)).toBe('reachable')
    expect(digLook(s, 'woods', 1, 3, 5)).toBe('covered')
  })

  it('an open square opens its neighbours; a lower row needs two actions', () => {
    let s = fresh()
    for (let r = 0; r <= 2; r++) s = reveal(s, 'mines', r, 0)!.sheet
    expect(digLook(s, 'mines', 2, 0, 1)).toBe('open')
    expect(digLook(s, 'mines', 1, 1, 1)).toBe('can')
    expect(digLook(s, 'mines', 3, 0, 1)).toBe('reachable')
    expect(digLook(s, 'mines', 3, 0, 2)).toBe('can')
    expect(openCount(s, 'mines')).toBe(3)
    expect(openCount(s, 'woods')).toBe(0)
  })

  it('names the squares just opened', () => {
    expect(newlyOpened('0000', '0110')).toEqual([1, 2])
    expect(newlyOpened('1000', '1000')).toEqual([])
  })

  it('every find has a drawing except nothing, and goods go to the hand', () => {
    const cells: ScratchCell[] = ['.', 'w', 's', 'm', 'f', 'b', 'g', 'o', 'u', '1', '2']
    for (const c of cells) expect(FIND[c]).toBeDefined()
    expect(FIND['.'].icon).toBeNull()
    expect(FIND.u.to).toBe('shop')
    expect(FIND.g.to).toBe('hand')
    expect(FIND['2'].to).toBe('task')
  })

  it('indexes squares both ways', () => {
    expect(digIndex(3, 4)).toBe(25)
    expect(digCell(25)).toEqual([3, 4])
  })
})
