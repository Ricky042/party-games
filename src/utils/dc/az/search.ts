// War of Light "az" (docs/az.md): the teacher. A Gumbel search over the current decision only (Danihelka et al. 2022,
// "Policy improvement by planning with Gumbel"), for Expert Iteration.
//
//   root:   the brain's logits over the legal options (lookalikes merged); m = min(options, 8) candidates by
//           Gumbel-top-k (g + logit); sequential halving of `n` simulations over ceil(log2 m) rounds, ranked by
//           g + logit + σ(q̂), σ(q) = (cVisit + maxN) · cScale · q
//   a sim:  a world the seat could be in (worlds.ts: every card it can't know dealt again, the other seats' prompts
//           renamed to match), the candidate applied (a part-made answer finished greedily), then the brain greedy for
//           every actor from its own sight to the end of the current turn or `depth` more decisions (0: one step); the
//           leaf is the seat's win share from the value head, or the real share if the game ended
//   CRN:    the candidates still in a round are tried in the same worlds (paired differences)
//   target: π' = softmax(logits + σ(completedQ)) over every kept option; an option not tried gets the root's mixed value
//   move:   the halving's winner. Gumbel noise is the exploration; evaluation and the app use none (g = 0).
//
// Nothing here reads the room beyond the seat's sight: the root is read from its View and the public facts, and every
// world is dealt from the redacted room with dice made from public facts (the log's length) and the world's number.
import { waitingOn } from '../../dcLogic'
import type { DcState } from '../../../types/dc'
import { applyMove } from '../bots/moves'
import { mix, mulberry32, type Rng } from '../bots/rng'
import type { Move } from '../bots/types'
import type { AnswerItem } from '../ml/netBot'
import type { Brain, Choice } from './brain'
import { askNow, azWalker, finishAnswer, greedyChooser, shareOf, stepRoom, type Chooser, type Point } from './walker'
import { worldFor } from './worlds'

export interface GumbelOptions {
  /** simulations a searched decision (default 16) */
  n?: number
  /** candidates at most (default 8) */
  m?: number
  /** decisions played on after the candidate, at most; the turn's end always stops it. 0: one step. Infinity: to the
   *  turn's end (default) */
  depth?: number
  /** add Gumbel noise (exploration, training); false for evaluation and play (default false) */
  gumbel?: boolean
  /** σ's constants (Danihelka et al.: 50 and 1.0, on q in [0, 1]) */
  cVisit?: number
  cScale?: number
  /** not searched when the net's top option has more than this of its odds (default 0.97) */
  skipPrior?: number
  /** steps a simulation may take at most (a safety cap; default 400) */
  maxSteps?: number
}

export interface SearchResult {
  /** the index in `pt.choices` of the move to make */
  index: number
  /** false: not searched (one option, or the net was sure); `pi` is then the net's own odds */
  searched: boolean
  /** the decision as the brain read it (what a training row keeps) */
  enc: unknown
  /** the kept choices (indices into pt.choices), and over them: the net's logits, the target π', visits and q̂ */
  keep: number[]
  logits: Float64Array
  pi: Float64Array
  visits: Int32Array
  q: Float64Array
  /** the root's value (the seat's share) from the value head */
  rootValue: number
  /** simulations run, worlds dealt, simulations whose candidate the world refused (scored at the root's value) */
  sims: number
  worlds: number
  refused: number
  /** decisions played inside the simulations */
  inner: number
}

export function softmaxOf(x: ArrayLike<number>): Float64Array {
  let m = -Infinity
  for (let i = 0; i < x.length; i++) if (x[i] > m) m = x[i]
  const out = new Float64Array(x.length)
  let s = 0
  for (let i = 0; i < x.length; i++) { out[i] = Math.exp(x[i] - m); s += out[i] }
  for (let i = 0; i < x.length; i++) out[i] /= s
  return out
}

/** The leaf: `pid`'s real share if the game ended, else the value head's from its own sight. */
export function leafValue(brain: Brain, st: DcState, pid: string): number {
  if (st.phase !== 'playing') return shareOf(st, pid)
  const r = brain.read(st, pid, askNow(st, pid), [])
  return brain.value(r.enc, st.seatOrder.length)[0]
}

/** Play the room on from `st` with the brain greedy for every actor until the turn `turn` is over, the game ends, or
 *  `depth` decisions have been made. */
export function playOn(brain: Brain, st: DcState, turn: number, depth: number, rng: Rng, maxSteps = 400, choose: Chooser = greedyChooser(brain)): { st: DcState; decisions: number } {
  let decisions = 0
  for (let i = 0; i < maxSteps && decisions < depth; i++) {
    if (st.phase !== 'playing' || (st.turnCount ?? 0) !== turn) break
    const s = stepRoom(st, rng, choose)
    if (!s) break
    st = s.st
    decisions += s.decisions
  }
  return { st, decisions }
}

/** Apply the candidate `c` at point `pt` in the world `w`: a move made, or an answer's step taken and the answer
 *  finished greedily from the seat's sight. Null: the world refused it. */
function applyIn(brain: Brain, w: DcState, pt: Point, c: Choice, rng: Rng): { st: DcState; decisions: number } | null {
  if (pt.ask.kind === 'move') { const s = applyMove(w, c as Move); return s ? { st: s, decisions: 0 } : null }
  const { answer, asked } = finishAnswer(w, pt.pid, pt.ask.prompt, [...pt.ask.picked], rng, greedyChooser(brain), c as AnswerItem)
  if (!answer) return null
  const s = applyMove(w, { kind: 'answer', pid: pt.pid, answer })
  return s ? { st: s, decisions: asked } : null
}

