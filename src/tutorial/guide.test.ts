import { describe, expect, it } from 'vitest'
import { clampHole } from './Guide'

describe('clampHole', () => {
  it('keeps a full-width ring 2 px inside the screen', () => {
    expect(clampHole({ x: -6, y: 800, w: 442, h: 74 }, 430, 932)).toEqual({ x: 2, y: 800, w: 426, h: 74 })
  })
  it('cuts a ring that runs off the foot', () => {
    expect(clampHole({ x: 80, y: 870, w: 340, h: 70 }, 430, 932)).toEqual({ x: 80, y: 870, w: 340, h: 60 })
  })
  it('leaves a ring on screen alone, and everything before the screen is measured', () => {
    expect(clampHole({ x: 10, y: 10, w: 100, h: 100 }, 430, 932)).toEqual({ x: 10, y: 10, w: 100, h: 100 })
    expect(clampHole({ x: -6, y: 0, w: 442, h: 50 }, 0, 0)).toEqual({ x: -6, y: 0, w: 442, h: 50 })
  })
})
