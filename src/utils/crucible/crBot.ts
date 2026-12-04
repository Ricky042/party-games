// Crucible's bot: a plain heuristic. It drafts by a rough worth of each card for the turns it has left, and brews greedily:
// draw, play everything, tap, deliver the best order it can, bank toward an order it nearly has, then build and recruit.
// Easy picks loosely and never banks. Bots and away seats are played by the host (crHostStep).
import { crCard, ESSES, pipCount } from '../../data/crucible'
import type { CrApparatus, CrCard, CrCommission, CrOp, Ess, Pips } from '../../data/crucible'
import type { CrState, EssMap } from '../../types/crucible'
import type { CrMove } from './crucibleLogic'
import {
  autoConvert, CR_BANK, CR_SLOTS, canDeliver, canPay, eased, essTotal, nextRand, reserveCap, shortfall, targetOrder, vpOf,
} from './ops'

export interface CrBotParams { lean: number; hate: number; loose: boolean }
const PARAMS: Record<'easy' | 'medium', CrBotParams> = { easy: { lean: 0, hate: 0, loose: true }, medium: { lean: 0.6, hate: 0.25, loose: false } }
const paramsOf = (st: CrState, pid: string) => PARAMS[st.players[pid].bot ?? 'medium']

/** About how much essence a list of ops is worth on one play. */
function opsWorth(fx: CrOp[], w = 1): number {
  let v = 0
  for (const o of fx) {
    if ('make' in o) v += w * pipCount(o.make)
    else if ('draw' in o) v += w * 1.3 * o.draw
    else if ('lose' in o) v -= w * o.lose
    else if ('convert' in o) v += w * (o.convert.ratio ? o.convert.ratio[1] - o.convert.ratio[0] + 0.6 : 0.6)
    else if ('spoil' in o) v += w * 0.4 * ((o.spoil.curdle ?? 0) + (o.spoil.sour ?? 0))
    else if ('keep' in o) v += w * 0.4 * o.keep
    else if ('ease' in o) v += w * 0.9 * o.ease
    else v += opsWorth(o.then, w * 0.5)
  }
  return v
}

/** The turns this player has left in the game, from the start of this Age's Brew (or now, during it). */
function turnsLeft(st: CrState, pid: string): number {
  const per = st.settings.turnsPerAge
  const thisAge = st.phase === 'brew' ? per - (st.turn?.taken[pid] ?? 0) : per
  return thisAge + (3 - st.age) * per
}

/** The colours this player's cards make, as a share (for leaning into a direction). */
function colourLean(st: CrState, pid: string): Record<Ess, number> {
  const p = st.players[pid]
  const out: Record<Ess, number> = { ember: 0, tide: 0, bloom: 0, gold: 0 }
  const add = (fx: CrOp[]) => { for (const o of fx) { if ('make' in o) for (const e of ESSES) out[e] += o.make[e] ?? 0; if ('if' in o) add(o.then) } }
  for (const id of [...p.deck, ...p.hand, ...p.discard, ...p.reserve, ...p.apparatus]) {
    const c = crCard(id)
    if (c.kind === 'recipe') add(c.fx)
    else if (c.kind === 'apparatus') add(c.start ?? [])
    else for (const e of ESSES) out[e] += (c.need[e] ?? 0) * 0.5
  }
  const tot = ESSES.reduce((n, e) => n + out[e], 0) || 1
  for (const e of ESSES) out[e] /= tot
  return out
}

/** A card's worth to this player now. */
export function cardWorth(st: CrState, pid: string, card: CrCard, params: CrBotParams = paramsOf(st, pid)): number {
  const p = st.players[pid]
  const left = Math.max(1, turnsLeft(st, pid))
  const deckSize = p.deck.length + p.hand.length + p.discard.length + 1
  const lean = colourLean(st, pid)
  const fit = (pips: Pips) => ESSES.reduce((n, e) => n + (pips[e] ?? 0) * lean[e], 0)
  if (card.kind === 'recipe') {
    const plays = Math.min(left, left * 5 / deckSize)
    return opsWorth(card.fx) * plays - pipCount(card.cost) * 0.7 + params.lean * fit(card.cost)
  }
  if (card.kind === 'apparatus') {
    const a = card as CrApparatus
    const per = opsWorth(a.start ?? []) + opsWorth(a.tap?.fx ?? []) * 0.8 - (a.tap?.pay ? pipCount(a.tap.pay) : 0) + opsWorth(a.after?.fx ?? []) * 0.6
      + (a.keep ?? 0) * 0.35 + (a.ward ?? 0) * 0.3 + (a.reserve ?? 0) * 0.1
    return per * (left - 1) - pipCount(a.cost) * 0.7
  }
  const c = card as CrCommission
  const make = 5 + p.apparatus.length + st.age * 1.2
  const size = pipCount(c.need)
  const chance = Math.max(0.15, Math.min(1, (make + 2) / size)) * (left >= 2 ? 1 : 0.5)
  return c.vp * chance * (c.cond ? 0.6 : 1) + params.lean * fit(c.need) * 2
}

