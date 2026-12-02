// The Champion hints' thinking (advice.ts), off the main thread. First message: the weights. After that: a room (already
// redacted for the seat), the seat and what it has picked in; advice out. Only the newest question is worth answering,
// so one that arrives while another waits takes its place. A turn move is answered twice: the net's first look at once,
// then again when the play-order search (the same one the Champion bot plays by) has had its say. It also grades the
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
import { HABITS } from './rules'
import { powerOutlook, thinkingBot } from './search'

export interface HintQuestion { key: string; st: DcState; pid: string; picked: string[] }
/** A move `pid` made, to grade: the room before it, redacted for the seat. */
export interface GradeQuestion { id: string; st: DcState; pid: string; move: Move; ownTurn: number }
export type HintIn = { weights: ArrayBuffer } | HintQuestion | { grade: GradeQuestion }
export type HintOut = { key: string; advice: Advice | null } | { gradeId: string; grade: GradeResult | null }

const BUDGET_MS = 1500
/** guessing the Power the top moves lead to: after this long, with at least 4 worlds in, it stops */
const POWER_MS = 700
/** grading a move: after this long, with at least 4 worlds in, it stops */
const GRADE_MS = 900
/** moves waiting to be graded: only the newest few are worth it */
const GRADES_KEPT = 3

let net: Net | null = null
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
  try { grade = gradeTurnMove(net, g.st, g.pid, g.move, g.ownTurn, { worlds: 8, minWorlds: 4, budgetMs: GRADE_MS }) } catch (e) { console.warn('grading failed', e) }
  self.postMessage({ gradeId: g.id, grade } satisfies HintOut)
}

/** The turn's rows with the Power each is expected to lead to this turn, and the first one's for the header. */
function withPower(a: Advice, st: DcState, pid: string): Advice {
  if (!net) return a
  const at = a.rows.flatMap((r, i) => (r.move.kind === 'move' ? [{ i, m: r.move.move }] : []))
  if (!at.length) return a
  const got = powerOutlook(net, st, pid, at.map(x => x.m), { rules: HABITS, worlds: 8, minWorlds: 4, budgetMs: POWER_MS })
  const rows = a.rows.map(r => ({ ...r }))
  at.forEach((x, k) => { const v = got[k]; if (v !== null) rows[x.i].power = v })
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
  try {
    if (promptOf(q.st, q.pid)) { send(q.key, adviseAnswer(net, q.st, q.pid, q.picked)); if (grades.length) schedule(); return }
    const first = adviseTurn(net, q.st, q.pid)
    // the search only orders a turn nothing else is waiting on
    const think = !!first && !first.forced && !first.ruled && !waitingOn(q.st).length
    send(q.key, first && think ? { ...first, thought: 'pending' } : first)
    if (!first) { if (grades.length) schedule(); return }
    // a newer question that came in meanwhile goes first
    later(() => {
      gradeOne()
      if (next || !net || !bot) { if (grades.length) schedule(); return }
      let advice: Advice = first
      try {
        if (think) {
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
    bot = thinkingBot(net, { name: 'hints', budgetMs: BUDGET_MS, rules: HABITS })
  } else if ('grade' in m) {
    grades.push(m.grade)
    if (grades.length > GRADES_KEPT) self.postMessage({ gradeId: grades.shift()!.id, grade: null } satisfies HintOut)
  } else next = m
  schedule()
}
