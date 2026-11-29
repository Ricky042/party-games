import { describe, expect, it } from 'vitest'
import { dcCard } from '../../../data/dcCards'
import { WL_HEROES } from '../../../data/dcWolCards'
import { cardOf } from '../../../utils/dcLogic'
import { CARD_IDS } from '../../../utils/dc/ml/encode'
import { cardKeywords } from '../../../utils/dc/ml/features'
import type { Row, SeatRow } from '../pool'
import type { SeatStats } from '../runGame'
import { buyShares, cardLifts, colourOf, commanderLifts, discoveryMd, engineOf, keywordsOf, pairLifts } from './discover'

/** A two-player game: what each seat owned, the first seat winning. */
const game = (g: number, a: string[], b: string[], more: Partial<Row> = {}): Row => ({
  g, n: 2, seed: 1, end: 'sv', turns: 10, moves: 100,
  s: [{ b: 'cand', h: 'x', w: 1, vp: 10, vb: 0, sv: 0, pos: 0, own: a }, { b: 'cand', h: 'y', w: 0, vp: 5, vb: 0, sv: 0, pos: 1, own: b }], ...more,
})

describe('War of Light discoveries: card lifts', () => {
  const rows = [game(0, ['good', 'good', 'both', 'weakness', 'wlSvKrona'], ['bad', 'both']), game(1, ['good', 'both'], ['bad', 'both', 'rare']),
    game(2, ['bad'], ['good'], { issue: 'x' })]

  it('is the win share of the seats owning a card, in fair shares, less all the seats\'', () => {
    expect(cardLifts(rows, () => true, 2)).toEqual([{ id: 'good', seats: 2, lift: 1 }, { id: 'both', seats: 4, lift: 0 }, { id: 'bad', seats: 2, lift: -1 }])
  })

  it('counts only the seats picked, and cards enough of them owned', () => {
    expect(cardLifts(rows, s => s.pos === 1, 1).map(l => [l.id, l.seats])).toEqual([['bad', 2], ['both', 2], ['rare', 1]])
    expect(cardLifts(rows, s => s.b === 'other', 1)).toEqual([])
    expect(cardLifts(rows, () => true, 5)).toEqual([])
  })

  it('does the same for two cards owned together, each pair once', () => {
    expect(pairLifts(rows, () => true, 2)).toEqual([{ id: 'both+good', seats: 2, lift: 1 }, { id: 'bad+both', seats: 2, lift: -1 }])
  })

  it('and for the commanders', () => {
    expect(commanderLifts(rows, () => true, 2)).toEqual([{ id: 'x', seats: 2, lift: 1 }, { id: 'y', seats: 2, lift: -1 }])
    expect(commanderLifts(rows, () => true)).toEqual([])
  })
})

describe('War of Light discoveries: a rival beside the seats at its table', () => {
  const mill = CARD_IDS.find(id => id && cardKeywords(id).has('Mill'))!
  const red = CARD_IDS.find(id => id && dcCard(id).wl?.colour === 'red' && !cardKeywords(id).has('Mill'))!
  const stats = (buys: string[]): SeatStats => ({ turns: 5, buys: buys.map((id, i) => [i + 1, id] as const), called: -1, powerTotal: 20 }) as unknown as SeatStats
  const seat = (b: string, h: string, w: number, buys: string[]): SeatRow => ({ b, h, w, vp: 1, vb: 0, sv: 0, pos: 0, own: buys.filter(id => id !== 'vp'), st: stats(buys) })
  const hero = WL_HEROES[0]
  const rows: Row[] = Array.from({ length: 12 }, (_, g) => ({ g, n: 2, seed: 1, end: 'sv' as const, turns: 10, moves: 100,
    s: [seat('ra', hero.id, g < 9 ? 1 : 0, [mill, mill, 'vp', red]), seat('main', WL_HEROES[1].id, g < 9 ? 0 : 1, [red])] }))

  it('says what share of each side\'s cards have a keyword or a colour', () => {
    const keys = buyShares(rows, s => s.b === 'ra', s => s.b === 'main', keywordsOf)
    expect(keys.find(k => k.key === 'Mill')).toEqual({ key: 'Mill', mine: 2 / 3, theirs: 0 })
    const colours = buyShares(rows, s => s.b === 'ra', s => s.b === 'main', colourOf)
    expect(colours.find(k => k.key === 'red')!.theirs).toBe(1)
    expect(buyShares(rows, () => false, () => false, keywordsOf)).toEqual([])
  })

  it('and what share are each engine\'s own, its partners aside', () => {
    const engines = buyShares(rows, s => s.b === 'ra', s => s.b === 'main', engineOf)
    expect(engines.find(e => e.key === 'mill')).toEqual({ key: 'mill', mine: 2 / 3, theirs: 0 })
    // Mill feeds undying, which does not make a Mill card one of undying's own
    const feeder = CARD_IDS.find(id => id && cardKeywords(id).has('Mill') && !cardKeywords(id).has('Undying') && !cardKeywords(id).has('PilePlay'))!
    expect(engineOf(feeder)).toContain('mill')
    expect(engineOf(feeder)).not.toContain('undying')
  })

  it('writes the report: play, keywords, colours, engines, commanders, cards and pairs', () => {
    const md = discoveryMd(rows, 'ra', 'main', 5)
    for (const title of ['## How it plays, beside main', '### Keywords', '### Colours', '### Engines', '### Commanders', '### Cards', '### Pairs of cards']) expect(md).toContain(title)
    expect(md).toContain('| Mill | 67% | 0% |')
    expect(md).toContain(`| ${cardOf(hero.cmd).name} | +0.00 | 12 |`)
    expect(md).toContain(`${cardOf(mill).name}`)
    expect(discoveryMd(rows, 'ra', 'main')).toContain('None had by 40 of its seats.')
  })
})
