// Heat: the room. Builders and the moves the screens make on it (docs/games/heat.md, rules in docs/games/heat-rules.md).
// Pure: state in, next state (or null when the move isn't allowed) out; `rand` is injected so tests are seeded.
// A round: everyone puts down a gear and cards (phase 'plan', each phone writes only its own plan), the host reveals
// (beginResolve), then the cars move one at a time, leader first (phase 'resolve'): react, slipstream, corners, discard.
import type { HeatBotLevel, HeatModules, HeatCard, HeatFx, HeatGear, HeatLogEntry, HeatLogKind, HeatPlan, HeatPlayer, HeatState, HeatTrackId, HeatTurn } from '../../types/heat'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { drawRace, sectorFx, trackOf } from './heatRace'
import { HEAT_WEATHER } from '../../data/heat/weather'
import { cardDef, isHeatCard, plusOf, speedChoices, speedOf, upgradeCopies } from './heatCards'
import { buildDeck, drawToSeven, flipForSpeed, isPlayable, startingDeck, shuffle } from './heatDeck'
import type { Rng } from './heatDeck'
import { canSlipstream, checkCorners, landing, raceOrder, spinLanding } from './heatMove'
import type { CarPos } from './heatMove'
import { finishDist } from './heatTrack'

export const HEAT_MIN_CARS = 2
export const HEAT_MAX_PLAYERS = 6
export const HEAT_LOG_MAX = 30
/** Cooldown by gear (the user's ruling: 3rd and 4th give none). */
export const HEAT_COOLDOWN: Record<HeatGear, number> = { 1: 3, 2: 1, 3: 0, 4: 0 }
export const HEAT_BOT_NAMES = ['Ricci', 'Moss', 'Varga', 'Okafor', 'Lindqvist', 'Tanaka']
const LEVELS: HeatBotLevel[] = ['easy', 'medium', 'hard']
export const DEFAULT_MODULES: HeatModules = { garage: 'off', pool: 'regular', legends: false, pro: 0, weather: false, road: false, tournament: false, champ: 'off' }

export function buildHeatPlayer(id: string, name: string, isHost: boolean, seatIndex: number): HeatPlayer {
  return { id, name, isHost, connected: true, seatIndex, deck: [], hand: [], discard: [], engine: 0, gear: 1, dist: 0, lane: 0, upgrades: [], played: [], rank: 0 }
}

/** A bot's seat. The host's phone plays it (heatBot.ts). */
export function buildHeatBot(id: string, name: string, level: HeatBotLevel, seatIndex: number): HeatPlayer {
  return { ...buildHeatPlayer(id, name, false, seatIndex), bot: level }
}

export function buildInitialHeatState(roomCode: string, hostId: string, hostName: string): HeatState {
  return {
    gameType: 'heat', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildHeatPlayer(hostId, hostName, true, 0) },
    seatOrder: [hostId],
    settings: { track: 'usa', modules: { ...DEFAULT_MODULES } },
    round: 0, starters: 0, order: [], turnIdx: 0, adrenaline: [], podium: [], log: [], fx: [],
  }
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const cards = (v: unknown): HeatCard[] => arr<HeatCard>(v).filter(isHeatCard)
const gearOf = (v: unknown): HeatGear => (v === 2 || v === 3 || v === 4 ? v : 1)

/** The modules setting as stored: a room from before the modules, or a bad value, gets the defaults (everything off). */
export function modulesOf(v: unknown): HeatModules {
  const m = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const D = DEFAULT_MODULES
  const pick = <T extends string>(x: unknown, ok: readonly T[], d: T): T => (ok.includes(x as T) ? (x as T) : d)
  const champ = pick(m.champ, ['off', 'custom', '1961', '1962', '1963'] as const, D.champ)
  return {
    garage: pick(m.garage, ['off', 'quick', 'draft'] as const, D.garage), pool: pick(m.pool, ['regular', 'advanced', 'all'] as const, D.pool),
    legends: m.legends === true, pro: m.pro === 1 || m.pro === 2 ? m.pro : 0, weather: m.weather === true, road: m.road === true,
    tournament: m.tournament === true, champ,
  }
}

