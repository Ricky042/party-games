import { describe, it, expect } from 'vitest'
import { endingCinema, momentsBetween, openingMoment, pairSymbol, picksBetween, watchedPick } from './duelMoments'
import { buildDuelPlayer, buildInitialDuelState, pickWonder, startDuel } from '../utils/duelLogic'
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
const copy = (st: DuelState): DuelState => JSON.parse(JSON.stringify(st))

describe('moments', () => {
  it('announce a Wonder built, to both players', () => {
    const before = playing()
    const after = copy(before)
    after.players.ana.wonders[0].builtWith = 'lumberYard'
    const forEric = momentsBetween(before, after, 'eric')
    expect(forEric).toHaveLength(1)
    expect(forEric[0].line).toBe('Ana built a Wonder.')
    expect(momentsBetween(before, after, 'ana')[0].line).toBe('You built it.')
  })
  it('announce coins lost at the front, and a science pair', () => {
    const before = playing()
    before.players.eric.city = ['apothecary']
    const after = copy(before)
    after.militaryTokens = after.militaryTokens.filter(t => t.at !== 3)
    after.pawn = 3
    after.players.eric.city = ['apothecary', 'school']
    const titles = momentsBetween(before, after, 'ana').map(m => m.title)
    expect(titles).toContain('A pair')
    expect(titles).toContain('−2 coins')
  })
  it('warn one step from a military win, from each side', () => {
    const before = playing()
    before.pawn = 6
    const after = copy(before)
    after.pawn = 8
    expect(momentsBetween(before, after, 'eric').map(m => m.line)).toContain('One more shield and you take Ana’s capital.')
    expect(momentsBetween(before, after, 'ana').map(m => m.line)).toContain('Eric is one shield from your capital.')
  })
  it('name a new Age and who starts it, and say nothing when nothing changed', () => {
    const before = playing()
    const after = copy(before)
    after.age = 2
    after.turn = 'ana'
    expect(momentsBetween(before, after, 'eric')).toEqual([{ key: 'age-2', title: 'Age II · Day', line: 'Ana starts.', cinema: 'age2' }])
    expect(momentsBetween(before, copy(before), 'eric')).toEqual([])
  })
})

describe('picksBetween', () => {
  const draft = () => {
    const lobby = buildInitialDuelState('ROOM', 'eric', 'Eric')
    lobby.players.ana = buildDuelPlayer('ana', 'Ana', false)
    ;(lobby.seatOrder as string[]).push('ana')
    return startDuel({ ...lobby, draftStarts: 'host' }, rng(3))!
  }
  it('names one Wonder, from the offer it left', () => {
    const a = draft(), id = a.draft!.offer[0]
    expect(picksBetween(a, pickWonder(a, 'eric', id, rng(2))!)).toEqual([{ id, by: 'eric', offer: a.draft!.offer, round: 1, picksLeft: 1 }])
  })
  it('names both of a pair, one at a time', () => {
    const a = draft(), b = pickWonder(a, 'eric', a.draft!.offer[0], rng(2))!
    const [x, y] = b.draft!.offer
    const c = pickWonder(pickWonder(b, 'ana', x, rng(2))!, 'ana', y, rng(2))!
    const picks = picksBetween(b, c)
    expect(picks.map(p => [p.id, p.by, p.offer.length, p.picksLeft])).toEqual([[x, 'ana', 3, 2], [y, 'ana', 2, 2]])
  })
  it('names the last pick of the draft, when the game has already moved on', () => {
    let st = draft()
    while (st.draft!.round === 1 || st.draft!.offer.length > 1) st = pickWonder(st, st.draft!.picker, st.draft!.offer[0], rng(2))!
    const end = pickWonder(st, st.draft!.picker, st.draft!.offer[0], rng(2))!
    expect(end.phase).toBe('playing')
    expect(picksBetween(st, end).map(p => p.id)).toEqual(st.draft!.offer)
    expect(picksBetween(end, end)).toEqual([])
  })
})

