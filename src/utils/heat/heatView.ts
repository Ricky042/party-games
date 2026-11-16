// Heat: what the screens (and the bots) ask about a state without changing it: the gears and cards a driver may put
// down, what Speed they would give, what the road ahead costs, and who is where. Pure. docs/games/heat.md
import type { HeatCard, HeatGear, HeatPlayer, HeatState } from '../../types/heat'
import type { HeatTrack } from '../../types/heatData'
import { hasSpeedIcon, isPlayable } from './heatDeck'
import { cardDef, plusOf, speedChoices, speedOf } from './heatCards'
import { carsOf, isCluttered, shiftCost, slipSums, trackOf } from './heatLogic'
import type { HeatMove } from './heatLogic'
import { checkCorners, cornerLines, raceOrder } from './heatMove'
import { finishDist, lapOf, nextCorner, spaceOf } from './heatTrack'

const BASIC: HeatCard[] = ['s1', 's2', 's3', 's4', 'u0', 'u5']
/** The kinds in a hand that can be played, in a steady order: basic cards, then upgrades by number, then Stress. */
const kindsIn = (hand: HeatCard[]): HeatCard[] => {
  const ups = [...new Set(hand.filter((c) => !BASIC.includes(c) && c !== 'H' && c !== 'X'))].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
  return [...BASIC, ...ups, 'X']
}

/** The gears a driver can be in this round, with the Heat the shift costs (two steps cost one). */
export function legalGears(p: Pick<HeatPlayer, 'gear' | 'engine'>): { gear: HeatGear; heat: number }[] {
  const out: { gear: HeatGear; heat: number }[] = []
  for (const gear of [1, 2, 3, 4] as HeatGear[]) {
    const heat = shiftCost(p, gear)
    if (heat !== null) out.push({ gear, heat })
  }
  return out
}

/** Every different set of cards that can be put down in `gear` from this hand (cards of a kind are alike, so sets are
 *  told apart by how many of each). With too few playable cards there is one: all of them, and Heat to fill. */
export function cardSets(hand: HeatCard[], gear: number): HeatCard[][] {
  if (isCluttered(hand, gear)) {
    const playable = hand.filter(isPlayable)
    return [[...playable, ...Array<HeatCard>(Math.min(gear - playable.length, hand.length - playable.length)).fill('H')]]
  }
  const KINDS = kindsIn(hand)
  const have = KINDS.map((k) => hand.filter((c) => c === k).length)
  const out: HeatCard[][] = []
  const pick = (i: number, left: number, cur: HeatCard[]) => {
    if (left === 0) { out.push([...cur]); return }
    if (i >= KINDS.length) return
    for (let n = Math.min(have[i], left); n >= 0; n--) {
      for (let j = 0; j < n; j++) cur.push(KINDS[i])
      pick(i + 1, left - n, cur)
      cur.length -= n
    }
  }
  pick(0, gear, [])
  return out
}

export interface HeatPlanOption { gear: HeatGear; heat: number; cards: HeatCard[]; stuck: boolean }

/** Every plan a driver could submit this round. */
export function planOptions(p: Pick<HeatPlayer, 'gear' | 'engine' | 'hand'>): HeatPlanOption[] {
  const out: HeatPlanOption[] = []
  for (const g of legalGears(p)) {
    const stuck = isCluttered(p.hand, g.gear)
    for (const cards of cardSets(p.hand, g.gear)) out.push({ gear: g.gear, heat: g.heat, cards, stuck })
  }
  return out
}

/** What `k` Stress or Boost flips can add up to, from the speedometer cards left in the draw deck (then, if it runs dry,
 *  the discard pile turned over): each total with its chance. The driver knows what is in their deck, not its order. */
