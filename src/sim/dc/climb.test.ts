import { describe, expect, it } from 'vitest'
import { DEFAULT_ANSWER_PARAMS } from '../../utils/dc/bots/answers'
import { gateVerdict, hofOk, hofPick, progressHtml, progressMd, type ChampionEntry, type GenRecord } from './climb'
import { FitSums, fitModel } from './fit'
import type { Decision } from './bots'
import { EXT_KEYS, EXT_PRIOR, PAIR_KEYS } from '../../utils/dc/bots/expert'

const champ = (i: number): ChampionEntry => ({ id: `c00${i}`, file: `c00${i}.json`, gen: i, at: '', answers: DEFAULT_ANSWER_PARAMS, yard: { expert: { headline: 1 + i / 20, se: 0.02, games: 600 }, hard: { headline: 1.4, se: 0.03, games: 600 } } })
const rec = (gen: number, promoted: boolean): GenRecord => ({
  gen, at: '', champion: 'c000', verdict: promoted ? 'promoted' : 'rejected:gate', ...(promoted ? { newChampion: `c00${gen}`, yard: champ(gen).yard } : {}),
  decisions: 1000, gate: { headline: promoted ? 1.08 : 0.99, se: 0.02, games: 800, looks: 1 }, hof: [], moved: promoted ? { dredgeMax: [1, 2] } : {}, grad: [], minutes: 30,
})

