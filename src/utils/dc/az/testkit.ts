// War of Light "az": what the encoder's, the worlds' and the net's tests share. Decision points of seeded E0 games,
// `rehide` (the same room with everything a seat can't know dealt otherwise), and made-up inputs and weights for the
// net's parity checks. Tests only.
import { readFileSync } from 'fs'
import type { DcCont, DcPrompt, DcState } from '../../../types/dc'
import { runGame } from '../../../sim/dc/runGame'
import { canAct, knownTopOf, promptOf, waitingOn } from '../core'
import { legalMoves } from '../bots/moves'
import { mulberry32 } from '../bots/rng'
import { FastNet } from '../ml/fastNet'
import { weightsFrom } from '../ml/net'
import { netBot } from '../ml/netBot'
import { trimLog } from '../trimLog'
import { WL_SUPER_VILLAINS } from '../../../data/dcWolCards'
import { E, G, K, MAX_OPT, MAX_TOK, NK, S, SEATS, Z, type Enc } from './encode'
import { NCARDS } from './cards'
import { SHAPES, randomWeights, type Weights } from './net'
import { answerChoices, type Point } from './walker'
import { ruledCards, shownAnswers } from './worlds'

let e0: FastNet | null = null
export function champion(): FastNet {
  if (!e0) {
    const b = readFileSync('src/data/ml/wolChampion.bin')
    e0 = new FastNet(weightsFrom(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))))
  }
  return e0
}

/** Every decision point of one E0 game (sampled from its odds), its log cut to the turn: turn moves, the first pick of
 *  each prompt, and the second pick of a prompt taking two or more. */
export function pointsOf(players: number, game: number, seed = 777): Point[] {
  const out: Point[] = []
  runGame({ set: 'wol', players, seed, game, bots: netBot(champion(), { sample: true }), roundTripEvery: 0, checkEvery: 0, keepLog: false, moveCap: 6000, onState: s => {
    const st = trimLog(s)
    for (const pid of waitingOn(st)) {
      const f = promptOf(st, pid)
      if (!f) continue
      const choices = answerChoices(f.prompt, [])
      out.push({ st, pid, ask: { kind: 'answer', prompt: f.prompt, picked: [] }, choices })
      const first = choices.find(c => 'card' in c && c.card)
      if (first && 'card' in first && first.card && f.prompt.max >= 2) {
        const picked = [first.card]
        const next = answerChoices(f.prompt, picked)
        if (next.length) out.push({ st, pid, ask: { kind: 'answer', prompt: f.prompt, picked }, choices: next })
      }
    }
    if (st.turn && canAct(st, st.turn.pid)) out.push({ st, pid: st.turn.pid, ask: { kind: 'move' }, choices: legalMoves(st, st.turn.pid) })
  } })
  return out
}

/** Every string in `v`. */
export function stringsOf(v: unknown, out = new Set<string>()): Set<string> {
  if (typeof v === 'string') out.add(v)
  else if (Array.isArray(v)) for (const x of v) stringsOf(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) stringsOf(x, out)
  return out
}

/** The lists of cards in `v` renamed by `to` (worlds.ts renames the same way: lists only; a single card a step names
 *  is public). */
export function renameLists<T>(v: T, to: ReadonlyMap<string, string>): T {
  if (Array.isArray(v)) return v.map(x => (typeof x === 'string' ? to.get(x) ?? x : renameLists(x, to))) as T
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, renameLists(x, to)])) as T
  return v
}

/** `st` with everything `pid` can't know dealt otherwise: each foe's hand and deck, its own deck under the top it saw,
 *  the main deck, the Super-Villains under the face-up one (`swapSv`: one of them swapped for one nobody has seen), the
 *  dice. The cards `pid` is shown (its prompts and their steps' data) stay where they are. A card moved is renamed
 *  in the lists of the other seats' prompts and answers, the steps' data and the queues, as the place it held. */
