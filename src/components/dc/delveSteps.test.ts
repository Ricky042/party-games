import { describe, expect, it } from 'vitest'
import { delveSteps } from './CardFace'

describe('the Delve ladder', () => {
  it('splits a Delve line into its steps', () => {
    expect(delveSteps('Or Delve — 3+: +3 Power; 6+: +4 Power and Entomb 3.')).toEqual({ or: true, steps: [{ need: 3, text: '+3 Power' }, { need: 6, text: '+4 Power and Entomb 3' }] })
  })
  it('leaves other lines alone', () => {
    expect(delveSteps('+2 Power')).toBeNull()
  })
})
