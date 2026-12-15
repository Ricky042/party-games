// The Champion hints' thinking (advice.ts), off the main thread, one worker per set with a Champion net (hintsClient.ts).
// First message: the set and its net's weights. After that: a room (already
// redacted for the seat), the seat and what it has picked in; advice out. Only the newest question is worth answering,
// so one that arrives while another waits takes its place. A War of Light turn move is answered twice: the net's first
// look at once, then again when the play-order search (the same one its Champion bot plays by) has had its say; the
// base set's and Emerald Dawn's Champions play the net's own move, so its hints stop at the first look (and the Power each leads to). A
// question from a room of another set than this worker's net is never run on it: its reply is null. It also grades the
// seat's moves once made (grades.ts, the room's MOVE GRADES): a hint's first look goes before a grade, a grade before
// the hint's thinking.
import { promptOf, waitingOn } from '../../dcLogic'
import type { DcState } from '../../../types/dc'
import { legalMoves } from '../bots/moves'
import { mulberry32 } from '../bots/rng'
import type { Bot, Move } from '../bots/types'
import { adviseAnswer, adviseTurn, type Advice } from './advice'
import { gradeTurnMove, type GradeResult } from './grades'
import { Net, weightsFrom } from './net'
import { syncWlPool } from '../wolPatch'
import { fitsNet } from './moment'
import { winShares } from './odds'
import { whyLines } from './why'
import { HABITS, type PassiveRules } from './rules'
import { thinkingBot, turnOutlook } from './search'
import type { NetSet } from './weights'

export interface HintQuestion { key: string; st: DcState; pid: string; picked: string[] }
/** A move `pid` made, to grade: the room before it, redacted for the seat. */
export interface GradeQuestion { id: string; st: DcState; pid: string; move: Move; ownTurn: number }
/** The win-chance bar's question: the room after publicRoom (moment.ts), the same on every phone. */
export interface OddsQuestion { id: string; st: DcState }
/** "Why?" on a hint: what each of these turn moves leads to (why.ts), in the seat's redacted room. */
export interface WhyQuestion { id: string; st: DcState; pid: string; moves: Move[] }
export type HintIn = { weights: ArrayBuffer; set: NetSet } | HintQuestion | { grade: GradeQuestion } | { odds: OddsQuestion } | { why: WhyQuestion }
/** `dropped`: a grade pushed out of the queue by newer ones (not graded, not "nothing to grade"). */
export type HintOut = { key: string; advice: Advice | null } | { gradeId: string; grade: GradeResult | null; dropped?: true }
  | { oddsId: string; shares: number[] | null } | { whyId: string; lines: (string[] | null)[] }

const BUDGET_MS = 1500
/** guessing the Power the top moves lead to: after this long, with at least 4 worlds in, it stops */
const POWER_MS = 700
/** grading a move: after this long, with at least 4 worlds in, it stops */
const GRADE_MS = 900
/** moves waiting to be graded: only the newest few are worth it */
const GRADES_KEPT = 3

let net: Net | null = null
/** the set this worker's net is for: no other set's room is ever run on it */
let set: NetSet | null = null
let rules: PassiveRules | undefined
/** War of Light's play-order search; none for the base set */
let bot: Bot | null = null
let next: HintQuestion | null = null
let scheduled = false
const grades: GradeQuestion[] = []

const send = (key: string, advice: Advice | null) => self.postMessage({ key, advice } satisfies HintOut)

/** Grade the oldest move waiting, if any. */
function gradeOne() {
  const g = grades.shift()
  if (!g || !net) return
  let grade: GradeResult | null = null
  if (!fitsNet(g.st, set)) { self.postMessage({ gradeId: g.id, grade } satisfies HintOut); return }
  try { grade = gradeTurnMove(net, g.st, g.pid, g.move, g.ownTurn, { worlds: 8, minWorlds: 4, budgetMs: GRADE_MS }) } catch (e) { console.warn('grading failed', e) }
  self.postMessage({ gradeId: g.id, grade } satisfies HintOut)
}

/** The turn's rows with the Power each is expected to lead to this turn and the seat's chance of winning once the turn is
 *  played out from it (the win change, decision 657), and the first one's Power for the header. */
