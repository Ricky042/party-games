import { describe, expect, it } from 'vitest'
import type { DcPrompt } from '../../../types/dc'
import { mulberry32 } from './rng'
import { ANSWER_KEYS, clampAnswers, DEFAULT_ANSWER_PARAMS, optionScore, sensibleAnswer, type AnswerValues } from './answers'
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
  it('dredgeMax and dredgeEdge change how much is dredged', () => {
    expect(sensibleAnswer(view, dredge(['wlMaash#1', 'wlMongul#1']), rng, v).cards).toEqual(['wlMongul#1'])
    expect([...sensibleAnswer(view, dredge(['wlMaash#1', 'wlMongul#1']), rng, { ...v, p: clampAnswers({ dredgeMax: 2 }) }).cards].sort()).toEqual(['wlMaash#1', 'wlMongul#1'])
    expect(sensibleAnswer(view, dredge(['wlKryb#1']), rng, { ...v, p: clampAnswers({ dredgeEdge: 2.5 }) }).cards).toEqual([])
  })
  // the same Dredge card and the same deck size (two cards left): what is in the deck decides
  const seen = (deck: string[], pile: string[]) => ({ myDeckSize: deck.length, owned: [...deck, ...pile], hand: [], discard: pile, locations: [], played: [] }) as unknown as View
  it('Dredge takes a card back when the deck left is junk, not when it is the good cards', () => {
    expect(sensibleAnswer(seen(['punch#1', 'weakness#1'], ['wlKryb#1']), dredge(['wlKryb#1']), rng, v).cards).toEqual(['wlKryb#1'])
    expect(sensibleAnswer(seen(['wlMaash#1', 'wlMongul#1'], ['wlKryb#1']), dredge(['wlKryb#1']), rng, v).cards).toEqual([])
  })
  it('a Black Lantern front counts as worth destroying, and a Dredge that brings the Crypt lines nearer is worth more', () => {
    // two fronts left (worth 3 by keep, but they flip into the pile): Dredge goes ahead
    expect(sensibleAnswer(seen(['wlAmonSur#1', 'wlBlueBeetle#1'], ['wlKryb#1']), dredge(['wlKryb#1']), rng, { ...v, keep: i => (i === 'wlKryb#1' ? 2.3 : 3) }).cards).toEqual(['wlKryb#1'])
    // an average deck: not worth it, unless the cards destroyed bring a Crypt line nearer
    const even = seen(['wlMaash#2', 'wlMongul#2'], ['wlKryb#1'])
    const flat = { ...v, keep: (i: string) => (i === 'wlKryb#1' ? 3.2 : 3) }
    expect(sensibleAnswer(even, dredge(['wlKryb#1']), rng, flat).cards).toEqual([])
    expect(sensibleAnswer(even, dredge(['wlKryb#1']), rng, { ...flat, cryptGain: () => 2, p: clampAnswers({ cryptPay: 1 }) }).cards).toEqual(['wlKryb#1'])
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
    const p = clampAnswers({ dredgeMax: 7.6, dredgeEdge: -5, junkShift: NaN })
    expect(p.dredgeMax).toBe(3)
    expect(p.dredgeEdge).toBe(-4)
    expect(p.junkShift).toBe(0)
    expect(clampAnswers({ dredgeMax: 1.4 }).dredgeMax).toBe(1)
    expect(clampAnswers()).toEqual(DEFAULT_ANSWER_PARAMS)
  })
})