/** One simulation: candidate `c` at `pt` in the world `w` (number `d`), played on to the turn's end or `depth` more
 *  decisions, scored for the seat. `refused`: the world wouldn't take the candidate (scored `fallback`). */
export function simulate(brain: Brain, pt: Point, c: Choice, w: DcState, d: number, depth: number, fallback: number, maxSteps?: number): { v: number; refused: boolean; decisions: number } {
  const dice = mulberry32(mix(pt.st.logCount, d, 7717))
  const s = applyIn(brain, w, pt, c, dice)
  if (!s) return { v: fallback, refused: true, decisions: 0 }
  const p = depth > s.decisions ? playOn(brain, s.st, pt.st.turnCount ?? 0, depth - s.decisions, dice, maxSteps) : { st: s.st, decisions: 0 }
  return { v: leafValue(brain, p.st, pt.pid), refused: false, decisions: s.decisions + p.decisions }
}

const gumbelOf =(rng: Rng) => -Math.log(-Math.log(Math.max(1e-12, Math.min(1 - 1e-12, rng()))))

/** Search the decision at `pt`. `rng` draws only the Gumbel noise (the worlds' dice come from the room's public facts). */
export function gumbelSearch(brain: Brain, pt: Point, o: GumbelOptions = {}, rng: Rng = mulberry32(1)): SearchResult {
  const n = o.n ?? 16
  const mMax = o.m ?? 8
  const depth = o.depth ?? Infinity
  const cVisit = o.cVisit ?? 50
  const cScale = o.cScale ?? 1
  const skip = o.skipPrior ?? 0.97
  const players = pt.st.seatOrder.length
  const root = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
  const k = root.keep.length
  const logits = k > 1 ? brain.logits(root.enc) : new Float64Array(1)
  const prior = softmaxOf(logits)
  const visits = new Int32Array(k)
  const q = new Float64Array(k)
  const out = (index: number, searched: boolean, pi: Float64Array, rootValue: number, sims = 0, worlds = 0, refused = 0, inner = 0): SearchResult =>
    ({ index: root.keep[index], searched, enc: root.enc, keep: root.keep, logits, pi, visits, q, rootValue, sims, worlds, refused, inner })
  let top = 0
  for (let i = 1; i < k; i++) if (logits[i] > logits[top]) top = i
  if (k === 1 || prior[top] > skip) return out(top, false, prior, NaN)

  const rootValue = brain.value(root.enc, players)[0]
  const g = new Float64Array(k)
  if (o.gumbel) for (let i = 0; i < k; i++) g[i] = gumbelOf(rng)
  const m = Math.min(k, mMax)
  let alive = [...Array(k).keys()].sort((a, b) => g[b] + logits[b] - (g[a] + logits[a]) || a - b).slice(0, m)
  const sum = new Float64Array(k)
  const worlds: DcState[] = []
  const worldOf = (d: number) => (worlds[d] ??= worldFor(pt.st, pt.pid, d))
  const sigma = (x: number, maxN: number) => (cVisit + maxN) * cScale * x
  let maxN = 0
  let sims = 0, refused = 0, inner = 0, used = 0
  const rounds = Math.max(1, Math.ceil(Math.log2(m)))
  for (let r = 0; r < rounds && alive.length > 1; r++) {
    const per = Math.max(1, Math.floor(n / (rounds * alive.length)))
    for (let j = 0; j < per; j++) {
      const d = used + j
      const w = worldOf(d)
      for (const a of alive) {
        const s = simulate(brain, pt, pt.choices[root.keep[a]], w, d, depth, rootValue, o.maxSteps)
        if (s.refused) refused += 1
        inner += s.decisions
        sum[a] += s.v
        visits[a] += 1
        sims += 1
      }
    }
    used += per
    for (const a of alive) { q[a] = sum[a] / visits[a]; if (visits[a] > maxN) maxN = visits[a] }
    const score = (a: number) => g[a] + logits[a] + sigma(q[a], maxN)
    alive = alive.sort((a, b) => score(b) - score(a) || a - b).slice(0, Math.max(1, Math.ceil(alive.length / 2)))
  }
  const chosen = alive[0]
  // completed Q: the tried options' q̂, the rest the root's mixed value
  let sumN = 0, pq = 0, pp = 0
  for (let i = 0; i < k; i++) if (visits[i]) { sumN += visits[i]; pq += prior[i] * q[i]; pp += prior[i] }
  const vMix = (rootValue + (pp > 0 ? sumN * pq / pp : 0)) / (1 + sumN)
  const pi = softmaxOf(Array.from(logits, (l, i) => l + sigma(visits[i] ? q[i] : vMix, maxN)))
  return out(chosen, true, pi, rootValue, sims, used, refused, inner)
}

export interface SearchBotOptions extends GumbelOptions {
  name?: string
  /** every decision searched, as it was */
  onSearch?: (pt: Point, r: SearchResult, ms: number) => void
}

/** A Bot that searches its every decision (turn moves and answer steps) with `brain`. While an answer is waiting on
 *  someone else, a turn move is the brain's own (the simulator asks for it and may throw it away). */
export function searchBot(brain: Brain, o: SearchBotOptions = {}, gaveUp?: (asked: number) => void): ReturnType<typeof azWalker> {
  const greedy = greedyChooser(brain)
  const choose: Chooser = (pt, rng) => {
    if (pt.ask.kind === 'move' && waitingOn(pt.st).length) return greedy(pt, rng)
    const t0 = performance.now()
    const r = gumbelSearch(brain, pt, o, rng)
    o.onSearch?.(pt, r, performance.now() - t0)
    return r.index
  }
  return azWalker(o.name ?? 'search', choose, gaveUp)
}
