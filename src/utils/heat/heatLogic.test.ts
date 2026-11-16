import { describe, expect, it } from 'vitest'
import type { HeatCard, HeatGear, HeatState } from '../../types/heat'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import {
  addBot, adrenalineFor, applyHeatMove, beginResolve, boost, buildHeatPlayer, buildInitialHeatState, clearPlan, cooldown, discardAndDraw, endReact,
  heatPatch, mustAct, normalizeHeat, planAllowed, playAgain, removeBot, setBotLevel, setModules, setTrack, slipstream, startRace, submitPlan, takeAdrenaline,
} from './heatLogic'
import { canSlipstream, checkCorners, cornerLines, freeLane, landing, raceOrder, spinLanding } from './heatMove'
import { finishDist } from './heatTrack'
import { cardSets, flipOutcomes, legalGears, paceNotes, planOptions, speedPreview, standings } from './heatView'

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const USA = HEAT_TRACKS.usa
const count = (cs: HeatCard[], c: HeatCard) => cs.filter((x) => x === c).length
const total = (st: HeatState, id: string) => { const p = st.players[id]; return p.deck.length + p.hand.length + p.discard.length + p.played.length + p.engine }

function lobby(n: number): HeatState {
  const st = buildInitialHeatState('ROOMAA', 'p1', 'Ann')
  for (let i = 2; i <= n; i++) { st.players[`p${i}`] = buildHeatPlayer(`p${i}`, `P${i}`, false, i - 1); st.seatOrder.push(`p${i}`) }
  return st
}
const race = (n = 2, seed = 1) => startRace(lobby(n), seeded(seed))!

/** A race with every car put where the test wants it. Cars not named sit far away with a harmless hand. */
function setUp(n: number, cars: Record<string, { dist?: number; lane?: number; gear?: HeatGear; engine?: number; hand?: HeatCard[]; deck?: HeatCard[]; discard?: HeatCard[] }>): HeatState {
  const st = race(n)
  st.seatOrder.forEach((id, i) => {
    Object.assign(st.players[id], { dist: 20 - i * 3, lane: 0, hand: ['s1', 's1', 's1', 's2', 's2', 's2', 's3'], deck: ['s1', 's2', 's3', 's4', 's1', 's2', 's3', 's4'], discard: [] }, cars[id] ?? {})
  })
  return st
}
/** Everyone puts cards down (those not named stay in gear and play their first cards), then the reveal. */
function reveal(st: HeatState, plans: Record<string, [number, HeatCard[]]>, rand = seeded(7)): HeatState {
  let cur = st
  for (const id of st.seatOrder) {
    if (st.players[id].rank) continue
    const [gear, cards] = plans[id] ?? [st.players[id].gear, st.players[id].hand.filter((c) => c !== 'H').slice(0, st.players[id].gear)]
    const next = submitPlan(cur, id, gear, cards)
    if (!next) throw new Error(`plan refused for ${id}`)
    cur = next
  }
  const out = beginResolve(cur, rand)
  if (!out) throw new Error('reveal refused')
  return out
}
/** Finish the turn of the car that is moving, taking nothing optional. */
function pass(st: HeatState, rand = seeded(9)): HeatState {
  let cur = st
  const pid = cur.turn!.pid
  if (cur.turn!.step === 'react') cur = endReact(cur, pid)!
  if (cur.turn?.pid === pid && cur.turn.step === 'slipstream') cur = slipstream(cur, pid, false)!
  return discardAndDraw(cur, pid, [], rand)!
}

describe('heat: the lobby and the grid', () => {
  it('needs two cars, takes bots up to six seats, and changes track only in the lobby', () => {
    let st = lobby(1)
    expect(startRace(st, seeded())).toBeNull()
    st = addBot(st, 'easy')!
    expect(st.players.bot1.bot).toBe('easy')
    st = setBotLevel(st, 'bot1', 'hard')!
    expect(st.players.bot1.bot).toBe('hard')
    expect(setBotLevel(st, 'p1', 'hard')).toBeNull()
    for (let i = 0; i < 4; i++) st = addBot(st)!
    expect(st.seatOrder).toHaveLength(6)
    expect(addBot(st)).toBeNull()
    st = removeBot(st, 'bot2')!
    expect(st.seatOrder).toHaveLength(5)
    expect(st.seatOrder.map((id) => st.players[id].seatIndex)).toEqual([0, 1, 2, 3, 4])
    expect(new Set(Object.values(st.players).map((p) => p.name)).size).toBe(5)
    expect(setTrack(st, 'gb')!.settings.track).toBe('gb')
    const started = startRace(st, seeded())!
    expect(setTrack(started, 'usa')).toBeNull()
    expect(addBot(started)).toBeNull()
    expect(started.players.bot1.bot).toBe('hard')
  })
  it('lines the cars up two to a row in a random order with a full deck each', () => {
    const st = race(6, 3)
    expect(st.phase).toBe('plan')
    expect(st.order.map((id) => st.players[id].dist)).toEqual([0, 0, -1, -1, -2, -2])
    expect(st.order.map((id) => st.players[id].lane)).toEqual([0, 1, 0, 1, 0, 1])
    expect(st.order).not.toEqual(st.seatOrder)
    for (const id of st.seatOrder) {
      const p = st.players[id]
      expect(p.hand).toHaveLength(7)
      expect(p.engine).toBe(6)
      expect(p.gear).toBe(1)
      expect(total(st, id)).toBe(24)
    }
    expect(mustAct(st)).toHaveLength(6)
  })
})

