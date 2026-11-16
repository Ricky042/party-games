// Heat: our own bot driver (not the box's Legends, which don't hold cards). It plays by the same rules as everyone: it
// returns one move at a time for the engine to apply, so its turn can be watched and picked up after a reload.
//
// How it thinks: for every gear it may shift to and every set of cards it could put down, it works out where the car
// would end for each way its Stress cards could flip (from what is left in its own deck: it knows the cards, not their
// order), using the engine's own movement and corner functions, and scores the result: spaces gained, Heat paid (worth
// more as the engine empties, almost nothing once no corner is left), a spin out, the cooldown the gear gives, and how
// well the gear and place set up the next turn.
//   easy    the same sums with a lot of noise; never boosts
//   medium  the best expected turn
//   hard    takes the best few plans and plays each one turn further with sample draws
// It never looks at another driver's hand or plan, or at the order of any deck.
import type { HeatBotLevel, HeatCard, HeatGear, HeatPlayer, HeatState } from '../../types/heat'
import type { HeatTrack } from '../../types/heatData'
import { isPlayable, shuffle, speedOf } from './heatDeck'
import { speedChoices } from './heatCards'
import type { Rng } from './heatDeck'
import { HEAT_COOLDOWN, allPlanned, carsOf, racing, trackOf, without } from './heatLogic'
import type { HeatMove } from './heatLogic'
import { checkCorners, cornerLines, landing, spinLanding } from './heatMove'
import type { CarPos } from './heatMove'
import { finishDist, nextCorner } from './heatTrack'
import { flipOutcomes, planOptions } from './heatView'

/** Every number the bot weighs, in spaces of track. */
export const HEAT_BOT_WEIGHTS = {
  /** a Heat card paid, with a full engine */
  heat: 1.5,
  /** how much dearer Heat gets as the engine empties (x1 full, x(1 + scarce) empty) */
  scarce: 1.4,
  /** a Heat card once no corner is left before the finish */
  heatRunIn: 0.05,
  /** a spin out, on top of the ground and Heat it loses */
  spin: 4,
  /** each Stress card a spin out adds */
  stress: 1.5,
  /** a Heat card cooled from the hand back into the engine */
  cool: 1.1,
  /** a turn that can't move (too few playable cards) */
  stuck: 4,
  /** crossing the finish line this turn */
  finish: 6,
  /** how much the next turn's outlook counts */
  future: 0.7,
  /** the Speed a card adds when driving slowly, and flat out */
  lowCard: 1.3,
  highCard: 3.3,
  /** easy's noise, in spaces either way */
  noise: 5,
  /** what a boost has to gain before it is worth it */
  boostMargin: { easy: 99, medium: 1, hard: 0.3 } as Record<HeatBotLevel, number>,
  /** hard: plans played a turn further, and sample draws for each */
  rolloutPlans: 5,
  rolloutDraws: 4,
  /** how much the turn after counts in a rollout */
  rollout: 0.8,
}
type Weights = typeof HEAT_BOT_WEIGHTS

/** A car as the bot reasons about it (its own, now or a turn on). */
interface Car { id: string; gear: HeatGear; engine: number; hand: HeatCard[]; deck: HeatCard[]; discard: HeatCard[]; dist: number; lane: number; adr: boolean }
interface Ctx { t: HeatTrack; cars: CarPos[]; W: Weights; end: number; /** the turn's speed-limit change from upgrades */ adj: number }

/** What a Heat card is worth to a car at `dist` with `engine` left after paying. */
function heatWorth(c: Ctx, dist: number, engine: number): number {
  const left = cornerLines(c.t, dist, c.end).length
  if (left === 0) return c.W.heatRunIn
  const scarcity = 1 + c.W.scarce * Math.max(0, c.t.heat - engine) / Math.max(1, c.t.heat)
  // late in the race Heat that can't all be spent is cheap
  return c.W.heat * scarcity * Math.min(1, (left + 0.5) / (engine + 1))
}

