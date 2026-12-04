// What a Recipe or an Apparatus's tap asks the player (an essence of their choice, a convert, a Spoil's foe, essence to
// give up). A question left unanswered is filled by the engine (autoAny, autoConvert, the Spoil target…), so the screen
// only offers these as chips and sends what was picked.
import { crCard } from '../../data/crucible'
import type { CrApparatus, CrOp } from '../../data/crucible'

export interface Asks { any: number; convert: boolean; spoil: boolean; lose: number }

export function asksOf(fx: CrOp[]): Asks {
  const out: Asks = { any: 0, convert: false, spoil: false, lose: 0 }
  const walk = (ops: CrOp[]) => {
    for (const o of ops) {
      if ('make' in o) out.any += o.make.any ?? 0
      else if ('convert' in o) out.convert = true
      else if ('spoil' in o) out.spoil = true
      else if ('lose' in o) out.lose += o.lose
      else if ('if' in o) walk(o.then)
    }
  }
  walk(fx)
  return out
}

export const asksAnything = (a: Asks) => a.any > 0 || a.convert || a.spoil || a.lose > 0

/** The ops a hand card or an Apparatus's tap runs. */
export function fxOf(id: string, tap: boolean): CrOp[] {
  const c = crCard(id)
  if (tap) return c.kind === 'apparatus' ? (c as CrApparatus).tap?.fx ?? [] : []
  return c.kind === 'recipe' ? c.fx : []
}
