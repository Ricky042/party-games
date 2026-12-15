// The page's side of the Champion hints: fetch the weights, run the worker, ask it one question at a time. Loaded only
// by a room with the hints or the move grades on. Its own worker, so a hint being thought out never delays a champion
// bot's move. One worker per set with a Champion net (War of Light's, Emerald Dawn's, the base set's): a room's questions go only to
// its own set's (moment.ts netSetOf), and a room of any other set gets no hints at all.
import type { GradeResult } from './grades'
import type { GradeQuestion, HintIn, HintOut, HintQuestion, OddsQuestion, WhyQuestion } from './hints.worker'
import { HINT_RETRY_MS, netSetOf } from './moment'
import { championWeights, type NetSet } from './weights'

type HintReply = (out: { key: string; advice: import('./advice').Advice | null } | 'failed') => void

interface Slot {
  worker: Worker | null
  starting: Promise<Worker> | null
  failedAt: number
  /** grades asked for and not yet answered */
  gradeReplies: Map<string, GradeReply>
  /** the win-chance bar's and "Why?"'s questions not yet answered */
  oddsReplies: Map<string, (shares: number[] | null) => void>
  whyReplies: Map<string, (lines: (string[] | null)[] | null) => void>
}

/** A grade's answer; `dropped`: the worker let it go for newer ones (it may be asked again later). */
type GradeReply = (g: GradeResult | null, dropped?: boolean) => void

const slots: Partial<Record<NetSet, Slot>> = {}
let latest: { key: string; set: NetSet; reply: HintReply } | null = null

const slotOf = (set: NetSet): Slot => (slots[set] ??= { worker: null, starting: null, failedAt: 0, gradeReplies: new Map(), oddsReplies: new Map(), whyReplies: new Map() })

function fail(set: NetSet, why: unknown) {
  console.warn('champion hints unavailable', why)
  const s = slotOf(set)
  s.worker?.terminate()
  s.worker = null
  s.starting = null
  s.failedAt = Date.now()
  if (latest?.set === set) latest.reply('failed')
  for (const reply of s.gradeReplies.values()) reply(null)
  s.gradeReplies.clear()
  for (const reply of s.oddsReplies.values()) reply(null)
  s.oddsReplies.clear()
  for (const reply of s.whyReplies.values()) reply(null)
  s.whyReplies.clear()
}

function start(set: NetSet): Promise<Worker> {
  const s = slotOf(set)
  // the set is always named: the default is War of Light's net, which a base-set room must never get
  s.starting ??= championWeights(set).then(({ weights }) => {
    const w = new Worker(new URL('./hints.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<HintOut>) => {
      const d = e.data
      if ('gradeId' in d) {
        const reply = s.gradeReplies.get(d.gradeId)
        s.gradeReplies.delete(d.gradeId)
        reply?.(d.grade, d.dropped)
      } else if ('oddsId' in d) {
        const reply = s.oddsReplies.get(d.oddsId)
        s.oddsReplies.delete(d.oddsId)
        reply?.(d.shares)
      } else if ('whyId' in d) {
        const reply = s.whyReplies.get(d.whyId)
        s.whyReplies.delete(d.whyId)
        reply?.(d.lines)
      } else if (latest?.set === set && latest.key === d.key) latest.reply(d)
    }
    w.onerror = e => fail(set, e.message || 'the worker failed')
    w.postMessage({ set, weights } satisfies HintIn)
    s.worker = w
    return w
  })
  return s.starting
}

const resting = (s: Slot | undefined) => !!s && !s.worker && Date.now() - s.failedAt < HINT_RETRY_MS

/** Ask for advice on one moment. `reply` hears about this question only until the next is asked: its advice (twice for a
 *  War of Light turn move that is thought about), or that hints can't be had just now. */
export function askHints(q: HintQuestion, reply: HintReply): void {
  const set = netSetOf(q.st)
  if (!set) { latest = null; reply('failed'); return }
  latest = { key: q.key, set, reply }
  if (resting(slots[set])) { reply('failed'); return }
  start(set).then(w => { if (latest?.key === q.key && latest.set === set) w.postMessage(q satisfies HintIn) }, e => fail(set, e))
}

/** Grade a move once made (grades.ts). `reply` hears once: the grade, or null when there is none or it can't be had. */
export function askGrade(q: GradeQuestion, reply: GradeReply): void {
  const set = netSetOf(q.st)
  if (!set || resting(slots[set])) { reply(null); return }
  const s = slotOf(set)
  s.gradeReplies.set(q.id, reply)
  // only the newest few are kept by the worker: forget older ones it will drop
  if (s.gradeReplies.size > 6) { const old = s.gradeReplies.keys().next().value as string; s.gradeReplies.get(old)?.(null, true); s.gradeReplies.delete(old) }
  start(set).then(w => w.postMessage({ grade: q } satisfies HintIn), e => fail(set, e))
}

/** The win-chance bar (odds.ts): each seat's share, in seat order, for a room after publicRoom (moment.ts). `reply`
 *  hears once: the shares, or null. Answered by the room's own set's worker only. */
export function askOdds(q: OddsQuestion, reply: (shares: number[] | null) => void): void {
  const set = netSetOf(q.st)
  if (!set || resting(slots[set])) { reply(null); return }
  const s = slotOf(set)
  s.oddsReplies.set(q.id, reply)
  start(set).then(w => w.postMessage({ odds: q } satisfies HintIn), e => fail(set, e))
}

/** "Why?" (why.ts): what each turn move leads to. `reply` hears once: a line per move, or null. */
export function askWhy(q: WhyQuestion, reply: (lines: (string[] | null)[] | null) => void): void {
  const set = netSetOf(q.st)
  if (!set || resting(slots[set])) { reply(null); return }
  const s = slotOf(set)
  s.whyReplies.set(q.id, reply)
  start(set).then(w => w.postMessage({ why: q } satisfies HintIn), e => fail(set, e))
}
