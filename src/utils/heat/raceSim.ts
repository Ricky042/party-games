// Heat: the race simulator the tests share. It plays a room to the end with any chooser of moves, asserting at every step the
// things that must always hold: the move is legal, the room survives Firebase unchanged, no card is made or lost (a one-time
// card may leave; Stress only grows), no engine is negative, no two cars share a spot. Not used by the app.
import { expect } from 'vitest'
import type { HeatBotLevel, HeatCard, HeatModules, HeatState, HeatTrackId } from '../../types/heat'
import { cardDef, speedChoices as cardChoices } from './heatCards'
import { addBot, applyHeatMove, DEFAULT_MODULES, mustAct, normalizeHeat, removeBot, setModules, setTrack, startRace } from './heatLogic'
import type { HeatMove } from './heatLogic'
import { spaceOf } from './heatTrack'
import { trackOf } from './heatRace'
import { legalMoves, planOptions } from './heatView'

export const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
export const TRACK_IDS: HeatTrackId[] = ['usa', 'gb']
export const BOT_LEVELS: HeatBotLevel[] = ['easy', 'medium', 'hard']

/** What Firebase does to a room: undefined and empty lists and objects vanish. */
export function throughFirebase<T>(v: T): T {
  const drop = (x: unknown): unknown => {
    if (Array.isArray(x)) { const a = x.map(drop); return a.length ? a : undefined }
    if (x && typeof x === 'object') {
      const o: Record<string, unknown> = {}
      for (const [k, val] of Object.entries(x)) { const d = drop(val); if (d !== undefined) o[k] = d }
      return Object.keys(o).length ? o : undefined
    }
    return x
  }
  return (drop(v) ?? {}) as T
}

/** A grid of bots only (the host's seat is dropped, or made a bot when six race, so botStep drives every car). */
export function botGrid(levels: HeatBotLevel[], track: HeatTrackId, rand: () => number, modules: Partial<HeatModules> = {}): HeatState {
  let st = normalizeHeat({ gameType: 'heat', hostId: 'h', roomCode: 'ROOMAA', players: { h: { id: 'h', name: 'Host', isHost: true, seatIndex: 0 } }, seatOrder: ['h'] })
  for (const l of levels.slice(0, 5)) st = addBot(st, l)!
  st.players.h.bot = levels[5] ?? 'easy'
  if (levels.length < 6) st = removeBot(st, 'h')!
  st = setModules(setTrack(st, track)!, { ...DEFAULT_MODULES, ...modules })!
  return startRace(st, rand)!
}

/** The cards a car holds, counted by id (Heat in the engine counts as 'H'). */
export const cardCounts = (p: HeatState['players'][string]): Map<string, number> => {
  const m = new Map<string, number>()
  const add = (c: string, n = 1) => m.set(c, (m.get(c) ?? 0) + n)
  for (const c of [...p.deck, ...p.hand, ...p.discard, ...p.played]) add(c)
  add('H', p.engine)
  return m
}

/** The things that hold in every state of every race. `base` is the room at the start of the race. */
export function checkState(st: HeatState, base: HeatState) {
  if (st.phase === 'draft') return
  const t = trackOf(st)
  const spots = new Set<string>()
  for (const p of Object.values(st.players)) {
    const now = cardCounts(p), was = cardCounts(base.players[p.id])
    for (const c of new Set([...now.keys(), ...was.keys()])) {
      const a = now.get(c) ?? 0, b = was.get(c) ?? 0
      if (c === 'X') expect(a, `${p.id} Stress`).toBeGreaterThanOrEqual(b)
      else if (cardDef(c)?.once) expect(a, `${p.id} ${c} (one-time)`).toBeLessThanOrEqual(b)
      else expect(a, `${p.id} card ${c}`).toBe(b)
    }
    expect(p.engine).toBeGreaterThanOrEqual(0)
    expect(p.gear >= 1 && p.gear <= 4).toBe(true)
    expect(p.upgrades).toEqual(base.players[p.id].upgrades)
    if (p.rank) continue
    const key = `${spaceOf(t, p.dist)}-${p.lane}`
    expect(spots.has(key), `two cars in ${key}`).toBe(false)
    spots.add(key)
  }
}

export interface SimOptions {
  /** run checkState after every move */
  check?: boolean
  /** every this-many moves, the room must come back from Firebase unchanged (0: never) */
  roundTrip?: number
  /** every this-many moves, the move made must be among legalMoves and every legal move must apply (0: never) */
  legalEvery?: number
  maxSteps?: number
}
export interface SimResult { state: HeatState; steps: number; moves: Record<string, number> }