/** A draft pick: the best card(s) by worth, with a little weight on what the VP leader would want. */
export function botDraftPick(st: CrState, pid: string): { pick: string[]; toss: string[] } {
  const params = paramsOf(st, pid)
  const p = st.players[pid]
  const pack = st.packs[pid] ?? []
  const n = Math.min(pack.length, p.takeTwo && st.draftRound === 0 ? 2 : 1)
  const leader = st.seatOrder.filter(id => id !== pid).sort((a, b) => vpOf(st.players[b]) - vpOf(st.players[a]))[0]
  const score = (id: string) => {
    const c = crCard(id)
    let v = cardWorth(st, pid, c, params)
    if (params.hate && leader) v += params.hate * Math.max(0, cardWorth(st, leader, c, params))
    if (params.loose) { const [r] = nextRand(st.seed + id.length * 7919 + st.draftRound); v += r * 6 }
    return v
  }
  const ranked = [...pack].sort((a, b) => score(b) - score(a))
  const pick = ranked.slice(0, n)
  const over = Math.max(0, p.reserve.length + pick.length - reserveCap(p))
  const toss = [...p.reserve, ...pick].sort((a, b) => cardWorth(st, pid, crCard(a), params) - cardWorth(st, pid, crCard(b), params)).slice(0, over)
  return { pick, toss }
}

const hasTopDraw = (id: string) => { const c = crCard(id); return c.kind === 'recipe' && c.fx.some(o => 'draw' in o) }

/** The bot's next move on its turn: one at a time, ending the turn when nothing is left worth doing. */
export function botNextMove(st: CrState, pid: string): CrMove {
  const p = st.players[pid], t = st.turn!
  const params = paramsOf(st, pid)
  // 1. Draw first, while there is a deck to draw from; then everything else in hand.
  const draw = p.hand.find(id => hasTopDraw(id) && p.deck.length > 0)
  if (draw) return { t: 'play', pid, inst: draw }
  const play = p.hand.find(id => crCard(id).kind === 'recipe' && !hasTopDraw(id))
  if (play) return { t: 'play', pid, inst: play }
  // 2. Apparatus with a tap worth using.
  for (const id of p.apparatus) {
    const a = crCard(id) as CrApparatus
    if (!a.tap || t.tapped.includes(id) || (a.tap.pay && !canPay(p.pool, a.tap.pay))) continue
    const converts = a.tap.fx.some(o => 'convert' in o), draws = a.tap.fx.some(o => 'draw' in o)
    if (converts && !autoConvert(st, p)) continue
    if (draws && !p.deck.length) continue
    return { t: 'tap', pid, id }
  }
  // 3. Deliver the best order it can.
  const orders = [...st.board.map(b => b.id), ...p.reserve].map(crCard).filter((c): c is CrCommission => c.kind === 'commission')
  if (!t.delivered) {
    const ok = orders.filter(c => canDeliver(st, p, c)).sort((a, b) => b.vp - a.vp)
    if (ok.length) return { t: 'deliver', pid, id: ok[0].id }
    // 4. The bank, toward an order it nearly has.
    if (!params.loose) {
      const target = targetOrder(st, p)
      if (target) {
        const need = eased(target.need, t.ease)
        const short = shortfall(st, p)
        const spare: EssMap = { ember: 0, tide: 0, bloom: 0, gold: 0 }
        for (const e of ESSES) spare[e] = Math.max(0, p.pool[e] - need[e])
        if (essTotal(short) > 0 && essTotal(spare) >= CR_BANK * essTotal(short)) {
          const give: Partial<EssMap> = {}
          let k = CR_BANK
          for (const e of [...ESSES].sort((a, b) => spare[b] - spare[a])) { const n = Math.min(spare[e], k); if (n) give[e] = n; k -= n; if (!k) break }
          const get = [...ESSES].sort((a, b) => short[b] - short[a])[0]
          return { t: 'bank', pid, give, get }
        }
      }
    }
  }
  // 5. Build, then recruit, the best it can afford.
  const worth = (id: string) => cardWorth(st, pid, crCard(id), params)
  const builds = p.reserve.filter(id => crCard(id).kind === 'apparatus' && canPay(p.pool, (crCard(id) as CrApparatus).cost)).sort((a, b) => worth(b) - worth(a))
  for (const id of builds) {
    if (worth(id) <= 0) break
    if (p.apparatus.length < CR_SLOTS) return { t: 'build', pid, id }
    const worst = [...p.apparatus].sort((a, b) => worth(a) - worth(b))[0]
    if (!params.loose && worth(id) > worth(worst) + 2) return { t: 'build', pid, id, replace: worst }
  }
  const recruits = p.reserve.filter(id => { const c = crCard(id); return c.kind === 'recipe' && canPay(p.pool, c.cost) }).sort((a, b) => worth(b) - worth(a))
  if (recruits.length && worth(recruits[0]) > 0) return { t: 'recruit', pid, id: recruits[0] }
  return { t: 'end', pid }
}
