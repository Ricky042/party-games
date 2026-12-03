// The move grades of War of Light and the base set (docs/ml.md "Move grades"), each from its own set's Champion net: once a seat has made a move on its turn, a chess-style mark for
// it (Best, Good, Mistake, Blunder…). Worked out from `redactFor`'s copy of the room before the move (moment.ts), so it
// knows nothing the seat didn't. The move made and the likely others are each tried in the same guessed worlds with the
// same dice (search.ts), the net finishing the turn; what each is worth is the net's guess at the seat's share once the
// turn is played out. Only the differences between moves are used, never the share itself (#540: that jumps about).
import { priceOf, promptOf, waitingOn } from '../../dcLogic'
import type { DcState } from '../../../types/dc'
import { canAct } from '../core'
import { applyMove, legalMoves } from '../bots/moves'
import { mix, mulberry32 } from '../bots/rng'
import type { Move } from '../bots/types'
import { moveLabel } from './advice'
import { decision, moveOpt, optKey } from './encode'
import { softmax, type Net } from './net'
import { moveItems, netBot, publicOf, seatView } from './netBot'
import { HABITS, asPlayed, habitsFor, heldBack, passiveMove, sightFor, withPassiveRules } from './rules'
import { guessWorld, playOut, powerMade, worthAt } from './search'

export type GradeKind = 'brilliant' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'inaccuracy' | 'mistake' | 'miss' | 'blunder'

/** Every grade, best first. */
export const GRADE_KINDS: readonly GradeKind[] = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder']

export interface GradeResult {
  kind: GradeKind
  /** the move made, as the hints name it */
  label: string
  /** what it cost against the best move tried, in points (a share of the game ×100, scaled to four players) */
  loss: number
  /** that cost's standard error */
  se: number
  /** the best move tried, when it wasn't the move made */
  best?: string
  tried: number
  worlds: number
  /** the Power the move made leads to this turn, and the best move tried's (means over the guessed worlds; only when
   *  moves were tried out) */
  power?: number
  bestPower?: number
}

export interface GradeOpts {
  worlds?: number
  minWorlds?: number
  budgetMs?: number
  /** the guessed worlds' numbers start here (the noise check grades again with other worlds) */
  worldOffset?: number
}

/** The cut-offs, in points (docs/ml.md "Move grades" says where they come from). */
export const T = {
  EXCELLENT: 0.4, GOOD: 1.5, MISTAKE: 4, BLUNDER: 8,
  /** inside the noise, a move this much Power short of another as good is Excellent, not Best */
  POWER_TIE: 0.5,
  /** Great: every other choice is at least this much worse, and the net's first look wasn't sure of it */
  GREAT_GAP: 4, GREAT_MAX_P: 0.6,
  /** Brilliant: the net's first look had it third or lower (or under this), and following that look would have been a
   *  Mistake or worse (at Inaccuracy, 2% of random taps came out Brilliant in the check) */
  BRILLIANT_RANK: 2, BRILLIANT_P: 0.1,
  /** Book: the seat's first turns */
  BOOK_TURNS: 2,
  /** the net's own first choice, this sure, needs no trying out */
  SURE_P: 0.9,
}

export interface ClassifyIn {
  /** the cost, less one standard error (the player gets the benefit of the doubt) */
  lossEff: number
  isBest: boolean
  /** where the net's first look put the move made (0: its own first choice), and how likely it gave it */
  priorRank: number
  priorP: number
  /** what following the net's first look would have cost, against the move made */
  netTopLossEff: number
  /** distinct choices there were */
  classes: number
  /** how much worse the next best choice tried is than the move made (Infinity: none other was tried) */
  otherGapEff: number
  ownTurn: number
  /** the best move was a gain (a buy, a call, feeding the Beast, striking the Anti-Monitor) the move made took away */
  missed: boolean
}