/** The room as Firebase returns it (empty lists and objects dropped) -> the state the screens read. */
export function normalizeHeat(raw: unknown): HeatState {
  const g = (raw ?? {}) as Partial<HeatState>
  const players: Record<string, HeatPlayer> = {}
  for (const [id, p] of Object.entries(g.players ?? {})) {
    if (!p || typeof p !== 'object') continue
    players[id] = {
      id, name: typeof p.name === 'string' ? p.name : '', isHost: !!p.isHost, connected: p.connected !== false, seatIndex: num(p.seatIndex),
      ...(p.bot && LEVELS.includes(p.bot) ? { bot: p.bot } : {}),
      deck: cards(p.deck), hand: cards(p.hand), discard: cards(p.discard), engine: Math.max(0, num(p.engine)), gear: gearOf(p.gear),
      dist: num(p.dist), lane: p.lane === 1 ? 1 : 0, upgrades: cards(p.upgrades), played: cards(p.played),
      ...(p.plan && typeof p.plan === 'object' ? { plan: { gear: gearOf(p.plan.gear), cards: cards(p.plan.cards) } } : {}),
      ...(p.shiftFrom === 1 || p.shiftFrom === 2 || p.shiftFrom === 3 || p.shiftFrom === 4 ? { shiftFrom: p.shiftFrom } : {}),
      rank: num(p.rank),
    }
  }
  const ids = (v: unknown) => arr<string>(v).filter((id) => players[id])
  const phase = g.phase === 'draft' || g.phase === 'plan' || g.phase === 'resolve' || g.phase === 'ended' ? g.phase : 'lobby'
  const t = g.turn
  const turn: HeatTurn | null = phase === 'resolve' && t && typeof t === 'object' && players[t.pid] ? {
    pid: t.pid, from: num(t.from), speed: num(t.speed), step: t.step === 'pick' || t.step === 'slipstream' || t.step === 'discard' ? t.step : 'react',
    adrenaline: !!t.adrenaline, adrUsed: !!t.adrUsed, coolLeft: num(t.coolLeft), boosted: !!t.boosted, slipped: !!t.slipped,
    paid: num(t.paid), spun: num(t.spun, -1), pick: arr<number>(t.pick).map((n) => num(n)), plus: num(t.plus), accel: num(t.accel), accelLeft: num(t.accelLeft),
    limitAdj: num(t.limitAdj), slipAdds: arr<number>(t.slipAdds).map((n) => num(n)), destress: num(t.destress), salvage: num(t.salvage),
  } : null
  return {
    gameType: 'heat', roomCode: g.roomCode ?? '', phase, hostId: g.hostId ?? '', createdAt: num(g.createdAt),
    players, seatOrder: ids(g.seatOrder),
    settings: { track: g.settings?.track === 'gb' ? 'gb' : 'usa', modules: modulesOf(g.settings?.modules) },
    round: num(g.round), starters: num(g.starters), order: ids(g.order), turnIdx: num(g.turnIdx),
    ...(g.race && typeof g.race === 'object' && phase !== 'lobby' ? { race: { weather: num(g.race.weather, -1), road: arr<number>(g.race.road).map((n) => num(n, -1)), wsec: num(g.race.wsec, -1) } } : {}),
    ...(phase === 'draft' && g.draft && typeof g.draft === 'object' ? { draft: { round: Math.max(1, num(g.draft.round, 1)), market: cards(g.draft.market), order: ids(g.draft.order), idx: num(g.draft.idx), pool: cards(g.draft.pool) } } : {}),
    ...(turn ? { turn } : {}),
    adrenaline: ids(g.adrenaline), podium: ids(g.podium),
    log: arr<HeatLogEntry>(g.log).filter((e) => e && typeof e === 'object').map((e) => ({ n: num(e.n), r: num(e.r), pid: String(e.pid ?? ''), k: e.k, v: num(e.v), c: num(e.c, -1), to: num(e.to) })),
    fx: arr<HeatFx>(g.fx).filter((e) => e && typeof e === 'object' && players[e.pid]).map((e) => ({ n: num(e.n), pid: e.pid, k: e.k === 'flip' || e.k === 'corner' || e.k === 'spin' ? e.k : 'move', cards: cards(e.cards), v: arr<number>(e.v).map((x) => num(x)) })),
  }
}

// ── Reading the state ────────────────────────────────────────────────────────────────────────────────────────────

export { trackOf }
/** The cars still on the track (a finisher stays until the end of its round). */
export const racing = (st: HeatState): HeatPlayer[] => st.seatOrder.map((id) => st.players[id]).filter((p) => p && p.rank === 0)
export const carsOf = (st: HeatState): CarPos[] => racing(st).map((p) => ({ id: p.id, dist: p.dist, lane: p.lane }))
export const allPlanned = (st: HeatState) => st.phase === 'plan' && racing(st).every((p) => !!p.plan)
/** Who has to do something now: the drivers still to put cards down, or the car whose turn it is. */
export function mustAct(st: HeatState): string[] {
  if (st.phase === 'draft') return st.draft && st.draft.order[st.draft.idx] ? [st.draft.order[st.draft.idx]] : []
  if (st.phase === 'plan') return racing(st).filter((p) => !p.plan).map((p) => p.id)
  return st.phase === 'resolve' && st.turn ? [st.turn.pid] : []
}

/** `sub` taken out of `from`, or null when it holds a card `from` doesn't. */
export function without(from: HeatCard[], sub: HeatCard[]): HeatCard[] | null {
  const left = [...from]
  for (const c of sub) {
    const i = left.indexOf(c)
    if (i < 0) return null
    left.splice(i, 1)
  }
  return left
}

/** Heat for a shift: 0 for one step, 1 for two, null when it can't be made. In Tournament a two-step shift is always allowed
 *  (`tourney`): it still reads 1, and a car with no Heat to pay takes the fallback at its own reveal (`tourneyShift`). */
export function shiftCost(p: Pick<HeatPlayer, 'gear' | 'engine'>, gear: number, tourney = false): number | null {
  if (gear !== 1 && gear !== 2 && gear !== 3 && gear !== 4) return null
  const step = Math.abs(gear - p.gear)
  if (step <= 1) return 0
  return step === 2 && (tourney || p.engine >= 1) ? 1 : null
}

/** Too few playable cards for this gear: every playable card goes down with Heat cards to cover the gap (the car won't move). */
export const isCluttered = (hand: HeatCard[], gear: number) => hand.filter(isPlayable).length < gear

/** Whether these cards can be put down in this gear: exactly `gear` cards, none of them Heat; or, with too few playable
 *  cards, all of them plus Heat cards to fill. */