function withPower(a: Advice, st: DcState, pid: string): Advice {
  if (!net) return a
  const at = a.rows.flatMap((r, i) => (r.move.kind === 'move' ? [{ i, m: r.move.move }] : []))
  if (!at.length) return a
  const got = turnOutlook(net, st, pid, at.map(x => x.m), { rules, worlds: 8, minWorlds: 4, budgetMs: POWER_MS })
  const rows = a.rows.map(r => ({ ...r }))
  at.forEach((x, k) => { const v = got[k]; if (v) { rows[x.i].power = v.power; rows[x.i].win = v.win } })
  const lead = rows[0].power
  return { ...a, rows, ...(lead !== undefined ? { power: lead } : {}) }
}

function later(f: () => void) { setTimeout(f, 0) }

function schedule() {
  if (scheduled) return
  scheduled = true
  later(run)
}

function run() {
  scheduled = false
  const q = next
  next = null
  if (!net) return
  if (!q) {
    gradeOne()
    if (grades.length) schedule()
    return
  }
  if (!fitsNet(q.st, set)) { send(q.key, null); if (grades.length) schedule(); return }
  try {
    if (promptOf(q.st, q.pid)) { send(q.key, adviseAnswer(net, q.st, q.pid, q.picked)); if (grades.length) schedule(); return }
    const first = adviseTurn(net, q.st, q.pid)
    // the search only orders a turn nothing else is waiting on
    const think = !!bot && !!first && !first.forced && !first.ruled && !waitingOn(q.st).length
    // without the search, a first look that still gets its Power is marked so the client doesn't keep it
    const more = !think && !!first && !waitingOn(q.st).length && first.rows.some(r => r.move.kind === 'move')
    send(q.key, first && think ? { ...first, thought: 'pending' } : first && more && set !== 'wol' ? { ...first, more: true } : first)
    if (!first) { if (grades.length) schedule(); return }
    // a newer question that came in meanwhile goes first
    later(() => {
      gradeOne()
      if (next || !net) { if (grades.length) schedule(); return }
      let advice: Advice = first
      try {
        if (think && bot) {
          const legal = legalMoves(q.st, q.pid)
          const move = bot.plan!(q.st, q.pid, legal, mulberry32(q.st.logCount))
          advice = adviseTurn(net, q.st, q.pid, move && move !== 'wait' ? move : null) ?? first
        }
      } catch (e) { console.warn('hint thinking failed', e) }
      // the Power each choice leads to comes last: the order of the choices is settled by now
      if (!waitingOn(q.st).length) { try { advice = withPower(advice, q.st, q.pid) } catch (e) { console.warn('hint Power failed', e) } }
      send(q.key, advice)
      if (grades.length) schedule()
    })
  } catch (e) { console.warn('hint failed', e); send(q.key, null); if (grades.length) schedule() }
}

self.onmessage = (e: MessageEvent<HintIn>) => {
  const m = e.data
  if ('weights' in m) {
    net = new Net(weightsFrom(new Float32Array(m.weights)))
    set = m.set
    // Emerald Dawn's cards are War of Light's with its patch on: this worker only ever sees its rooms (decision 656)
    if (m.set === 'wolb') syncWlPool({ wol: true, wlPool: 'balanced' })
    rules = m.set === 'wol' ? HABITS : undefined
    bot = m.set === 'wol' ? thinkingBot(net, { name: 'hints', budgetMs: BUDGET_MS, rules: HABITS }) : null
  } else if ('grade' in m) {
    grades.push(m.grade)
    if (grades.length > GRADES_KEPT) self.postMessage({ gradeId: grades.shift()!.id, grade: null, dropped: true } satisfies HintOut)
  } else if ('odds' in m) {
    // answered at once, apart from the hints' and grades' own order
    let shares: number[] | null = null
    if (net && fitsNet(m.odds.st, set)) { try { shares = winShares(net, m.odds.st) } catch (e) { console.warn('win odds failed', e) } }
    self.postMessage({ oddsId: m.odds.id, shares } satisfies HintOut)
    return
  } else if ('why' in m) {
    let lines: (string[] | null)[] = m.why.moves.map(() => null)
    if (net && fitsNet(m.why.st, set)) { try { lines = whyLines(net, m.why.st, m.why.pid, m.why.moves, rules) } catch (e) { console.warn('why failed', e) } }
    self.postMessage({ whyId: m.why.id, lines } satisfies HintOut)
    return
  } else next = m
  schedule()
}
