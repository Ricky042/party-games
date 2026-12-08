// War of Light Balanced's choices for the bots (docs/games/dc-war-of-light-rework.md; the build plan's section 5): what
// Will, Delve, Recall, the return at a reshuffle, Entomb, a full Battery and the open commanders are worth to a seat.
// Shared by the answers (answers.ts), the planner (planner.ts) and the expert (expert.ts); every number is a rough Power
// figure on the planner's scale, so nothing here changes how War of Light (no Balanced rules) is played.
import { WL_HEROES, wlCommander, type WlOp, type WlbKw } from '../../../data/dcWolCards'
import type { DcState } from '../../../types/dc'
import { baseId, cardOf } from '../core'
import { WLB_RULES } from '../wolbRules'
import { wlbOn } from '../wolPatch'
import { wlbCommanderIds, wlbHasKw, wlbOwned, wlbUnlock } from '../wolb'

/** What one Will is worth, in Power: a spend has to beat this for each Will it costs. */
export const WILL_WORTH = 0.5
/** What a card discarded off the top of the deck by Recall costs (it misses this pass through the deck). */
export const RECALL_COST = 0.2
/** A Recall is made when the card beats the draw it replaces by this much. */
export const RECALL_EDGE = 0.3

/** What these ops bring, in Power (a draw about a card and a half), roughly as planner.ts and expert.ts count them. */
export function opsPower(ops: readonly WlOp[] | undefined): number {
  let v = 0
  for (const o of ops ?? []) {
    switch (o.k) {
      case 'power': v += (o.n ?? 0) + (o.per ? 1.5 : 0); break
      case 'draw': v += 1.5 * (o.n || 1); break
      case 'surveil': v += 0.25 * (o.n ?? 1); break
      case 'resurrect': v += 1.2; break
      case 'gain': case 'play': v += 1.5; break
      case 'steal': case 'take': v += 1.2; break
      case 'attack': v += 1; break
      case 'will': v += WILL_WORTH * o.n; break
      case 'entomb': v += 0.8; break
      case 'undying': v += 1; break
      case 'if': v += 0.6 * opsPower(o.then); break
      case 'devour': case 'destroy': v += 0.3 + 0.5 * opsPower(o.then); break
      default: break
    }
  }
  return v
}

/** What a card's Ember brings when it is destroyed (0: none). */
export const emberPower = (inst: string): number => opsPower(cardOf(inst).wl?.ember)

/** Spend Will on this card (its will.ops in place of its plain effect)? When what it adds over the plain effect pays for
 *  the Will, or when the Will would otherwise be wasted (one short of the most a player holds). */
export function willSpendWorth(cardId: string, will: number): number | null {
  const wl = cardOf(cardId).wl
  if (!wl?.will || will < wl.will.n) return null
  const gain = opsPower(wl.will.ops) - opsPower(wl.fx)
  const full = WLB_RULES.willMax > 0 && will >= WLB_RULES.willMax - 1
  return gain - (full ? 0 : WILL_WORTH * wl.will.n)
}

/** A Delve's best plan from these cards in the pile: the step to reach, the cards (least valued first, an Ember card
 *  counted cheaper: it goes off when destroyed), and what it gains over playing the card plain (Power; the Will a Delve
 *  gives counted). null: no step can be reached. `worth`: what each card is worth to me; `plus`: the cost my Delve
 *  counts over the cards' (Mera). */