export function planAllowed(p: Pick<HeatPlayer, 'gear' | 'engine' | 'hand'>, gear: number, played: HeatCard[], tourney = false): boolean {
  if (shiftCost(p, gear, tourney) === null || !without(p.hand, played)) return false
  const playable = p.hand.filter(isPlayable).length
  const heat = played.filter((c) => c === 'H').length
  if (playable >= gear) return played.length === gear && heat === 0
  return played.length - heat === playable && heat === Math.min(gear - playable, p.hand.length - playable)
}

// ── Lobby ────────────────────────────────────────────────────────────────────────────────────────────────────────

export function setTrack(st: HeatState, track: HeatTrackId): HeatState | null {
  return st.phase === 'lobby' && HEAT_TRACKS[track] ? { ...clone(st), settings: { ...st.settings, track } } : null
}

/** Host, lobby: change some of the modules. Null when a value is not allowed. */
export function setModules(st: HeatState, patch: Partial<HeatModules>): HeatState | null {
  if (st.phase !== 'lobby') return null
  const next = clone(st)
  const merged = modulesOf({ ...next.settings.modules, ...patch })
  for (const [k, v] of Object.entries(patch)) if ((merged as unknown as Record<string, unknown>)[k] !== v) return null
  next.settings.modules = merged
  return next
}

export function addBot(st: HeatState, level: HeatBotLevel = 'medium'): HeatState | null {
  if (st.phase !== 'lobby' || st.seatOrder.length >= HEAT_MAX_PLAYERS || !LEVELS.includes(level)) return null
  const next = clone(st)
  let n = 1
  while (next.players[`bot${n}`]) n++
  const used = new Set(Object.values(next.players).map((p) => p.name))
  const name = HEAT_BOT_NAMES.find((x) => !used.has(x)) ?? `Bot ${n}`
  next.players[`bot${n}`] = buildHeatBot(`bot${n}`, name, level, next.seatOrder.length)
  next.seatOrder.push(`bot${n}`)
  return next
}

export function setBotLevel(st: HeatState, id: string, level: HeatBotLevel): HeatState | null {
  if (st.phase !== 'lobby' || !st.players[id]?.bot || !LEVELS.includes(level)) return null
  const next = clone(st)
  next.players[id].bot = level
  return next
}

export function removeBot(st: HeatState, id: string): HeatState | null {
  if (st.phase !== 'lobby' || !st.players[id]?.bot) return null
  const next = clone(st)
  delete next.players[id]
  next.seatOrder = next.seatOrder.filter((x) => x !== id)
  next.seatOrder.forEach((x, i) => { next.players[x].seatIndex = i })
  return next
}

/** The cars with adrenaline in a round: the last to move, or the last two when five or more started the race. */
export function adrenalineFor(order: string[], starters: number): string[] {
  return order.slice(-Math.min(order.length, starters >= 5 ? 2 : 1))
}

/** Host: deal every car its deck and put them on the grid in a random order, two to a row (the front row is dist 0). */
export function startRace(st: HeatState, rand: Rng = Math.random): HeatState | null {
  const seats = st.seatOrder.filter((id) => st.players[id])
  if (st.phase !== 'lobby' || seats.length < HEAT_MIN_CARS || seats.length > HEAT_MAX_PLAYERS) return null
  const next = clone(st)
  delete next.race
  const drawn = drawRace(next, rand)
  if (drawn) next.race = drawn
  const t = trackOf(next)
  const stress = stressFor(next)
  const grid = shuffle(seats, rand)
  // Garage quick start: 3 random upgrades each from the pool (the box's copies, shuffled and dealt), in place of the 0, the 5 and the extra Heat
  const draft = next.settings.modules.garage === 'draft'
  const garage = next.settings.modules.garage === 'quick'
  const copies = garage ? shuffle(upgradeCopies(next.settings.modules.pool), rand) : []
  grid.forEach((id, i) => {
    const was = next.players[id]
    const ups = garage ? copies.splice(0, 3) : []
    next.players[id] = {
      ...buildHeatPlayer(id, was.name, was.isHost, was.seatIndex), connected: was.connected, ...(was.bot ? { bot: was.bot } : {}),
      ...(garage || draft ? buildDeck({ upgrades: ups, stress }, rand) : startingDeck(stress, rand)), upgrades: ups, engine: t.heat, dist: 0 - Math.floor(i / 2), lane: i % 2,
    }
  })
  const race: HeatState = { ...next, seatOrder: seats, phase: 'plan', round: 1, starters: seats.length, order: grid, turnIdx: 0, adrenaline: adrenalineFor(grid, seats.length), podium: [], log: [], fx: [] }
  if (draft) {
    const pool = shuffle(upgradeCopies(next.settings.modules.pool), rand)
    return { ...race, phase: 'draft', draft: { round: 1, market: pool.splice(0, seats.length + 3), order: [...grid].reverse(), idx: 0, pool } }
  }
  return draft ? race : applyWeatherSetup(race, rand)
}

/** Stress cards in each starting deck: the track's, and the Weather token's change. */
function stressFor(st: HeatState): number {
  const w = st.race && st.race.weather >= 0 ? HEAT_WEATHER[st.race.weather] : null
  return Math.max(0, trackOf(st).stress + (w?.setup.kind === 'stress' ? w.setup.n : 0))
}

