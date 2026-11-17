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
import { cardDef, speedChoices } from './heatCards'
import type { Rng } from './heatDeck'
import { HEAT_COOLDOWN, allPlanned, carsOf, racing, slipSums, trackOf, without } from './heatLogic'
import type { HeatMove } from './heatLogic'
import { checkCorners, cornerLines, landing, spinLanding } from './heatMove'
import type { CarPos } from './heatMove'
import { finishDist, nextCorner } from './heatTrack'
import { flipOutcomes, planEffects, planOptions } from './heatView'
import { sectorFx } from './heatRace'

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

/** Every plan the car could make, with its expected value this turn and outlook for the next. Upgrades count: the Heat they
 *  cost (an unpayable one is a "+" flip instead), "+" symbols, the best value for each choice card once the flips are known,
 *  a changed speed limit, extra cooldown, Reduce Stress, and small credits for Salvage, Refresh and slipstream boost. */
function scorePlans(c: Ctx, car: Car, tourney = false): Scored[] {
  const out: Scored[] = []
  const heatInHand = car.hand.filter((x) => x === 'H').length
  const stressInHand = car.hand.filter((x) => x === 'X').length
  const flips = new Map<number, { sum: number; prob: number }[]>()
  for (const o of planOptions(car, tourney)) {
    if (o.fallback) continue // a two-step shift with no Heat to pay costs a card or adds a flip: the bot shifts one step
    const shiftEngine = car.engine - o.heat
    const shift = o.heat * heatWorth(c, car.dist, shiftEngine)
    if (o.stuck) {
      const s: Stand = { dist: car.dist, lane: car.lane, gear: 1, engine: shiftEngine, value: 0, future: outlook(c, car.dist, 1, shiftEngine) }
      out.push({ gear: o.gear, cards: o.cards, now: -c.W.stuck - shift, future: s.future, outs: [{ prob: 1, s }], cooled: 0 })
      continue
    }
    const e = planEffects(o.cards, shiftEngine)
    const engine = shiftEngine - e.heat
    const cc: Ctx = { ...c, adj: e.adj }
    const k = e.plus
    if (!flips.has(k)) flips.set(k, k ? flipOutcomes(car.deck, car.discard, k) : [{ sum: 0, prob: 1 }])
    const cooled = Math.min(HEAT_COOLDOWN[o.gear] + (car.adr ? 1 : 0) + e.cool, heatInHand)
    const played = o.cards.filter((x) => x === 'X').length
    let now = cooled * c.W.cool - shift - e.heat * heatWorth(c, car.dist, engine) + Math.min(e.destress, Math.max(0, stressInHand - played)) * c.W.stress + e.refresh * 0.6 + e.salvage * 0.4 + e.slip * 0.25
    let future = 0
    const outs: { prob: number; s: Stand }[] = []
    for (const f of flips.get(k)!) {
      // choice cards are set after the flips, so each outcome takes the best of the totals the choices allow
      let s: Stand | null = null, bestTotal = -Infinity
      for (const pick of e.sums) {
        const speed = e.fixed + pick + f.sum + e.accel * k
        const a = landing(cc.t, cc.cars, car.id, car.dist, car.dist + speed)
        let cand = stand(cc, car.id, car.dist, a.dist, a.lane, speed, o.gear, engine)
        if (car.adr) {
          const b = landing(cc.t, cc.cars, car.id, a.dist, a.dist + 1)
          const plus = stand(cc, car.id, car.dist, b.dist, b.lane, speed + 1, o.gear, engine)
          if (plus.value + c.W.future * plus.future > cand.value + c.W.future * cand.future) cand = plus
        }
        const total = cand.value + c.W.future * cand.future
        if (total > bestTotal) { bestTotal = total; s = cand }
      }
      const best = s as Stand
      best.engine += cooled
      now += f.prob * best.value
      future += f.prob * best.future
      outs.push({ prob: f.prob, s: best })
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
  const plans = scorePlans(c, car, st.settings.modules.tournament)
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
  const here = (dist: number, lane: number, speed: number, engine: number, cc: Ctx = c) => {
    const s = stand(cc, p.id, turn.from, dist, lane, speed, p.gear, engine)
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
    const heatInHand = p.hand.filter((x) => x === 'H').length
    const cool = Math.min(turn.coolLeft, heatInHand)
    if (cool > 0) return { t: 'cool', pid: p.id, n: cool }
    const stress = p.hand.filter((x) => x === 'X').length
    if (turn.destress > 0 && stress > 0) return { t: 'destress', pid: p.id, n: Math.min(turn.destress, stress) }
    if (level !== 'easy') {
      // Direct Play: worth it when the extra ground, less its Heat and the card leaving the hand, beats standing still
      for (const card of new Set(p.hand)) {
        const d = cardDef(card)
        if (!d?.direct || d.heat > p.engine) continue
        const sp = speedOf(card)
        const a = landing(c.t, c.cars, p.id, p.dist, p.dist + sp)
        const after = here(a.dist, a.lane, turn.speed + sp, p.engine - d.heat, { ...c, adj: c.adj + d.limit })
        const gain = after.total - now.total - d.heat * heatWorth(c, a.dist, p.engine - d.heat) + Math.min(d.cool, Math.max(0, heatInHand - turn.coolLeft)) * W.cool - 0.6
        if (gain > 0) return { t: 'direct', pid: p.id, card }
      }
      // Accelerate: arms for later "+" and adds the ones so far, unless that costs more at the corner
      if (turn.accelLeft > 0) {
        const a = landing(c.t, c.cars, p.id, p.dist, p.dist + turn.plus)
        if (here(a.dist, a.lane, turn.speed + turn.plus, p.engine).total >= now.total - 0.01) return { t: 'accel', pid: p.id }
      }
    }
    const free = sectorFx(st, p.dist).freeBoost
    if (!turn.boosted && (p.engine >= 1 || free) && level !== 'easy' && p.dist < c.end) {
      let gain = (free ? 0 : -heatWorth(c, p.dist, p.engine - 1)) - now.total
      for (const f of flipOutcomes(p.deck, p.discard, 1)) {
        const v = f.sum + turn.accel
        const a = landing(c.t, c.cars, p.id, p.dist, p.dist + v)
        gain += f.prob * here(a.dist, a.lane, turn.speed + v, p.engine - (free ? 0 : 1)).total
      }
      if (gain > W.boostMargin[level]) return { t: 'boost', pid: p.id }
    }
    if (turn.adrenaline && !turn.adrUsed) {
      const a = landing(c.t, c.cars, p.id, p.dist, p.dist + 1)
      const plus = here(a.dist, a.lane, turn.speed + 1, p.engine)
      const spins = plus.gear === 1 && now.gear !== 1 && plus.dist < p.dist
      if (level === 'easy' ? !spins && rand() < 0.5 : plus.total > now.total) return { t: 'adr', pid: p.id }
    }
    if (level !== 'easy' && turn.salvage > 0) {
      // the best cards in the discard pile: fast basics and upgrades with a use, never Heat or Stress
      const worth = (x: HeatCard) => (x === 'H' || x === 'X' ? 0 : cardDef(x) ? 3 + (cardDef(x)?.cool ? 0.5 : 0) : speedOf(x) >= 3 ? speedOf(x) : 0)
      const picks = [...p.discard].filter((x) => worth(x) >= 3).sort((x, y) => worth(y) - worth(x)).slice(0, turn.salvage).sort()
      if (picks.length) return { t: 'salvage', pid: p.id, cards: picks }
    }
    return { t: 'endReact', pid: p.id }
  }

  if (turn.step === 'slipstream') {
    let best: { add: number; total: number } | null = null
    const len = 2 + sectorFx(st, p.dist).slipAdd
    for (const add of level === 'easy' ? [0] : slipSums(turn.slipAdds)) {
      if (p.dist + len + add >= c.end) continue
      const a = landing(c.t, c.cars, p.id, p.dist, p.dist + len + add)
      const slip = here(a.dist, a.lane, turn.speed, p.engine)
      const spins = slip.dist < p.dist
      const total = level === 'easy' ? (spins ? -Infinity : 1) : slip.total
      if (best === null || total > best.total) best = { add, total }
    }
    const yes = !!best && (level === 'easy' ? best.total > 0 : best.total > now.total)
    return yes && best ? { t: 'slip', pid: p.id, yes: true, ...(best.add ? { add: best.add } : {}) } : { t: 'slip', pid: p.id, yes: false }
  }

  // step 8: throw away what does not suit the road ahead; Refresh the played cards worth drawing again
  const refresh = level === 'easy' ? [] : p.played.filter((x) => { const d = cardDef(x); return !!d?.refresh && !d.once && (Math.max(...d.speed) >= 3 || d.cool > 0) })
  return { t: 'discard', pid: p.id, cards: level === 'easy' ? [] : chooseDiscards(c, p, level), ...(refresh.length ? { refresh } : {}) }
}

/** Step 8: throw away basic cards that don't suit the road ahead (slow ones on a straight, fast ones before a tight corner).
 *  Cards are compared by the Speed they add, not by name; upgrades are never thrown away. */
function chooseDiscards(c: Ctx, p: HeatPlayer, level: HeatBotLevel): HeatCard[] {
  if (p.dist >= c.end) return []
  const nc = nextCorner(c.t, p.dist)
  const open = p.dist + nc.away >= c.end
  const cap = open ? 99 : Math.max(nc.away - 1, nc.corner.limit + 1)
  const basics = p.hand.filter((x) => x !== 'H' && x !== 'X' && !cardDef(x))
  const top = (x: HeatCard) => Math.max(...speedChoices(x))
  const playable = p.hand.filter(isPlayable)
  if (cap >= 4 * Math.min(4, p.gear + 1)) {
    const max = level === 'hard' && cap >= 14 && playable.filter((x) => top(x) >= 3).length >= 3 ? 2 : 1
    return basics.filter((x) => speedOf(x) <= max)
  }
  if (cap <= 2 * Math.max(1, p.gear - 1) + 1) {
    const low = playable.filter((x) => x !== 'X' && top(x) <= 2).length
    if (low >= Math.max(1, p.gear - 1)) return basics.filter((x) => speedOf(x) >= 4)
  }
  return []
}

/** How much an upgrade is worth in a deck: its Speed, flips, cooling, calm and the like, less Heat and Scrap; a little extra for cards the car
 *  has no other copy of. Static (no look ahead), the same for every track. */
export function upgradeValue(card: HeatCard): number {
  const d = cardDef(card)
  if (!d) return 0
  const sp = d.speed.length > 1 ? (Math.max(...d.speed) * 0.7 + Math.min(...d.speed) * 0.3) : Math.max(...d.speed)
  let v = sp + d.plus * 2.6 + d.cool * 0.8 + d.destress * 0.45 + d.salvage * 0.35 + d.slip * 0.4 + (d.refresh ? 0.8 : 0) + (d.accel ? 0.6 : 0) + (d.direct ? 0.5 : 0)
  v -= d.heat * 1.3 + d.scrap * 0.25 + (d.once ? 0.8 : 0)
  if (d.asHeat) v = -1
  return v
}

/** A draft pick: easy takes a random card, medium the best one, hard the best one that doesn't repeat a card family it already holds. */
function chooseDraft(st: HeatState, p: HeatPlayer, level: HeatBotLevel, rand: Rng): HeatMove | null {
  const market = st.draft?.market ?? []
  if (!market.length) return null
  if (level === 'easy') return { t: 'draftPick', pid: p.id, card: market[Math.floor(rand() * market.length)] }
  const own = new Set(p.upgrades.map((c) => cardDef(c)?.type))
  let best = market[0], bestV = -Infinity
  for (const c of market) {
    const v = upgradeValue(c) - (level === 'hard' && own.has(cardDef(c)?.type) ? 0.7 : 0) + rand() * 0.01
    if (v > bestV) { best = c; bestV = v }
  }
  return { t: 'draftPick', pid: p.id, card: best }
}

/** The move `pid` should make now at this level (a plan while cards go down, or the next step of its own turn), or null
 *  when it has nothing to do. Also used by the host to drive for a player who is away. */
export function botMoveFor(st: HeatState, pid: string, level: HeatBotLevel, rand: Rng = Math.random, W: Weights = HEAT_BOT_WEIGHTS): HeatMove | null {
  const p = st.players[pid]
  if (!p || p.rank !== 0) return null
  if (st.phase === 'draft') return st.draft?.order[st.draft.idx] === pid ? chooseDraft(st, p, level, rand) : null
  if (st.phase === 'plan') return p.plan ? null : choosePlan(st, p, level, rand, W)
  if (st.phase === 'resolve') return chooseReact(st, p, level, rand, W)
  return null
}

/** The next move for the bot that has to act, or the reveal once every plan is in; null when it's a person's move. */
export function botStep(st: HeatState, rand: Rng = Math.random): HeatMove | null {
  if (st.phase === 'draft') {
    const p = st.draft && st.players[st.draft.order[st.draft.idx]]
    return p?.bot ? botMoveFor(st, p.id, p.bot, rand) : null
  }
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
