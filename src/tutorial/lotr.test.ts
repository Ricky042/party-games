import { describe, expect, it } from 'vitest'
import type { LotrState } from '../types/lotr'
import { CARDS } from '../data/lotrCards'
import { cardPrice, choose, isAvailable, playCard, stepRegions } from '../utils/lotrLogic'
import { seeded } from '../screens/lotrLabScenarios'
import { LOTR_TUTORIAL, TUT_ME, TUT_THEM, lotrTutorialStart, priyaMove } from './lotr'

const rng = seeded(3)

/** Priya plays until it's your move and nothing is left to choose. */
function priyaTurn(st: LotrState): LotrState {
  let s = st
  for (let k = 0; k < 10 && !(s.turn === TUT_ME && !s.steps.length); k++) {
    const n = priyaMove(s)
    expect(n, `Priya has a move at ${k}`).not.toBeNull()
    s = n!
  }
  expect(s.turn).toBe(TUT_ME)
  return s
}

/** The whole script, step by step, as the screen would make it. */
function playThrough(): { st: LotrState; seen: string[] } {
  let st = LOTR_TUTORIAL.start()
  const seen: string[] = []
  for (const step of LOTR_TUTORIAL.steps) {
    seen.push(step.id)
    if (step.go === 'watch') { st = priyaTurn(st); continue }
    if (step.go !== 'move') continue
    let next: LotrState | null
    if (step.id.startsWith('play-')) {
      const id = step.id.slice(5)
      const i = st.layout.findIndex(s => s.cardId === id)
      expect(isAvailable(st, i) && st.layout[i].faceUp, `${id} can be taken`).toBe(true)
      expect(cardPrice(st, TUT_ME, CARDS[id]).total, `${id} is affordable`).toBeLessThanOrEqual(st.players[TUT_ME].coins)
      next = playCard(st, TUT_ME, i, rng)
    } else {
      const s = st.steps[0]
      expect(s?.by, `${step.id} has a choice of yours`).toBe(TUT_ME)
      next = choose(st, TUT_ME, { region: stepRegions(st, s)[0] }, rng)
    }
    expect(next, step.id).not.toBeNull()
    expect(step.accept!(st, next!), `${step.id} accepts the move asked for`).toBe(true)
    expect(step.done!(next!), `${step.id} is done`).toBe(true)
    st = next!
  }
  return { st, seen }
}

describe('Duel for Middle-earth tutorial', () => {
  it('rigs the front row and keeps a real chapter I deal', () => {
    const st = lotrTutorialStart('Ana')
    const front = st.layout.map((s, i) => ({ s, i })).filter(({ i }) => isAvailable(st, i)).sort((a, b) => a.s.x - b.s.x).map(({ s }) => s.cardId)
    expect(front).toEqual(['c1-units-helmet', 'c1-coins-c', 'c1-units-sword', 'c1-leadership', 'c1-hobbits', 'c1-quest-horse'])
    const all = [...st.layout.map(s => s.cardId), ...st.discard].sort()
    expect(new Set(all).size).toBe(23)
    expect(all.every(id => CARDS[id].chapter === 1)).toBe(true)
    expect(st.players[TUT_ME].side).toBe('fellowship')
    expect(st.turn).toBe(TUT_THEM)
    expect(st.players[TUT_ME].name).toBe('Ana')
  })

  it('plays every step through the rules, and leaves the chapter to play on', () => {
    const { st, seen } = playThrough()
    expect(seen.length).toBe(LOTR_TUTORIAL.steps.length)
    expect(st.phase).toBe('playing')
    expect(st.chapter).toBe(1)
    const me = st.players[TUT_ME]
    expect(me.cards).toEqual(['c1-units-sword', 'c1-leadership', 'c1-hobbits', 'c1-quest-horse'])
    expect(me.quest).toBe(1)
    expect(me.coins).toBe(2)
    // the guided moves are the ones the text describes: free, free, free (Leadership), then 1 for the missing Strength
    expect(st.turn).toBe(TUT_THEM)
  })

  it('Priya never takes one of your cards', () => {
    let st = LOTR_TUTORIAL.start()
    for (const step of LOTR_TUTORIAL.steps) {
      if (step.go === 'watch') {
        const before = st.layout.filter(s => s.taken).length
        st = priyaTurn(st)
        expect(st.layout.filter(s => s.taken).length).toBe(before + 1)
      } else if (step.id.startsWith('play-')) {
        const id = step.id.slice(5)
        expect(st.layout.find(s => s.cardId === id)?.taken).toBe(false)
        st = playCard(st, TUT_ME, st.layout.findIndex(s => s.cardId === id), rng)!
        if (st.steps[0]?.by === TUT_ME) st = choose(st, TUT_ME, { region: stepRegions(st, st.steps[0])[0] }, rng)!
      }
    }
  })

  it('a wrong move is turned away', () => {
    const step = LOTR_TUTORIAL.steps.find(s => s.id === 'play-c1-units-sword')!
    let st = priyaTurn(LOTR_TUTORIAL.start())
    const other = st.layout.findIndex(s => s.cardId === 'c1-leadership')
    st = { ...st }
    expect(step.accept!(st, playCard(st, TUT_ME, other, rng)!)).toBe(false)
  })
})
