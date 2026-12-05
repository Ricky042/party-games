// The tuner's saved state and what it does next, as pure functions over files' contents: a run stopped at any point picks up
// where it was (every step writes its result into the round's prog.json before the next starts).
import type { Patch } from '../patch'
import type { Cand, Ladder } from './ladder'
import type { Norm, Summary } from './objective'
import type { Paired } from './paired'

export type Judge = 'A' | 'B'

export interface Config {
  rounds: number
  hours: number
  cards: number
  perCard: number
  rules: number
  accept: number
  /** buff drivers a round (and `cards` nerf drivers) */
  buffs: number
  /** the weights of J: card strength spread (V), dead cards (D), seat spread, early lead */
  wv: number
  wd: number
  ws: number
  wl: number
  early: number
  seed: number
  seedfile: string
  reworks: string
  judges: Judge[]
  /** deals: the pre-read of the baseline, racing 1, 2, 3 (4p/5p; 3p gets `r3x`), judge B, the verification, and how many each racing cut keeps */
  pre: number
  r1: number
  r2: number
  r3: number
  r3x: number
  b: number
  verify: number
  keep1: number
  keep2: number
  holdout: { p45: number; p3: number; p2: number }
  loo: number
  smoke: boolean
}

export const DEFAULTS: Config = {
  rounds: 12, hours: 9, cards: 5, perCard: 4, rules: 0, accept: 2, buffs: 5, wv: 0.4, wd: 0.2, ws: 0.2, wl: 0.2, early: 4, seed: 1, seedfile: 'sim-out/tune/seed.json', reworks: 'src/sim/dc/rebalance/reworks.json',
  judges: ['A', 'B'], pre: 400, r1: 100, r2: 300, r3: 600, r3x: 200, b: 500, verify: 600, keep1: 12, keep2: 4,
  holdout: { p45: 1500, p3: 400, p2: 200 }, loo: 600, smoke: false,
}
/** `--smoke`: one round of the smallest sizes, to see the pipeline run end to end. */
export const SMOKE: Partial<Config> = { rounds: 1, cards: 1, buffs: 1, rules: 0, perCard: 2, pre: 10, r1: 10, r2: 10, r3: 20, r3x: 10, b: 10, verify: 10, keep1: 3, keep2: 2, holdout: { p45: 10, p3: 10, p2: 10 }, loo: 10, smoke: true }

export interface Change {
  round: number
  id: string
  label: string
  card?: string
  keys: string[]
  patch: Patch
  aDJ: number
  aZ: number
  bDJ: number | null
  bZ: number | null
}

export interface RoundRec { round: number; cands: number; accepted: string[]; merged: string[]; reverted?: string; note: string }

export interface State {
  version: 1
  round: number
  startedAt: string
  codeHash: string
  config: Config
  composite: Patch
  changes: Change[]
  norm: Partial<Record<Judge, Norm>>
  orig: Partial<Record<Judge, Summary>>
  ladders: Record<string, Ladder>
  /** rule levers tried at the composite as it is (cleared when it changes) */
  ruleTried: string[]
  rejected: { id: string; label: string; round: number; reason: string }[]
  blacklist: string[]
  accepts: number
  history: RoundRec[]
  /** the last round's merge, to be checked against the composite it replaced */
  pending?: { prev: Patch; changes: Change[] }
  /** rounds in a row with nothing accepted */
  empty: number
  /** milliseconds worked, over every session of the run (the hours budget) */
  usedMs: number
  finished?: boolean
}

export type Step = 'pre' | 'verify' | 'cands' | 'r1' | 'r2' | 'r3' | 'b' | 'accept' | 'done'

/** What a round has got through (rounds/rNNN/prog.json). */
export interface RoundProg {
  pre?: true
  verified?: { reverted: string | null }
  cands?: (Cand & { key: string })[]
  /** the arms (candidate ids) the cuts kept */
  keep1?: string[]
  keep2?: string[]
  /** each racing finalist's A result on the fresh deals, and the guards it failed */
  resA?: Record<string, { res: Paired; guards: string[] }>
  /** the ones that pass A, and B's result on them */
  passA?: string[]
  resB?: Record<string, { res: Paired | null; guards: string[] }>
  accepted?: string[]
  merged?: string[]
}

/** The step a round is at: the first whose result isn't in its prog yet. */
export function nextStep(prog: RoundProg, s: State): Step {
  if (s.pending && !prog.verified) return 'verify'
  if (!prog.pre) return 'pre'
  if (!prog.cands) return 'cands'
  if (!prog.keep1) return 'r1'
  if (!prog.keep2) return 'r2'
  if (!prog.resA) return 'r3'
  if (!prog.resB) return 'b'
  if (!prog.merged) return 'accept'
  return 'done'
}

/** Whether the run goes on: not past its rounds or its hours, no STOP, and not two rounds in a row with nothing accepted once
 *  every ladder of the leading drivers has run out (`spent`: no driver still has something to try). */
export function shouldStop(s: State, elapsedHours: number, stopFile: boolean, spent: boolean): string | null {
  if (stopFile) return 'STOP file'
  if (s.round > s.config.rounds) return `${s.config.rounds} rounds done`
  if (elapsedHours >= s.config.hours) return `${s.config.hours} hours used`
  if (s.empty >= 2 && spent) return 'two rounds with nothing accepted and nothing left to try on the top drivers'
  return null
}

export const roundDir = (round: number) => `rounds/r${String(round).padStart(3, '0')}`
