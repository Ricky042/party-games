import { describe, expect, it } from 'vitest'
import type { GameLedger, PlayRec } from './ledger'
import { vpOf } from '../../../utils/dc/core'
import { bucketOf, endVpOf, fitLine, phaseOf, ratesOf, scoreTierOf, tierOf, valuate } from './valuate'

/** A 2-player game of `turns` own turns each: every seat-turn makes P Power from h cards; recs as given. */
function game(recs: Omit<PlayRec, 'inst'>[], turns = 9, P = 6, h = 5): GameLedger {
  const st = [0, 1].flatMap(s => Array.from({ length: turns }, (_v, i) => ({ s, t: i + 1, D: 15, J: 8, h, P })))
  return { n: 2, T: [turns, turns], w: [1, 0], vp: [30, 20], recs: recs.map(r => ({ inst: `${r.c}#0`, ...r })), st, hero: [{ pw: 0, dr: 0 }, { pw: 0, dr: 0 }], cp: [[0, 2, 'kidFlash', 1], [0, 2, 'xRayVision', 1]], own: [['kidFlash', 'xRayVision'], []], loose: 0, total: 0, trunc: 0, leak: 0 }
}

describe('the value ledger: valuation', () => {
  it('phases are thirds of the seat\'s own turns; buckets are turns 1-4, 5-9, 10+', () => {
    expect([1, 3, 4, 6, 7, 9].map(t => phaseOf(t, 9))).toEqual(['early', 'early', 'mid', 'mid', 'late', 'late'])
    expect([4, 5, 10].map(bucketOf)).toEqual(['t1_4', 't5_9', 't10'])
  })

  it('a card drawn is worth that turn\'s Power per card', () => {
    const r = ratesOf([game([])])
    expect(r.m['2:3']).toBeCloseTo(6 / 5)
    expect(r.R['2:3']).toBeCloseTo(6)
    const res = valuate([game([{ c: 'kidFlash', s: 0, t: 3, k: 'h', a: [{ k: 'dr', s: 0, n: 1 }] }])])
    expect(res.cards.find(c => c.id === 'kidFlash')!.pe.all.m).toBeCloseTo(6 / 5)
  })

  it('a card played through another rolls up into it; its own plays don\'t count it', () => {
    const res = valuate([game([
      { c: 'xRayVision', s: 0, t: 8, k: 'h', a: [] },
      { c: 'kick', s: 0, t: 8, k: 'b', p: 0, a: [{ k: 'pw', n: 2 }] },
    ])])
    const x = res.cards.find(c => c.id === 'xRayVision')!
    expect(x.pe.all.m).toBe(2)
    expect(x.parts.via).toBe(2)
    expect(res.cards.find(c => c.id === 'kick')).toBeUndefined()
  })

  it('harm to a foe counts 1/(players − 1); destroying a Weakness is worth a VP and the thinning', () => {
    const res = valuate([game([
      { c: 'bane', s: 0, t: 5, k: 'h', a: [{ k: 'pw', n: 2 }, { k: 'hit', s: 1 }, { k: 'di', s: 1, c: 'punch', f: 'h' }] },
      { c: 'heatVision', s: 0, t: 5, k: 'h', a: [{ k: 'pw', n: 3 }, { k: 'de', s: 0, c: 'weakness', f: 'd' }] },
    ])])
    const bane = res.cards.find(c => c.id === 'bane')!
    expect(bane.parts.foe).toBeGreaterThan(0)
    expect(bane.pe.all.m).toBeCloseTo(2 + bane.parts.foe)
    const hv = res.cards.find(c => c.id === 'heatVision')!
    expect(hv.parts.thin).toBeGreaterThan(res.rates.vp.late)
  })

  it('the cost curve recovers a known line', () => {
    const fit = fitLine([1, 2, 3, 4, 5].map(x => ({ x, y: 0.5 + 0.6 * x, w: 1 })))
    expect(fit.a).toBeCloseTo(0.5)
    expect(fit.b).toBeCloseTo(0.6)
    expect(fit.r2).toBeCloseTo(1)
  })

  it('end-game VP per copy is what the engine counts for the deck', () => {
    const heroes = ['greenArrow', 'greenArrow', 'robin', 'kidFlash', 'harleyQuinn', 'catwoman'].filter((_x, i) => i !== 5)
    const decks = [
      ['greenArrow', 'robin', 'kidFlash', 'catwoman', 'mera', 'punch', 'kick', 'weakness'],
      ['greenArrow', 'robin', 'kidFlash', 'punch'],
      ['utilityBelt', 'batmobile', 'powerRing', 'nthMetal', 'batSignal', 'vulnerability'],
      ['suicideSquad', 'suicideSquad', 'suicideSquad', 'bizarro', 'weakness', 'weakness'],
      heroes,
    ]
    for (const d of decks) expect(d.reduce((n, id) => n + endVpOf(id, d), 0)).toBe(vpOf(d))
  })

  it('a card\'s value per copy counts its defences and its VP at the end; tiers come from the rating', () => {
    const g = game([
      { c: 'kidFlash', s: 0, t: 3, k: 'h', a: [{ k: 'dr', s: 0, n: 1 }] },
      { c: 'xRayVision', s: 0, t: 3, k: 'h', a: [{ k: 'pw', n: 1 }] },
    ])
    g.cp.push([0, 2, 'bulletproof', 1]); g.own[0].push('bulletproof')
    g.recs.push({ c: 'bane', inst: 'bane#0', s: 1, t: 4, k: 'h', a: [{ k: 'hit', s: 0 }, { k: 'di', s: 0, c: 'punch', f: 'h' }] })
    g.recs.push({ c: 'bulletproof', inst: 'bulletproof#0', s: 0, t: 4, k: 'd', vs: 'bane', a: [{ k: 'av', s: 1 }] })
    const res = valuate([g])
    const bp = res.cards.find(c => c.id === 'bulletproof')!
    expect(bp.defPerCopy).toBeGreaterThan(0)
    expect(bp.vpEnd).toBe(1)
    expect(bp.valuePerCopy).toBeCloseTo(bp.pePerCopy + bp.defPerCopy + bp.vpPe)
    expect([150, 130, 110, 100, 85, 50, NaN].map(tierOf)).toEqual(['S', 'A', 'B', 'C', 'D', 'F', '—'])
  })

  it('win impact compares the buyers who took a card with those who passed it in the same spot', () => {
    // seat 0 wins: it took Kid Flash over Robin on turn 2 with 3 Power; seat 1 loses, took Robin over Kid Flash in the same spot
    const g = (flip: boolean): GameLedger => ({ ...game([]), w: flip ? [0, 1] : [1, 0], bx: [[0, 2, 3, 'kidFlash', ['robin']], [1, 2, 3, 'robin', ['kidFlash']]] })
    const res = valuate([g(false), g(false), g(false), g(true)])
    const kf = res.cards.find(c => c.id === 'kidFlash')!
    // took it: won 3 of 4 (×2 players = 1.5); passed it: won 1 of 4 (0.5): +100
    expect(kf.impact.all.m).toBeCloseTo(100)
    expect(kf.impact.t1_4.n).toBe(4)
    expect(Number.isNaN(kf.impact.t10.m)).toBe(true)
    expect(kf.pick).toBeCloseTo(0.5)
    // a different spot (more Power) is not compared
    const other = valuate([{ ...game([]), bx: [[0, 2, 3, 'kidFlash', []], [1, 2, 5, 'robin', ['kidFlash']]] }])
    expect(other.cards.find(c => c.id === 'kidFlash')!.impact.all.n).toBe(0)
    expect([90, 75, 60, 45, 25, 5, NaN].map(scoreTierOf)).toEqual(['S', 'A', 'B', 'C', 'D', 'F', '—'])
  })

  it("Zatanna's card to the bottom of the deck is worth its edge over an average draw, if the deck gets that far", () => {
    // turn 3 of 9: 6 turns left × 5 cards ≥ a 15-card cycle, so it's reached; a Kick (worth 2 a play) over 6/5 a card
    const kick = { c: 'kick', s: 0, t: 3, k: 'h' as const, a: [{ k: 'pw' as const, n: 2 }] }
    const res = valuate([game([kick, { c: 'zatannaZatara', s: 0, t: 3, k: 'h', a: [{ k: 'bo', s: 0, c: 'kick' }] }])])
    expect(res.cards.find(c => c.id === 'zatannaZatara')!.pe.all.m).toBeCloseTo(2 - 6 / 5)
  })
})