/** The next turn's outlook from a place: the Speed the gear lets the car carry up to (or through) the next corner. */
function outlook(c: Ctx, dist: number, gear: number, engine: number): number {
  if (dist >= c.end) return 0
  const nc = nextCorner(c.t, dist)
  const cornerPos = dist + nc.away
  const cap = cornerPos >= c.end ? c.end - dist + 4 : Math.max(nc.away - 1, nc.corner.limit + Math.min(engine, 1))
  const worth = heatWorth(c, dist, engine)
  const tryGear = (low: number, high: number, shiftHeat: number) => {
    const lo = c.W.lowCard * low, hi = c.W.highCard * high
    if (cap >= lo) return Math.min(cap, hi) - shiftHeat * worth
    const forced = lo - cap
    return lo - (forced + shiftHeat) * worth - (forced + shiftHeat > engine ? c.W.spin : 0)
  }
  let best = tryGear(Math.max(1, gear - 1), Math.min(4, gear + 1), 0)
  if (engine >= 1 && gear >= 3) best = Math.max(best, tryGear(gear - 2, Math.min(4, gear + 1), 1))
  return best
}

interface Stand { dist: number; lane: number; gear: number; engine: number; value: number; future: number }

/** A car that has moved `from` -> `dist` at `speed`: pay the corners (or spin) and value where that leaves it. */
function stand(c: Ctx, id: string, from: number, dist: number, lane: number, speed: number, gear: number, engine: number): Stand {
  const r = checkCorners(c.t, from, dist, speed, engine, c.adj)
  let value = 0, at = dist, spot = lane, g = gear
  if (r.spun) {
    const s = spinLanding(c.t, c.cars, id, r.spun.pos)
    at = s.dist
    spot = s.lane
    value -= c.W.spin + c.W.stress * (gear <= 2 ? 1 : 2)
    g = 1
  }
  value += at - from - r.paid * heatWorth(c, at, r.engine)
  if (at >= c.end) value += c.W.finish
  return { dist: at, lane: spot, gear: g, engine: r.engine, value, future: outlook(c, at, g, r.engine) }
}

interface Scored { gear: HeatGear; cards: HeatCard[]; now: number; future: number; outs: { prob: number; s: Stand }[]; cooled: number }

/** Every plan the car could make, with its expected value this turn and outlook for the next. */
function scorePlans(c: Ctx, car: Car): Scored[] {
  const out: Scored[] = []
  const heatInHand = car.hand.filter((x) => x === 'H').length
  const flips = new Map<number, { sum: number; prob: number }[]>()
  for (const o of planOptions(car)) {
    const engine = car.engine - o.heat
    const shift = o.heat * heatWorth(c, car.dist, engine)
    if (o.stuck) {
      const s: Stand = { dist: car.dist, lane: car.lane, gear: 1, engine, value: 0, future: outlook(c, car.dist, 1, engine) }
      out.push({ gear: o.gear, cards: o.cards, now: -c.W.stuck - shift, future: s.future, outs: [{ prob: 1, s }], cooled: 0 })
      continue
    }
    const fixed = o.cards.reduce((sum, x) => sum + speedOf(x), 0)
    const k = o.cards.filter((x) => x === 'X').length
    if (!flips.has(k)) flips.set(k, k ? flipOutcomes(car.deck, car.discard, k) : [{ sum: 0, prob: 1 }])
    const cooled = Math.min(HEAT_COOLDOWN[o.gear] + (car.adr ? 1 : 0), heatInHand)
    let now = cooled * c.W.cool - shift, future = 0
    const outs: { prob: number; s: Stand }[] = []
    for (const f of flips.get(k)!) {
      const speed = fixed + f.sum
      const a = landing(c.t, c.cars, car.id, car.dist, car.dist + speed)
      let s = stand(c, car.id, car.dist, a.dist, a.lane, speed, o.gear, engine)
      if (car.adr) {
        const b = landing(c.t, c.cars, car.id, a.dist, a.dist + 1)
        const plus = stand(c, car.id, car.dist, b.dist, b.lane, speed + 1, o.gear, engine)
        if (plus.value + c.W.future * plus.future > s.value + c.W.future * s.future) s = plus
      }
      s.engine += cooled
      now += f.prob * s.value
      future += f.prob * s.future
      outs.push({ prob: f.prob, s })
    }
    out.push({ gear: o.gear, cards: o.cards, now, future, outs, cooled })
  }
  return out
}

