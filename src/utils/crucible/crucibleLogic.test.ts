import { describe, expect, it } from 'vitest'
import { crCard } from '../../data/crucible'
import type { CrState } from '../../types/crucible'
import {
  allPicked, crBank, crBuild, crDeliver, crEndTurn, crPick, crPlay, crRecruit, picksDue, resolvePicks, tossDue, winners,
} from './crucibleLogic'
import { canDeliver, CR_KEEP, eased, emptyEss, payFrom, seated, vpOf } from './ops'
import { botTable, playGame } from './crSim'

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/** A started table driven to the first Brew turn by bot picks. */
function toBrew(st: CrState): CrState {
  let s = st
  for (let i = 0; i < 200 && s.phase === 'draft'; i++) {
    for (const p of seated(s)) if (!p.pick.length && picksDue(s, p.id)) s = crPick(s, p.id, s.packs[p.id].slice(0, picksDue(s, p.id)), [...p.reserve, ...s.packs[p.id]].slice(0, tossDue(p, picksDue(s, p.id))))!
    s = resolvePicks(s, 0)!
  }
  return s
}

describe('Crucible: the draft', () => {
  it('deals slotted packs of 7, and 8 to the seat taking two', () => {
    const st = botTable(['medium', 'medium', 'medium', 'medium'], 3)
    const sizes = seated(st).map(p => st.packs[p.id].length)
    expect(sizes.filter(n => n === 8)).toHaveLength(1)
    expect(sizes.filter(n => n === 7)).toHaveLength(3)
    const two = seated(st).find(p => p.takeTwo)!
    expect(picksDue(st, two.id)).toBe(2)
    expect(st.board).toHaveLength(5)
  })
  it('refuses a pick from outside the pack, or the wrong count', () => {
    const st = botTable(['medium', 'medium'], 4)
    const p = seated(st).find(x => !x.takeTwo)!
    expect(crPick(st, p.id, ['cr1-bellows-nope'])).toBeNull()
    expect(crPick(st, p.id, st.packs[p.id].slice(0, 2))).toBeNull()
    expect(crPick(st, p.id, st.packs[p.id].slice(0, 1))).not.toBeNull()
  })
  it('passes packs on and opens the Brew when they are empty', () => {
    const st = toBrew(botTable(['medium', 'medium', 'medium'], 5))
    expect(st.phase).toBe('brew')
    expect(st.turn).not.toBeNull()
    for (const p of seated(st)) expect(p.reserve.length).toBeGreaterThanOrEqual(7)
  })
  it('makes a full Reserve throw a card away with the pick', () => {
    const st = botTable(['medium', 'medium'], 6)
    const p = seated(st).find(x => !x.takeTwo)!
    const full = clone(st)
    full.players[p.id].reserve = ['cr2-retort', 'cr2-spyglass', 'cr2-flash-boil', 'cr2-market-rush', 'cr2-deep-draught', 'cr2-sealed-ledger', 'cr2-cask-cellar', 'cr2-curio-cabinet']
    const pick = full.packs[p.id].slice(0, 1)
    expect(crPick(full, p.id, pick)).toBeNull()
    expect(crPick(full, p.id, pick, pick)).not.toBeNull()
    expect(allPicked(full)).toBe(false)
  })
})

