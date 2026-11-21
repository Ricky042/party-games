import { describe, it, expect } from 'vitest'
import { beatOf, gainOf, sequenceBetween, timingOf } from './duelSequence'
import { showWords } from '../components/duel/nile/TakeShow'
import { CARDS } from '../data/duelCards'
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

describe('the show for a taken card', () => {
  it('picks the beat from the card and the move', () => {
    expect(beatOf(CARDS.guardTower, 'construct')).toBe('war')
    expect(beatOf(CARDS.lumberYard, 'construct')).toBe('brown')
    expect(beatOf(CARDS.lumberYard, 'discard')).toBe('discard')
    expect(beatOf(CARDS.lumberYard, 'wonder')).toBe('wonder')
    expect(beatOf(undefined, 'construct')).toBe('any')
    const colours = Object.values(CARDS).map(c => [c.colour, beatOf(c, 'construct')] as const)
    for (const [colour, beat] of colours) {
      if (colour === 'green') expect(beat).toBe('sci')
      if (colour === 'blue') expect(beat).toBe('vp')
      if (colour === 'grey') expect(beat).toBe('grey')
      if (colour === 'purple') expect(beat).toBe('any')
    }
  })
  it('reads the numbers a card gives', () => {
    expect(gainOf(CARDS.guardTower).shields).toBeGreaterThan(0)
    expect(gainOf(CARDS.lumberYard).resources).toEqual(['wood'])
  })
  it('knows the wonder, the pawn and the token loss from the states', () => {
    const { st, slot } = withCard(playing(), 'guardTower')
    const next = constructCard(st, 'eric', slot)!
    const seq = sequenceBetween(st, next, 'eric')!
    expect(seq.pawnFrom).toBe(0)
    expect(seq.pawnTo).toBe(1)
    expect(seq.tokenLoss).toBeUndefined()
    expect(seq.wonderId).toBeUndefined()
    // a token crossed: the one behind it is lost
    const edge: DuelState = { ...st, pawn: 2, militaryTokens: [{ at: 3, coins: 2 }, { at: -3, coins: 2 }] }
    const crossed = constructCard(edge, 'eric', slot)!
    if (crossed.militaryTokens.length < 2) expect(sequenceBetween(edge, crossed, 'eric')!.tokenLoss).toEqual({ who: 'them', coins: 2 })
  })
  it('times the show: about 3.2 s theirs, 2.2 s yours, the pawn walk inside a war card, and no settle after a Wonder', () => {
    const base = { flipped: [], risen: [], coins: { you: false, them: false }, cardId: 'guardTower' }
    const theirs = timingOf({ ...base, what: 'construct', pawnFrom: 0, pawnTo: 1 }, false)
    const yours = timingOf({ ...base, what: 'construct', pawnFrom: 0, pawnTo: 1 }, true)
    expect(theirs.showMs).toBe(3200)
    expect(yours.showMs).toBe(2200)
    expect(theirs.peek).toEqual([1500, 3200])
    expect(yours.peek![1]).toBeLessThanOrEqual(yours.showMs)
    expect(theirs.peek![0]).toBeGreaterThan(theirs.flyAt)
    expect(timingOf({ ...base, what: 'construct', pawnFrom: 1, pawnTo: 1 }, false).peek).toBeNull()
    const w = timingOf({ ...base, what: 'wonder', pawnFrom: 0, pawnTo: 1 }, false)
    expect(w.settleMs).toBe(0)
    expect(w.peek).toBeNull()
    expect(timingOf({ ...base, risen: [3], what: 'construct', pawnFrom: 0, pawnTo: 0, cardId: 'lumberYard' }, true).settleMs).toBeGreaterThan(300)
  })
  it('says what the card was', () => {
    expect(showWords('war', CARDS.guardTower, 'Priya')).toMatchObject({ pill: 'Priya played', kind: 'Military card' })
    expect(showWords('war', CARDS.guardTower, 'Priya').sub).toMatch(/shield/)
    expect(showWords('discard', CARDS.lumberYard, 'You', undefined, true).pill).toBe('You discard')
  })
})