describe('heat: gears and cards (steps 1 and 2)', () => {
  it('shifts one gear free, two for a Heat, never three, and not two with an empty engine', () => {
    const st = setUp(2, { p1: { gear: 1, engine: 6 } })
    expect(legalGears(st.players.p1)).toEqual([{ gear: 1, heat: 0 }, { gear: 2, heat: 0 }, { gear: 3, heat: 1 }])
    expect(submitPlan(st, 'p1', 4, ['s1', 's1', 's1', 's2'])).toBeNull()
    const after = reveal(st, { p1: [3, ['s1', 's1', 's1']] })
    expect(after.players.p1.gear).toBe(3)
    expect(after.players.p1.engine).toBe(5)
    expect(count(after.players.p1.discard, 'H')).toBe(1)
    const dry = setUp(2, { p1: { gear: 1, engine: 0 } })
    expect(submitPlan(dry, 'p1', 3, ['s1', 's1', 's1'])).toBeNull()
    expect(legalGears({ gear: 4, engine: 0 }).map((g) => g.gear)).toEqual([3, 4])
  })
  it('takes exactly as many cards as the gear, from the hand, and no Heat', () => {
    const st = setUp(2, { p1: { gear: 2, hand: ['s1', 's2', 's3', 'H', 'X', 'u0', 'u5'] } })
    expect(submitPlan(st, 'p1', 2, ['s1'])).toBeNull()
    expect(submitPlan(st, 'p1', 2, ['s1', 's2', 's3'])).toBeNull()
    expect(submitPlan(st, 'p1', 2, ['s1', 'H'])).toBeNull()
    expect(submitPlan(st, 'p1', 2, ['s4', 's1'])).toBeNull()
    expect(submitPlan(st, 'p1', 2, ['s1', 's1'])).toBeNull()
    const ok = submitPlan(st, 'p1', 2, ['X', 'u5'])!
    expect(ok.players.p1.plan).toEqual({ gear: 2, cards: ['X', 'u5'] })
    expect(ok.players.p1.hand).toHaveLength(7)
    expect(mustAct(ok)).toEqual(['p2'])
    expect(beginResolve(ok, seeded())).toBeNull()
    expect(clearPlan(ok, 'p1')!.players.p1.plan).toBeUndefined()
    expect(clearPlan(st, 'p1')).toBeNull()
  })
  it('lists every different set of cards for a gear', () => {
    expect(cardSets(['s1', 's1', 's2', 'H', 'X', 'H', 'H'], 2).map((c) => c.join())).toEqual(['s1,s1', 's1,s2', 's1,X', 's2,X'])
    const p = { gear: 2 as HeatGear, engine: 6, hand: ['s1', 's2', 's3', 's4', 'u0', 'u5', 'X'] as HeatCard[] }
    const all = planOptions(p)
    expect(all).toHaveLength(7 + 21 + 35 + 35)
    expect(all.every((o) => planAllowed(p, o.gear, o.cards))).toBe(true)
  })
  it('a cluttered hand plays what it can with Heat to fill: no move, 1st gear, straight to the draw', () => {
    const st = setUp(2, { p1: { gear: 3, dist: 30, hand: ['s2', 'H', 'H', 'H', 'H', 'H', 'H'], engine: 1 } })
    expect(submitPlan(st, 'p1', 3, ['s2'])).toBeNull()
    expect(submitPlan(st, 'p1', 3, ['H', 'H', 'H'])).toBeNull()
    expect(cardSets(st.players.p1.hand, 3)).toEqual([['s2', 'H', 'H']])
    expect(speedPreview(st.players.p1, ['s2', 'H', 'H']).stuck).toBe(true)
    const after = reveal(st, { p1: [3, ['s2', 'H', 'H']] })
    const p = after.players.p1
    expect(p.dist).toBe(30)
    expect(p.gear).toBe(1)
    expect(p.hand).toHaveLength(7)
    expect(p.played).toEqual([])
    expect(after.turn!.pid).toBe('p2')
    expect(after.log.some((e) => e.k === 'stuck' && e.pid === 'p1')).toBe(true)
    // the same goes for any gear it can't fill
    expect(submitPlan(st, 'p1', 2, ['s2', 'H'])).not.toBeNull()
    expect(submitPlan(st, 'p1', 2, ['s2'])).toBeNull()
  })
})

