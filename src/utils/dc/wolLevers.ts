// Three War of Light rule levers the balance tuner (src/sim/dc/rebalance) can pull. All default to 0 = off, so the game is as
// it ships; the simulator's patches (src/sim/dc/patch.ts, `rules`) set them, the app never does.
//   vpPerTurn  at most this many Victory Points bought in one turn (0: no limit)
//   vpStep     each Victory Point bought in a turn costs this much more than the one before it
//   drawCap    at most this many cards drawn by a card's effects in your own turn (0: no limit); the end-of-turn draw is not counted
import { bnBump, bnMem } from './bn'
import { bindWlRules } from './wolPatch'
import type { DcState } from '../../types/dc'

export const WL_LEVERS = { vpPerTurn: 0, vpStep: 0, drawCap: 0, leadTax: 0, trailCut: 0 }
//   leadTax    a Victory Point costs this much more for the player strictly ahead on Victory Points (a lead should not snowball)
//   trailCut   a Victory Point costs this much less (never under 1) for the player strictly last
/** core.ts registers how to read the table's Victory Points (this file cannot import it: a cycle) */
let readVp: ((st: DcState) => { pid: string; vp: number }[]) | null = null
export const setVpReader = (f: typeof readVp) => { readVp = f }
bindWlRules(WL_LEVERS)

/** The price of the next Victory Point this turn: its cost plus the step for each bought already, or null past the turn's limit. */
export function vpPriceNow(st: DcState, cost: number): number | null {
  const bought = bnMem(st, 'vpBought')
  if (WL_LEVERS.vpPerTurn > 0 && bought >= WL_LEVERS.vpPerTurn) return null
  let price = cost + WL_LEVERS.vpStep * bought
  if ((WL_LEVERS.leadTax > 0 || WL_LEVERS.trailCut > 0) && readVp && st.turn) {
    const sc = readVp(st), me = sc.find(x => x.pid === st.turn!.pid)
    if (me && sc.length > 1) {
      const others = sc.filter(x => x.pid !== me.pid)
      if (me.vp > Math.max(...others.map(x => x.vp))) price += WL_LEVERS.leadTax
      else if (me.vp < Math.min(...others.map(x => x.vp))) price = Math.max(1, price - WL_LEVERS.trailCut)
    }
  }
  return price
}

/** A Victory Point was bought this turn. */
/** (counted only when a lever reads it, so the room state is as it ships while they are off) */
export const vpBought = (st: DcState) => { if (st.turn && (WL_LEVERS.vpPerTurn > 0 || WL_LEVERS.vpStep > 0)) bnBump(st, 'vpBought') }

/** How many of `n` cards an effect may draw now (own turn), counted against the cap. */
export function drawAllowed(st: DcState, pid: string, n: number): number {
  if (WL_LEVERS.drawCap === 0 || st.turn?.pid !== pid) return n
  if (WL_LEVERS.drawCap < 0) return 0 // -1: no card draws from effects at all (the end-of-turn draw stays)
  const left = Math.max(0, WL_LEVERS.drawCap - bnMem(st, 'fxDraw'))
  const k = Math.min(n, left)
  if (k > 0) bnBump(st, 'fxDraw', k)
  return k
}
