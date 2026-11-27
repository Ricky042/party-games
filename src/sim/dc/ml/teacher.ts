// War of Light ML bot, stage (b) (docs/ml.md): Master as the teacher. It plays as Master and labels every decision the
// net would face (the same walker: one turn move, or one pick or STOP of an answer) with the option Master took.
// DAgger: with a student, the student acts on a share (1 − beta) of the decisions and Master still labels them all, so the
// net also learns what to do in the rooms its own mistakes lead to.
import type { DcAnswer } from '../../../types/dc'
import { priceOf } from '../../../utils/dcLogic'
import type { Bot, Move } from '../../../utils/dc/bots/types'
import { viewOf } from '../../../utils/dc/bots/view'
import { decision, moveOpt, optKey, pickOpt, type Decision } from '../../../utils/dc/ml/encode'
import { moveItems, publicOf, walkAnswer, type Chooser, type Item, type Step } from '../../../utils/dc/ml/netBot'

export interface TeacherStats { labelled: number; dropped: number; studentActs: number }

export interface TeacherOptions {
  name?: string
  /** the student's pick (DAgger); none: Master makes every move */
  student?: Chooser
  /** with a student: the share of decisions Master acts on (default 0.5) */
  beta?: number
  record: (s: Step) => void
  stats?: TeacherStats
}

const same = (a: Move, b: Move) => JSON.stringify(a) === JSON.stringify(b)

export function teacherBot(master: Bot, o: TeacherOptions): Bot {
  const beta = o.beta ?? 0.5
  const stats = o.stats ?? { labelled: 0, dropped: 0, studentActs: 0 }
  const studentActs = (rng: () => number) => !!o.student && rng() >= beta
  return {
    name: o.name ?? 'teacher',
    move: master.move,
    answer: master.answer,
    plan(st, pid, legal, rng) {
      const planned = master.plan?.(st, pid, legal, rng) ?? null
      if (planned === 'wait') return 'wait'
      const mm = planned ?? master.move(viewOf(st, pid, 'wol'), legal, rng)
      if (legal.length === 1) return mm
      const v = viewOf(st, pid, 'wol')
      const pub = publicOf(st, pid)
      const items = moveItems(st, pid, legal, v, pub)
      if (items.length === 1) return mm
      let label = items.findIndex(x => same(x.it, mm))
      if (label < 0) { const k = optKey(moveOpt(mm, v, pub, mm.kind === 'buy' ? priceOf(st, mm.buy) : null)); label = items.findIndex(x => optKey(x.opt) === k) }
      if (label < 0) { stats.dropped += 1; return mm }
      const d = decision(v, pub, { kind: 'move' }, items.map(x => x.opt))
      o.record({ pid, d, chosen: label, logp: 0 })
      stats.labelled += 1
      if (studentActs(rng)) {
        stats.studentActs += 1
        return items[o.student!(pid, { kind: 'move' }, () => d, items, rng)].it
      }
      return mm
    },
    answerAt(st, pid, pr, rng) {
      const ma: DcAnswer = master.answerAt?.(st, pid, pr, rng) ?? master.answer(viewOf(st, pid, 'wol'), pr, rng)
      // walk Master's answer one decision at a time; keep the labels only if the whole answer could be walked
      const steps: Step[] = []
      let ok = true
      const follow: Chooser = <T,>(_pid: string, ask: Parameters<Chooser>[1], mk: () => Decision, items: Item<T>[]) => {
        let at = -1
        if (pr.kind === 'option') at = items.findIndex(x => x.it === ma.option)
        else {
          const k = ask.kind === 'answer' ? ask.picked.length : 0
          const want = ma.cards[k]
          if (want === undefined) at = items.findIndex(x => x.it === null)
          else {
            at = items.findIndex(x => x.it === want)
            if (at < 0) { const key = optKey(pickOpt(want, viewOf(st, pid, 'wol'), publicOf(st, pid))); at = items.findIndex(x => optKey(x.opt) === key) }
          }
        }
        if (at < 0) { ok = false; return 0 }
        if (ok) steps.push({ pid, d: mk(), chosen: at, logp: 0 })
        return at
      }
      walkAnswer(st, pid, pr, rng, follow)
      if (ok) { for (const s of steps) o.record(s); stats.labelled += steps.length } else stats.dropped += 1
      if (studentActs(rng)) { stats.studentActs += 1; return walkAnswer(st, pid, pr, rng, o.student!) }
      return ma
    },
  }
}