describe('heat: reveal and move (step 3)', () => {
  it('moves the leader first by the sum of its cards', () => {
    const st = setUp(3, { p1: { dist: 5, gear: 2 }, p2: { dist: 9 }, p3: { dist: 5, lane: 1 } })
    const after = reveal(st, { p1: [2, ['s2', 's3']] })
    expect(after.order).toEqual(['p2', 'p1', 'p3'])
    expect(after.turn).toMatchObject({ pid: 'p2', from: 9, speed: 1, step: 'react' })
    expect(after.players.p2.dist).toBe(10)
    const next = pass(after)
    expect(next.turn).toMatchObject({ pid: 'p1', from: 5, speed: 5 })
    expect(next.players.p1.dist).toBe(10)
    expect(next.players.p1.lane).toBe(1)
    expect(next.players.p2.hand).toHaveLength(7)
  })
  it('a Stress card flips past Heat, Stress, the 0 and the 5 to the first speedometer card, which joins the play area', () => {
    const st = setUp(2, { p1: { dist: 20, hand: ['X', 's1', 's1', 's1', 's1', 's2', 's2'], deck: ['H', 'u5', 'X', 'u0', 's3', 's4', 's4'] }, p2: { dist: 1 } })
    expect(speedPreview(st.players.p1, ['X'])).toMatchObject({ fixed: 0, stress: 1, min: 3, max: 4, stuck: false })
    const after = reveal(st, { p1: [1, ['X']] })
    expect(after.turn).toMatchObject({ pid: 'p1', speed: 3 })
    expect(after.players.p1.dist).toBe(23)
    expect(after.players.p1.played).toEqual(['X', 's3'])
    expect(after.players.p1.discard).toEqual(['H', 'u5', 'X', 'u0'])
    expect(after.players.p1.deck).toEqual(['s4', 's4'])
  })
  it('works out the chances of a flip from the cards left in the deck', () => {
    expect(flipOutcomes(['s1', 's1', 's4', 'H', 'u5'], [], 1)).toEqual([{ sum: 1, prob: 2 / 3 }, { sum: 4, prob: 1 / 3 }])
    const two = flipOutcomes(['s2'], ['s3', 's3'], 2)
    expect(two).toEqual([{ sum: 5, prob: 1 }])
    expect(flipOutcomes([], [], 1)).toEqual([{ sum: 0, prob: 1 }])
  })
  it('a full space sends the car to the first free spot behind it, and a lapped car fills its spot too', () => {
    const cars = [{ id: 'a', dist: 10, lane: 0 }, { id: 'b', dist: 10 + USA.spaces, lane: 1 }, { id: 'c', dist: 9, lane: 0 }, { id: 'me', dist: 5, lane: 1 }]
    expect(freeLane(USA, cars, 'me', 10)).toBeNull()
    expect(landing(USA, cars, 'me', 5, 10)).toEqual({ dist: 9, lane: 1 })
    expect(landing(USA, cars, 'me', 5, 11)).toEqual({ dist: 11, lane: 0 })
    expect(landing(USA, [...cars, { id: 'd', dist: 9 + 2 * USA.spaces, lane: 1 }], 'me', 5, 10)).toEqual({ dist: 8, lane: 0 })
    // nowhere to go: it stays in its own spot
    const jam = [{ id: 'a', dist: 6, lane: 0 }, { id: 'b', dist: 6, lane: 1 }, { id: 'me', dist: 5, lane: 1 }]
    expect(landing(USA, jam, 'me', 5, 6)).toEqual({ dist: 5, lane: 1 })
    expect(raceOrder(cars).map((c) => c.id)).toEqual(['b', 'a', 'c', 'me'])
    const st = setUp(3, { p1: { dist: 10, lane: 0 }, p2: { dist: 10 + USA.spaces, lane: 1 }, p3: { dist: 9, lane: 0, gear: 1, hand: ['s2', 's1', 's1', 's1', 's1', 's1', 's1'] } })
    let cur = reveal(st, { p1: [1, ['s1']], p2: [1, ['s1']], p3: [1, ['s2']] })
    // p2 (a lap up) and p1 both move on one space, into the same space round the lap; p3 is blocked behind them
    cur = pass(pass(cur))
    expect(cur.players.p2).toMatchObject({ dist: 11 + USA.spaces, lane: 0 })
    expect(cur.players.p1).toMatchObject({ dist: 11, lane: 1 })
    expect(cur.turn).toMatchObject({ pid: 'p3', speed: 2 })
    expect(cur.players.p3.dist).toBe(10)
  })
})

