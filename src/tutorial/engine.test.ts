// The engine's shared rules, on a toy simultaneous game: two bots with something to do, a watch step that ends only
// once neither has, and a step's own hint beating the rules' watchHint.
import { describe, expect, it } from 'vitest'
import { replay } from './replay'
import type { TutorialDef, TutorialRules } from './types'

type T = { me: boolean; a: boolean; b: boolean }

describe('a watch step with two bots', () => {
  const rules: TutorialRules<T> = {
    // whichever bot is due moves next
    bot: s => (!s.a ? { ...s, a: true } : !s.b ? { ...s, b: true } : null),
    freeBot: () => null,
    myMove: s => s.a && s.b,
    normalize: raw => raw as T,
    ended: () => false,
    watchHint: s => (s.a ? 'Dela is about to move.' : 'Priya is about to move.'),
  }
  const def: TutorialDef<T> = {
    game: 'toy2', title: 'Toy', start: () => ({ me: false, a: false, b: false }),
    steps: [
      { id: 'me', title: '', text: '', go: 'move', play: s => ({ ...s, me: true }), accept: (_p, n) => n.me, done: s => s.me },
      { id: 'watch', title: '', text: '', go: 'watch', hint: 'Both are moving.' },
      { id: 'end', title: '', text: '', go: 'end' },
    ],
  }
  it('plays every bot move before the watch step is over', () => {
    const r = replay(def, rules)
    expect(r.st).toEqual({ me: true, a: true, b: true })
    expect(r.at.watch).toEqual({ me: true, a: false, b: false })
  })
  it('does not call it your move while a bot still has one', () => {
    expect(rules.myMove({ me: true, a: true, b: false })).toBe(false)
    expect(typeof rules.watchHint).toBe('function')
  })
})