describe('Crucible: the Brew', () => {
  const brewing = () => {
    const st = toBrew(botTable(['medium', 'medium', 'medium'], 7))
    return { st, pid: st.turn!.pid }
  }
  it('makes essence from a played card', () => {
    const { st, pid } = brewing()
    const inst = st.players[pid].hand[0]
    const next = crPlay(st, pid, inst)!
    expect(Object.values(next.players[pid].pool).reduce((a, b) => a + b, 0)).toBeGreaterThan(Object.values(st.players[pid].pool).reduce((a, b) => a + b, 0))
    expect(crPlay(st, seated(st).find(p => p.id !== pid)!.id, inst)).toBeNull()
  })
  it('delivers one order a turn and scores it', () => {
    const { st, pid } = brewing()
    const s = clone(st)
    const order = s.board[0].id
    s.players[pid].pool = { ember: 9, tide: 9, bloom: 9, gold: 9 }
    const a = crDeliver(s, pid, order)!
    expect(vpOf(a.players[pid])).toBe((crCard(order) as { vp: number }).vp)
    expect(a.board.some(b => b.id === order)).toBe(false)
    expect(crDeliver(a, pid, a.board[0].id)).toBeNull()
  })
  it('eases the biggest colour need, never Gold', () => {
    expect(eased({ ember: 3, tide: 1, gold: 2 }, 2)).toEqual({ ember: 1, tide: 1, bloom: 0, gold: 2 })
  })
  it('pays `any` from the most plentiful essence', () => {
    expect(payFrom({ ember: 1, tide: 4, bloom: 0, gold: 2 }, { gold: 2, any: 1 })).toEqual({ ember: 0, tide: 1, bloom: 0, gold: 2 })
    expect(payFrom({ ember: 0, tide: 0, bloom: 0, gold: 1 }, { gold: 2 })).toBeNull()
  })
  it('banks three essence into one', () => {
    const { st, pid } = brewing()
    const s = clone(st)
    s.players[pid].pool = { ember: 3, tide: 0, bloom: 0, gold: 0 }
    const b = crBank(s, pid, { ember: 3 }, 'tide')!
    expect(b.players[pid].pool).toEqual({ ember: 0, tide: 1, bloom: 0, gold: 0 })
    expect(crBank(s, pid, { ember: 2 }, 'tide')).toBeNull()
  })
  it('recruits into the discard pile and builds into a slot, a sixth replacing one', () => {
    const { st, pid } = brewing()
    const s = clone(st)
    const p = s.players[pid]
    p.pool = { ember: 20, tide: 20, bloom: 20, gold: 20 }
    p.reserve = ['cr2-flash-boil', 'cr2-retort']
    const r = crRecruit(s, pid, 'cr2-flash-boil')!
    expect(r.players[pid].discard).toContain('cr2-flash-boil')
    r.players[pid].apparatus = ['cr1-copper-kettle', 'cr1-rain-barrel', 'cr1-tide-wheel', 'cr1-clay-oven', 'cr1-sieve-tray']
    expect(crBuild(r, pid, 'cr2-retort')).toBeNull()
    const b = crBuild(r, pid, 'cr2-retort', 'cr1-sieve-tray')!
    expect(b.players[pid].apparatus).toEqual(['cr1-copper-kettle', 'cr1-rain-barrel', 'cr1-tide-wheel', 'cr1-clay-oven', 'cr2-retort'])
  })
  it('keeps two essence at the end of a turn and passes on', () => {
    const { st, pid } = brewing()
    const s = clone(st)
    s.players[pid].pool = { ember: 3, tide: 2, bloom: 0, gold: 1 }
    expect(crEndTurn(s, pid, { ember: 3 })).toBeNull()
    const e = crEndTurn(s, pid, { ember: 1, tide: 1 })!
    expect(e.players[pid].pool).toEqual({ ember: 1, tide: 1, bloom: 0, gold: 0 })
    expect(e.players[pid].hand).toHaveLength(5)
    expect(e.turn!.pid).not.toBe(pid)
    expect(CR_KEEP).toBe(2)
  })
  it('draws no more than the deck holds in a turn (no reshuffle until the next hand)', () => {
    const { st, pid } = brewing()
    const s = clone(st)
    const p = s.players[pid]
    p.discard = [...p.deck, ...p.discard]; p.deck = []
    p.hand = ['cr1-apprentice-notes']
    const n = crPlay(s, pid, 'cr1-apprentice-notes')!
    expect(n.players[pid].hand).toHaveLength(0)
  })
  it('lets a Spoil hit only a foe with as many VP or more', () => {
    const { st, pid } = brewing()
    const s = clone(st)
    const foes = seated(s).filter(p => p.id !== pid)
    s.players[pid].delivered = [{ id: 'cr1-tannery-dye', vp: 5, size: 4, age: 1 }]
    foes[0].delivered = [{ id: 'cr1-garden-tonic', vp: 6, size: 5, age: 1 }]
    foes[0].pool = { ember: 2, tide: 0, bloom: 0, gold: 0 }
    foes[1].pool = { ember: 2, tide: 0, bloom: 0, gold: 0 }
    s.players[pid].hand = ['cr1-sour-milk']
    s.players[pid].pool = { ember: 0, tide: 0, bloom: 1, gold: 1 }
    const n = crPlay(s, pid, 'cr1-sour-milk', { target: foes[1].id })!
    expect(n.players[foes[1].id].pool.ember).toBe(2)
    expect(n.players[foes[0].id].pool.ember).toBe(1)
  })
  it('checks an order against the pool', () => {
    const { st, pid } = brewing()
    const s = clone(st)
    s.players[pid].pool = emptyEss()
    expect(canDeliver(s, s.players[pid], crCard('cr1-tannery-dye') as never)).toBe(false)
  })
})

describe('Crucible: whole games', () => {
  it('plays bot games to the end at 2 to 5 seats with every check at every step', () => {
    for (const n of [2, 3, 4, 5]) for (const seed of [11, 12]) {
      const r = playGame(Array.from({ length: n }, (_, i) => (i % 2 ? 'easy' : 'medium')), seed * n, true)
      expect(String(r.error).slice(0, 500), `${n} seats seed ${seed}`).toBe("null")
      expect(r.st.phase).toBe('over')
      expect(winners(r.st).length).toBeGreaterThan(0)
      expect(seated(r.st).some(p => vpOf(p) > 0)).toBe(true)
    }
  }, 120000)
})