function pickOutcome<T extends { prob: number }>(outs: T[], rand: Rng): T {
  let r = rand()
  for (const o of outs) { r -= o.prob; if (r <= 0) return o }
  return outs[outs.length - 1]
}

/** Hard: the plan played out, then the best the car could do the turn after from a sample hand. */
function rollout(c: Ctx, car: Car, plan: Scored, rand: Rng): number {
  const kept = without(without(car.hand, plan.cards) ?? [], Array<HeatCard>(plan.cooled).fill('H')) ?? []
  let total = 0
  for (let i = 0; i < c.W.rolloutDraws; i++) {
    const s = pickOutcome(plan.outs, rand).s
    if (s.dist >= c.end) { total += c.W.finish; continue }
    const pile = [...shuffle(car.deck, rand), ...shuffle([...car.discard, ...plan.cards], rand)]
    const need = Math.max(0, 7 - kept.length)
    const next: Car = { ...car, gear: s.gear as HeatGear, engine: s.engine, dist: s.dist, lane: s.lane, hand: [...kept, ...pile.slice(0, need)], deck: pile.slice(need), discard: [], adr: false }
    let best = -Infinity
    for (const n of scorePlans(c, next)) best = Math.max(best, n.now + c.W.future * n.future)
    total += best
  }
  return total / c.W.rolloutDraws
}

const context = (st: HeatState, W: Weights): Ctx => {
  const t = trackOf(st)
  return { t, cars: carsOf(st), W, end: finishDist(t), adj: st.turn?.limitAdj ?? 0 }
}

/** Steps 1 and 2: the gear and the cards. */
function choosePlan(st: HeatState, p: HeatPlayer, level: HeatBotLevel, rand: Rng, W: Weights): HeatMove {
  const c = context(st, W)
  const car: Car = { id: p.id, gear: p.gear, engine: p.engine, hand: p.hand, deck: p.deck, discard: p.discard, dist: p.dist, lane: p.lane, adr: st.adrenaline.includes(p.id) }
  const plans = scorePlans(c, car)
  let scored = plans.map((plan) => ({ plan, score: plan.now + W.future * plan.future + (level === 'easy' ? (rand() * 2 - 1) * W.noise : 0) }))
  if (level === 'hard') {
    scored.sort((a, b) => b.score - a.score)
    scored = scored.slice(0, W.rolloutPlans).map((x) => ({ plan: x.plan, score: x.plan.now + W.rollout * rollout(c, car, x.plan, rand) }))
  }
  let best = scored[0]
  for (const x of scored) if (x.score > best.score) best = x
  return { t: 'plan', pid: p.id, gear: best.plan.gear, cards: best.plan.cards }
}

