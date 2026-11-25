// Learning the answers' thresholds (AnswerParams, bots/answers.ts) for the champion loop (climb). Every exploring seat
// plays with each threshold nudged one step up or down at random, independently (a factorial design): over many seats,
// how a threshold's nudge goes with the seat's result says which way it should move. All ten are measured at once on the
// games the buy fit plays anyway, so it costs no extra games.
import { ANSWER_INT, ANSWER_KEYS, ANSWER_RANGES, clampAnswers, type AnswerParams } from '../../utils/dc/bots/answers'
import { mix, mulberry32 } from '../../utils/dc/bots/rng'
import { COUNT_WEIGHT } from './stats'

export { ANSWER_KEYS }

const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h }

/** ±1 for each threshold, fixed by the game and the seat (so a game played again is the same game). */
export function answerSigns(seed: number, game: number, pid: string): number[] {
  const r = mulberry32(mix(seed, game, hash(pid), 53))
  return ANSWER_KEYS.map(() => (r() < 0.5 ? -1 : 1))
}

/** The thresholds nudged: each by its sign × scale × one step, kept in range. */
export function perturb(base: AnswerParams, signs: number[], scale: number): AnswerParams {
  const out: Partial<AnswerParams> = {}
  ANSWER_KEYS.forEach((k, i) => {
    const step = ANSWER_RANGES[k][2] * scale * (signs[i] ?? 0)
    out[k] = base[k] + (ANSWER_INT.includes(k) ? Math.round(step) || Math.sign(step) : step)
  })
  return clampAnswers(out)
}

interface Cell { n: number; y: number; y2: number; s: number[]; sy: number[] }
const cell = (): Cell => ({ n: 0, y: 0, y2: 0, s: ANSWER_KEYS.map(() => 0), sy: ANSWER_KEYS.map(() => 0) })

export interface GradLine { key: keyof AnswerParams; effect: number; se: number; t: number; n: number }

/** The sums for each threshold's effect, by player count: effect = lift at +step less lift at −step. */
export class AnswerGrad {
  c: Record<number, Cell> = {}
  /** one seat: its player count, its win share, its signs */
  add(players: number, share: number, signs: number[]) {
    const x = (this.c[players] ??= cell())
    const y = share * players
    x.n += 1; x.y += y; x.y2 += y * y
    for (let i = 0; i < ANSWER_KEYS.length; i++) { const s = signs[i] ?? 0; x.s[i] += s; x.sy[i] += s * y }
  }
  merge(o: AnswerGrad, w = 1) {
    for (const [k, b] of Object.entries(o.c)) {
      const a = (this.c[Number(k)] ??= cell())
      a.n += w * b.n; a.y += w * b.y; a.y2 += w * b.y2
      for (let i = 0; i < ANSWER_KEYS.length; i++) { a.s[i] += w * b.s[i]; a.sy[i] += w * b.sy[i] }
    }
    return this
  }
  get n() { return Object.values(this.c).reduce((t, x) => t + x.n, 0) }
  toJSON() { return { c: this.c } }
  static fromJSON(x: unknown): AnswerGrad {
    const g = new AnswerGrad()
    const c = (x as { c?: Record<number, Cell> } | undefined)?.c ?? {}
    for (const [k, v] of Object.entries(c)) if (v.s?.length === ANSWER_KEYS.length) g.c[Number(k)] = v
    return g
  }
  result(): GradLine[] {
    return ANSWER_KEYS.map((key, i) => {
      let head = 0, varr = 0, wsum = 0, n = 0
      for (const [k, x] of Object.entries(this.c)) {
        if (x.n < 2) continue
        const wt = COUNT_WEIGHT[Number(k)] ?? 0
        const my = x.y / x.n, ms = x.s[i] / x.n
        // the slope of y on s (s is ±1 with mean about 0): (lift at +1 less lift at −1) = 2·cov(s, y) / var(s)
        const vs = Math.max(1e-9, 1 - ms * ms)
        const eff = 2 * (x.sy[i] / x.n - ms * my) / vs
        const vy = Math.max(1e-9, x.y2 / x.n - my * my)
        const se = 2 * Math.sqrt(vy / (vs * x.n))
        head += wt * eff; varr += (wt * se) ** 2; wsum += wt; n += x.n
      }
      const effect = wsum ? head / wsum : 0, se = wsum ? Math.sqrt(varr) / wsum : 0
      return { key, effect: +effect.toFixed(4), se: +se.toFixed(4), t: se ? +(effect / se).toFixed(2) : 0, n }
    })
  }
}

/** One step for each threshold whose effect is clear (|t| at least tMin), in the direction that wins more. */
export function stepAnswers(base: AnswerParams, grad: GradLine[], tMin = 2): { next: AnswerParams; moved: Partial<Record<keyof AnswerParams, [number, number]>> } {
  const want: Partial<AnswerParams> = { ...base }
  for (const g of grad) if (Math.abs(g.t) >= tMin) want[g.key] = base[g.key] + Math.sign(g.effect) * ANSWER_RANGES[g.key][2]
  const next = clampAnswers(want)
  const moved: Partial<Record<keyof AnswerParams, [number, number]>> = {}
  for (const k of ANSWER_KEYS) if (next[k] !== base[k]) moved[k] = [base[k], next[k]]
  return { next, moved }
}