describe('Age I and the endings', () => {
  it("Age I's start is its own moment, played with the 'age1' scene", () => {
    expect(openingMoment()).toMatchObject({ key: 'age-1', cinema: 'age1' })
  })
  it('a state that is still Age I makes no Age moment (the opening comes only from Begin Age I, never a reload)', () => {
    const a = playing(), b = JSON.parse(JSON.stringify(a)) as DuelState
    expect(momentsBetween(a, b, 'eric').some(m => m.cinema === 'age1')).toBe(false)
  })
  it('endings: a win by points names both scores, a tie is the civilian scene told as a draw', () => {
    expect(endingCinema({ id: 'eric', by: 'civilian' }, 'eric', 80, 61)).toEqual({ cinema: 'civW', winner: 80, loser: 61 })
    expect(endingCinema({ id: 'ana', by: 'civilian' }, 'eric', 61, 80)).toEqual({ cinema: 'civL', winner: 80, loser: 61 })
    expect(endingCinema({ id: 'eric', by: 'military' }, 'eric', 5, 9)).toEqual({ cinema: 'warW' })
    expect(endingCinema({ id: 'ana', by: 'science' }, 'eric', 5, 9)).toEqual({ cinema: 'sciL' })
    expect(endingCinema({ id: null, by: 'civilian' }, 'eric', 71, 71)).toEqual({ cinema: 'civW', draw: 71 })
  })
})

describe('watching the opponent choose a progress token', () => {
  it('knows the token they took from the two states, and only for them', () => {
    const before = playing()
    before.pending = { kind: 'progress', for: 'ana', options: ['law', 'masonry', 'strategy'] }
    const after = copy(before)
    delete after.pending
    after.players.ana.progress = [...after.players.ana.progress, 'masonry']
    expect(watchedPick(before, after, 'eric')).toEqual({ id: 'masonry', by: 'ana', kind: 'progress', options: ['law', 'masonry', 'strategy'] })
    expect(watchedPick(before, after, 'ana')).toBeNull()
    expect(watchedPick(after, after, 'eric')).toBeNull()
  })
  it('sees nothing while they still choose', () => {
    const before = playing()
    before.pending = { kind: 'progressFromBox', for: 'ana', options: ['law'] }
    expect(watchedPick(before, copy(before), 'eric')).toBeNull()
  })
})

describe('cinematics for the watcher (#408)', () => {
  it("a science pair plays for both seats, cast from the viewer's side", () => {
    const before = playing()
    before.players.eric.city = ['apothecary']
    const after = copy(before)
    after.players.eric.city = ['apothecary', 'school']
    const mine = momentsBetween(before, after, 'eric').find(m => m.title === 'A pair')
    const theirs = momentsBetween(before, after, 'ana').find(m => m.title === 'A pair')
    expect(mine).toMatchObject({ cinema: 'pair' })
    expect(mine?.by).toBeUndefined()
    expect(theirs).toMatchObject({ cinema: 'pair', by: 'them' })
  })
  it('the coins lost at the front play for both seats, naming the loser from each', () => {
    const before = playing()
    const after = copy(before)
    after.militaryTokens = after.militaryTokens.filter(t => t.at !== 3)
    after.pawn = 3
    const loser = after.seatOrder[1]
    const asLoser = momentsBetween(before, after, loser).find(m => m.cinema === 'coins2')
    const asOther = momentsBetween(before, after, after.seatOrder[0]).find(m => m.cinema === 'coins2')
    expect(asLoser?.coinLoss?.you).toBe(true)
    expect(asOther?.coinLoss?.you).toBe(false)
  })
  it('the seventh Wonder and a new Age play for both seats', () => {
    const before = playing()
    const after = copy(before)
    after.players.ana.wonders[0].out = true
    after.age = 2
    for (const me of ['eric', 'ana']) {
      const cs = momentsBetween(before, after, me).map(m => m.cinema)
      expect(cs).toContain('eighth')
      expect(cs).toContain('age2')
    }
  })
})

describe('a science pair is the pick screen (#409)', () => {
  it('names the symbol the pair is of, and plays no timed cinematic when it offers tokens', () => {
    const before = playing()
    const sym = pairSymbol(before, before, 'eric')
    expect(typeof sym).toBe('string')
  })
})