describe('heat: adrenaline, cooldown and boost (steps 4 and 5)', () => {
  it('gives adrenaline to the last car, or the last two when five or more started', () => {
    expect(adrenalineFor(['a', 'b', 'c', 'd'], 4)).toEqual(['d'])
    expect(adrenalineFor(['a', 'b', 'c', 'd', 'e'], 5)).toEqual(['d', 'e'])
    expect(adrenalineFor(['a', 'b'], 6)).toEqual(['a', 'b'])
    expect(adrenalineFor(['a'], 6)).toEqual(['a'])
    expect(adrenalineFor(['a', 'b'], 4)).toEqual(['b'])
    expect(race(4).adrenaline).toHaveLength(1)
    const five = race(5)
    expect(five.adrenaline).toEqual(five.order.slice(3))
  })
  it('adrenaline is one more space and one more Speed, once, and one more cooldown', () => {
    const st = setUp(2, { p1: { dist: 30 }, p2: { dist: 10, gear: 3, hand: ['s1', 's1', 's1', 'H', 'H', 's2', 's2'], engine: 4 } })
    let cur = pass(reveal(st, { p2: [3, ['s1', 's1', 's1']] }))
    expect(cur.turn).toMatchObject({ pid: 'p2', adrenaline: true, coolLeft: 1, speed: 3 })
    expect(takeAdrenaline(cur, 'p1')).toBeNull()
    cur = takeAdrenaline(cur, 'p2')!
    expect(cur.turn!.speed).toBe(4)
    expect(cur.players.p2.dist).toBe(14)
    expect(takeAdrenaline(cur, 'p2')).toBeNull()
    expect(cooldown(cur, 'p2', 2)).toBeNull()
    cur = cooldown(cur, 'p2', 1)!
    expect(cur.players.p2.engine).toBe(5)
    expect(count(cur.players.p2.hand, 'H')).toBe(1)
    expect(cooldown(cur, 'p2', 1)).toBeNull()
    // the leader had none
    const lead = reveal(st, {})
    expect(lead.turn).toMatchObject({ pid: 'p1', adrenaline: false })
    expect(takeAdrenaline(lead, 'p1')).toBeNull()
  })
  it('cools three in 1st gear, one in 2nd, none in 3rd and 4th', () => {
    const heatHand: HeatCard[] = ['H', 'H', 'H', 'H', 's1', 's1', 's1']
    const at = (gear: HeatGear) => reveal(setUp(2, { p1: { dist: 30, gear, engine: 2, hand: [...heatHand, 's1'].slice(0, 8) as HeatCard[] }, p2: { dist: 1 } }), { p1: [gear, Array<HeatCard>(gear).fill('s1')] })
    const first = at(1)
    expect(first.turn!.coolLeft).toBe(3)
    expect(cooldown(first, 'p1', 4)).toBeNull()
    expect(cooldown(first, 'p1', 0)).toBeNull()
    const cooled = cooldown(cooldown(first, 'p1', 2)!, 'p1', 1)!
    expect(cooled.players.p1.engine).toBe(5)
    expect(count(cooled.players.p1.hand, 'H')).toBe(1)
    expect(cooldown(cooled, 'p1', 1)).toBeNull()
    expect(at(2).turn!.coolLeft).toBe(1)
    expect(at(3).turn!.coolLeft).toBe(0)
    expect(cooldown(at(3), 'p1', 1)).toBeNull()
    expect(cooldown(at(4), 'p1', 1)).toBeNull()
    // no Heat in the hand: nothing to cool
    const none = reveal(setUp(2, { p1: { dist: 30 }, p2: { dist: 1 } }), {})
    expect(cooldown(none, 'p1', 1)).toBeNull()
  })
  it('boosts once a turn for a Heat, flipping like a Stress card', () => {
    const st = setUp(2, { p1: { dist: 20, engine: 2, deck: ['u5', 's4', 's1', 's1'] }, p2: { dist: 1 } })
    let cur = reveal(st, { p1: [1, ['s1']] })
    cur = boost(cur, 'p1', seeded())!
    expect(cur.turn).toMatchObject({ speed: 5, boosted: true })
    expect(cur.players.p1.dist).toBe(25)
    expect(cur.players.p1.engine).toBe(1)
    expect(cur.players.p1.played).toEqual(['s1', 's4'])
    expect(cur.players.p1.discard).toEqual(['H', 'u5'])
    expect(boost(cur, 'p1', seeded())).toBeNull()
    expect(boost(cur, 'p2', seeded())).toBeNull()
    const dry = reveal(setUp(2, { p1: { dist: 20, engine: 0 }, p2: { dist: 1 } }), {})
    expect(boost(dry, 'p1', seeded())).toBeNull()
  })
})

