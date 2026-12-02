// Every registered tutorial: its shape (ids, steps, routes), and, for every part whose move steps all carry a `play`,
// the whole script played through the real rules. Middle-earth's and DC's first two parts are played by their own
// tests (lotr*.test.ts, dc*.test.ts), which came before `play`.

import { describe, expect, it } from 'vitest'
import { GAMES } from '../design/games'
import { TUTORIALS, parseTutorialHash, partHash } from './registry'
import { replay } from './replay'
import type { TutorialDef, TutorialRules } from './types'

const OWN_TESTS = new Set(['lotr', 'lotr2', 'dc', 'dc2'])

describe('the tutorial registry', () => {
  it('names real games, and every part keeps its progress apart', () => {
    const ids = new Set(GAMES.map(g => g.id))
    for (const e of TUTORIALS) expect(ids.has(e.id), e.id).toBe(true)
    const keys = TUTORIALS.flatMap(e => e.parts.map(p => p.def.game))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('every script is well formed', () => {
    for (const e of TUTORIALS) for (const p of e.parts) {
      const d = p.def
      const sids = d.steps.map(s => s.id)
      expect(new Set(sids).size, `${d.game}: unique step ids`).toBe(sids.length)
      expect(d.steps[d.steps.length - 1].go, `${d.game} ends with an end step`).toBe('end')
      for (const s of d.steps) if (s.go === 'move' && !s.until) expect(s.done, `${d.game}/${s.id} says when it's done`).toBeTypeOf('function')
    }
  })

  it('routes there and back', () => {
    for (const e of TUTORIALS) e.parts.forEach((_, i) => expect(parseTutorialHash(partHash(e.id, i + 1))).toEqual({ id: e.id, part: i + 1 }))
    expect(parseTutorialHash('#/tutorials')).toBeNull()
  })

  for (const e of TUTORIALS) for (const p of e.parts) {
    if (OWN_TESTS.has(p.def.game)) continue
    it(`plays ${p.def.game} through the rules`, () => {
      const r = replay(p.def as TutorialDef<unknown>, e.rules as TutorialRules<unknown>)
      expect(r.ids).toEqual(p.def.steps.map(s => s.id))
    })
  }
})

describe('the replayer', () => {
  type T = { n: number; turn: 'me' | 'them' }
  const rules: TutorialRules<T> = {
    bot: s => (s.turn === 'them' ? { n: s.n + 10, turn: 'me' } : null),
    freeBot: () => null,
    myMove: s => s.turn === 'me',
    normalize: raw => raw as T,
    ended: () => false,
    watchHint: '',
  }
  const def = (play: ((s: T) => T | null) | undefined): TutorialDef<T> => ({
    game: 'toy', title: 'Toy', start: () => ({ n: 0, turn: 'me' }),
    steps: [
      { id: 'hi', title: '', text: '', go: 'next' },
      { id: 'add', title: '', text: '', go: 'move', play, accept: (a, b) => b.n === a.n + 1, done: s => s.turn === 'them' },
      { id: 'watch', title: '', text: '', go: 'watch' },
      { id: 'end', title: '', text: '', go: 'end' },
    ],
  })

  it('plays a script through', () => {
    const r = replay(def(s => ({ n: s.n + 1, turn: 'them' })), rules)
    expect(r.st.n).toBe(11)
    expect(r.ids).toEqual(['hi', 'add', 'watch', 'end'])
    expect(r.at.watch.n).toBe(1)
  })

  it('names the step that breaks', () => {
    expect(() => replay(def(undefined), rules)).toThrow(/add: a move step with no play/)
    expect(() => replay(def(() => null), rules)).toThrow(/add: the move it plays is not allowed/)
    expect(() => replay(def(s => ({ n: s.n + 2, turn: 'them' })), rules)).toThrow(/add: the step turns away its own move/)
    expect(() => replay(def(s => ({ n: s.n + 1, turn: 'me' })), rules)).toThrow(/add: not done after/)
    const stuck = { ...rules, bot: () => null }
    expect(() => replay(def(s => ({ n: s.n + 1, turn: 'them' })), stuck)).toThrow(/watch: the opponent has no move/)
  })
})