export function classify(x: ClassifyIn): GradeKind {
  if (x.lossEff < T.EXCELLENT) {
    if (x.isBest && (x.priorRank >= T.BRILLIANT_RANK || x.priorP < T.BRILLIANT_P) && x.netTopLossEff >= T.MISTAKE) return 'brilliant'
    if (x.isBest && x.classes >= 3 && x.otherGapEff >= T.GREAT_GAP && x.priorP < T.GREAT_MAX_P) return 'great'
    if (x.ownTurn <= T.BOOK_TURNS && x.priorRank === 0) return 'book'
    return x.isBest ? 'best' : 'excellent'
  }
  if (x.lossEff < T.GOOD) return 'good'
  if (x.lossEff < T.BLUNDER) return x.missed ? 'miss' : x.lossEff < T.MISTAKE ? 'inaccuracy' : 'mistake'
  return 'blunder'
}

/** A move that is part of playing the hand (calling a commander isn't): as search.ts. */
const isPlay = (m: Move) => m.kind === 'play' || m.kind === 'cycle' || (m.kind === 'ability' && !m.key.startsWith('call:'))

/** A move that gains something: buying, defeating, calling the commander, feeding the Beast, striking the Anti-Monitor. */
const isGain = (m: Move) => m.kind === 'buy' || (m.kind === 'ability' && (m.key.startsWith('call:') || /^pv:(feed|strike)/.test(m.key)))

/** The same move in another room (the pid aside). */
const sameMove = (a: Move, b: Move) => JSON.stringify({ ...a, pid: '' }) === JSON.stringify({ ...b, pid: '' })

/** The seat's own turn number (1: its first). */
export const ownTurnOf = (st: DcState) => Math.floor(((st.turnCount ?? 1) - 1) / Math.max(1, st.seatOrder.length)) + 1

interface Stat { mean: number; se: number; eff: number }

function stat(a: readonly number[], b: readonly number[]): Stat {
  const diff = a.map((x, d) => x - b[d])
  const n = diff.length
  const mean = diff.reduce((s, x) => s + x, 0) / n
  const se = n > 1 ? Math.sqrt(diff.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1) / n) : 0
  return { mean, se, eff: Math.max(0, mean - se) }
}

/** The grade of `chosen`, made by `pid` on its turn in `st` (redacted for it, before the move). Null when there is
 *  nothing to grade: not its turn to move, a question waiting, or only one thing it could do. */