describe('heat: slipstream and corners (steps 6 and 7)', () => {
  it('offers a slipstream beside or directly behind a car: two spaces and no Speed', () => {
    const cars = [{ id: 'a', dist: 10, lane: 0 }, { id: 'me', dist: 9, lane: 0 }, { id: 'c', dist: 6, lane: 0 }]
    expect(canSlipstream(USA, cars, 'me')).toBe(true)
    expect(canSlipstream(USA, cars, 'c')).toBe(false)
    expect(canSlipstream(USA, cars, 'a')).toBe(false)
    expect(canSlipstream(USA, [{ id: 'a', dist: 9, lane: 1 }, { id: 'me', dist: 9, lane: 0 }], 'me')).toBe(true)
    // a lapped car counts; the finish line can't be crossed with it
    expect(canSlipstream(USA, [{ id: 'a', dist: 10, lane: 0 }, { id: 'me', dist: 9 + USA.spaces, lane: 0 }], 'me')).toBe(true)
    const end = finishDist(USA)
    expect(canSlipstream(USA, [{ id: 'a', dist: end - 2, lane: 0 }, { id: 'me', dist: end - 3, lane: 0 }], 'me')).toBe(true)
    expect(canSlipstream(USA, [{ id: 'a', dist: end - 1, lane: 0 }, { id: 'me', dist: end - 2, lane: 0 }], 'me')).toBe(false)
    expect(canSlipstream(USA, [{ id: 'a', dist: end + 1, lane: 0 }, { id: 'me', dist: end, lane: 0 }], 'me')).toBe(false)

    const st = setUp(2, { p1: { dist: 22 }, p2: { dist: 20, hand: ['s2', 's1', 's1', 's1', 's1', 's1', 's1'] } })
    let cur = pass(reveal(st, { p1: [1, ['s1']], p2: [1, ['s2']] }))
    cur = endReact(cur, 'p2')!
    expect(cur.turn).toMatchObject({ pid: 'p2', step: 'slipstream', speed: 2 })
    expect(boost(cur, 'p2', seeded())).toBeNull()
    const yes = slipstream(cur, 'p2', true)!
    expect(yes.players.p2.dist).toBe(24)
    expect(yes.turn).toMatchObject({ speed: 2, slipped: true, step: 'discard' })
    const no = slipstream(cur, 'p2', false)!
    expect(no.players.p2.dist).toBe(22)
    expect(no.turn).toMatchObject({ slipped: false, step: 'discard' })
    // the leader has nobody to tow it: straight to the discard
    const lead = endReact(reveal(st, { p1: [1, ['s1']], p2: [1, ['s2']] }), 'p1')!
    expect(lead.turn).toMatchObject({ pid: 'p1', step: 'discard' })
  })
  it('a corner crossed by slipstream is checked at the Speed without it', () => {
    // Dust Bend: line before space 34, limit 3
    const st = setUp(2, { p1: { dist: 33 }, p2: { dist: 27, gear: 2, engine: 6, hand: ['u5', 's1', 's1', 's1', 's1', 's1', 's1'] } })
    let cur = pass(reveal(st, { p1: [1, ['s1']], p2: [2, ['u5', 's1']] }))
    expect(cur.players.p2.dist).toBe(33)
    cur = slipstream(endReact(cur, 'p2')!, 'p2', true)!
    expect(cur.players.p2.dist).toBe(35)
    expect(cur.turn).toMatchObject({ speed: 6, paid: 3 })
    expect(cur.players.p2.engine).toBe(3)
  })
  it('pays the Speed over the limit at a corner, and nothing at or under it', () => {
    expect(cornerLines(USA, 10, 14).map((c) => c.index)).toEqual([0])
    expect(cornerLines(USA, 12, 13)).toHaveLength(1)
    expect(cornerLines(USA, 13, 20)).toHaveLength(0)
    expect(cornerLines(USA, 9, 12)).toHaveLength(0)
    expect(checkCorners(USA, 10, 14, 4, 6)).toMatchObject({ paid: 0, engine: 6, spun: null })
    expect(checkCorners(USA, 8, 14, 9, 6)).toMatchObject({ paid: 2, engine: 4, spun: null })
    const st = setUp(2, { p1: { dist: 8, gear: 3, hand: ['s4', 's4', 's1', 's1', 's1', 's1', 's1'] }, p2: { dist: 1 } })
    const cur = endReact(reveal(st, { p1: [3, ['s4', 's4', 's1']] }), 'p1')!
    expect(cur.turn).toMatchObject({ step: 'discard', paid: 2, spun: -1 })
    expect(cur.players.p1.engine).toBe(4)
    expect(count(cur.players.p1.discard, 'H')).toBe(2)
    expect(paceNotes(st, 'p1', 9)).toMatchObject({ corner: { index: 0, limit: 7, away: 5 }, heat: 2, spin: false, lap: 1, laps: 2 })
    expect(paceNotes(st, 'p1', 4)).toMatchObject({ heat: 0, crossed: [] })
  })
  it('pays several corners in the order crossed and spins at the one it cannot pay', () => {
    // The U-Turn (line before 50, limit 3) then The Hairpin (before 58, limit 2)
    expect(checkCorners(USA, 49, 58, 5, 6)).toMatchObject({ paid: 5, engine: 1, spun: null, hits: [{ index: 2, paid: 2 }, { index: 3, paid: 3 }] })
    const r = checkCorners(USA, 49, 58, 6, 6)
    expect(r).toMatchObject({ paid: 6, engine: 0, hits: [{ index: 2, paid: 3 }] })
    expect(r.spun).toMatchObject({ index: 3, pos: 58 })
    // on the second lap the lines are a lap further on, and past the finish there are none
    expect(cornerLines(USA, USA.spaces + 10, USA.spaces + 14).map((c) => c.pos)).toEqual([USA.spaces + 13])
    expect(cornerLines(USA, 2 * USA.spaces - 2, 2 * USA.spaces + 20)).toHaveLength(0)
  })
  it('a spin out: all the Heat goes, the car drops back before the corner into 1st gear with Stress in hand', () => {
    const spin = (gear: HeatGear, cards: HeatCard[], others: Record<string, { dist: number; lane: number }> = {}) => {
      const st = setUp(4, { p1: { dist: 8, gear, engine: 1, hand: ['u5', 's4', 's4', 's3', 's2', 's1', 's1'] }, p2: { dist: 1 }, p3: { dist: 2 }, p4: { dist: 3 }, ...others })
      return endReact(reveal(st, { p1: [gear, cards] }), 'p1')!
    }
    const low = spin(2, ['u5', 's4'])
    expect(low.turn).toMatchObject({ step: 'discard', spun: 0, paid: 1 })
    expect(low.players.p1).toMatchObject({ dist: 12, lane: 0, gear: 1, engine: 0 })
    expect(count(low.players.p1.hand, 'X')).toBe(1)
    expect(count(low.players.p1.discard, 'H')).toBe(1)
    const high = spin(3, ['u5', 's4', 's4'])
    expect(high.players.p1).toMatchObject({ dist: 12, gear: 1 })
    expect(count(high.players.p1.hand, 'X')).toBe(2)
    // the space before the line is full: the next one back
    expect(spinLanding(USA, [{ id: 'a', dist: 12, lane: 0 }, { id: 'b', dist: 12, lane: 1 }, { id: 'c', dist: 11, lane: 0 }], 'me', 13)).toEqual({ dist: 11, lane: 1 })
    // (p2 and p3 are parked just before the line with a 0 to play, so they don't move away)
    const zero = (dist: number, lane: number) => ({ dist, lane, hand: ['u0', 's1', 's1', 's1', 's1', 's1', 's1'] as HeatCard[] })
    const st = setUp(3, { p1: { dist: 8, gear: 2, engine: 1, hand: ['u5', 's4', 's4', 's3', 's2', 's1', 's1'] }, p2: zero(12, 0), p3: zero(12, 1) })
    let cur = pass(pass(reveal(st, { p1: [2, ['u5', 's4']], p2: [1, ['u0']], p3: [1, ['u0']] })))
    expect(cur.turn).toMatchObject({ pid: 'p1', speed: 9 })
    expect(cur.players.p1.dist).toBe(17)
    cur = endReact(cur, 'p1')!
    expect(cur.turn).toMatchObject({ step: 'discard', spun: 0 })
    expect(cur.players.p1).toMatchObject({ dist: 11, lane: 0, gear: 1 })
    expect(cur.log.some((e) => e.k === 'spin' && e.pid === 'p1' && e.c === 0)).toBe(true)
  })
})

