import { describe, it, expect } from 'vitest'
import { assignRoles } from './roleAssignment'
import { isForcedNightAction } from './gameLogic'
import { ROLES } from '../data/roles'
import type { GameState, Player } from '../types/game'

describe('Fortune Teller red herring', () => {
  it('is a good player or the Spy, never another Minion, the Demon, the Drunk or the Fortune Teller', () => {
    for (let n = 5; n <= 15; n++) {
      for (let run = 0; run < 60; run++) {
        const ids = Array.from({ length: n }, (_, i) => `p${i}`)
        const a = assignRoles(ids, 'troubleBrewing')
        if (a.fortuneTellerRedHerringIndex === null) continue
        const role = a.roles[a.fortuneTellerRedHerringIndex]
        expect(ROLES[role].type).not.toBe('demon')
        if (ROLES[role].type === 'minion') expect(role).toBe('spy')
        expect(role).not.toBe('drunk')
        expect(role).not.toBe('fortuneTeller')
      }
    }
  })
})

describe('forced night actions on timeout', () => {
  const gs = (cannibalRoleId: string | null = null) => ({ cannibalRoleId } as unknown as GameState)
  const player = (role: string) => ({ role } as unknown as Player)

  it('forces only the Butler and the Gambler', () => {
    expect(isForcedNightAction(gs(), player('butler'))).toBe(true)
    expect(isForcedNightAction(gs(), player('gambler'))).toBe(true)
    for (const role of ['imp', 'poisoner', 'monk', 'fortuneTeller', 'sailor', 'innkeeper', 'po', 'courtier']) {
      expect(isForcedNightAction(gs(), player(role))).toBe(false)
    }
  })

  it('follows the ability a Cannibal gained', () => {
    expect(isForcedNightAction(gs('butler'), player('cannibal'))).toBe(true)
    expect(isForcedNightAction(gs('monk'), player('cannibal'))).toBe(false)
    expect(isForcedNightAction(gs(null), player('cannibal'))).toBe(false)
  })
})
