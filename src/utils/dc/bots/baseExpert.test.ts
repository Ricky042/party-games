// The Expert on the base set (2026-12-02): its card descriptions (baseOps.ts), its play order and its buy options.
import { describe, expect, it } from 'vitest'
import type { DcState } from '../../../types/dc'
import { KICK, MAIN_DECK, PUNCH, SUPER_VILLAINS, VULNERABILITY, WEAKNESS } from '../../../data/dcCards'
import { buildDcPlayer, buildInitialDcState, startDc } from '../../dcLogic'
import { printedPower } from '../base'
import { BASE_OPS, BASE_TRICKY } from './baseOps'
import { buyOptions, expertFor } from './expert'
import { legalMoves } from './moves'
import { mulberry32 } from './rng'
import type { Move } from './types'

function lobby(n: number): DcState {
  const st = buildInitialDcState('ROOM', 'p0', 'Ann')
  for (let i = 1; i < n; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, ['Ann', 'Ben', 'Cat'][i], false, i)
    st.seatOrder.push(`p${i}`)
  }
  return st
}
function table(hand: string[], deck: string[], power = 0): DcState {
  const st = startDc(lobby(2), 7) as DcState
  st.turn!.pid = 'p0'
  st.turn!.power = power
  for (const pid of st.seatOrder) {
    const p = st.players[pid]
    p.discard = []; p.hand = pid === 'p0' ? hand : []; p.locations = []; p.hero = 'aquaman'
    p.deck = pid === 'p0' ? deck : Array.from({ length: 10 }, (_, i) => `punch#${pid}d${i}`)
    delete p.topKnown
  }
  return st
}
const next = (st: DcState): Move | null | 'wait' => expertFor('x', 'base', undefined, undefined).plan!(st, 'p0', legalMoves(st, 'p0'), mulberry32(1))
const played = (m: Move | null | 'wait') => (m && m !== 'wait' && m.kind === 'play' ? m.inst : null)

describe('the base set described for the bots', () => {
  it('every base card has a description', () => {
    for (const c of [...MAIN_DECK, ...SUPER_VILLAINS, PUNCH, KICK, VULNERABILITY, WEAKNESS]) expect(BASE_OPS[c.id], c.id).toBeDefined()
  })
  it('a card with a fixed Power says that Power', () => {
    for (const [id, ops] of Object.entries(BASE_OPS)) {
      const pw = printedPower(id)
      if (pw === undefined || BASE_TRICKY.has(id)) continue
      expect(ops.reduce((n, o) => n + (o.k === 'power' ? o.n ?? 0 : 0), 0), id).toBe(pw)
    }
  })
  it('every Attack card carries an attack', () => {
    for (const c of MAIN_DECK.filter(c => c.attack)) expect(JSON.stringify(BASE_OPS[c.id]), c.id).toContain('"k":"attack"')
  })
  it('the cards that look at a hidden card are never looked ahead through', () => {
    for (const id of ['nthMetal', 'powerRing', 'twoFace', 'xRayVision', 'sinestro']) expect(JSON.stringify(BASE_OPS[id]), id).toMatch(/"k":"(surveil|eachFoe)"/)
  })
})

describe('the Expert on the base set', () => {
  it('plays a weak hand away with the Batmobile first', () => {
    const deck = Array.from({ length: 8 }, (_, i) => `superStrength#d${i}`)
    const st = table(['batmobile#0', 'vulnerability#0', 'vulnerability#1', 'punch#0'], deck)
    expect(played(next(st))).toBe('batmobile#0')
  })
  it('keeps a strong hand and never plays the Batmobile first', () => {
    const deck = Array.from({ length: 8 }, (_, i) => `vulnerability#d${i}`)
    const st = table(['batmobile#0', 'superStrength#0', 'doomsday#0', 'gorillaGrodd#0'], deck)
    expect(played(next(st))).not.toBe('batmobile#0')
  })
  it('plays High-Tech Hero after an Equipment', () => {
    const st = table(['highTechHero#0', 'lassoOfTruth#0'], Array.from({ length: 8 }, (_, i) => `punch#d${i}`))
    expect(played(next(st))).toBe('lassoOfTruth#0')
  })
  it('the same move whatever order its deck is in (Power Ring shows nothing it can use)', () => {
    const a = table(['powerRing#0', 'punch#0'], ['superStrength#0', ...Array.from({ length: 7 }, (_, i) => `punch#d${i}`)])
    const b = table(['powerRing#0', 'punch#0'], [...Array.from({ length: 7 }, (_, i) => `punch#d${i}`), 'superStrength#0'])
    expect(JSON.stringify(next(a))).toBe(JSON.stringify(next(b)))
  })
  it('a Kick is a card to buy, never a Victory Point', () => {
    const st = table([], Array.from({ length: 8 }, (_, i) => `punch#d${i}`), 5)
    const ids = buyOptions(st, 'p0', legalMoves(st, 'p0')).map(o => o.id)
    expect(ids).toContain('kick')
    expect(ids).not.toContain('vp')
  })
  it('the other sets keep Hard', () => {
    expect(expertFor('x', 'jld', undefined, undefined).plan).toBeUndefined()
    expect(expertFor('x', 'bn', undefined, undefined).plan).toBeUndefined()
  })
})
