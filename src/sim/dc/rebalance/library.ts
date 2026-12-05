// The ops other cards use, each with what it is worth, so a line swap can find a plainer or stronger one. A value is
// the planner's own card read (rawValue) of a card with just that op, less an empty card. Pure.
import { WL_MAIN_DECK, type WlColour, type WlOp } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import { rawValue } from '../../../utils/dc/bots/planner'

export interface LibOp { op: WlOp; value: number; /** the op's kind, the family a swap looks in first */ family: string; /** where it is from */ from: string }

const shell = (colour: WlColour, fx: WlOp[]): DcCard => ({ id: 'x', name: 'x', type: 'hero', cost: 0, vp: 0, copies: 1, text: '', wl: { colour, fx } })
/** What one op adds to a card. */
export const opValue = (op: WlOp, colour: WlColour = 'yellow'): number => rawValue(shell(colour, [op])) - rawValue(shell(colour, []))

/** Every distinct top-level fx and madness op on the main deck's cards (by JSON), by value. */
export function buildLibrary(deck: readonly DcCard[] = WL_MAIN_DECK): LibOp[] {
  const seen = new Map<string, LibOp>()
  for (const c of deck) {
    if (!c.wl) continue
    for (const op of [...(c.wl.fx ?? []), ...(c.wl.madness ?? [])]) {
      const key = JSON.stringify(op)
      if (!seen.has(key)) seen.set(key, { op, value: opValue(op, c.wl.colour), family: op.k, from: c.id })
    }
  }
  return [...seen.values()].sort((a, b) => a.value - b.value)
}

/** Ops worth `lo`..`hi` less (negative: more) than `value`, the same family first, the `n` nearest to the middle of the window. */
export function swapsFor(lib: readonly LibOp[], op: WlOp, value: number, lo: number, hi: number, n = 3): LibOp[] {
  const mid = (lo + hi) / 2
  const key = JSON.stringify(op)
  const fit = lib.filter(l => JSON.stringify(l.op) !== key && value - l.value >= lo && value - l.value <= hi)
  fit.sort((a, b) => Number(b.family === op.k) - Number(a.family === op.k) || Math.abs(value - a.value - mid) - Math.abs(value - b.value - mid))
  return fit.slice(0, n)
}
