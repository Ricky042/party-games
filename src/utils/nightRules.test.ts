import { describe, it, expect } from 'vitest'
import { assignRoles } from './roleAssignment'
import { isForcedNightAction, slayerShoot } from './gameLogic'
import { computeAllNightInfo, registeredRole, ravenkeeperInfo } from './nightInfo'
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

describe('Spy and Recluse registration (always good / always evil)', () => {
  const p = (role: string, extra: Partial<Player> = {}) => ({ id: role, name: role, role, displayRole: role, alive: true, poisoned: false, ...extra } as unknown as Player)

  it('shows the Spy as a Townsfolk and the Recluse as a Minion to the Undertaker and Ravenkeeper', () => {
    for (let i = 0; i < 30; i++) {
      expect(ROLES[registeredRole(p('spy'))].type).toBe('townsfolk')
      const r = registeredRole(p('recluse'))
      expect(ROLES[r].type).toBe('minion')
      expect(r).not.toBe('spy')
      expect(registeredRole(p('chef'))).toBe('chef')
    }
  })

  it('gives a drunk or poisoned Ravenkeeper a false character', () => {
    const rk = p('ravenkeeper', { poisoned: true })
    const target = p('chef')
    const gs = { players: { ravenkeeper: rk, chef: target } } as unknown as GameState
    for (let i = 0; i < 30; i++) {
      const info = ravenkeeperInfo(gs, rk, target)
      expect(info.kind === 'ravenkeeper' && info.roleName).not.toBe('Chef')
    }
  })

  it('lets a Slayer kill the Recluse, and the game goes on', () => {
    const gs = {
      script: 'troubleBrewing', slayerUsed: false, impOwnerId: 'imp', dayNumber: 1, phase: 'day', eventLog: [],
      players: { slayer: p('slayer'), recluse: p('recluse'), imp: p('imp'), chef: p('chef'), monk: p('monk') },
    } as unknown as GameState
    const u = slayerShoot(gs, 'slayer', 'recluse')
    expect(u.players?.recluse.alive).toBe(false)
    expect(u.winner ?? null).toBe(null)
  })
})

describe('the Soothsayer', () => {
  const p = (id: string, role: string, alive = true) =>
    ({ id, name: id, role, displayRole: role, alive, poisoned: false, protected: false } as unknown as Player)
  const gs = (guessed: string[] = [], othersAlive = true) => ({
    script: 'badMoonRising', impOwnerId: 'po', soothsayerGuessedIds: guessed, seatOrder: ['sooth', 'a', 'b', 'po'], demonBluffs: [],
    players: { sooth: p('sooth', 'soothsayer'), a: p('a', 'chambermaid', othersAlive), b: p('b', 'fool', othersAlive), po: p('po', 'po', othersAlive) },
  } as unknown as GameState)

  it('is asked to guess on every night but the first (it was once only asked on the first, which it never wakes for)', () => {
    expect(computeAllNightInfo(gs(), false).sooth).toMatchObject({ kind: 'chooseTargetAndRole' })
    expect(computeAllNightInfo(gs(), true).sooth).toBeUndefined()
  })
  it('is not asked once everyone left alive has been guessed', () => {
    expect(computeAllNightInfo(gs(['a', 'b', 'po']), false).sooth).toBeUndefined()
  })
})
