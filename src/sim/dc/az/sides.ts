// War of Light "az" (docs/az.md, S10): the sides an evaluation can seat. A side is named by a few words (a model
// directory, `blank:<seed>`, `e0`, `medium`, `hard`, `master`), identified by what it is made of (so results of one side are never
// added to another's), and loaded once a process.
//
// The benchmark's opponents (Master, Hard, E0, and Medium for a young arm's slope) are frozen: their data files (the champion's weights, Master's values, the
// tuned weights) are copied into the panel's folder on first use and read from there ever after, and each carries a mark,
// the hash of a few games it plays against itself, so a change to a bot's code gives it a new name. E0 is the app's
// champion net (v4, its surgery in the weights) played raw: its best choice, with none of the app's habits or thinking.
// Sim and training only: the app never loads az.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { netBrain } from '../../../utils/dc/az/brain'
import { azNetWith } from '../../../utils/dc/az/fastNet'
import { azBrain, randomWeights } from '../../../utils/dc/az/net'
import { gumbelSearch, softmaxOf } from '../../../utils/dc/az/search'
import { greedyChooser, type Point } from '../../../utils/dc/az/walker'
import type { Brain } from '../../../utils/dc/az/brain'
import { expertFor, type ExpertModel } from '../../../utils/dc/bots/expert'
import { plannerFor } from '../../../utils/dc/bots/planner'
import { mix, mulberry32 } from '../../../utils/dc/bots/rng'
import { clampWeights, type BotWeights } from '../../../utils/dc/bots/weights'
import { FastNet } from '../../../utils/dc/ml/fastNet'
import { weightsFrom as v4WeightsFrom } from '../../../utils/dc/ml/net'
import type { Under } from './model'
import { readModel } from './model'
import { playMatch, type Player } from './match'

export type SideKind = 'model' | 'blank' | 'e0' | 'medium' | 'hard' | 'master'

/** The sides that are sim bots: they plan their own turn, and take no search and no sampling. */
export const BOT_KINDS: readonly SideKind[] = ['medium', 'hard', 'master']

export interface SideSpec {
  kind: SideKind
  /** a model's directory, a blank net's seed; '' for the frozen ones */
  at: string
  /** a model's weights file */
  weights: string
  /** search with this many simulations (0: the net's best choice) to this many decisions past the candidate */
  n: number
  depth: number
  /** 0: the best choice. Else every choice is drawn from the net's odds, with dice of this side's own (for an A/A that
   *  has noise in it) */
  sample: number
}

/** A side settled: what it is (`id`: two sides with one id play alike) and what to call it. */
export interface Side extends SideSpec {
  id: string
  label: string
  /** what has moved under a model since it was saved (model.ts readModel) */
  notes: string[]
}

/** Where the frozen files are kept, and the repository they are first copied from. */
export interface SideEnv { panelDir: string; repo: string }

/** The champion the panel froze (src/data/ml/wolChampion.json weightsSha): a first freeze of other weights is refused. */
export const E0_SHA = '1107ffd58126a27f'
/** The same champion zero-padded for the v5 inputs (War of Light Balanced's Will, Battery and keywords): it plays alike. */
export const E0_PADDED_SHA = 'fcfc305eededc9db'
export const FROZEN_FILES: Readonly<Record<string, string>> = {
  'wolChampion.bin': 'src/data/ml/wolChampion.bin',
  'wolMaster.json': 'src/utils/dc/bots/tuned/wolMaster.json',
  'wol.json': 'src/utils/dc/bots/tuned/wol.json',
}
const MARK_SEED = 0x6a7e
/** the turn each of the mark's games is cut at: whole games at Master's four tables would cost every start most of a
 *  minute */
const MARK_TURNS = 40

const sha16 = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex').slice(0, 16)

/** A gate's seed: a base mixed with the candidate's id (a model's is the hash of its weights), so successive gates play
 *  other deals and a gate carried on plays its own. */
export function gateSeed(id: string, base = 0x6a7e1): number {
  const h = createHash('sha256').update(id).digest()
  return mix(base, h.readUInt32LE(0), h.readUInt32LE(4)) >>> 0
}

export function parseSide(text: string, o: Partial<Omit<SideSpec, 'kind' | 'at'>> = {}): SideSpec {
  const rest = { weights: o.weights ?? 'weights.bin', n: o.n ?? 0, depth: o.depth ?? 2, sample: o.sample ?? 0 }
  const blank = /^blank:(\d+)$/.exec(text)
  const spec: SideSpec = blank ? { kind: 'blank', at: blank[1], ...rest }
    : text === 'e0' || text === 'medium' || text === 'hard' || text === 'master' ? { kind: text, at: '', ...rest }
      : { kind: 'model', at: resolve(text), ...rest }
  if (BOT_KINDS.includes(spec.kind) && (spec.n || spec.sample)) throw new Error(`az: ${spec.kind} is a bot: it takes no search and no sampling`)
  if (spec.n && spec.sample) throw new Error('az: a side searches or samples, not both')
  return spec
}

/** The folder's frozen copy of `name`, made now if there is none. */
export function frozen(env: SideEnv, name: string): Buffer {
  const dir = join(env.panelDir, 'frozen'), file = join(dir, name)
  if (!existsSync(file)) {
    const from = join(env.repo, FROZEN_FILES[name])
    if (name.endsWith('.bin') && ![E0_SHA, E0_PADDED_SHA].includes(sha16(readFileSync(from)))) {
      throw new Error(`az: ${from} is not the champion the panel froze (${E0_SHA}); put that file at ${file} by hand`)
    }
    mkdirSync(dir, { recursive: true })
    copyFileSync(from, `${file}.${process.pid}.tmp`)
    // two runs making it at once: whichever got there first stands
    try { renameSync(`${file}.${process.pid}.tmp`, file) } catch (e) { if (!existsSync(file)) throw e }
    writeFileSync(join(dir, `${name}.txt`),`${FROZEN_FILES[name]} sha256 ${sha16(readFileSync(file))}, copied ${new Date().toISOString()}\n`)
  }
  return readFileSync(file)
}

