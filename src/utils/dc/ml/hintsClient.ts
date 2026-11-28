// The page's side of the Champion hints: fetch the weights, run the worker, ask it one question at a time. Loaded only
// by a room with the hints on. Its own worker, so a hint being thought out never delays a champion bot's move.
import type { HintIn, HintOut, HintQuestion } from './hints.worker'
import { HINT_RETRY_MS } from './moment'
import { championWeights } from './weights'

let worker: Worker | null = null
let starting: Promise<Worker> | null = null
let failedAt = 0
let latest: { key: string; reply: (out: HintOut | 'failed') => void } | null = null

function fail(why: unknown) {
  console.warn('champion hints unavailable', why)
  worker?.terminate()
  worker = null
  starting = null
  failedAt = Date.now()
  latest?.reply('failed')
}

function start(): Promise<Worker> {
  starting ??= championWeights().then(({ weights }) => {
    const w = new Worker(new URL('./hints.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<HintOut>) => { if (latest?.key === e.data.key) latest.reply(e.data) }
    w.onerror = e => fail(e.message || 'the worker failed')
    w.postMessage({ weights } satisfies HintIn)
    worker = w
    return w
  })
  return starting
}

/** Ask for advice on one moment. `reply` hears about this question only until the next is asked: its advice (twice for a
 *  turn move that is thought about), or that hints can't be had just now. */
export function askHints(q: HintQuestion, reply: (out: HintOut | 'failed') => void): void {
  latest = { key: q.key, reply }
  if (!worker && Date.now() - failedAt < HINT_RETRY_MS) { reply('failed'); return }
  start().then(w => { if (latest?.key === q.key) w.postMessage(q satisfies HintIn) }, fail)
}
