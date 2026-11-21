import { describe, expect, it } from 'vitest'
import { sinceLabel } from './DuelSoundPanel'

describe('sinceLabel', () => {
  it('shows seconds since the scenario began', () => expect(sinceLabel(11250, 10000)).toBe('+1.25s'))
  it('never goes negative', () => expect(sinceLabel(9000, 10000)).toBe('+0.00s'))
})
