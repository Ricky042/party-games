import { describe, it, expect } from 'vitest'
import { sequenceBetween } from './duelSequence'
import { buildDuelPlayer, buildInitialDuelState, constructCard, discardCard, isAccessible, pickWonder, startDuel } from '../utils/duelLogic'
import type { DuelState } from '../types/duel'

function rng(seed: number) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 } }
function playing(): DuelState {
  const st = buildInitialDuelState('ABCDEF', 'eric', 'Eric')
  st.players.ana = buildDuelPlayer('ana', 'Ana', false)
  ;(st.seatOrder as string[]).push('ana')
  let g = startDuel({ ...st, draftStarts: 'host' }, rng(1))!
  while (g.phase === 'draft') g = pickWonder(g, g.draft!.picker, g.draft!.offer[0], rng(2))!
  return g
}
function withCard(st: DuelState, cardId: string): { st: DuelState; slot: number } {
  const s: DuelState = JSON.parse(JSON.stringify(st))
  const slot = s.structure.findIndex((_, i) => isAccessible(s, i))
  s.structure[slot] = { ...s.structure[slot], cardId, faceUp: true }
  return { st: s, slot }
}

describe('a turn replayed', () => {
  it('follows a built card to the city, the pawn and the coins, from either side', () => {
    const { st, slot } = withCard(playing(), 'guardTower')
    const next = constructCard(st, 'eric', slot)!
    const forAna = sequenceBetween(st, next, 'ana')!
    expect(forAna).toMatchObject({ actor: 'eric', what: 'construct', slot, cardId: 'guardTower', built: 'guardTower', pawnFrom: 0 })
    expect(forAna.openBefore).toContain(slot)
    const forEric = sequenceBetween(st, next, 'eric')!
    expect(forEric.pawnFrom).toBe(0)
    expect(next.pawn).toBe(1)
  })
  it('knows a discard, the coins it brought, and the cards it uncovered', () => {
    const base = playing()
    const { st, slot } = withCard(base, 'lumberYard')
    const next = discardCard(st, 'eric', slot)!
    const seq = sequenceBetween(st, next, 'eric')!
    expect(seq.what).toBe('discard')
    expect(seq.built).toBeUndefined()
    expect(seq.coins).toEqual({ you: true, them: false })
    next.structure.forEach((t, i) => { if (t.faceUp && !st.structure[i].faceUp) expect(seq.flipped).toContain(i) })
  })
  it('is nothing when no card was taken', () => {
    const st = playing()
    expect(sequenceBetween(st, JSON.parse(JSON.stringify(st)), 'eric')).toBeNull()
  })
})
