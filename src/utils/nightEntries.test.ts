import { describe, it, expect } from 'vitest'
import type { GameState, Player, RoleId } from '../types/game'
import { nightEntryFor, curseEntry, roleByName } from './nightEntries'

const P = (id: string, name: string, role: RoleId): Player => ({ id, name, role, displayRole: role, alive: true } as unknown as Player)
const players = {
  p1: P('p1', 'Sam', 'poisoner'), p2: P('p2', 'Iris', 'empath'), p3: P('p3', 'Kai', 'imp'),
  p4: P('p4', 'Dela', 'fortuneTeller'), p5: P('p5', 'Noor', 'monk'), p6: P('p6', 'Theo', 'washerwoman'),
}
const gs = (choices: Record<string, { t1: string | null; t2: string | null }> = {}) =>
  ({ players, nightChoices: choices } as unknown as Pick<GameState, 'players' | 'nightChoices'>)

describe('nightEntryFor', () => {
  it('reads an action from the role and the choice, never from the outcome', () => {
    expect(nightEntryFor(gs({ p1: { t1: 'p2', t2: null } }), 'p1', { kind: 'activeResult', headline: 'You poisoned Iris' }))
      .toEqual({ k: 'act', act: 'poison', targets: ['p2'] })
    expect(nightEntryFor(gs({ p5: { t1: 'p6', t2: null } }), 'p5', { kind: 'activeResult', headline: 'You protected Theo' }))
      .toEqual({ k: 'act', act: 'protect', targets: ['p6'] })
    expect(nightEntryFor(gs({ p3: { t1: 'p3', t2: null } }), 'p3', { kind: 'activeResult', headline: 'You killed yourself', detail: 'Sam is now the Imp.' }))
      .toEqual({ k: 'act', act: 'killSelf', targets: ['p3'], role: 'imp' })
  })
  it('turns names into ids and role names into RoleIds', () => {
    expect(nightEntryFor(gs(), 'p6', { kind: 'twoPlayer', player1Name: 'Iris', player2Name: 'Noor', roleName: 'Monk', note: '' }))
      .toEqual({ k: 'oneOf', ids: ['p2', 'p5'], role: 'monk' })
    expect(nightEntryFor(gs(), 'p2', { kind: 'count', label: 'evil alive neighbours', count: 1 })).toEqual({ k: 'count', n: 1, of: 'evilNeighbours' })
    expect(nightEntryFor(gs({ p4: { t1: 'p1', t2: 'p3' } }), 'p4', { kind: 'activeResult', headline: 'You divined Sam & Kai', detail: 'Yes. One of them is the Demon.' }))
      .toEqual({ k: 'yesNo', ids: ['p1', 'p3'], yes: true, q: 'demon' })
    expect(roleByName('Fortune Teller')).toBe('fortuneTeller')
  })
  it('builds the evil team', () => {
    expect(nightEntryFor(gs(), 'p3', { kind: 'evilReveal', minionEntries: [{ name: 'Sam', role: 'Poisoner' }], demonName: 'Kai', demonRole: 'Imp', bluffs: ['Monk', 'Chef', 'Saint'], iAmDemon: true }))
      .toEqual({ k: 'team', youAreDemon: true, demonId: 'p3', minionIds: ['p1'], minionRoles: ['poisoner'], bluffs: ['monk', 'chef', 'saint'] })
  })
  it('gives up (the sheet shows the sentence) when a name is unknown', () => {
    expect(nightEntryFor(gs(), 'p6', { kind: 'twoPlayer', player1Name: 'Nobody', player2Name: 'Noor', roleName: 'Monk', note: '' })).toBeUndefined()
  })
  it('never leaves undefined values in an entry (Firebase rejects them)', () => {
    const e = nightEntryFor(gs(), 'p2', { kind: 'count', label: 'evil alive neighbours', count: 0 })
    expect(Object.values(e as object).includes(undefined)).toBe(false)
    expect(curseEntry(undefined, 'p2')).toEqual({ k: 'act', act: 'curse', targets: ['p2'], role: 'moonchild' })
  })
})