describe('the champion loop', () => {
  it('the gate passes a clear win, fails a non-win, and looks again in between', () => {
    expect(gateVerdict({ headline: 1.08, se: 0.02, games: 1 }, 1)).toBe('pass')
    expect(gateVerdict({ headline: 0.98, se: 0.02, games: 1 }, 1)).toBe('fail')
    expect(gateVerdict({ headline: 1.03, se: 0.02, games: 1 }, 1)).toBe('more')
    expect(gateVerdict({ headline: 1.03, se: 0.02, games: 1 }, 2)).toBe('fail')
    // a significant but tiny win is not enough
    expect(gateVerdict({ headline: 1.015, se: 0.002, games: 1 }, 2)).toBe('fail')
  })
  it('the hall of fame: the one before, the first, the middle; never the current; no repeats', () => {
    expect(hofPick([], 'c000')).toEqual([])
    expect(hofPick([champ(0)], 'c000')).toEqual([])
    expect(hofPick([champ(0), champ(1)], 'c001').map(c => c.id)).toEqual(['c000'])
    const six = [0, 1, 2, 3, 4, 5].map(champ)
    expect(hofPick(six, 'c005').map(c => c.id)).toEqual(['c004', 'c000', 'c002'])
    expect(hofOk({ headline: 0.97, se: 0.02 })).toBe(true)
    expect(hofOk({ headline: 0.9, se: 0.02 })).toBe(false)
  })
  it('the progress page and table have every generation and no NaN', () => {
    for (const n of [0, 1, 5]) {
      const gens = Array.from({ length: n }, (_, i) => rec(i + 1, i % 2 === 0))
      const champs = [champ(0), ...gens.filter(g => g.newChampion).map(g => champ(g.gen))]
      const md = progressMd(gens, champs, DEFAULT_ANSWER_PARAMS), html = progressHtml(gens, champs)
      expect(md + html).not.toMatch(/NaN/)
      for (const g of gens) expect(md).toContain(`| ${g.gen} | ${g.verdict}`)
      expect(html).toContain('<svg')
    }
  })
  it('fit sums merge, scale and survive a round trip', () => {
    const d = (id: string, y: number): Decision => ({ pid: 'p0', id, ph: 1, n: 4, pw: 6, f: {}, k: 3, s: [0, 12, 5], y })
    const all = new FitSums(), a = new FitSums(), b = new FitSums()
    const ds = [d('wlVeon', 1), d('vp', 0), d('stop', 0), d('wlMaash', 1), d('sv', 0.5)]
    ds.forEach((x, i) => { all.add(x); (i < 2 ? a : b).add(x) })
    const merged = new FitSums().merge(a).merge(b)
    expect(fitModel(merged).model.values).toEqual(fitModel(all).model.values)
    const back = FitSums.fromBuffer(all.toBuffer(), all.count)
    expect(fitModel(back).model.values).toEqual(fitModel(all).model.values)
    expect(all.scale(0.5).n).toBe(all.n / 2)
  })
  it('with no decisions a fit keeps its prior, and a few move it only a little', () => {
    const prior = fitModel(new FitSums()).model
    prior.values.wlVeon = [0.3, 0.2, 0.1]
    prior.slopes = { ...prior.slopes, [Object.keys(prior.slopes)[0]]: 0.05 }
    const kept = fitModel(new FitSums(), { prior }).model
    expect(kept.values.wlVeon[0]).toBeCloseTo(0.3, 4)
    expect(Object.values(kept.slopes)[0]).toBeCloseTo(0.05, 4)
    const few = new FitSums()
    for (let i = 0; i < 5; i++) few.add({ pid: 'p0', id: 'wlVeon', ph: 0, n: 4, pw: 6, f: {}, k: 3, s: [0, 12, 5], y: 0 })
    expect(fitModel(few, { prior }).model.values.wlVeon[0]).toBeGreaterThan(0.2)
  })
  it('pair weights: a payoff that wins more with enablers is fitted positive; no data and no prior pairs gives zeros', () => {
    const sums = new FitSums()
    let seed = 7
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
    for (let i = 0; i < 4000; i++) {
      const share = Math.round(rnd() * 4) / 7
      const d: Decision = { pid: 'p0', id: 'wlVeon', ph: 0, n: 4, pw: 6, f: {}, k: 3, s: [0, 12, 5], p: share ? { 'madness<toss': share } : {}, g: [0, 0, 0, 0, 0, 0, 0, 0], y: 0.2 + 0.8 * share + (rnd() - 0.5) * 0.1 }
      sums.add(d)
    }
    const { model, info } = fitModel(sums, { ridgePair: 1 })
    expect(model.pairs!['madness<toss']).toBeGreaterThan(0.3)
    for (const k of PAIR_KEYS) if (k !== 'madness<toss') expect(Math.abs(model.pairs![k])).toBeLessThan(0.05)
    expect(info.support['madness<toss']).toBeGreaterThan(0)
    const none = fitModel(new FitSums(), { prior: fitModel(new FitSums()).model }).model
    expect(PAIR_KEYS.every(k => none.pairs![k] === 0)).toBe(true)
  })
  it('commander weights: a lean that wins is fitted up; with no data a fit keeps the starting lean', () => {
    const sums = new FitSums()
    let seed = 11
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
    for (let i = 0; i < 4000; i++) {
      const on = rnd() < 0.5
      sums.add({ pid: 'p0', id: 'wlVeon', ph: 1, n: 4, pw: 6, f: {}, k: 3, s: [0, 12, 5], e: on ? { 'tag:wlhPsychoPirate': 1 } : {}, y: 0.3 + (on ? 0.4 : 0) + (rnd() - 0.5) * 0.1 })
    }
    expect(fitModel(sums, { ridgeExt: 1 }).model.ext!['tag:wlhPsychoPirate']).toBeGreaterThan(0.3)
    const kept = fitModel(new FitSums(), { prior: { values: {}, slopes: {} } }).model
    expect(kept.ext!['tag:wlhHawkman']).toBeCloseTo(EXT_PRIOR['tag:wlhHawkman'], 4)
    expect(kept.ext!['fit@1']).toBe(0)
  })
  it.each([['the pair columns', PAIR_KEYS.length + 8 + EXT_KEYS.length], ['the fit and commander columns', EXT_KEYS.length], ['the fam and junk columns', EXT_KEYS.length - 30], ['the junk columns', EXT_KEYS.length - 33], ['the decision 463 columns', EXT_KEYS.length - 36]])('sums saved before %s load into the new layout', (_what, cut) => {
    const sums = new FitSums()
    const d = (id: string, y: number): Decision => ({ pid: 'p0', id, ph: 1, n: 4, pw: 6, f: {}, k: 3, s: [0, 12, 5], y })
    for (const [id, y] of [['wlVeon', 1], ['vp', 0], ['stop', 0], ['wlMaash', 1]] as const) sums.add(d(id, y))
    const buf = sums.toBuffer()
    const f = new Float64Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
    const N = f[0], old = N - cut
    const legacy = new Float64Array(2 + old * old + old)
    legacy[0] = old; legacy[1] = f[1]
    for (let i = 0; i < old; i++) { legacy.set(f.subarray(2 + i * N, 2 + i * N + old), 2 + i * old); legacy[2 + old * old + i] = f[2 + N * N + i] }
    const up = FitSums.fromBuffer(Buffer.from(legacy.buffer), sums.count)
    expect(up.n).toBe(sums.n)
    expect(Array.from(up.A)).toEqual(Array.from(sums.A))
    expect(Array.from(up.b)).toEqual(Array.from(sums.b))
  })
})
