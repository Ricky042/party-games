// The page's side of the Champion hints: fetch the weights, run the worker, ask it one question at a time. Loaded only
// by a room with the hints or the move grades on. Its own worker, so a hint being thought out never delays a champion
// bot's move.
import type { GradeResult } from './grades'
import type { GradeQuestion, HintIn, HintOut, HintQuestion } from './hints.worker'
import { HINT_RETRY_MS } from './moment'
import { championWeights } from './weights'

let worker: Worker | null = null
let starting: Promise<Worker> | null = null
let failedAt = 0
type HintReply = (out: { key: string; advice: import('./advice').Advice | null } | 'failed') => void
let latest: { key: string; reply: HintReply } | null = null
/** grades asked for and not yet answered */
const gradeReplies = new Map<string, (g: GradeResult | null) => void>()

function fail(why: unknown) {
  console.warn('champion hints unavailable', why)
  worker?.terminate()
  worker = null
  starting = null
  failedAt = Date.now()
  latest?.reply('failed')
  for (const reply of gradeReplies.values()) reply(null)
  gradeReplies.clear()
}

function start(): Promise<Worker> {
  starting ??= championWeights().then(({ weights }) => {
    const w = new Worker(new URL('./hints.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<HintOut>) => {
      const d = e.data
      if ('gradeId' in d) {
        const reply = gradeReplies.get(d.gradeId)
        gradeReplies.delete(d.gradeId)
        reply?.(d.grade)
      } else if (latest?.key === d.key) latest.reply(d)
    }
    w.onerror = e => fail(e.message || 'the worker failed')
    w.postMessage({ weights } satisfies HintIn)
    worker = w
    return w
  })
  return starting
}

/** Ask for advice on one moment. `reply` hears about this question only until the next is asked: its advice (twice for a
 *  turn move that is thought about), or that hints can't be had just now. */
export function askHints(q: HintQuestion, reply: HintReply): void {
  latest = { key: q.key, reply }
  if (!worker && Date.now() - failedAt < HINT_RETRY_MS) { reply('failed'); return }
  start().then(w => { if (latest?.key === q.key) w.postMessage(q satisfies HintIn) }, fail)
}

/** Grade a move once made (grades.ts). `reply` hears once: the grade, or null when there is none or it can't be had. */
export function askGrade(q: GradeQuestion, reply: (g: GradeResult | null) => void): void {
  if (!worker && Date.now() - failedAt < HINT_RETRY_MS) { reply(null); return }
  gradeReplies.set(q.id, reply)
  // only the newest few are kept by the worker: forget older ones it will drop
  if (gradeReplies.size > 6) { const old = gradeReplies.keys().next().value as string; gradeReplies.get(old)?.(null); gradeReplies.delete(old) }
  start().then(w => w.postMessage({ grade: q } satisfies HintIn), fail)
}