/** Weather, car setup: the engine and the Heat in it change (the Stress change is made when the deck is built). */
function applyWeatherSetup(st: HeatState, rand: Rng): HeatState {
  const w = st.race && st.race.weather >= 0 ? HEAT_WEATHER[st.race.weather] : null
  if (!w || w.setup.kind === 'stress') return st
  for (const id of st.seatOrder) {
    const p = st.players[id]
    if (w.setup.kind === 'engine') p.engine = Math.max(0, p.engine + w.setup.n)
    else {
      const n = Math.min(3, p.engine)
      p.engine -= n
      if (w.setup.kind === 'heatToDeck') p.deck = shuffle([...p.deck, ...Array<HeatCard>(n).fill('H')], rand)
      else p.discard = [...p.discard, ...Array<HeatCard>(n).fill('H')]
    }
  }
  return st
}

// ── Garage draft: after the grid, before the first hand ──────────────────────────────────────────────────────────
// Three rounds; each round turns up (cars + 3) upgrades and every car takes one. Round 1 picks back to front, round 2 front
// to back, round 3 back to front. Cards left over are discarded. After round 3 each car's deck is built with its upgrades.

export const DRAFT_ROUNDS = 3

export function draftPick(st: HeatState, pid: string, card: HeatCard, rand: Rng = Math.random): HeatState | null {
  const d = st.draft
  if (st.phase !== 'draft' || !d || d.order[d.idx] !== pid || !d.market.includes(card)) return null
  const next = clone(st)
  const nd = next.draft!
  nd.market.splice(nd.market.indexOf(card), 1)
  next.players[pid].upgrades.push(card)
  note(next, pid, 'draft', cardDef(card)?.no ?? 0)
  nd.idx++
  if (nd.idx < nd.order.length) return next
  if (nd.round < DRAFT_ROUNDS) {
    nd.round++
    nd.idx = 0
    nd.market = nd.pool.splice(0, next.order.length + 3)
    nd.order = nd.round === 2 ? [...next.order] : [...next.order].reverse()
    return next
  }
  const stress = stressFor(next)
  for (const id of next.seatOrder) next.players[id] = { ...next.players[id], ...buildDeck({ upgrades: next.players[id].upgrades, stress }, rand) }
  delete next.draft
  next.phase = 'plan'
  return applyWeatherSetup(next, rand)
}

// ── Steps 1 and 2: gear and cards, face down ─────────────────────────────────────────────────────────────────────

export function submitPlan(st: HeatState, pid: string, gear: number, played: HeatCard[]): HeatState | null {
  const p = st.players[pid]
  if (st.phase !== 'plan' || !p || p.rank !== 0 || !planAllowed(p, gear, played, st.settings.modules.tournament)) return null
  const next = clone(st)
  next.players[pid].plan = { gear: gear as HeatGear, cards: [...played] }
  return next
}

export function clearPlan(st: HeatState, pid: string): HeatState | null {
  if (st.phase !== 'plan' || !st.players[pid]?.plan) return null
  const next = clone(st)
  delete next.players[pid].plan
  return next
}

// ── The turn (everything below works on a clone and changes it in place) ─────────────────────────────────────────

function note(st: HeatState, pid: string, k: HeatLogKind, v = 0, c = -1) {
  const n = (st.log[st.log.length - 1]?.n ?? 0) + 1
  st.log.push({ n, r: st.round, pid, k, v, c, to: st.players[pid]?.dist ?? 0 })
  if (st.log.length > HEAT_LOG_MAX) st.log = st.log.slice(-HEAT_LOG_MAX)
}

export const HEAT_FX_MAX = 14
function emit(st: HeatState, pid: string, k: HeatFx['k'], v: number[], cards: HeatCard[] = []) {
  const n = (st.fx[st.fx.length - 1]?.n ?? 0) + 1
  st.fx = [...st.fx, { n, pid, k, cards, v }].slice(-HEAT_FX_MAX)
}

const payHeat = (p: HeatPlayer, n: number) => { p.engine -= n; for (let i = 0; i < n; i++) p.discard.push('H') }

/** A "+" symbol: flip until a speedometer card. It lands in the play area (not the discard pile, so a reshuffle later
 *  this turn leaves it out); what was turned over on the way is discarded. */
function flip(st: HeatState, p: HeatPlayer, rand: Rng, boost = false): number {
  const r = flipForSpeed({ deck: p.deck, hand: p.hand, discard: p.discard }, rand)
  p.deck = r.state.deck
  p.discard = r.state.discard
  const sp = r.card ? speedOf(r.card) : 0
  emit(st, p.id, 'flip', [r.card ? 1 : 0, sp, boost ? 1 : 0], r.card ? [...r.skipped, r.card] : r.skipped)
  if (r.card) note(st, p.id, 'flip', sp, r.skipped.length)
  if (!r.card) return 0
  p.discard = p.discard.slice(0, -1)
  p.played.push(r.card)
  return speedOf(r.card)
}

function moveTo(st: HeatState, p: HeatPlayer, target: number, slip = false) {
  const spot = landing(trackOf(st), carsOf(st), p.id, p.dist, target)
  if (spot.dist !== p.dist || spot.lane !== p.lane) emit(st, p.id, 'move', [p.dist, spot.dist, p.lane, spot.lane, slip ? 1 : 0])
  p.dist = spot.dist
  p.lane = spot.lane
}

/** Step 9 for the car in `p`: the play area to the discard pile, then back up to seven cards. */
function replenish(p: HeatPlayer, rand: Rng) {
  // a one-time card leaves the game once played
  p.discard.push(...p.played.filter((c) => !cardDef(c)?.once))
  p.played = []
  Object.assign(p, drawToSeven({ deck: p.deck, hand: p.hand, discard: p.discard }, rand))
}