export function gradeTurnMove(net: Net, st: DcState, pid: string, chosen: Move, ownTurn = ownTurnOf(st), o: GradeOpts = {}): GradeResult | null {
  if (chosen.kind === 'answer' || chosen.kind === 'riddler') return null
  if (st.phase !== 'playing' || st.turn?.pid !== pid || promptOf(st, pid) || waitingOn(st).length || !canAct(st, pid)) return null
  const every = legalMoves(st, pid)
  if (every.length < 2) return null
  // War of Light's habits; none in a base-set room
  const r = habitsFor(st)
  const rule = passiveMove(st, pid, every, r)
  const kept = heldBack(st, pid, every, r)
  const heldRule = !!rule && !kept.includes(rule)
  const legal = heldRule ? [rule, ...kept] : kept
  const shown = heldRule ? st : asPlayed(st, pid)
  const v = seatView(shown, pid)
  const pub = publicOf(shown, pid)
  const keyOf = (m: Move) => optKey(moveOpt(m, v, pub, m.kind === 'buy' ? priceOf(st, m.buy) : null))
  const classes = new Set(moveItems(st, pid, every, v, pub).map(x => optKey(x.opt))).size
  if (classes < 2) return null
  const label = moveLabel(st, pid, chosen)
  const cKey = keyOf(chosen)
  const plain = (kind: GradeKind): GradeResult => ({ kind, label, loss: 0, se: 0, tried: 1, worlds: 0 })

  // the net's first look
  const items = legal.length ? moveItems(st, pid, legal, v, pub) : []
  const p = items.length > 1 ? softmax(net.logits(decision(v, pub, { kind: 'move' }, items.map(x => x.opt)))) : Float64Array.of(1)
  const ranked = items.map((x, i) => ({ m: x.it, p: p[i] ?? 0, key: optKey(x.opt) })).sort((a, b) => b.p - a.p)
  const at = ranked.findIndex(r => r.key === cKey)
  const priorRank = at < 0 ? Infinity : at
  const priorP = at < 0 ? 0 : ranked[at].p

  // what needs no trying out
  if (rule && keyOf(rule) === cKey) return plain('best')
  if (priorRank === 0 && priorP >= T.SURE_P) return plain(ownTurn <= T.BOOK_TURNS ? 'book' : 'best')

  // the moves tried: the one made, the net's first, its next plays, its likeliest buy, ending the turn, the rule's
  const tried: { m: Move; key: string }[] = []
  const add = (m: Move | null | undefined) => { if (!m || tried.length >= 7) return; const key = keyOf(m); if (!tried.some(t => t.key === key)) tried.push({ m, key }) }
  add(chosen)
  add(ranked[0]?.m)
  ranked.slice(1).filter(r => isPlay(r.m)).slice(0, 3).forEach(r => add(r.m))
  add(ranked.find(r => r.m.kind === 'buy')?.m)
  add(every.find(m => m.kind === 'end'))
  add(rule)
  if (tried.length < 2) return plain(priorRank === 0 && ownTurn <= T.BOOK_TURNS ? 'book' : 'best')

  const see = sightFor(r)
  const own = netBot(net, { name: 'grade', see })
  const bot = r === HABITS ? withPassiveRules(own, HABITS) : own
  const scale = (100 * st.seatOrder.length) / 4
  const Q = tried.map(() => [] as number[])
  const P = tried.map(() => [] as number[])
  const dead = tried.map(() => false)
  const worlds = o.worlds ?? 8
  const minWorlds = o.minWorlds ?? 4
  const started = Date.now()
  for (let d = 0; d < worlds; d++) {
    if (o.budgetMs !== undefined && d >= minWorlds && Date.now() - started >= o.budgetMs) break
    const g = guessWorld(st, pid, d + (o.worldOffset ?? 0))
    const rng = () => mulberry32(mix(d, st.logCount, 5))
    tried.forEach((t, i) => {
      if (dead[i]) return
      const next = t.m.kind === 'end' ? g : applyMove(g, t.m)
      if (!next) { dead[i] = true; return }
      const fin = t.m.kind === 'end' ? g : playOut(bot, next, pid, rng())
      Q[i].push(worthAt(net, fin, pid, see) * scale)
      P[i].push(powerMade(fin, pid) ?? 0)
    })
  }
  if (dead[0]) return null
  const live = tried.map((_, i) => i).filter(i => !dead[i])
  const n = Q[0].length
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)
  const best = live.reduce((b, i) => (mean(Q[i]) > mean(Q[b]) ? i : b), live[0])
  const vsBest = stat(Q[best], Q[0])
  const tied = live.filter(i => stat(Q[best], Q[i]).eff <= 0)
  const powerGap = tied.includes(0) ? Math.max(0, ...tied.map(i => mean(P[i]) - mean(P[0]))) : Infinity
  const isBest = best === 0 || (vsBest.eff === 0 && powerGap <= T.POWER_TIE)
  const others = live.filter(i => i !== 0)
  const otherGapEff = others.length ? Math.min(...others.map(i => stat(Q[0], Q[i]).eff)) : Infinity
  const top = tried.findIndex(t => t.key === ranked[0]?.key)
  const netTopLossEff = top > 0 && !dead[top] ? stat(Q[0], Q[top]).eff : 0
  let missed = false
  if (best !== 0 && isGain(tried[best].m)) {
    const after = applyMove(guessWorld(st, pid, o.worldOffset ?? 0), chosen)
    missed = !after || !legalMoves(after, pid).some(m => sameMove(m, tried[best].m))
  }
  const kind = classify({ lossEff: vsBest.eff, isBest, priorRank, priorP, netTopLossEff, classes, otherGapEff, ownTurn, missed })
  return {
    kind, label, loss: Math.max(0, vsBest.mean), se: vsBest.se, tried: live.length, worlds: n,
    power: mean(P[0]), bestPower: mean(P[best]),
    ...(best !== 0 ? { best: moveLabel(st, pid, tried[best].m) } : {}),
  }
}
