// What Harmonies' tutorial says happens does happen: the Flamingo's habitat built from one dish, its animal on the
// water, Priya leaving turn two's dish, a tree and a mountain stacked.
import { describe, expect, it } from 'vitest'
import { HARMONIES_RULES } from './registry'
import { replay } from './replay'
import { HABITAT, HARMONIES_TUTORIAL, HM_ME, hmStart } from './harmonies'

describe('the Harmonies tutorial', () => {
  const r = replay(HARMONIES_TUTORIAL, HARMONIES_RULES)
  const board = (id: string) => r.at[id].players[HM_ME].board
  it('starts on your move with the Flamingo in the row and the bag’s counts true', () => {
    const st = hmStart()
    expect(st.turn).toBe(HM_ME)
    expect(st.row).toContain('flamingo')
    expect(st.bagCount).toBe(st.bag.length)
    expect(new Set(HABITAT).size).toBe(3)
  })
  it('builds the habitat and places the animal on the water', () => {
    expect(board('points')[HABITAT[0]]).toEqual({ stack: ['water'], cube: 'flamingo' })
    expect(board('points')[HABITAT[1]].stack).toEqual(['field'])
    expect(board('points')[HABITAT[2]].stack).toEqual(['field'])
  })
  it('keeps turn two’s dish for you, and stacks a tree', () => {
    expect(r.at.dish2.turn).toBe(HM_ME)
    expect(r.st.players[HM_ME].board[2].stack).toEqual(['trunk', 'foliage'])
    expect(r.st.players[HM_ME].board[20].stack).toEqual(['mountain'])
  })
})