/** The end of a round: finishers leave the track in order and take their places; the rest line up for the next round. */
function endRound(st: HeatState) {
  const end = finishDist(trackOf(st))
  for (const c of raceOrder(carsOf(st).filter((x) => x.dist >= end))) {
    st.podium.push(c.id)
    st.players[c.id].rank = st.podium.length
    note(st, c.id, 'finish', st.podium.length)
  }
  delete st.turn
  st.turnIdx = 0
  for (const c of racing(st)) delete c.plan // a plan written late, after the reveal, must not carry into the next round
  const left = raceOrder(carsOf(st)).map((c) => c.id)
  st.order = left
  st.adrenaline = adrenalineFor(left, st.starters)
  if (left.length === 0) { st.phase = 'ended'; return }
  st.phase = 'plan'
  st.round += 1
}

/** One card off the top of the deck into the discard pile for Scrap (the discard pile is turned over when the deck is empty). */
function scrapOne(p: HeatPlayer, rand: Rng): boolean {
  if (p.deck.length === 0) {
    if (p.discard.length === 0) return false
    p.deck = shuffle(p.discard, rand)
    p.discard = []
  }
  p.discard.push(p.deck.shift() as HeatCard)
  return true
}

/** What the played upgrades add to the turn once their mandatory symbols are done (Direct Play uses this too). */
interface Fx { speed: number; plus: number; pick: number[] }

/** Reveal the cards in `cards` (already in the play area, in played order) as step 3 asks: Heat is paid first (an upgrade
 *  that can't be paid is discarded and replaced by a "+" flip), then every "+" flips, then Scrap and the limit change are
 *  taken; cards with a choice of Speed are left for the driver (`pick`, positions in the play area). */
function revealCards(st: HeatState, p: HeatPlayer, turn: HeatTurn, from: number, rand: Rng): Fx {
  const kept: HeatCard[] = []
  let swaps = 0
  for (const c of p.played.slice(from)) {
    const heat = cardDef(c)?.heat ?? 0
    if (heat && p.engine < heat) { p.discard.push(c); swaps++; note(st, p.id, 'pay', 0); continue }
    if (heat) { payHeat(p, heat); note(st, p.id, 'pay', heat) }
    kept.push(c)
  }
  p.played = [...p.played.slice(0, from), ...kept]
  const fx: Fx = { speed: 0, plus: 0, pick: [] }
  kept.forEach((c, i) => {
    for (let n = plusOf(c); n > 0; n--) { fx.speed += flip(st, p, rand); fx.plus++ }
    if (speedChoices(c).length > 1) fx.pick.push(from + i)
    else fx.speed += speedOf(c)
  })
  for (; swaps > 0; swaps--) { fx.speed += flip(st, p, rand); fx.plus++ }
  for (const c of kept) {
    const d = cardDef(c)
    if (!d) continue
    let scrapped = 0
    for (let i = 0; i < d.scrap; i++) if (scrapOne(p, rand)) scrapped++
    if (d.scrap) note(st, p.id, 'scrap', scrapped)
    turn.limitAdj += d.limit
    turn.coolLeft += d.cool
    if (d.slip) turn.slipAdds.push(d.slip)
    turn.destress += d.destress
    turn.salvage += d.salvage
    if (d.accel) turn.accelLeft += 1
  }
  return fx
}

/** The move of step 3, once the Speed is known. */
function finishReveal(st: HeatState, p: HeatPlayer, turn: HeatTurn) {
  turn.step = 'react'
  moveTo(st, p, turn.from + turn.speed)
  note(st, p.id, 'move', turn.speed)
  // Weather and road: the sector the car ends in changes its cooldown
  const fx = sectorFx(st, p.dist)
  turn.coolLeft = fx.noCool ? 0 : turn.coolLeft + fx.coolBonus
}

/** Tournament: pay for the car's two-step shift as its cards are revealed. With no Heat to pay, shifting up loses a random played
 *  card to the discard pile, and shifting down adds a "+" flip. Returns the extra "+" flips. */
function tourneyShift(st: HeatState, p: HeatPlayer, rand: Rng): number {
  const from = p.shiftFrom
  delete p.shiftFrom
  if (!from || Math.abs(p.gear - from) !== 2) return 0
  if (p.engine >= 1) { payHeat(p, 1); note(st, p.id, 'shift', p.gear); return 0 }
  if (p.gear > from) {
    const [gone] = p.played.splice(Math.floor(rand() * p.played.length), 1)
    p.discard.push(gone)
    note(st, p.id, 'pay', 0)
    return 0
  }
  note(st, p.id, 'shift', p.gear)
  return 1
}

/** Step 3 for the car at `turnIdx` (and any car after it that can't move): reveal, flip for Stress, move. */
function openTurn(st: HeatState, rand: Rng) {
  delete st.turn
  for (; st.turnIdx < st.order.length; st.turnIdx++) {
    const p = st.players[st.order[st.turnIdx]]
    if (p.played.length === 0 || p.played.includes('H')) {
      // a cluttered hand: no move, down to 1st gear, straight to step 9
      delete p.shiftFrom
      p.gear = 1
      note(st, p.id, 'stuck')
      replenish(p, rand)
      continue
    }
    const adrenaline = st.adrenaline.includes(p.id)
    const turn: HeatTurn = {
      pid: p.id, from: p.dist, speed: 0, step: 'react', adrenaline, adrUsed: false, coolLeft: HEAT_COOLDOWN[p.gear] + (adrenaline ? 1 : 0), boosted: false, slipped: false, paid: 0, spun: -1,
      pick: [], plus: 0, accel: 0, accelLeft: 0, limitAdj: 0, slipAdds: [], destress: 0, salvage: 0,
    }
    st.turn = turn
    const extra = tourneyShift(st, p, rand)
    const fx = revealCards(st, p, turn, 0, rand)
    for (let i = 0; i < extra; i++) { fx.speed += flip(st, p, rand); fx.plus++ }
    turn.speed = fx.speed
    turn.plus = fx.plus
    turn.pick = fx.pick
    if (fx.pick.length) turn.step = 'pick'
    else finishReveal(st, p, turn)
    return
  }
  endRound(st)
}