/** Play a race to the end with `next` choosing each move. */
export function playRace(start: HeatState, rand: () => number, next: (st: HeatState) => HeatMove | null, o: SimOptions = {}): SimResult {
  let st = start
  let base = start
  let steps = 0
  const moves: Record<string, number> = {}
  while (st.phase !== 'ended') {
    const m = next(st)
    if (!m) throw new Error(`no move at step ${steps}: ${JSON.stringify(mustAct(st))}`)
    moves[m.t] = (moves[m.t] ?? 0) + 1
    if (o.legalEvery && steps % o.legalEvery === 0 && m.t !== 'begin') {
      const pid = (m as { pid: string }).pid
      const legal = legalMoves(st, pid)
      expect(legal.length, `legal moves for ${pid}`).toBeGreaterThan(0)
      if (m.t === 'plan') expect(planOptions(st.players[pid], st.settings.modules.tournament).some((x) => x.gear === m.gear && JSON.stringify(x.cards) === JSON.stringify(m.cards)), 'plan is an option').toBe(true)
      else if (m.t !== 'discard') expect(legal.map((x) => JSON.stringify(x)), `${JSON.stringify(m)} is legal`).toContain(JSON.stringify(m))
      for (const x of legal.slice(0, 40)) expect(applyHeatMove(st, x, seeded(steps + 1)), `legal ${JSON.stringify(x)} applies`).not.toBeNull()
    }
    const after = applyHeatMove(st, m, rand)
    if (!after) throw new Error(`illegal move ${JSON.stringify(m)} at step ${steps}`)
    if (st.phase === 'draft' && after.phase !== 'draft') base = after // the decks are built from the draft
    st = after
    if (o.check) checkState(st, base)
    if (o.roundTrip && steps % o.roundTrip === 0) expect(normalizeHeat(throughFirebase(st)), `Firebase round trip at step ${steps}`).toEqual(st)
    if (++steps > (o.maxSteps ?? 80000)) throw new Error('the race never ended')
  }
  expect(st.podium).toHaveLength(st.seatOrder.length)
  expect(st.seatOrder.map((id) => st.players[id].rank).sort()).toEqual(st.seatOrder.map((_, i) => i + 1))
  return { state: st, steps, moves }
}

/** A random legal move for whoever must act (biased to finish a turn so the race gets home). */
export function randomMove(st: HeatState, rand: () => number): HeatMove {
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
  if (st.phase === 'draft') return pick(legalMoves(st, mustAct(st)[0]))
  if (st.phase === 'plan') {
    const pid = mustAct(st)[0]
    return pid ? pick(legalMoves(st, pid)) : { t: 'begin' }
  }
  const pid = st.turn!.pid
  const all = legalMoves(st, pid)
  // cooling comes first so a race of spin outs still gets home; finishing the step is likely; the rest is chance
  const cool = all.filter((m) => m.t === 'cool')
  if (cool.length && rand() < 0.7) return cool[cool.length - 1]
  const end = all.find((m) => m.t === 'endReact')
  if (end && rand() < 0.5) return end
  if (st.turn!.step === 'discard') {
    const drops = all.filter((m): m is Extract<HeatMove, { t: 'discard' }> => m.t === 'discard')
    return rand() < 0.3 ? pick(drops) : { t: 'discard', pid, cards: [] as HeatCard[] }
  }
  return pick(all)
}

// ── Constructed states for rule tests ────────────────────────────────────────────────────────────────────────────

import type { HeatGear } from '../../types/heat'
import { beginResolve, buildHeatPlayer, buildInitialHeatState, endReact, slipstream, discardAndDraw, submitPlan } from './heatLogic'

/** A lobby of `n` human seats p1..pn. */
export function lobbyOf(n: number, modules: Partial<HeatModules> = {}): HeatState {
  let st = buildInitialHeatState('ROOMAA', 'p1', 'Ann')
  for (let i = 2; i <= n; i++) { st.players[`p${i}`] = buildHeatPlayer(`p${i}`, `P${i}`, false, i - 1); st.seatOrder.push(`p${i}`) }
  st = setModules(st, modules)!
  return st
}
export interface CarSpec { dist?: number; lane?: number; gear?: HeatGear; engine?: number; hand?: HeatCard[]; deck?: HeatCard[]; discard?: HeatCard[]; upgrades?: HeatCard[] }
/** A race with every car put where the test wants it. Cars not named sit apart with a harmless hand (p1 leads, 3 spaces apart). */
export function setUp(n: number, cars: Record<string, CarSpec>, modules: Partial<HeatModules> = {}, seed = 1): HeatState {
  const st = startRace(lobbyOf(n, modules), seeded(seed))!
  st.seatOrder.forEach((id, i) => {
    Object.assign(st.players[id], { dist: 20 - i * 3, lane: 0, hand: ['s1', 's1', 's1', 's2', 's2', 's2', 's3'], deck: ['s1', 's2', 's3', 's4', 's1', 's2', 's3', 's4'], discard: [] }, cars[id] ?? {})
  })
  return st
}
/** Everyone puts cards down (those not named play their first cards in their gear), then the reveal. */
export function reveal(st: HeatState, plans: Record<string, [number, HeatCard[]]>, rand = seeded(7)): HeatState {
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
/** Finish the turn of the car that is moving, taking nothing optional (a choice card gets its first value). */
export function pass(st: HeatState, rand = seeded(9)): HeatState {
  let cur = st
  const pid = cur.turn!.pid
  if (cur.turn!.step === 'pick') cur = applyHeatMove(cur, { t: 'pick', pid, values: cur.turn!.pick.map((i) => cardChoices(cur.players[pid].played[i])[0]) })!
  if (cur.turn!.step === 'react') cur = endReact(cur, pid)!
  if (cur.turn?.pid === pid && cur.turn.step === 'slipstream') cur = slipstream(cur, pid, false)!
  return discardAndDraw(cur, pid, [], rand)!
}
