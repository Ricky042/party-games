import { describe, expect, it } from 'vitest'
import type { Choice, LotrState } from '../types/lotr'
import { CARDS } from '../data/lotrCards'
import { cardPrice, choose, isAvailable, playCard, regionsHeld, stepRegions, takeLandmark } from '../utils/lotrLogic'
import { findDanger } from '../components/lotr/TableV2'
import { seeded } from '../screens/lotrLabScenarios'
import { TUT_ME, TUT_THEM, priyaMove } from './lotr'
import { LOTR_TUTORIAL_2, lotrChapter2, lotrChapter3 } from './lotr2'

const rng = seeded(5)

function priyaTurn(st: LotrState): LotrState {
  let s = st
  for (let k = 0; k < 10 && !(s.turn === TUT_ME && !s.steps.length); k++) {
    const n = priyaMove(s)
    expect(n, `Priya has a move at ${k}`).not.toBeNull()
    s = n!
  }
  return s
}

/** A player following the guide: the Region it names, or the first one offered. */
function answer(id: string, st: LotrState): Choice {
  const s = st.steps[0]
  if (s.kind === 'tokens') return { token: s.options[0] }
  const regions = stepRegions(st, s)
  const want = id === 'remove' || id === 'win' ? 'rhovanion' : id === 'units' ? 'mordor' : regions[0]
  expect(regions, `${id} offers ${want}`).toContain(want)
  return { region: want }
}

function playThrough() {
  let st = LOTR_TUTORIAL_2.start()
  const seen: Record<string, LotrState> = {}
  for (const step of LOTR_TUTORIAL_2.steps) {
    if (step.table) st = step.table()
    seen[step.id] = st
    if (step.go === 'watch') { st = priyaTurn(st); continue }
    if (step.go !== 'move') continue
    let next: LotrState | null
    if (step.id.startsWith('play-')) {
      const id = step.id.slice(5)
      const i = st.layout.findIndex(s => s.cardId === id)
      expect(isAvailable(st, i) && st.layout[i].faceUp, `${id} can be taken`).toBe(true)
      expect(cardPrice(st, TUT_ME, CARDS[id]).total, `${id} is affordable`).toBeLessThanOrEqual(st.players[TUT_ME].coins)
      next = playCard(st, TUT_ME, i, rng)
    } else if (step.id === 'landmark') {
      next = takeLandmark(st, TUT_ME, 'minasTirith', rng)
    } else {
      expect(st.steps[0]?.by, `${step.id} has a choice of yours`).toBe(TUT_ME)
      next = choose(st, TUT_ME, answer(step.id, st), rng)
    }
    expect(next, step.id).not.toBeNull()
    expect(step.accept!(st, next!), `${step.id} accepts it`).toBe(true)
    expect(step.done!(next!), `${step.id} is done`).toBe(true)
    st = next!
  }
  return { st, seen }
}

describe('Duel for Middle-earth tutorial, part two', () => {
  it('rigs chapter II: your two cards open, both free by their chains', () => {
    const st = lotrChapter2()
    expect(st.chapter).toBe(2)
    expect(st.turn).toBe(TUT_ME)
    for (const id of ['c2-units-axe', 'c2-hobbits']) {
      const i = st.layout.findIndex(s => s.cardId === id)
      expect(isAvailable(st, i)).toBe(true)
      expect(cardPrice(st, TUT_ME, CARDS[id]).total).toBe(0)
    }
  })

  it('rigs chapter III one Region short, with the strip up', () => {
    const st = lotrChapter3()
    expect(st.chapter).toBe(3)
    expect(regionsHeld(st, TUT_ME).length).toBe(6)
    expect(findDanger(st, TUT_ME, TUT_THEM)?.who).toBe('me')
  })

  it('plays both chapters through the rules, to a win in all seven Regions', () => {
    const { st, seen } = playThrough()
    expect(seen.kept.players[TUT_ME].tokens.length).toBe(1)
    expect(seen.fortress.fortresses.gondor).toContain(TUT_ME)
    expect(st.phase).toBe('ended')
    expect(st.winner).toEqual({ id: TUT_ME, by: 'conquest' })
  })
})