/** Step 7: pay for the corners crossed, or spin out; then the turn waits for the discard. */
function settleCorners(st: HeatState, p: HeatPlayer, turn: HeatTurn) {
  const t = trackOf(st)
  const r = checkCorners(t, turn.from, p.dist, turn.speed, p.engine, turn.limitAdj)
  let engLeft = p.engine
  for (const h of r.hits) { engLeft -= h.paid; note(st, p.id, 'corner', h.paid, h.index); emit(st, p.id, 'corner', [h.index, turn.speed, t.corners[h.index].limit + turn.limitAdj, h.paid, engLeft]) }
  payHeat(p, r.paid)
  turn.paid = r.paid
  if (r.spun) {
    const spot = spinLanding(t, carsOf(st), p.id, r.spun.pos)
    const limit = r.spun.limit + turn.limitAdj
    const hadHeat = r.paid - r.hits.reduce((a, h) => a + h.paid, 0)
    emit(st, p.id, 'spin', [r.spun.index, turn.speed, limit, turn.speed - limit + (r.spun.overheat ? 1 : 0), hadHeat, spot.dist, spot.lane, p.gear <= 2 ? 1 : 2, r.spun.pos, p.dist])
    p.dist = spot.dist
    p.lane = spot.lane
    const stress = p.gear <= 2 ? 1 : 2
    for (let i = 0; i < stress; i++) p.hand.push('X')
    p.gear = 1
    turn.spun = r.spun.index
    note(st, p.id, 'spin', stress, r.spun.index)
  }
  turn.step = 'discard'
}

/** The clone to work on when it is `pid`'s turn at this step, or null. */
function myTurn(st: HeatState, pid: string, step: HeatTurn['step']): { next: HeatState; p: HeatPlayer; turn: HeatTurn } | null {
  if (st.phase !== 'resolve' || !st.turn || st.turn.pid !== pid || st.turn.step !== step || !st.players[pid]) return null
  const next = clone(st)
  return { next, p: next.players[pid], turn: next.turn! }
}

/** Host: everyone has cards down. Gears shift (two steps cost a Heat), the cards are revealed and the leader moves. */
export function beginResolve(st: HeatState, rand: Rng = Math.random): HeatState | null {
  if (!allPlanned(st)) return null
  const next = clone(st)
  const tourney = next.settings.modules.tournament
  // a plan that no longer fits the hand (a stale write) counts as not planned: drop it, and the driver plans again
  let dropped = false
  for (const p of racing(next)) {
    const plan = p.plan as HeatPlan
    if (shiftCost(p, plan.gear, tourney) === null || !without(p.hand, plan.cards)) { delete p.plan; dropped = true }
  }
  if (dropped) return next
  for (const p of racing(next)) {
    const plan = p.plan as HeatPlan
    const cost = shiftCost(p, plan.gear, tourney)
    const hand = without(p.hand, plan.cards)
    if (cost === null || !hand) return null
    if (tourney) { if (cost) p.shiftFrom = p.gear } // paid in the car's own reveal step
    else if (cost) { payHeat(p, cost); note(next, p.id, 'shift', plan.gear) }
    p.gear = plan.gear
    p.hand = hand
    p.played = [...plan.cards]
    delete p.plan
  }
  next.phase = 'resolve'
  next.order = raceOrder(carsOf(next)).map((c) => c.id)
  next.adrenaline = adrenalineFor(next.order, next.starters)
  next.turnIdx = 0
  openTurn(next, rand)
  return next
}

/** Step 3: set the Speed of each card that has a choice (`values` in the order of `turn.pick`), then the car moves. */
export function pickValues(st: HeatState, pid: string, values: number[]): HeatState | null {
  const m = myTurn(st, pid, 'pick')
  if (!m || values.length !== m.turn.pick.length || values.some((v, i) => !speedChoices(m.p.played[m.turn.pick[i]]).includes(v))) return null
  m.turn.speed += values.reduce((a, v) => a + v, 0)
  note(m.next, pid, 'pick', m.turn.speed)
  m.turn.pick = []
  finishReveal(m.next, m.p, m.turn)
  return m.next
}

/** React: adrenaline's extra space, which adds 1 to Speed. */
export function takeAdrenaline(st: HeatState, pid: string): HeatState | null {
  const m = myTurn(st, pid, 'react')
  if (!m || !m.turn.adrenaline || m.turn.adrUsed) return null
  m.turn.adrUsed = true
  m.turn.speed += 1
  moveTo(m.next, m.p, m.p.dist + 1)
  note(m.next, pid, 'adr', 1)
  return m.next
}