export function delvePlan(cardId: string, pile: readonly string[], worth: (c: string) => number, plus = 0, most = Infinity):
  { goal: number; cards: string[]; gain: number } | null {
  const wl = cardOf(cardId).wl
  if (!wl?.delve) return null
  const val = (c: string) => worth(c) - emberPower(c)
  const fodder = [...new Set(pile)].filter(c => { const k = cardOf(c); return k.cost >= 1 && k.type !== 'starter' && k.type !== 'weakness' && val(c) <= most })
    .sort((a, b) => val(a) - val(b))
  const plain = opsPower(wl.fx)
  let best: { goal: number; cards: string[]; gain: number } | null = null
  for (const s of wl.delve.steps ?? []) {
    const cards: string[] = []
    let sum = plus
    for (const c of fodder) { if (sum >= s.min) break; cards.push(c); sum += cardOf(c).cost }
    if (sum < s.min || !cards.length) continue
    const lost = cards.reduce((t, c) => t + Math.max(0, val(c)), 0) * 0.5
    const gain = opsPower(s.ops) - plain - lost + WILL_WORTH
    if (!best || gain > best.gain) best = { goal: s.min, cards, gain }
  }
  return best
}

/** The cost my Delve counts over the cards' (the delvePlus of my cards in play). */
export const delvePlusOf = (locations: readonly string[]): number => locations.reduce((t, l) => t + (cardOf(l).wl?.delvePlus ?? 0), 0)

// ── Commanders, open to everyone ──────────────────────────────────────────────────────────────────────────────────

/** The hero whose commander this is (the bots' hero-keyed tables read commanders by hero). */
export const heroOfCommander = (cmd: string): string | undefined => WL_HEROES.find(h => h.cmd === baseId(cmd))?.id

/** How well a deck (the cards a seat owns outside its Crypt: View.owned) suits a commander: the cards carrying its
 *  unlock keyword (what it rewards), and its cost a little. */
export function commanderFit(owned: readonly string[], cmd: string): number {
  const kw = unlockKw(cmd)
  return (kw ? owned.filter(c => wlbHasKw(c, kw)).length : 0) - cardOf(cmd).cost * 0.05
}

/** Of the commanders a seat could call now (`calls`: call:<inst> keys; several only in War of Light Balanced), the one
 *  its deck (`owned`) suits best. */
export function bestCall<T extends { key: string }>(owned: readonly string[], calls: readonly T[]): T | undefined {
  if (calls.length < 2) return calls[0]
  return calls.reduce((a, b) => (commanderFit(owned, b.key.slice(5)) > commanderFit(owned, a.key.slice(5)) ? b : a))
}

/** The commander pid is building toward: the one they called, else the nearest unlock (have over need, the most owned
 *  first). undefined outside War of Light Balanced. */
export function wlbTarget(st: DcState, pid: string): string | undefined {
  if (!wlbOn(st) || !st.players[pid]) return undefined
  const called = st.players[pid].wlbCmd
  if (called) return called
  let best: string | undefined, score = -Infinity
  for (const id of wlbCommanderIds()) {
    const u = wlbUnlock(st, pid, `${id}#${pid}`)
    if (!u.kw) continue
    const s = Math.min(1, u.have / Math.max(1, u.need)) + u.have * 0.01 - cardOf(id).cost * 0.001
    if (s > score) { score = s; best = id }
  }
  return best
}

/** The keyword a commander is unlocked by (Balanced's overlay; none in War of Light). */
export const unlockKw = (cmd: string): WlbKw | undefined => wlCommander(baseId(cmd))?.wl?.unlock?.kw

/** The best unlock progress pid has among the commanders not called yet (1 once one is called or unlocked), 0..1. */
export function wlbUnlockBest(st: DcState, pid: string): number {
  if (!wlbOn(st) || !st.players[pid]) return 0
  if (st.players[pid].wlbCmd) return 1
  let best = 0
  for (const id of wlbCommanderIds()) {
    const u = wlbUnlock(st, pid, `${id}#${pid}`)
    best = Math.max(best, u.need ? Math.min(1, u.have / u.need) : 1)
    if (best >= 1) break
  }
  return best
}

/** The cards pid owns carrying a keyword (the unlock's count). */
export const ownedWith = (st: DcState, pid: string, kw: WlbKw): number => wlbOwned(st, pid).filter(c => wlbHasKw(c, kw)).length
