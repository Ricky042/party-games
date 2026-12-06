// The champion's thinking (search.ts; docs/ml.md), off the main thread, so the host's screen keeps moving while it
// does. First message: the weights. After that: a room and a seat in, that seat's move out.
import type { DcState } from '../../../types/dc'
import { legalMoves } from '../bots/moves'
import { mulberry32 } from '../bots/rng'
import type { Bot, Move } from '../bots/types'
import { Net, weightsFrom } from './net'
import { HABITS } from './rules'
import { thinkingBot } from './search'
import { syncWlPool } from '../wolPatch'

export type ThinkIn = { weights: ArrayBuffer } | { id: number; st: DcState; pid: string }
export interface ThinkOut { id: number; move: Move | null }

/** A slow phone stops guessing here (once the fewest worlds are in), so the table isn't left waiting. */
const BUDGET_MS = 1500

let bot: Bot | null = null

self.onmessage = (e: MessageEvent<ThinkIn>) => {
  const m = e.data
  if ('weights' in m) { bot = thinkingBot(new Net(weightsFrom(new Float32Array(m.weights))), { name: 'champion', budgetMs: BUDGET_MS, rules: HABITS }); return }
  let move: Move | null = null
  syncWlPool(m.st)
  try {
    const legal = legalMoves(m.st, m.pid)
    const planned = legal.length ? bot?.plan!(m.st, m.pid, legal, mulberry32(m.st.logCount)) : null
    if (planned && planned !== 'wait') move = planned
  } catch (err) { console.warn('champion thinking failed', err) }
  const out: ThinkOut = { id: m.id, move }
  self.postMessage(out)
}