export function rehide(st: DcState, pid: string, seed: number, swapSv = false): DcState {
  const r = mulberry32(seed)
  const pinned = new Set<string>()
  for (const q of [st.pending, st.bg?.pending]) if (q?.prompts[pid]) { stringsOf(q.prompts[pid], pinned); stringsOf(q.cont.data, pinned) }
  // the answers it asked for and was shown (worlds.ts shownAnswers)
  for (const a of shownAnswers(st, pid)) pinned.add(a.card)
  const to = new Map<string, string>()
  const mix = (list: readonly string[]): string[] => {
    const free = list.map((c, i) => (pinned.has(c) ? -1 : i)).filter(i => i >= 0)
    const vals = free.map(i => list[i])
    for (let i = vals.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [vals[i], vals[j]] = [vals[j], vals[i]] }
    const out = [...list]
    free.forEach((i, k) => { out[i] = vals[k]; if (list[i] !== vals[k]) to.set(list[i], vals[k]) })
    return out
  }
  const players = { ...st.players }
  for (const id of st.seatOrder) {
    const p = players[id]
    if (id === pid) { const k = knownTopOf(st, pid).length; players[id] = { ...p, deck: [...p.deck.slice(0, k), ...mix(p.deck.slice(k))] }; continue }
    const pool = mix([...p.hand, ...p.deck])
    players[id] = { ...p, hand: pool.slice(0, p.hand.length), deck: pool.slice(p.hand.length) }
  }
  const from = st.svFaceUp ? 1 : 0
  const down = mix(st.superVillains.slice(from))
  if (swapSv && down.length) {
    const inGame = new Set(st.superVillains.map(c => c.split('#')[0]))
    const out = WL_SUPER_VILLAINS.find(c => !inGame.has(c.id) && !stringsOf(st).has(`${c.id}#0`))
    if (out) down[down.length - 1] = `${out.id}#0`
  }
  // a prompt whose rule lists part of a hand lists the new hand's (Krona's highest cost): renaming by place would list
  // a card the rule never allows
  const reask = (id: string, pr: DcPrompt, cont: DcCont): DcPrompt => {
    const cards = id === pid || pr.kind === 'defend' ? null : ruledCards({ ...st, players }, id, cont)
    return cards ? { ...pr, cards } : renameLists(pr, to)
  }
  const hide = (q: DcState['pending']) => q && {
    ...q,
    prompts: Object.fromEntries(Object.entries(q.prompts).map(([id, pr]) => [id, id === pid ? pr : reask(id, pr, q.cont)])),
    answers: Object.fromEntries(Object.entries(q.answers).map(([id, a]) => [id, id === pid ? a : renameLists(a, to)])),
    cont: renameLists(q.cont, to),
  }
  return {
    ...st, seed: (st.seed * 7 + seed) >>> 0, players, mainDeck: mix(st.mainDeck), superVillains: [...st.superVillains.slice(0, from), ...down],
    queue: renameLists(st.queue, to),
    ...(st.pending ? { pending: hide(st.pending) } : {}),
    ...(st.bg ? { bg: { ...st.bg, queue: renameLists(st.bg.queue, to), ...(st.bg.pending ? { pending: hide(st.bg.pending) } : {}) } } : {}),
  }
}

/** A made-up decision with `nTok` tokens and `nOpt` options (the most the encoder gives, unless asked otherwise):
 *  every input the net reads, at random, the sparse ones mostly zero, some options without a card or a token. */
export function madeUpEnc(seed: number, nTok = MAX_TOK, nOpt = MAX_OPT): Enc {
  const r = mulberry32(seed)
  const sparse = (n: number, share: number) => Float32Array.from({ length: n }, () => (r() < share ? r() * 2 - 1 : 0))
  const int = (n: number) => Math.floor(r() * n)
  return {
    glob: sparse(G, 0.4), seat: sparse(SEATS * S, 0.4),
    nTok, tokCard: Uint16Array.from({ length: nTok }, () => int(NCARDS)), tokZone: Uint8Array.from({ length: nTok }, () => int(Z)), tokX: sparse(nTok * E, 0.15),
    nOpt, optKind: Uint8Array.from({ length: nOpt }, () => int(NK)), optCard: Uint16Array.from({ length: nOpt * 2 }, () => (r() < 0.4 ? 0 : int(NCARDS))),
    optTok: Int16Array.from({ length: nOpt * 2 }, () => (!nTok || r() < 0.4 ? -1 : int(nTok))), optNum: sparse(nOpt * K, 0.3),
  }
}

/** A net with something in every weight (a fresh one has zeros in its biases and its blocks), and outputs far from a
 *  blank net's, as a trained one's are (its last layers `loud` times as large). */
export function stressWeights(seed: number, loud = 40): Weights {
  const w = randomWeights(seed)
  const r = mulberry32(seed * 31 + 1)
  for (const [name] of SHAPES) {
    const x = w[name]
    let sum = 0
    for (let i = 0; i < x.length; i++) sum += x[i] * x[i]
    const amp = sum ? Math.sqrt(sum / x.length) : /^R\dQ$/.test(name) ? 0.05 : 0.1
    for (let i = 0; i < x.length; i++) x[i] += (r() - 0.5) * amp
    if (name === 'wo' || name === 'V2' || name === 'S2') for (let i = 0; i < x.length; i++) x[i] *= loud
  }
  return w
}