export function flipOutcomes(deck: HeatCard[], discard: HeatCard[], k: number): { sum: number; prob: number }[] {
  const count = (cs: HeatCard[]) => [1, 2, 3, 4].map((v) => cs.filter((c) => hasSpeedIcon(c) && speedOf(c) === v).length)
  const sums = new Map<number, number>()
  const go = (a: number[], b: number[], left: number, sum: number, prob: number) => {
    if (left === 0) { sums.set(sum, (sums.get(sum) ?? 0) + prob); return }
    let pool = a, total = a[0] + a[1] + a[2] + a[3]
    if (total === 0) { pool = b; total = b[0] + b[1] + b[2] + b[3] }
    if (total === 0) { sums.set(sum, (sums.get(sum) ?? 0) + prob); return }
    for (let v = 0; v < 4; v++) {
      if (pool[v] === 0) continue
      const chance = pool[v] / total
      pool[v]--
      go(a, b, left - 1, sum + v + 1, prob * chance)
      pool[v]++
    }
  }
  go(count(deck), count(discard), k, 0, 1)
  return [...sums.entries()].map(([sum, prob]) => ({ sum, prob })).sort((x, y) => x.sum - y.sum)
}

export interface HeatSpeedPreview {
  /** Speed that is certain (cards with one value) */
  fixed: number
  /** "+" symbols to flip: Stress cards and upgrades' own */
  stress: number
  min: number
  max: number
  stuck: boolean
  /** Heat the upgrades cost at the reveal, and the speed-limit change they bring */
  heat: number
  limitAdj: number
  /** upgrades with a choice of Speed, set at the reveal */
  choices: number
  /** with `engine`: how many upgrades could not be paid for (each is discarded and replaced by a "+") */
  unaffordable: number
}

/** The Speed a set of cards would give: the part that is certain, and the least and most once "+" symbols flip and choices are
 *  made. Pass the engine to count upgrades whose Heat can't be paid (discarded and replaced by a "+" flip). */
export function speedPreview(p: Pick<HeatPlayer, 'deck' | 'discard'> & { engine?: number }, cards: HeatCard[]): HeatSpeedPreview {
  const stuck = cards.length === 0 || cards.includes('H')
  if (stuck) return { fixed: 0, stress: 0, min: 0, max: 0, stuck, heat: 0, limitAdj: 0, choices: 0, unaffordable: 0 }
  let engine = p.engine ?? Infinity, unaffordable = 0, heat = 0, plus = 0, fixed = 0, lo = 0, hi = 0, choices = 0, limitAdj = 0
  for (const c of cards) {
    const need = cardDef(c)?.heat ?? 0
    if (need && engine < need) { unaffordable++; plus++; continue }
    engine -= need
    heat += need
    plus += plusOf(c)
    limitAdj += cardDef(c)?.limit ?? 0
    const ch = speedChoices(c)
    if (ch.length > 1) { choices++; lo += Math.min(...ch); hi += Math.max(...ch) } else fixed += speedOf(c)
  }
  const outs = plus ? flipOutcomes(p.deck, p.discard, plus) : [{ sum: 0, prob: 1 }]
  return { fixed, stress: plus, min: fixed + lo + outs[0].sum, max: fixed + hi + outs[outs.length - 1].sum, stuck, heat, limitAdj, choices, unaffordable }
}

export interface HeatPaceNotes {
  /** the next corner ahead, how many spaces away its line is, and its limit */
  corner: { index: number; name: string; limit: number; away: number }
  space: number
  lap: number
  laps: number
  /** spaces left to cross the finish line */
  toFinish: number
  /** at the Speed asked about (moving that many spaces with nothing in the way): each corner crossed and the Heat it costs */
  crossed: { index: number; name: string; limit: number; heat: number }[]
  heat: number
  /** the Heat would be more than the engine holds */
  spin: boolean
}

/** Pace notes for a car: the road ahead, and what a given Speed would cost there. `shiftHeat` is Heat the plan's gear
 *  shift takes first. */