/** Steps 5 to 8 for the car whose turn it is. */
function chooseReact(st: HeatState, p: HeatPlayer, level: HeatBotLevel, rand: Rng, W: Weights): HeatMove | null {
  const turn = st.turn
  if (!turn || turn.pid !== p.id) return null
  const c = context(st, W)
  const here = (dist: number, lane: number, speed: number, engine: number) => {
    const s = stand(c, p.id, turn.from, dist, lane, speed, p.gear, engine)
    return { ...s, total: s.value + W.future * s.future }
  }
  const now = here(p.dist, p.lane, turn.speed, p.engine)

  if (turn.step === 'pick') {
    // set each choice card to the value that leaves the car best placed (every combination, the engine's own landing and corner sums)
    let best: { values: number[]; total: number } | null = null
    const go = (i: number, values: number[], sum: number) => {
      if (i === turn.pick.length) {
        const a = landing(c.t, c.cars, p.id, p.dist, p.dist + turn.speed + sum)
        const total = here(a.dist, a.lane, turn.speed + sum, p.engine).total + (level === 'easy' ? (rand() * 2 - 1) * W.noise : 0)
        if (!best || total > best.total) best = { values: [...values], total }
        return
      }
      for (const v of speedChoices(p.played[turn.pick[i]])) go(i + 1, [...values, v], sum + v)
    }
    go(0, [], 0)
    return { t: 'pick', pid: p.id, values: (best as { values: number[] } | null)?.values ?? turn.pick.map((i) => speedChoices(p.played[i])[0]) }
  }

  if (turn.step === 'react') {
    const cool = Math.min(turn.coolLeft, p.hand.filter((x) => x === 'H').length)
    if (cool > 0) return { t: 'cool', pid: p.id, n: cool }
    if (!turn.boosted && p.engine >= 1 && level !== 'easy' && p.dist < c.end) {
      let gain = -heatWorth(c, p.dist, p.engine - 1) - now.total
      for (const f of flipOutcomes(p.deck, p.discard, 1)) {
        const a = landing(c.t, c.cars, p.id, p.dist, p.dist + f.sum)
        gain += f.prob * here(a.dist, a.lane, turn.speed + f.sum, p.engine - 1).total
      }
      if (gain > W.boostMargin[level]) return { t: 'boost', pid: p.id }
    }
    if (turn.adrenaline && !turn.adrUsed) {
      const a = landing(c.t, c.cars, p.id, p.dist, p.dist + 1)
      const plus = here(a.dist, a.lane, turn.speed + 1, p.engine)
      const spins = plus.gear === 1 && now.gear !== 1 && plus.dist < p.dist
      if (level === 'easy' ? !spins && rand() < 0.5 : plus.total > now.total) return { t: 'adr', pid: p.id }
    }
    return { t: 'endReact', pid: p.id }
  }

  if (turn.step === 'slipstream') {
    const a = landing(c.t, c.cars, p.id, p.dist, p.dist + 2)
    const slip = here(a.dist, a.lane, turn.speed, p.engine)
    const spins = slip.dist < p.dist
    return { t: 'slip', pid: p.id, yes: level === 'easy' ? !spins : slip.total > now.total }
  }

  return { t: 'discard', pid: p.id, cards: level === 'easy' ? [] : chooseDiscards(c, p, level) }
}

/** Step 8: throw away cards that don't suit the road ahead (slow ones on a straight, fast ones before a tight corner). */
function chooseDiscards(c: Ctx, p: HeatPlayer, level: HeatBotLevel): HeatCard[] {
  if (p.dist >= c.end) return []
  const nc = nextCorner(c.t, p.dist)
  const open = p.dist + nc.away >= c.end
  const cap = open ? 99 : Math.max(nc.away - 1, nc.corner.limit + 1)
  const playable = p.hand.filter(isPlayable)
  if (cap >= 4 * Math.min(4, p.gear + 1)) {
    const slow: HeatCard[] = level === 'hard' && cap >= 14 && playable.filter((x) => speedOf(x) >= 3).length >= 3 ? ['u0', 's1', 's2'] : ['u0', 's1']
    return p.hand.filter((x) => slow.includes(x))
  }
  if (cap <= 2 * Math.max(1, p.gear - 1) + 1) {
    const low = playable.filter((x) => x !== 'X' && speedOf(x) <= 2).length
    if (low >= Math.max(1, p.gear - 1)) return p.hand.filter((x) => x === 'u5' || x === 's4')
  }
  return []
}

/** The move `pid` should make now at this level (a plan while cards go down, or the next step of its own turn), or null
 *  when it has nothing to do. Also used by the host to drive for a player who is away. */
export function botMoveFor(st: HeatState, pid: string, level: HeatBotLevel, rand: Rng = Math.random, W: Weights = HEAT_BOT_WEIGHTS): HeatMove | null {
  const p = st.players[pid]
  if (!p || p.rank !== 0) return null
  if (st.phase === 'plan') return p.plan ? null : choosePlan(st, p, level, rand, W)
  if (st.phase === 'resolve') return chooseReact(st, p, level, rand, W)
  return null
}

/** The next move for the bot that has to act, or the reveal once every plan is in; null when it's a person's move. */
export function botStep(st: HeatState, rand: Rng = Math.random): HeatMove | null {
  if (st.phase === 'plan') {
    const bot = racing(st).find((p) => p.bot && !p.plan)
    if (bot) return botMoveFor(st, bot.id, bot.bot!, rand)
    return allPlanned(st) ? { t: 'begin' } : null
  }
  if (st.phase === 'resolve' && st.turn) {
    const p = st.players[st.turn.pid]
    return p?.bot ? botMoveFor(st, p.id, p.bot, rand) : null
  }
  return null
}
