import { describe, expect, it } from 'vitest'
import type { DcPrompt } from '../../../types/dc'
import { mulberry32 } from './rng'
import { clampAnswers, DEFAULT_ANSWER_PARAMS, optionScore, sensibleAnswer, type AnswerValues } from './answers'
import type { View } from './types'

const view = { myDeckSize: 20 } as unknown as View
const rng = mulberry32(1)
// values by card id: a Punch and a Weakness are junk, a Madness card is cheap to let go, the rest are worth keeping
const worth: Record<string, number> = { 'punch#1': -1, 'weakness#1': -1, 'wlFearGas#1': 2.5, 'wlMaash#1': 5, 'wlKryb#1': 2.3, 'wlMongul#1': 6 }
const v: AnswerValues = { keep: i => worth[i] ?? 3, hold: i => (i === 'wlFearGas#1' ? 0.9 : worth[i] ?? 3) }
const choose = (o: Partial<DcPrompt>): DcPrompt => ({ kind: 'choose', cardId: 'x', by: 'p0', text: '', cards: [], min: 0, max: 1, ...o })

describe('bot answers', () => {
  it('surveil bins the junk and the Madness card cheap to let go, and keeps the dear ones', () => {
    const a = sensibleAnswer(view, choose({ text: 'Qward: surveil 2. Put any of these into your discard pile; the rest go back on top.', cards: ['punch#1', 'wlFearGas#1', 'wlMaash#1'], min: 0, max: 3 }), rng, v)
    expect([...a.cards].sort()).toEqual(['punch#1', 'wlFearGas#1'])
  })
  it('a discard cost takes the Madness card before a dearer card; an optional one only junk', () => {
    const must = sensibleAnswer(view, choose({ verb: 'DISCARD', text: 'Kryb: discard a card.', cards: ['wlMaash#1', 'wlFearGas#1', 'wlMongul#1'], min: 1, max: 1 }), rng, v)
    expect(must.cards).toEqual(['wlFearGas#1'])
    const may = sensibleAnswer(view, choose({ verb: 'DISCARD', text: 'you may discard a card.', cards: ['wlMaash#1', 'wlMongul#1'], min: 0, max: 1 }), rng, v)
    expect(may.cards).toEqual([])
  })
  it('devour destroys fodder that meets the cost and is not wanted, else junk, else nothing', () => {
    const p = choose({ verb: 'DEVOUR', text: 'Ice: Devour 1. You may destroy a card in your hand or discard pile. If it costs 3 or more: +2 Power.', cards: ['punch#1', 'wlMaash#1'] })
    expect(sensibleAnswer(view, p, rng, v).cards).toEqual(['punch#1'])
    expect(sensibleAnswer(view, { ...p, cards: ['wlMaash#1', 'wlMongul#1'] }, rng, v).cards).toEqual([])
  })
  it('a gain or take gives the best card, an attack on me costs the worst', () => {
    expect(sensibleAnswer(view, choose({ verb: 'GAIN', text: 'gain a card costing 5 or less from the Line-Up.', cards: ['wlKryb#1', 'wlMaash#1'], min: 1 }), rng, v).cards).toEqual(['wlMaash#1'])
    expect(sensibleAnswer(view, choose({ verb: 'ON TOP', text: 'X: put a card from your hand on top of your deck.', cards: ['wlMaash#1', 'weakness#1'], min: 1 }), rng, v).cards).toEqual(['weakness#1'])
  })
  it('options are weighed by their label', () => {
    expect(optionScore('Draw a card')).toBeGreaterThan(optionScore('Discard a card'))
    const a = sensibleAnswer(view, { kind: 'option', cardId: 'x', by: 'p0', text: '', cards: [], min: 1, max: 1, options: [{ id: 'bad', label: 'Each foe gains a Weakness' }, { id: 'good', label: '+2 Power' }] }, rng, v)
    expect(a.option).toBe('good')
  })
})

describe('answer thresholds (AnswerParams)', () => {
  const dredge = (cards: string[]) => choose({ verb: 'DREDGE', text: 'Dredge: you are about to draw 2 cards.', cards, min: 0, max: 2 })
  const prompts: DcPrompt[] = [
    choose({ text: 'Qward: surveil 2.', cards: ['punch#1', 'wlFearGas#1', 'wlMaash#1'], min: 0, max: 3 }),
    choose({ verb: 'DISCARD', text: 'you may discard a card.', cards: ['wlMaash#1', 'wlFearGas#1'], min: 0, max: 1 }),
    choose({ verb: 'DEVOUR', text: 'Devour. If it costs 3 or more: +2 Power.', cards: ['punch#1', 'wlMaash#1'] }),
    choose({ text: 'Discard a card or gain a Weakness.', cards: ['wlKryb#1', 'wlMaash#1'], min: 0, max: 1 }),
    dredge(['wlMaash#1', 'wlMongul#1']),
  ]
  it('the defaults play exactly as before', () => {
    for (const deck of [20, 5]) for (const pr of prompts) {
      const vw = { myDeckSize: deck } as unknown as View
      expect(sensibleAnswer(vw, pr, mulberry32(3), { ...v, p: DEFAULT_ANSWER_PARAMS })).toEqual(sensibleAnswer(vw, pr, mulberry32(3), v))
    }
  })
  it('dredgeMax and dredgeDeck change how much is dredged and when', () => {
    expect(sensibleAnswer(view, dredge(['wlMaash#1', 'wlMongul#1']), rng, v).cards).toEqual(['wlMongul#1'])
    expect([...sensibleAnswer(view, dredge(['wlMaash#1', 'wlMongul#1']), rng, { ...v, p: clampAnswers({ dredgeMax: 2 }) }).cards].sort()).toEqual(['wlMaash#1', 'wlMongul#1'])
    const small = { myDeckSize: 5 } as unknown as View
    expect(sensibleAnswer(small, dredge(['wlMongul#1']), rng, v).cards).toEqual([])
    expect(sensibleAnswer(small, dredge(['wlMongul#1']), rng, { ...v, p: clampAnswers({ dredgeDeck: 0 }) }).cards).toEqual(['wlMongul#1'])
  })
  it('the Madness edge and the junk line move what is discarded and binned', () => {
    const may = choose({ verb: 'DISCARD', text: 'you may discard a card.', cards: ['wlFearGas#1'], min: 0, max: 1 })
    const edge = { ...v, hold: (i: string) => worth[i] ?? 3, madnessEdge: () => -0.5 }
    expect(sensibleAnswer(view, may, rng, edge).cards).toEqual([])
    expect(sensibleAnswer(view, may, rng, { ...edge, p: clampAnswers({ madnessEdge: -1 }) }).cards).toEqual(['wlFearGas#1'])
    const sv = choose({ text: 'surveil 2.', cards: ['wlKryb#1', 'wlMaash#1'], min: 0, max: 2 })
    expect(sensibleAnswer(view, sv, rng, v).cards).toEqual([])
    expect(sensibleAnswer(view, sv, rng, { ...v, p: clampAnswers({ junkShift: 1.2 }) }).cards).toEqual(['wlKryb#1'])
  })
  it('clampAnswers fills, clamps and rounds', () => {
    const p = clampAnswers({ dredgeMax: 7.6, dredgeLate: -3, junkShift: NaN })
    expect(p.dredgeMax).toBe(3)
    expect(p.dredgeLate).toBe(0)
    expect(p.junkShift).toBe(0)
    expect(clampAnswers({ dredgeDeck: 5.4 }).dredgeDeck).toBe(5)
    expect(clampAnswers()).toEqual(DEFAULT_ANSWER_PARAMS)
  })
})
