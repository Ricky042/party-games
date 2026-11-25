import { describe, expect, it } from 'vitest'
import { DEFAULT_ANSWER_PARAMS } from '../../utils/dc/bots/answers'
import { mulberry32 } from '../../utils/dc/bots/rng'
import { ANSWER_KEYS, AnswerGrad, answerSigns, perturb, stepAnswers } from './answerSearch'

describe('learning the answer thresholds', () => {
  it('signs are fixed by game and seat, and differ between seats', () => {
    expect(answerSigns(1, 2, 'p0')).toEqual(answerSigns(1, 2, 'p0'))
    expect(answerSigns(1, 2, 'p0')).toHaveLength(ANSWER_KEYS.length)
    expect(answerSigns(1, 2, 'p0').every(s => s === 1 || s === -1)).toBe(true)
    const seats = ['p0', 'p1', 'p2', 'p3'].map(p => answerSigns(1, 2, p).join())
    expect(new Set(seats).size).toBeGreaterThan(1)
  })
  it('perturb moves each threshold a step and keeps it in range', () => {
    const up = perturb(DEFAULT_ANSWER_PARAMS, ANSWER_KEYS.map(() => 1), 1)
    expect(up.dredgeMax).toBe(2)
    expect(up.dredgeEdge).toBeCloseTo(0.8)
    expect(up.dredgeThin).toBeCloseTo(1.2)
    const down = perturb({ ...DEFAULT_ANSWER_PARAMS, dredgeMax: 0 }, ANSWER_KEYS.map(() => -1), 1)
    expect(down.dredgeMax).toBe(0)
  })
  it('finds the one threshold that matters, and merging halves equals the whole', () => {
    const r = mulberry32(9)
    const whole = new AnswerGrad(), a = new AnswerGrad(), b = new AnswerGrad()
    for (let i = 0; i < 20000; i++) {
      const players = i % 2 ? 4 : 5
      const signs = ANSWER_KEYS.map(() => (r() < 0.5 ? -1 : 1))
      // the chance of a win rises when key 3 is nudged up
      const share = r() < (1 / players) * (1 + 0.15 * signs[3]) ? 1 : 0
      whole.add(players, share, signs)
      ;(i < 10000 ? a : b).add(players, share, signs)
    }
    const res = whole.result()
    expect(res[3].t).toBeGreaterThan(3)
    expect(res[3].effect).toBeGreaterThan(0)
    for (const [i, x] of res.entries()) if (i !== 3) expect(Math.abs(x.t)).toBeLessThan(3)
    expect(new AnswerGrad().merge(a).merge(b).result()).toEqual(res)
    expect(AnswerGrad.fromJSON(JSON.parse(JSON.stringify(whole))).result()).toEqual(res)
    const { next, moved } = stepAnswers(DEFAULT_ANSWER_PARAMS, res, 3)
    expect(Object.keys(moved)).toEqual([ANSWER_KEYS[3]])
    expect(next[ANSWER_KEYS[3]]).toBeGreaterThan(DEFAULT_ANSWER_PARAMS[ANSWER_KEYS[3]])
  })
  it('a step stops at the range', () => {
    const { next } = stepAnswers({ ...DEFAULT_ANSWER_PARAMS, dredgeMax: 3 }, [{ key: 'dredgeMax', effect: 0.2, se: 0.01, t: 20, n: 1 }])
    expect(next.dredgeMax).toBe(3)
  })
})