describe('heat: discard, draw and the end (steps 8 and 9)', () => {
  it('discards anything but Stress and Heat, then draws back to seven', () => {
    const st = setUp(2, { p1: { dist: 30, hand: ['s1', 's2', 's3', 'H', 'X', 'u0', 'u5'], deck: ['s4', 's4', 's4', 's4', 's1', 's1', 's1', 's1'] }, p2: { dist: 1 } })
    const cur = endReact(reveal(st, { p1: [1, ['s1']] }), 'p1')!
    expect(discardAndDraw(cur, 'p1', ['H'], seeded())).toBeNull()
    expect(discardAndDraw(cur, 'p1', ['X'], seeded())).toBeNull()
    expect(discardAndDraw(cur, 'p1', ['s4'], seeded())).toBeNull()
    expect(discardAndDraw(cur, 'p2', [], seeded())).toBeNull()
    const done = discardAndDraw(cur, 'p1', ['s2', 'u0', 'u5'], seeded())!
    const p = done.players.p1
    expect(p.hand).toHaveLength(7)
    expect(p.hand.slice(0, 3)).toEqual(['s3', 'H', 'X'])
    expect(p.discard).toEqual(['s2', 'u0', 'u5', 's1'])
    expect(p.played).toEqual([])
    expect(done.turn!.pid).toBe('p2')
  })
  it('reshuffles the discard pile when the deck runs out, leaving the play area out until the turn is over', () => {
    const st = setUp(2, { p1: { dist: 30, hand: ['X', 'X', 's1', 's1', 's1', 's1', 's1'], deck: ['s2'], discard: ['s3', 'H', 'u0'] }, p2: { dist: 1 } })
    const cur = reveal(st, { p1: [2, ['X', 'X']] })
    expect(cur.turn!.speed).toBe(5)
    expect(cur.players.p1.played).toEqual(['X', 'X', 's2', 's3'])
    const done = discardAndDraw(endReact(cur, 'p1')!, 'p1', [], seeded())!
    expect(done.players.p1.hand).toHaveLength(7)
    expect(total(done, 'p1')).toBe(total(st, 'p1'))
  })
  it('ends the round by placing the finishers, furthest first, and plays on until everyone is home', () => {
    const end = finishDist(USA)
    const st = setUp(3, {
      p1: { dist: end - 3, lane: 0, hand: ['s3', 's1', 's1', 's1', 's1', 's1', 's1'] },
      p2: { dist: end - 4, lane: 0, gear: 2, hand: ['s4', 's4', 's1', 's1', 's1', 's1', 's1'] },
      p3: { dist: end - 30, lane: 0 },
    })
    let cur = reveal(st, { p1: [1, ['s3']], p2: [2, ['s4', 's4']] })
    cur = pass(cur)
    expect(cur.players.p1.rank).toBe(0)
    cur = pass(cur)
    expect(cur.phase).toBe('resolve')
    cur = pass(cur)
    // p2 went further past the line in the same round, so it wins
    expect(cur.podium).toEqual(['p2', 'p1'])
    expect(cur.players.p2.rank).toBe(1)
    expect(cur.players.p1.rank).toBe(2)
    expect(cur.phase).toBe('plan')
    expect(cur.round).toBe(2)
    expect(cur.order).toEqual(['p3'])
    expect(cur.adrenaline).toEqual(['p3'])
    expect(mustAct(cur)).toEqual(['p3'])
    expect(submitPlan(cur, 'p1', 1, [cur.players.p1.hand[0]])).toBeNull()
    expect(standings(cur).map((s) => [s.id, s.place, s.finished])).toEqual([['p2', 1, true], ['p1', 2, true], ['p3', 3, false]])
    cur.players.p3.dist = end - 1
    cur = pass(reveal(cur, {}))
    expect(cur.phase).toBe('ended')
    expect(cur.podium).toEqual(['p2', 'p1', 'p3'])
    expect(mustAct(cur)).toEqual([])
    const again = playAgain(cur)!
    expect(again.phase).toBe('lobby')
    expect(again.players.p3).toMatchObject({ rank: 0, hand: [], dist: 0 })
    expect(playAgain(st)).toBeNull()
  })
  it('side by side over the line, the race-line spot is ahead; a finished car is not checked at corners', () => {
    const end = finishDist(USA)
    const st = setUp(2, { p1: { dist: end - 2, lane: 1, hand: ['s2', 's1', 's1', 's1', 's1', 's1', 's1'] }, p2: { dist: end - 3, lane: 0, hand: ['s3', 's1', 's1', 's1', 's1', 's1', 's1'] } })
    const cur = pass(pass(reveal(st, { p1: [1, ['s2']], p2: [1, ['s3']] })))
    expect(cur.players.p1).toMatchObject({ dist: end, lane: 0 })
    expect(cur.players.p2).toMatchObject({ dist: end, lane: 1 })
    expect(cur.podium).toEqual(['p1', 'p2'])
    expect(cur.phase).toBe('ended')
    // flat out over the line and through where Turn One would be: nothing to pay
    expect(checkCorners(USA, end - 5, end + 15, 20, 0)).toMatchObject({ paid: 0, spun: null })
  })
})