/** React: move `n` Heat cards from the hand back to the engine. */
export function cooldown(st: HeatState, pid: string, n: number): HeatState | null {
  const m = myTurn(st, pid, 'react')
  if (!m || !Number.isInteger(n) || n < 1 || n > m.turn.coolLeft || n > m.p.hand.filter((c) => c === 'H').length) return null
  m.p.hand = without(m.p.hand, Array<HeatCard>(n).fill('H')) as HeatCard[]
  m.p.engine += n
  m.turn.coolLeft -= n
  note(m.next, pid, 'cool', n)
  return m.next
}

/** React: pay a Heat to flip for 1-4 more Speed, once a turn. */
export function boost(st: HeatState, pid: string, rand: Rng = Math.random): HeatState | null {
  const m = myTurn(st, pid, 'react')
  if (!m) return null
  const free = sectorFx(m.next, m.p.dist).freeBoost
  if (m.turn.boosted || (!free && m.p.engine < 1)) return null
  if (!free) payHeat(m.p, 1)
  m.turn.boosted = true
  const v = flip(m.next, m.p, rand, true) + m.turn.accel // each armed Accelerate adds 1 to a later "+"
  m.turn.plus += 1
  m.turn.speed += v
  moveTo(m.next, m.p, m.p.dist + v)
  note(m.next, pid, 'boost', v)
  return m.next
}

/** React: Reduce Stress: discard up to `n` Stress cards from the hand (the upgrades played this turn allow that many in all). */
export function reduceStress(st: HeatState, pid: string, n: number): HeatState | null {
  const m = myTurn(st, pid, 'react')
  if (!m || !Number.isInteger(n) || n < 1 || n > m.turn.destress || n > m.p.hand.filter((c) => c === 'X').length) return null
  m.p.hand = without(m.p.hand, Array<HeatCard>(n).fill('X')) as HeatCard[]
  m.p.discard.push(...Array<HeatCard>(n).fill('X'))
  m.turn.destress -= n
  note(m.next, pid, 'destress', n)
  return m.next
}

/** React: Salvage: look through the discard pile and shuffle up to the allowed number of those cards into the draw deck. */
export function salvage(st: HeatState, pid: string, chosen: HeatCard[], rand: Rng = Math.random): HeatState | null {
  const m = myTurn(st, pid, 'react')
  if (!m || chosen.length < 1 || chosen.length > m.turn.salvage) return null
  const rest = without(m.p.discard, chosen)
  if (!rest) return null
  m.p.discard = rest
  m.p.deck = shuffle([...m.p.deck, ...chosen], rand)
  m.turn.salvage -= chosen.length
  note(m.next, pid, 'salvage', chosen.length)
  return m.next
}

/** React: Direct Play: put an upgrade with that symbol from the hand into the play area and resolve it as if it had been
 *  revealed (its Heat must be payable). Its Speed moves the car on. */
export function directPlay(st: HeatState, pid: string, card: HeatCard, rand: Rng = Math.random): HeatState | null {
  const m = myTurn(st, pid, 'react')
  const d = cardDef(card)
  if (!m || !d?.direct || d.heat > m.p.engine || speedChoices(card).length !== 1) return null
  const hand = without(m.p.hand, [card])
  if (!hand) return null
  m.p.hand = hand
  m.p.played.push(card)
  const fx = revealCards(m.next, m.p, m.turn, m.p.played.length - 1, rand)
  m.turn.plus += fx.plus
  m.turn.speed += fx.speed
  moveTo(m.next, m.p, m.p.dist + fx.speed)
  note(m.next, pid, 'direct', fx.speed)
  return m.next
}

/** React: Accelerate (one use per card): +1 Speed for every "+" symbol resolved so far, and the card stays armed so each later
 *  "+" adds one more. It counts for the corner check. */
export function accelerate(st: HeatState, pid: string): HeatState | null {
  const m = myTurn(st, pid, 'react')
  if (!m || m.turn.accelLeft < 1) return null
  const add = m.turn.plus
  m.turn.accelLeft -= 1
  m.turn.accel += 1
  m.turn.speed += add
  moveTo(m.next, m.p, m.p.dist + add)
  note(m.next, pid, 'accel', add)
  return m.next
}

/** Every total a car's played slipstream-boost cards can add (each card all or none), 0 first. */
export function slipSums(adds: number[]): number[] {
  let sums = new Set([0])
  for (const a of adds) sums = new Set([...sums, ...[...sums].map((s) => s + a)])
  return [...sums].sort((a, b) => a - b)
}

/** Done reacting: on to the slipstream offer if there is one, else straight to the corners. */
export function endReact(st: HeatState, pid: string): HeatState | null {
  const m = myTurn(st, pid, 'react')
  if (!m) return null
  if (canSlipstream(trackOf(m.next), carsOf(m.next), pid) && !sectorFx(m.next, m.p.dist).noSlip) m.turn.step = 'slipstream'
  else settleCorners(m.next, m.p, m.turn)
  return m.next
}

/** Slipstream: two spaces forward (no Speed added), or decline. `add`: the slipstream boost of played upgrades (each card all
 *  or none, so any subset's total); the move may not reach the finish line. Then the corners. */
export function slipstream(st: HeatState, pid: string, yes: boolean, add = 0): HeatState | null {
  const m = myTurn(st, pid, 'slipstream')
  if (!m) return null
  if (yes) {
    const len = 2 + sectorFx(m.next, m.p.dist).slipAdd
    if (!slipSums(m.turn.slipAdds).includes(add) || m.p.dist + len + add >= finishDist(trackOf(m.next))) return null
    m.turn.slipped = true
    const was = m.p.dist
    moveTo(m.next, m.p, was + len + add, true)
    note(m.next, pid, 'slip', m.p.dist - was)
  }
  settleCorners(m.next, m.p, m.turn)
  return m.next
}