/** Dice that are one seat's for one game. */
interface Seating { seed: number; players: number; game: number; seat: number }
export type Loaded = (at: Seating) => Player

function netSeat(brain: Brain, s: SideSpec): Loaded {
  if (s.n) return () => ({ pick: (pt: Point) => gumbelSearch(brain, pt, { n: s.n, depth: s.depth, gumbel: false }).index })
  if (!s.sample) {
    const choose = greedyChooser(brain)
    const dice = mulberry32(1)
    return () => ({ pick: (pt: Point) => choose(pt, dice) })
  }
  return at => {
    const dice = mulberry32(mix(at.seed, at.players, at.game, at.seat, s.sample))
    return {
      pick: pt => {
        const r = brain.read(pt.st, pt.pid, pt.ask, pt.choices)
        if (r.keep.length === 1) return r.keep[0]
        const p = softmaxOf(brain.logits(r.enc))
        let x = dice(), i = 0
        while (i < p.length - 1 && (x -= p[i]) > 0) i++
        return r.keep[i]
      },
    }
  }
}

const loadedBy = new Map<string, Loaded>()

/** The side as it sits in a game. `id`: what it must be (a model whose file has changed since it was settled is
 *  refused). */
export function loadSide(s: SideSpec & { id?: string }, env: SideEnv): Loaded {
  const key = JSON.stringify([s.kind, s.at, s.weights, s.n, s.depth, s.sample, s.id ?? '', env.panelDir])
  let got = loadedBy.get(key)
  if (got) return got
  if (s.kind === 'model') {
    const { weights } = readModel(s.at, s.weights)
    if (s.id) {
      const now = modelId(s)
      if (now !== s.id) throw new Error(`az: ${s.at} has changed since the run began (${s.id} then, ${now} now)`)
    }
    got = netSeat(azBrain(azNetWith(weights)), s)
  } else if (s.kind === 'blank') got = netSeat(azBrain(azNetWith(randomWeights(Number(s.at)))), s)
  else if (s.kind === 'e0') {
    const b = frozen(env, 'wolChampion.bin')
    const flat = new Float32Array(b.byteLength / 4)
    new Uint8Array(flat.buffer).set(b)
    got = netSeat(netBrain(new FastNet(v4WeightsFrom(flat), 'auto')), s)
  } else if (s.kind === 'medium') {
    // the app's Medium: the planner on the code's own weights (nothing to copy; its mark is what holds it)
    const bot = plannerFor('planner')
    got = () => ({ bot })
  } else {
    const tuned: BotWeights = clampWeights((JSON.parse(frozen(env, 'wol.json').toString('utf8')) as { weights: Partial<BotWeights> }).weights)
    const bot = s.kind === 'hard' ? plannerFor('hard', undefined, tuned)
      : expertFor('master', 'wol', JSON.parse(frozen(env, 'wolMaster.json').toString('utf8')) as ExpertModel, tuned)
    got = () => ({ bot })
  }
  loadedBy.set(key, got)
  return got
}

/** The hash of a game's first MARK_TURNS turns at each player count with this side at every seat: how it plays, in
 *  short. (A change to a bot that only shows later than that, or in none of these games, goes unseen.) */
export function markOf(load: Loaded): string {
  const out: unknown[] = []
  for (const players of [2, 3, 4, 5]) {
    const seats = Array.from({ length: players }, (_, seat) => load({ seed: MARK_SEED, players, game: 0, seat }))
    const r = playMatch({ players, seed: MARK_SEED, game: 0, seats, turnCap: MARK_TURNS })
    out.push([players, r.moves, r.turns, r.end.winners ?? null, r.end.scores ?? null, r.fallbacks, !!r.error])
  }
  return sha16(JSON.stringify(out))
}

const searchWords = (s: SideSpec) => `${s.n ? `,n=${s.n},depth=${s.depth}` : ''}${s.sample ? `,sample=${s.sample}` : ''}`

const modelId = (s: SideSpec) => `model:${sha16(readFileSync(join(s.at, s.weights)))}${searchWords(s)}`

/** Settle a side: its id and label. `under`: this run's caps and engine, to say what a model was saved under. */
export function settleSide(s: SideSpec, env: SideEnv, under: Partial<Under> = {}): Side {
  if (s.kind === 'model') {
    const { changed } = readModel(s.at, s.weights, under)
    // a step folder's own name says little: with the one above it
    const label = `${basename(join(s.at, '..', '..'))}/${basename(s.at)}${s.weights === 'weights.bin' ? '' : `/${s.weights}`}${searchWords(s)}`
    return { ...s, id: modelId(s), label, notes: changed }
  }
  if (s.kind === 'blank') return { ...s, id: `blank:${s.at}${searchWords(s)}`, label: `blank:${s.at}${searchWords(s)}`, notes: [] }
  const files = s.kind === 'e0' ? ['wolChampion.bin'] : s.kind === 'medium' ? [] : s.kind === 'hard' ? ['wol.json'] : ['wol.json', 'wolMaster.json']
  const made = sha16(files.map(f => sha16(frozen(env, f))).join())
  const mark = markOf(loadSide({ ...s, n: 0, sample: 0 }, env))
  return { ...s, id: `${s.kind}:${made}:${mark}${searchWords(s)}`, label: `${s.kind === 'e0' ? 'E0' : s.kind[0].toUpperCase() + s.kind.slice(1)}${searchWords(s)}`, notes: [] }
}