describe('a bot that knows the top of its deck, and the Crypt lines (decision 458)', () => {
  const dredge = (cards: string[]) => choose({ verb: 'DREDGE', text: 'Dredge 1: you are about to draw.', cards, min: 0, max: 1 })
  // an even deck of three good cards; Kryb in the pile is worth a little more than an average draw
  const mk = (top: string[]) => ({ myDeckSize: 3, deckTop: top, owned: ['wlMaash#2', 'wlMongul#2', 'wlMaash#3', 'wlKryb#1'], hand: [], discard: ['wlKryb#1'], locations: [], played: [] }) as unknown as View
  const flat = { ...v, keep: (i: string) => (i === 'wlKryb#1' ? 3.2 : i.startsWith('punch') ? -1 : 3) }
  it('Dredge takes the card when it knows junk is on top, and not when it knows a good card is', () => {
    const owned = { ...flat }
    const junkTop = { ...mk(['punch#9']), owned: ['punch#9', 'wlMaash#2', 'wlMongul#2', 'wlKryb#1'] } as unknown as View
    expect(sensibleAnswer(junkTop, dredge(['wlKryb#1']), rng, owned).cards).toEqual(['wlKryb#1'])
    expect(sensibleAnswer(mk(['wlMongul#2']), dredge(['wlKryb#1']), rng, owned).cards).toEqual([])
  })
  it('a card that crosses a Crypt line is worth destroying: a Devour flips to eating it', () => {
    const p = choose({ verb: 'DEVOUR', text: 'Ice: Devour 1. You may destroy a card in your hand or discard pile. If it costs 3 or more: +2 Power.', cards: ['wlMaash#1', 'wlMongul#1'] })
    const vals = { ...v, keep: (i: string) => (i === 'wlMaash#1' ? 5 : 6) }
    expect(sensibleAnswer(view, p, rng, vals).cards).toEqual([])
    expect(sensibleAnswer(view, p, rng, { ...vals, cryptGain: cs => (cs.length === 1 && cs[0] === 'wlMaash#1' ? 4 : 0) }).cards).toEqual(['wlMaash#1'])
  })
  it('surveil ordering puts the junk on top with a Dredge card in the pile, the best on top without', () => {
    const order = choose({ verb: 'ON TOP', ordered: true, text: 'Qward: put these back on top of your deck. The first you pick ends up on top.', cards: ['wlMaash#1', 'punch#1'], min: 2, max: 2 })
    const withDredge = { myDeckSize: 5, discard: ['wlDarkSummons#1'] } as unknown as View
    expect(sensibleAnswer(withDredge, order, rng, v).cards).toEqual(['punch#1', 'wlMaash#1'])
    expect(sensibleAnswer(view, order, rng, v).cards).toEqual(['wlMaash#1', 'punch#1'])
  })
  it('a Mill line short by one bins one more card', () => {
    // Blue Lantern Ring (Mill 3) is resolving with Mill at 1: surveil 2 can bin one to reach it, but not two
    const sv = choose({ cardId: 'wlBlueRing', text: 'Blue Lantern Ring: surveil 2. Put any of these into your discard pile.', cards: ['wlKryb#1', 'wlMaash#1'], min: 0, max: 2 })
    const w = { ...v, hold: (i: string) => (i === 'wlKryb#1' ? 2.0 : 5) }
    const mill = (n: number) => ({ myTurn: true, mill: n, hand: [], played: ['wlBlueRing#0'], myDeckSize: 9 }) as unknown as View
    expect(sensibleAnswer(mill(2), sv, rng, w).cards).toEqual(['wlKryb#1'])
    expect(sensibleAnswer(mill(0), sv, rng, w).cards).toEqual([])
  })
})

describe('trophy or weapon (War of Light)', () => {
  const spoils: DcPrompt = { kind: 'option', cardId: 'wlSvKrona', by: 'p0', text: '', cards: [], min: 0, max: 0, show: ['wlSvKrona#0'], options: [{ id: 'trophy', label: 'TROPHY' }, { id: 'weapon', label: 'WEAPON' }] }
  const vw = (left: number) => ({ superVillainsLeft: left, owned: ['punch#1', 'punch#2', 'wlMaash#1'] }) as unknown as View
  const strong = { ...v, keep: (i: string) => (i.startsWith('wlSv') ? 12 : worth[i] ?? 3) }
  const weak = { ...v, keep: (i: string) => (i.startsWith('wlSv') ? 2 : worth[i] ?? 3) }
  it('takes a strong one as a weapon early, keeps it as a trophy late', () => {
    expect(sensibleAnswer(vw(6), spoils, rng, strong).option).toBe('weapon')
    expect(sensibleAnswer(vw(2), spoils, rng, strong).option).toBe('trophy')
  })
  it('keeps a trophy when the card adds little to the deck', () => {
    expect(sensibleAnswer(vw(6), spoils, rng, weak).option).toBe('trophy')
  })
  it('the thresholds move it', () => {
    expect(sensibleAnswer(vw(6), spoils, rng, { ...strong, p: clampAnswers({ weaponLate: 7 }) }).option).toBe('trophy')
    expect(sensibleAnswer(vw(6), spoils, rng, { ...strong, p: clampAnswers({ weaponPace: 0 }) }).option).toBe('trophy')
    expect(sensibleAnswer(vw(2), spoils, rng, { ...strong, p: clampAnswers({ weaponLate: 0, weaponEdge: 0 }) }).option).toBe('weapon')
  })
})

describe('tuned answer keys', () => {
  it('every key in the Master model\'s answers is one the bots read', async () => {
    const master = (await import('./tuned/wolMaster.json')).default as { answers?: Record<string, number> }
    for (const k of Object.keys(master.answers ?? {})) expect(ANSWER_KEYS as string[]).toContain(k)
  })
})