describe('heat: the room in Firebase', () => {
  /** What Firebase gives back: no empty lists or objects, no absent keys. */
  const stored = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.length ? v.map(stored) : undefined
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, x] of Object.entries(v)) { const s = stored(x); if (s !== undefined) out[k] = s }
      return Object.keys(out).length ? out : undefined
    }
    return v
  }
  const hasUndefined = (v: unknown): boolean =>
    v === undefined || (Array.isArray(v) ? v.some(hasUndefined) : !!v && typeof v === 'object' && Object.values(v).some(hasUndefined))

  it('normalize puts back everything Firebase drops', () => {
    const fresh = buildInitialHeatState('ROOMAA', 'p1', 'Ann')
    expect(normalizeHeat(stored(fresh))).toEqual(fresh)
    let st = race(3)
    expect(normalizeHeat(stored(st))).toEqual(st)
    st = reveal(st, {})
    for (const p of Object.values(st.players)) Object.assign(p, { deck: [], discard: [], hand: [], played: [] })
    Object.assign(st, { log: [], adrenaline: [], podium: [] })
    const back = normalizeHeat(stored(st))
    expect(back).toEqual(st)
    expect(back.players.p1.deck).toEqual([])
    expect(normalizeHeat(null)).toMatchObject({ phase: 'lobby', players: {}, seatOrder: [], order: [], log: [] })
    expect(normalizeHeat({ phase: 'resolve', players: { a: { name: 'A', hand: { 0: 's1', 2: 'zz' } } }, order: ['a', 'ghost'], turn: { pid: 'ghost' } })).toMatchObject({ order: ['a'], players: { a: { hand: ['s1'], gear: 1 } } })
  })
  it('a patch names only what changed, never holds undefined, and replays to the same state', () => {
    const rand = seeded(5)
    let st = race(3, 5)
    const apply = (prev: HeatState, patch: Record<string, unknown>): HeatState => {
      const raw = JSON.parse(JSON.stringify(prev)) as Record<string, unknown>
      for (const [path, value] of Object.entries(patch)) {
        const keys = path.split('/')
        let at = raw
        for (const k of keys.slice(0, -1)) at = (at[k] ??= {}) as Record<string, unknown>
        if (value === null) delete at[keys[keys.length - 1]]
        else at[keys[keys.length - 1]] = value
      }
      return normalizeHeat(stored(raw))
    }
    const first = submitPlan(st, 'p2', 1, [st.players.p2.hand.find((c) => c !== 'H')!])!
    expect(Object.keys(heatPatch(st, first))).toEqual(['players/p2/plan'])
    expect(heatPatch(first, clearPlan(first, 'p2')!)).toEqual({ 'players/p2/plan': null })
    let steps = 0
    while (st.phase !== 'ended' && steps++ < 4000) {
      let next: HeatState | null
      if (st.phase === 'plan') {
        const id = mustAct(st)[0]
        const opts = id ? planOptions(st.players[id]) : []
        const o = opts[Math.floor(rand() * opts.length)]
        next = id ? submitPlan(st, id, o.gear, o.cards) : beginResolve(st, rand)
      } else {
        const pid = st.turn!.pid
        next = st.turn!.step === 'react' ? (boost(st, pid, rand) ?? endReact(st, pid)) : st.turn!.step === 'slipstream' ? slipstream(st, pid, true) : discardAndDraw(st, pid, [], rand)
      }
      expect(next).not.toBeNull()
      const patch = heatPatch(st, next!)
      expect(hasUndefined(patch)).toBe(false)
      expect(Object.keys(patch).some((k) => k.endsWith('/connected'))).toBe(false)
      expect(apply(st, patch)).toEqual(next)
      st = next!
    }
    expect(st.phase).toBe('ended')
    expect(heatPatch(st, playAgain(st)!).turn).toBeUndefined()
  })
  it('applies a move given as data', () => {
    const st = race(2)
    const card = st.players.p1.hand.find((c) => c !== 'H')!
    expect(applyHeatMove(st, { t: 'plan', pid: 'p1', gear: 1, cards: [card] })!.players.p1.plan).toEqual({ gear: 1, cards: [card] })
    expect(applyHeatMove(st, { t: 'begin' })).toBeNull()
    expect(applyHeatMove(st, { t: 'endReact', pid: 'p1' })).toBeNull()
  })
})