export function paceNotes(st: HeatState, pid: string, speed = 0, shiftHeat = 0): HeatPaceNotes | null {
  const p = st.players[pid]
  if (!p) return null
  const t = trackOf(st)
  const nc = nextCorner(t, p.dist)
  const r = checkCorners(t, p.dist, p.dist + speed, speed, Math.max(0, p.engine - shiftHeat))
  const crossed = cornerLines(t, p.dist, p.dist + speed).map((c) => ({ index: c.index, name: t.corners[c.index].name, limit: c.limit, heat: Math.max(0, speed - c.limit) }))
  return {
    corner: { index: nc.index, name: nc.corner.name, limit: nc.corner.limit, away: nc.away },
    space: spaceOf(t, p.dist), lap: Math.min(t.laps, Math.max(1, lapOf(t, p.dist))), laps: t.laps, toFinish: Math.max(0, finishDist(t) - p.dist),
    crossed, heat: crossed.reduce((s, c) => s + c.heat, 0), spin: !!r.spun,
  }
}

export interface HeatStanding { id: string; place: number; dist: number; lap: number; space: number; finished: boolean }

/** Everyone in race order: the finishers by place, then the cars on the track, leader first. */
export function standings(st: HeatState): HeatStanding[] {
  const t: HeatTrack = trackOf(st)
  const row = (id: string, place: number, finished: boolean): HeatStanding => {
    const d = st.players[id].dist
    return { id, place, dist: d, lap: Math.min(t.laps, Math.max(1, lapOf(t, d))), space: spaceOf(t, d), finished }
  }
  const home = st.podium.filter((id) => st.players[id]).map((id, i) => row(id, i + 1, true))
  const out = raceOrder(carsOf(st)).map((c, i) => row(c.id, home.length + i + 1, false))
  return [...home, ...out]
}

/** Every move `pid` could make now (the cards to put down, or the next steps of its own turn), for the bots' tests and the
 *  screens' buttons. Discards list the empty set and each single card; the reveal (`begin`) belongs to the host, not a car. */
export function legalMoves(st: HeatState, pid: string): HeatMove[] {
  const p = st.players[pid]
  if (!p || p.rank !== 0) return []
  if (st.phase === 'plan') return p.plan ? [] : planOptions(p).map((o): HeatMove => ({ t: 'plan', pid, gear: o.gear, cards: o.cards }))
  const turn = st.turn
  if (st.phase !== 'resolve' || !turn || turn.pid !== pid) return []
  const out: HeatMove[] = []
  if (turn.step === 'react') {
    if (turn.adrenaline && !turn.adrUsed) out.push({ t: 'adr', pid })
    const heat = p.hand.filter((c) => c === 'H').length
    for (let n = 1; n <= Math.min(turn.coolLeft, heat); n++) out.push({ t: 'cool', pid, n })
    if (!turn.boosted && p.engine >= 1) out.push({ t: 'boost', pid })
    if (turn.accelLeft > 0) out.push({ t: 'accel', pid })
    for (let n = 1; n <= Math.min(turn.destress, p.hand.filter((c) => c === 'X').length); n++) out.push({ t: 'destress', pid, n })
    for (const c of new Set(p.hand)) if (cardDef(c)?.direct && (cardDef(c)?.heat ?? 0) <= p.engine) out.push({ t: 'direct', pid, card: c })
    if (turn.salvage > 0) for (const c of new Set(p.discard)) out.push({ t: 'salvage', pid, cards: [c] })
    out.push({ t: 'endReact', pid })
  } else if (turn.step === 'pick') {
    // every way to set the choice cards
    let combos: number[][] = [[]]
    for (const i of turn.pick) combos = combos.flatMap((cs) => speedChoices(p.played[i]).map((v) => [...cs, v]))
    for (const values of combos) out.push({ t: 'pick', pid, values })
  } else if (turn.step === 'slipstream') {
    for (const add of slipSums(turn.slipAdds)) if (p.dist + 2 + add < finishDist(trackOf(st))) out.push(add ? { t: 'slip', pid, yes: true, add } : { t: 'slip', pid, yes: true })
    out.push({ t: 'slip', pid, yes: false })
  } else {
    out.push({ t: 'discard', pid, cards: [] })
    for (const c of new Set(p.hand.filter((x) => x !== 'H' && x !== 'X'))) out.push({ t: 'discard', pid, cards: [c] })
    for (const c of new Set(p.played.filter((x) => cardDef(x)?.refresh))) out.push({ t: 'discard', pid, cards: [], refresh: [c] })
  }
  return out
}