/** Steps 8 and 9: discard any cards but Stress and Heat, clear the play area, draw to seven. Then the next car goes,
 *  or the round ends (finishers are placed; the race ends when every car is home). */
export function discardAndDraw(st: HeatState, pid: string, dropped: HeatCard[], rand: Rng = Math.random, refresh: HeatCard[] = []): HeatState | null {
  const m = myTurn(st, pid, 'discard')
  if (!m || dropped.some((c) => c === 'H' || c === 'X')) return null
  const hand = without(m.p.hand, dropped)
  const kept = without(m.p.played, refresh)
  if (!hand || !kept || refresh.some((c) => !cardDef(c)?.refresh)) return null
  m.p.hand = hand
  m.p.discard.push(...dropped)
  // Refresh: the card goes back on top of the deck instead of the discard pile (so it is drawn again at once)
  m.p.played = kept
  m.p.deck.unshift(...refresh)
  if (refresh.length) note(m.next, pid, 'refresh', refresh.length)
  replenish(m.p, rand)
  m.next.turnIdx += 1
  openTurn(m.next, rand)
  return m.next
}

/** Back to the lobby with the same seats, bots and track. */
export function playAgain(st: HeatState): HeatState | null {
  if (st.phase !== 'ended') return null
  const players: Record<string, HeatPlayer> = {}
  for (const id of st.seatOrder) {
    const p = st.players[id]
    players[id] = { ...buildHeatPlayer(id, p.name, p.isHost, p.seatIndex), connected: p.connected, ...(p.bot ? { bot: p.bot } : {}) }
  }
  return {
    gameType: 'heat', roomCode: st.roomCode, phase: 'lobby', hostId: st.hostId, createdAt: st.createdAt, players, seatOrder: [...st.seatOrder],
    settings: { ...st.settings, modules: { ...st.settings.modules } }, round: 0, starters: 0, order: [], turnIdx: 0, adrenaline: [], podium: [], log: [], fx: [],
  }
}

// ── One move, as data (the bots return these; the screens can use them too) ──────────────────────────────────────

export type HeatMove =
  | { t: 'plan'; pid: string; gear: HeatGear; cards: HeatCard[] }
  | { t: 'begin' }
  | { t: 'pick'; pid: string; values: number[] }
  | { t: 'adr'; pid: string }
  | { t: 'cool'; pid: string; n: number }
  | { t: 'boost'; pid: string }
  | { t: 'endReact'; pid: string }
  | { t: 'slip'; pid: string; yes: boolean; add?: number }
  | { t: 'discard'; pid: string; cards: HeatCard[]; refresh?: HeatCard[] }
  | { t: 'direct'; pid: string; card: HeatCard }
  | { t: 'accel'; pid: string }
  | { t: 'destress'; pid: string; n: number }
  | { t: 'salvage'; pid: string; cards: HeatCard[] }
  | { t: 'draftPick'; pid: string; card: HeatCard }

export function applyHeatMove(st: HeatState, m: HeatMove, rand: Rng = Math.random): HeatState | null {
  switch (m.t) {
    case 'plan': return submitPlan(st, m.pid, m.gear, m.cards)
    case 'begin': return beginResolve(st, rand)
    case 'pick': return pickValues(st, m.pid, m.values)
    case 'adr': return takeAdrenaline(st, m.pid)
    case 'cool': return cooldown(st, m.pid, m.n)
    case 'boost': return boost(st, m.pid, rand)
    case 'endReact': return endReact(st, m.pid)
    case 'slip': return slipstream(st, m.pid, m.yes, m.add ?? 0)
    case 'discard': return discardAndDraw(st, m.pid, m.cards, rand, m.refresh ?? [])
    case 'direct': return directPlay(st, m.pid, m.card, rand)
    case 'accel': return accelerate(st, m.pid)
    case 'destress': return reduceStress(st, m.pid, m.n)
    case 'salvage': return salvage(st, m.pid, m.cards, rand)
    case 'draftPick': return draftPick(st, m.pid, m.card, rand)
  }
}

// ── Writing ──────────────────────────────────────────────────────────────────────────────────────────────────────

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const PLAYER_FIELDS: Array<keyof HeatPlayer> = ['name', 'isHost', 'seatIndex', 'bot', 'deck', 'hand', 'discard', 'engine', 'gear', 'dist', 'lane', 'upgrades', 'played', 'plan', 'shiftFrom', 'rank']

/** What to send to Firebase for a move: only changed fields, `connected` left to presence, gone keys as null. */
export function heatPatch(prev: HeatState, next: HeatState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof HeatState>
  for (const k of keys) {
    if (k === 'players') continue
    if (!same(prev[k], next[k])) patch[k] = next[k] === undefined ? null : clone(next[k])
  }
  for (const id of new Set([...Object.keys(prev.players), ...Object.keys(next.players)])) {
    const a = prev.players[id], b = next.players[id]
    if (!b) { patch[`players/${id}`] = null; continue }
    if (!a) { patch[`players/${id}`] = clone(b); continue }
    for (const f of PLAYER_FIELDS) if (!same(a[f], b[f])) patch[`players/${id}/${f}`] = b[f] === undefined ? null : clone(b[f])
  }
  return patch
}