describe('heat: a plan written late', () => {
  it('a plan that no longer fits the hand is dropped at the reveal, not a frozen race', () => {
    const st = setUp(2, {})
    let cur = submitPlan(st, 'p1', 1, ['s1'])!
    cur = submitPlan(cur, 'p2', 1, ['s1'])!
    cur.players.p2.hand = ['s2', 's2', 's2', 's3', 's3', 's3', 's4'] // the hand has moved on since that plan
    const out = beginResolve(cur)!
    expect(out).not.toBeNull()
    expect(out.phase).toBe('plan')
    expect(out.players.p2.plan).toBeUndefined()
    expect(out.players.p1.plan).toBeDefined()
    expect(submitPlan(out, 'p2', 1, ['s2'])).not.toBeNull()
  })
  it('no plan survives into the next round', () => {
    let cur = reveal(setUp(2, {}), {})
    cur.players.p1.plan = { gear: 1, cards: ['s1'] } // written just after the reveal
    for (let i = 0; i < 4 && cur.phase === 'resolve'; i++) cur = pass(cur)
    expect(cur.phase).toBe('plan')
    for (const id of cur.seatOrder) expect(cur.players[id].plan).toBeUndefined()
  })
})

describe('heat: the modules setting', () => {
  it('a room from before the modules reads as the base game, and bad values fall back', () => {
    const old = JSON.parse(JSON.stringify(lobby(2))) as { settings: Record<string, unknown> }
    old.settings = { track: 'gb' }
    const st = normalizeHeat(old)
    expect(st.settings).toEqual({ track: 'gb', modules: { garage: 'off', pool: 'regular', legends: false, pro: 0, weather: false, road: false, tournament: false, champ: 'off' } })
    old.settings = { track: 'usa', modules: { garage: 'bogus', pool: 7, pro: 3, weather: 'yes', champ: 'x' } }
    expect(normalizeHeat(old).settings.modules).toEqual(st.settings.modules)
  })
  it('the lobby changes modules (host moves only), keeps them for another race, and refuses bad values', () => {
    let st = lobby(2)
    st = setModules(st, { garage: 'quick', pool: 'all' })!
    expect(st.settings.modules).toMatchObject({ garage: 'quick', pool: 'all' })
    expect(setModules(st, { garage: 'nope' as never })).toBeNull()
    expect(setModules(st, { pro: 5 as never })).toBeNull()
    expect(setTrack(st, 'gb')!.settings.modules.garage).toBe('quick')
    const raced = startRace(st, seeded())!
    expect(raced.settings.modules.garage).toBe('quick')
    expect(setModules(raced, { garage: 'off' })).toBeNull()
    const again = playAgain({ ...raced, phase: 'ended' })!
    expect(again.settings.modules.pool).toBe('all')
    expect(again.settings.modules).not.toBe(raced.settings.modules)
  })
  it('modules and upgrades come back from Firebase with every list empty', () => {
    const st = setModules(lobby(2), { garage: 'quick', weather: true, champ: 'custom' })!
    const back = normalizeHeat(JSON.parse(JSON.stringify(st)))
    expect(back).toEqual(st)
    expect(back.players.p1.upgrades).toEqual([])
  })
})
