// Plays a tutorial's whole script through the real rules, the way a player following the guide would: each move step's
// `play`, the opponent's watch steps, each new table. A rules change that breaks a step fails here, in a test, rather
// than on someone's phone. Pure; it throws a plain Error naming the step.

import type { TutorialDef, TutorialRules } from './types'

export interface Replayed<S> {
  st: S
  /** the table as each step began */
  at: Record<string, S>
  ids: string[]
}

const roundTrip = <S,>(st: S, rules: TutorialRules<S>): S => rules.normalize(JSON.parse(JSON.stringify(st)))

export function replay<S>(def: TutorialDef<S>, rules: TutorialRules<S>, opts: { roundTrip?: boolean; maxMoves?: number } = {}): Replayed<S> {
  const trip = opts.roundTrip ?? true
  const max = opts.maxMoves ?? 12
  const keep = (s: S) => (trip ? roundTrip(s, rules) : s)
  let st = keep(def.start())
  const at: Record<string, S> = {}
  const ids: string[] = []
  for (const step of def.steps) {
    if (step.table) st = keep(step.table())
    at[step.id] = st
    ids.push(step.id)
    if (step.go === 'watch') {
      let moved = 0
      for (; moved < 60 && !(moved > 0 && rules.myMove(st)); moved++) {
        const n = rules.bot(st)
        if (!n) {
          if (moved === 0) throw new Error(`${step.id}: the opponent has no move to watch`)
          throw new Error(`${step.id}: the opponent stopped before it was your move`)
        }
        st = keep(n)
      }
      if (!rules.myMove(st)) throw new Error(`${step.id}: still not your move after ${moved} of the opponent's moves`)
      continue
    }
    if (step.go !== 'move' || step.until) continue
    if (!step.play) throw new Error(`${step.id}: a move step with no play`)
    for (let k = 0; ; k++) {
      if (k >= max) throw new Error(`${step.id}: not done after ${max} moves`)
      const next = step.play(st)
      if (!next) throw new Error(`${step.id}: the move it plays is not allowed (move ${k + 1})`)
      if (step.accept && !step.accept(st, next)) throw new Error(`${step.id}: the step turns away its own move (move ${k + 1})`)
      st = keep(next)
      const tidied = rules.tidy?.(st)
      if (tidied) {
        if (def.passes && !def.passes(st, tidied)) throw new Error(`${step.id}: the screen's own tidy-up would be turned away`)
        st = keep(tidied)
      }
      if (!step.done || step.done(st)) break
    }
  }
  return { st, at, ids }
}
