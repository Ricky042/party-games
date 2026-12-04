// Crucible's rules (docs/games/crucible.md): the lobby, the simultaneous draft of each Age, the Brew's turns, and the host's
// step that resolves draft rounds and plays bot and away seats. Every function takes a state and returns a new one, or
// null when the move isn't allowed. The screens write only what changed (crPatch).
import { CR_DRAFT, CR_PUBLIC, CR_START_DECK, crCard, crHas, ESSES, pipCount } from '../../data/crucible'
import type { CrApparatus, CrCommission, Ess } from '../../data/crucible'
import type { CrBotLevel, CrPlayer, CrSettings, CrState, EssMap } from '../../types/crucible'
import { botDraftPick, botNextMove } from './crBot'
import {
  CR_BANK, CR_SLOTS, canDeliver, drawHand, eased, emptyEss, essTotal, fireAfter, keepCap, newCtx, newTurn, nextRand,
  payFrom, reserveCap, runOps, seated, shortfall, shuffleSt, subEss, vpOf,
} from './ops'
import type { CrChoice } from './ops'

export const CR_MIN_PLAYERS = 2
export const CR_MAX_PLAYERS = 5
export const CR_AGES = 3
export const CR_PACK = 7
/** Each Age's pack: how many Recipes, Apparatus and private orders a seat's pack holds. */
export const CR_SLOTS_BY_AGE: Record<1 | 2 | 3, [number, number, number]> = { 1: [4, 2, 1], 2: [3, 2, 2], 3: [3, 1, 3] }
export const CR_BONUS_MAX = 2
export const CR_BOT_NAMES = ['Mortar', 'Pestle', 'Vesper', 'Cinnabar', 'Quill', 'Saltwick', 'Ambergris', 'Nightjar']
const LEVELS: CrBotLevel[] = ['easy', 'medium']

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const log = (st: CrState, t: string, by?: string) => { st.log = [...st.log, { t, ...(by ? { by } : {}) }].slice(-60) }

// ── Building and reading the room ──

export function buildCrPlayer(id: string, name: string, isHost: boolean, seatIndex: number): CrPlayer {
  return {
    id, name, isHost, connected: true, seatIndex, deck: [], hand: [], discard: [], reserve: [], apparatus: [],
    pool: emptyEss(), sour: 0, delivered: [], deliveredLast: false, pick: [], toss: [], takeTwo: false,
  }
}

export function buildInitialCrState(roomCode: string, hostId: string, hostName: string, seed = Math.floor(Math.random() * 2 ** 31)): CrState {
  return {
    gameType: 'crucible', roomCode, phase: 'lobby', hostId, createdAt: Date.now(),
    players: { [hostId]: buildCrPlayer(hostId, hostName, true, 0) }, seatOrder: [hostId],
    settings: { turnsPerAge: 4, pickClock: 0 }, seed, age: 0,
    pools: { draft1: [], draft2: [], draft3: [], pub1: [], pub2: [], pub3: [] },
    packs: {}, draftRound: 0, pickEndsAt: 0, board: [], firstSeat: 0, turn: null, log: [], ranking: [],
  }
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const ids = (v: unknown) => arr<unknown>(v).filter((x): x is string => typeof x === 'string' && crHas(x))
const strs = (v: unknown) => arr<unknown>(v).filter((x): x is string => typeof x === 'string')
const essOf = (v: unknown): EssMap => { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; const m = emptyEss(); for (const e of ESSES) m[e] = Math.max(0, num(o[e])); return m }

/** The room as Firebase returns it (empty lists and objects dropped) -> the state the screens read. */
export function normalizeCr(raw: unknown): CrState {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const players: Record<string, CrPlayer> = {}
  for (const [id, v] of Object.entries((g.players && typeof g.players === 'object' ? g.players : {}) as Record<string, Record<string, unknown>>)) {
    if (!v || typeof v !== 'object') continue
    const bot = LEVELS.includes(v.bot as CrBotLevel) ? v.bot as CrBotLevel : undefined
    players[id] = {
      id, name: typeof v.name === 'string' ? v.name : 'Player', isHost: v.isHost === true, connected: v.connected !== false,
      seatIndex: num(v.seatIndex), ...(bot ? { bot } : {}),
      deck: ids(v.deck), hand: ids(v.hand), discard: ids(v.discard), reserve: ids(v.reserve), apparatus: ids(v.apparatus),
      pool: essOf(v.pool), sour: num(v.sour), deliveredLast: v.deliveredLast === true,
      delivered: arr<Record<string, unknown>>(v.delivered).filter(d => d && typeof d.id === 'string')
        .map(d => ({ id: d.id as string, vp: num(d.vp), size: num(d.size), age: num(d.age) })),
      pick: ids(v.pick), toss: ids(v.toss), takeTwo: v.takeTwo === true,
    }
  }
  const s = (g.settings && typeof g.settings === 'object' ? g.settings : {}) as Record<string, unknown>
  const settings: CrSettings = { turnsPerAge: s.turnsPerAge === 3 ? 3 : 4, pickClock: s.pickClock === 30 || s.pickClock === 60 ? s.pickClock : 0 }
  const pl = (g.pools && typeof g.pools === 'object' ? g.pools : {}) as Record<string, unknown>
  const packsRaw = (g.packs && typeof g.packs === 'object' ? g.packs : {}) as Record<string, unknown>
  const packs: Record<string, string[]> = {}
  const seatOrder = strs(g.seatOrder).filter(id => players[id])
  if (g.phase === 'draft') for (const id of seatOrder) packs[id] = ids(packsRaw[id])
  const t = g.turn && typeof g.turn === 'object' ? g.turn as Record<string, unknown> : null
  const takenRaw = (t?.taken && typeof t.taken === 'object' ? t.taken : {}) as Record<string, unknown>
  const taken: Record<string, number> = {}
  for (const id of seatOrder) taken[id] = num(takenRaw[id])
  const phase = (['lobby', 'draft', 'brew', 'over'] as const).find(x => x === g.phase) ?? 'lobby'
  return {
    gameType: 'crucible', roomCode: typeof g.roomCode === 'string' ? g.roomCode : '', phase,
    hostId: typeof g.hostId === 'string' ? g.hostId : '', createdAt: num(g.createdAt), players, seatOrder, settings,
    seed: num(g.seed, 1), age: num(g.age),
    pools: { draft1: ids(pl.draft1), draft2: ids(pl.draft2), draft3: ids(pl.draft3), pub1: ids(pl.pub1), pub2: ids(pl.pub2), pub3: ids(pl.pub3) },
    packs, draftRound: num(g.draftRound), pickEndsAt: num(g.pickEndsAt),
    board: arr<Record<string, unknown>>(g.board).filter(b => b && typeof b.id === 'string' && crHas(b.id as string)).map(b => ({ id: b.id as string, bonus: num(b.bonus) })),
    firstSeat: num(g.firstSeat),
    turn: t && typeof t.pid === 'string' && players[t.pid] ? {
      pid: t.pid, taken, played: ids(t.played), made: essOf(t.made), keep: num(t.keep), ease: num(t.ease), delivered: t.delivered === true,
      spoiled: strs(t.spoiled), tapped: ids(t.tapped), fired: ids(t.fired), sourLeft: num(t.sourLeft), crucibleStart: num(t.crucibleStart),
    } : null,
    log: arr<Record<string, unknown>>(g.log).filter(e => e && typeof e.t === 'string').map(e => ({ t: e.t as string, ...(typeof e.by === 'string' ? { by: e.by } : {}) })),
    ranking: strs(g.ranking),
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const PLAYER_FIELDS: Array<keyof CrPlayer> = ['name', 'isHost', 'seatIndex', 'bot', 'deck', 'hand', 'discard', 'reserve', 'apparatus', 'pool', 'sour',
  'delivered', 'deliveredLast', 'pick', 'toss', 'takeTwo']

/** What to send to Firebase for a move: only changed fields, `connected` left to presence, gone keys as null. */
export function crPatch(prev: CrState, next: CrState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof CrState>
  for (const k of keys) {
    if (k === 'players') continue
    if (!same(prev[k], next[k])) patch[k] = next[k] === undefined ? null : clone(next[k])
  }
  for (const id of new Set([...Object.keys(prev.players), ...Object.keys(next.players)])) {
    const a = prev.players[id], b = next.players[id]
    if (!b) { patch[`players/${id}`] = null; continue }
    if (!a) { const { connected: _c, ...rest } = b; void _c; patch[`players/${id}`] = clone(rest); continue }
    for (const f of PLAYER_FIELDS) if (!same(a[f], b[f])) patch[`players/${id}/${f}`] = b[f] === undefined ? null : clone(b[f])
  }
  return patch
}

// ── Lobby ──

export function addBot(st: CrState, level: CrBotLevel = 'medium'): CrState | null {
  if (st.phase !== 'lobby' || st.seatOrder.length >= CR_MAX_PLAYERS || !LEVELS.includes(level)) return null
  const next = clone(st)
  let n = 1
  while (next.players[`bot${n}`]) n++
  const used = new Set(Object.values(next.players).map(p => p.name))
  const name = CR_BOT_NAMES.find(x => !used.has(x)) ?? `Bot ${n}`
  next.players[`bot${n}`] = { ...buildCrPlayer(`bot${n}`, name, false, next.seatOrder.length), bot: level }
  next.seatOrder.push(`bot${n}`)
  return next
}
export function setBotLevel(st: CrState, id: string, level: CrBotLevel): CrState | null {
  if (st.phase !== 'lobby' || !st.players[id]?.bot || !LEVELS.includes(level)) return null
  const next = clone(st); next.players[id].bot = level; return next
}
export function removeBot(st: CrState, id: string): CrState | null {
  if (st.phase !== 'lobby' || !st.players[id]?.bot) return null
  const next = clone(st)
  delete next.players[id]
  next.seatOrder = next.seatOrder.filter(x => x !== id)
  next.seatOrder.forEach((x, i) => { next.players[x].seatIndex = i })
  return next
}
export function setSettings(st: CrState, s: Partial<CrSettings>): CrState | null {
  if (st.phase !== 'lobby') return null
  const next = clone(st)
  if (s.turnsPerAge === 3 || s.turnsPerAge === 4) next.settings.turnsPerAge = s.turnsPerAge
  if (s.pickClock === 0 || s.pickClock === 30 || s.pickClock === 60) next.settings.pickClock = s.pickClock
  return next
}

/** Host: deal everyone their starting deck and open Age I's draft. */
export function startCr(st: CrState, now = Date.now()): CrState | null {
  if (st.phase !== 'lobby' || st.seatOrder.length < CR_MIN_PLAYERS || st.seatOrder.length > CR_MAX_PLAYERS) return null
  const next = clone(st)
  const start = CR_START_DECK.flatMap(([id, n]) => Array.from({ length: n }, (_, i) => `${id}.${i + 1}`))
  for (const p of seated(next)) {
    Object.assign(p, buildCrPlayer(p.id, p.name, p.isHost, p.seatIndex), p.bot ? { bot: p.bot } : {})
    p.deck = shuffleSt(next, start)
    drawHand(next, p)
  }
  next.pools = {
    draft1: shuffleSt(next, CR_DRAFT[1].map(c => c.id)), draft2: shuffleSt(next, CR_DRAFT[2].map(c => c.id)), draft3: shuffleSt(next, CR_DRAFT[3].map(c => c.id)),
    pub1: shuffleSt(next, CR_PUBLIC[1].map(c => c.id)), pub2: shuffleSt(next, CR_PUBLIC[2].map(c => c.id)), pub3: shuffleSt(next, CR_PUBLIC[3].map(c => c.id)),
  }
  next.board = []; next.log = []; next.ranking = []
  const [r, s] = nextRand(next.seed); next.seed = s
  next.firstSeat = Math.floor(r * next.seatOrder.length)
  startAge(next, 1, now)
  return next
}

type PoolKey = 'draft1' | 'draft2' | 'draft3'
const KINDS = ['recipe', 'apparatus', 'commission'] as const

function takeFromPool(st: CrState, key: PoolKey, kind: typeof KINDS[number] | null): string | null {
  const pool = st.pools[key]
  const i = kind ? pool.findIndex(id => crCard(id).kind === kind) : 0
  if (i < 0 || !pool.length) return kind ? takeFromPool(st, key, null) : null
  return pool.splice(i, 1)[0]
}

/** Open an Age: catch-up, older orders' bonus, new public orders, and the packs. */
function startAge(st: CrState, age: 1 | 2 | 3, now: number) {
  st.age = age; st.phase = 'draft'; st.draftRound = 0; st.turn = null
  const ps = seated(st)
  // The catch-up: fewest VP (in Age I, all on 0, the last seat in this Age's turn order).
  let behind: string[]
  if (age === 1) behind = [st.seatOrder[(st.firstSeat + st.seatOrder.length - 1) % st.seatOrder.length]]
  else { const low = Math.min(...ps.map(vpOf)); behind = ps.filter(p => vpOf(p) === low).map(p => p.id) }
  if (age > 1) for (const b of st.board) b.bonus = Math.min(CR_BONUS_MAX, b.bonus + 1)
  const pubKey = `pub${age}` as const
  for (let i = 0; i < ps.length + 1 && st.pools[pubKey].length; i++) st.board.push({ id: st.pools[pubKey].shift()!, bonus: 0 })
  const key = `draft${age}` as PoolKey
  const slots = CR_SLOTS_BY_AGE[age]
  st.packs = {}
  for (const p of ps) {
    const pack: string[] = []
    KINDS.forEach((k, i) => { for (let n = 0; n < slots[i]; n++) { const id = takeFromPool(st, key, k); if (id) pack.push(id) } })
    p.takeTwo = behind.includes(p.id)
    if (p.takeTwo) { const id = takeFromPool(st, key, null); if (id) pack.push(id) }
    st.packs[p.id] = pack
    p.pick = []; p.toss = []
  }
  st.pickEndsAt = st.settings.pickClock ? now + st.settings.pickClock * 1000 : 0
  log(st, `Age ${['I', 'II', 'III'][age - 1]}: the draft opens${behind.length < ps.length ? ` (${behind.map(id => st.players[id].name).join(', ')} take${behind.length > 1 ? '' : 's'} two first)` : ''}`)
}

// ── Draft ──

/** How many cards this seat takes in this round. */
export const picksDue = (st: CrState, pid: string) => Math.min(st.packs[pid]?.length ?? 0, st.players[pid]?.takeTwo && st.draftRound === 0 ? 2 : 1)
/** How many cards must be thrown away with a pick of `n` (the Reserve's limit). */
export const tossDue = (p: CrPlayer, n: number) => Math.max(0, p.reserve.length + n - reserveCap(p))

export function crPick(st: CrState, pid: string, pick: string[], toss: string[] = []): CrState | null {
  const p = st.players[pid]
  if (st.phase !== 'draft' || !p || p.pick.length) return null
  const pack = st.packs[pid] ?? []
  if (pick.length !== picksDue(st, pid) || new Set(pick).size !== pick.length || !pick.every(id => pack.includes(id))) return null
  if (toss.length !== tossDue(p, pick.length) || new Set(toss).size !== toss.length || !toss.every(id => p.reserve.includes(id) || pick.includes(id))) return null
  const next = clone(st)
  next.players[pid].pick = [...pick]; next.players[pid].toss = [...toss]
  return next
}

export const allPicked = (st: CrState) => seated(st).every(p => p.pick.length > 0 || picksDue(st, p.id) === 0)

/** Host: when everyone has picked, the picks go to the Reserves and the packs pass on. The last round opens the Brew. */
export function resolvePicks(st: CrState, now = Date.now()): CrState | null {
  if (st.phase !== 'draft' || !allPicked(st)) return null
  const next = clone(st)
  const ps = seated(next)
  for (const p of ps) {
    next.packs[p.id] = next.packs[p.id].filter(id => !p.pick.includes(id))
    p.reserve = [...p.reserve, ...p.pick].filter(id => !p.toss.includes(id))
    p.pick = []; p.toss = []
    if (next.draftRound === 0) p.takeTwo = false
  }
  // Pass: Age II to the right, the others to the left.
  const order = next.seatOrder, n = order.length, dir = next.age === 2 ? -1 : 1
  const passed: Record<string, string[]> = {}
  order.forEach((id, i) => { passed[order[(i + dir + n) % n]] = next.packs[id] })
  next.packs = passed
  next.draftRound++
  if (Object.values(next.packs).every(pk => pk.length === 0)) {
    next.packs = {}
    next.phase = 'brew'
    next.pickEndsAt = 0
    const taken: Record<string, number> = {}
    for (const id of order) taken[id] = 0
    beginTurn(next, order[next.firstSeat % n], taken)
    log(next, `The Brew begins`)
  } else next.pickEndsAt = next.settings.pickClock ? now + next.settings.pickClock * 1000 : 0
  return next
}

// ── Brew ──

function beginTurn(st: CrState, pid: string, taken: Record<string, number>) {
  const p = st.players[pid]
  st.turn = newTurn(pid, taken, essTotal(p.pool), p.sour)
  p.sour = 0
  const ctx = newCtx()
  for (const id of p.apparatus) { const a = crCard(id) as CrApparatus; if (a.start) runOps(st, pid, a.start, ctx) }
}

const myTurn = (st: CrState, pid: string) => st.phase === 'brew' && st.turn?.pid === pid && !!st.players[pid]

export function crPlay(st: CrState, pid: string, inst: string, ch: CrChoice = {}): CrState | null {
  if (!myTurn(st, pid) || !st.players[pid].hand.includes(inst)) return null
  const card = crCard(inst)
  if (card.kind !== 'recipe') return null
  const next = clone(st)
  const p = next.players[pid], t = next.turn!
  p.hand = p.hand.filter(x => x !== inst)
  t.played.push(inst)
  const ctx = newCtx(ch)
  runOps(next, pid, card.fx, ctx)
  for (const e of ctx.madeHere) t.made[e]++
  for (const l of ctx.log) log(next, l, pid)
  return next
}

export function crTap(st: CrState, pid: string, id: string, ch: CrChoice = {}): CrState | null {
  if (!myTurn(st, pid)) return null
  const p = st.players[pid]
  if (!p.apparatus.includes(id) || st.turn!.tapped.includes(id)) return null
  const a = crCard(id) as CrApparatus
  if (!a.tap) return null
  const take = payFrom(p.pool, a.tap.pay ?? {})
  if (!take) return null
  const next = clone(st)
  subEss(next.players[pid].pool, take)
  next.turn!.tapped.push(id)
  const ctx = newCtx(ch)
  runOps(next, pid, a.tap.fx, ctx)
  for (const l of ctx.log) log(next, l, pid)
  return next
}

/** The bank: three essence of any mix become one of your choice. */
export function crBank(st: CrState, pid: string, give: Partial<EssMap>, get: Ess): CrState | null {
  if (!myTurn(st, pid) || !ESSES.includes(get)) return null
  const p = st.players[pid]
  const g = emptyEss()
  for (const e of ESSES) g[e] = Math.max(0, Math.floor(give[e] ?? 0))
  if (essTotal(g) !== CR_BANK || ESSES.some(e => g[e] > p.pool[e])) return null
  const next = clone(st)
  subEss(next.players[pid].pool, g)
  next.players[pid].pool[get]++
  return next
}

export function crRecruit(st: CrState, pid: string, id: string, pay?: Partial<EssMap>): CrState | null {
  if (!myTurn(st, pid) || !st.players[pid].reserve.includes(id)) return null
  const c = crCard(id)
  if (c.kind !== 'recipe') return null
  const take = payFrom(st.players[pid].pool, c.cost, pay)
  if (!take) return null
  const next = clone(st)
  const p = next.players[pid]
  subEss(p.pool, take)
  p.reserve = p.reserve.filter(x => x !== id)
  p.discard.push(id)
  log(next, `recruited ${c.name}`, pid)
  const ctx = newCtx()
  fireAfter(next, pid, 'recruit', 0, ctx)
  return next
}

export function crBuild(st: CrState, pid: string, id: string, replace?: string, pay?: Partial<EssMap>): CrState | null {
  if (!myTurn(st, pid) || !st.players[pid].reserve.includes(id)) return null
  const c = crCard(id)
  if (c.kind !== 'apparatus') return null
  const p0 = st.players[pid]
  if (p0.apparatus.length >= CR_SLOTS && (!replace || !p0.apparatus.includes(replace))) return null
  const take = payFrom(p0.pool, c.cost, pay)
  if (!take) return null
  const next = clone(st)
  const p = next.players[pid]
  subEss(p.pool, take)
  p.reserve = p.reserve.filter(x => x !== id)
  if (p.apparatus.length >= CR_SLOTS && replace) p.apparatus = p.apparatus.filter(x => x !== replace)
  p.apparatus.push(id)
  log(next, `built ${c.name}${replace && p0.apparatus.length >= CR_SLOTS ? ` over ${crCard(replace).name}` : ''}`, pid)
  return next
}

/** The VP an order pays now: its printed VP and any bonus it has gathered on the board. */
export const orderVp = (st: CrState, id: string) => (crCard(id) as CrCommission).vp + (st.board.find(b => b.id === id)?.bonus ?? 0)

export function crDeliver(st: CrState, pid: string, id: string): CrState | null {
  if (!myTurn(st, pid) || st.turn!.delivered) return null
  const p0 = st.players[pid]
  const onBoard = st.board.some(b => b.id === id)
  if (!onBoard && !p0.reserve.includes(id)) return null
  const c = crCard(id)
  if (c.kind !== 'commission' || !canDeliver(st, p0, c)) return null
  const next = clone(st)
  const p = next.players[pid]
  subEss(p.pool, eased(c.need, next.turn!.ease))
  const vp = orderVp(st, id), size = pipCount(c.need)
  p.delivered.push({ id, vp, size, age: next.age })
  next.turn!.delivered = true
  if (onBoard) {
    next.board = next.board.filter(b => b.id !== id)
    const key = `pub${next.age}` as 'pub1' | 'pub2' | 'pub3'
    if (next.pools[key].length) next.board.push({ id: next.pools[key].shift()!, bonus: 0 })
  } else p.reserve = p.reserve.filter(x => x !== id)
  log(next, `delivered ${c.name}: ${vp} VP`, pid)
  const ctx = newCtx()
  fireAfter(next, pid, 'deliver', size, ctx)
  return next
}

/** What the Crucible keeps when the player leaves it to the game: what the next order lacks, then the most plentiful. */
export function autoKeep(st: CrState, pid: string): EssMap {
  const p = st.players[pid]
  const cap = keepCap(st, p)
  const keep = emptyEss()
  const left = { ...p.pool }
  const want = shortfall(st, p)
  const order = [...ESSES].sort((a, b) => want[b] - want[a] || left[b] - left[a])
  let room = cap
  for (const e of order) { const k = Math.min(left[e], room); keep[e] = k; room -= k; if (!room) break }
  return keep
}

export function crEndTurn(st: CrState, pid: string, keep?: Partial<EssMap>, now = Date.now()): CrState | null {
  if (!myTurn(st, pid)) return null
  const p0 = st.players[pid]
  const cap = keepCap(st, p0)
  let k: EssMap
  if (keep) {
    k = emptyEss()
    for (const e of ESSES) k[e] = Math.max(0, Math.floor(keep[e] ?? 0))
    if (essTotal(k) > cap || ESSES.some(e => k[e] > p0.pool[e])) return null
  } else k = autoKeep(st, pid)
  const next = clone(st)
  const p = next.players[pid], t = next.turn!
  const lost = essTotal(p.pool) - essTotal(k)
  p.pool = k
  p.discard.push(...p.hand, ...t.played)
  p.hand = []
  p.deliveredLast = t.delivered
  drawHand(next, p)
  if (lost > 0) log(next, `${lost} essence boiled away`, pid)
  const taken = { ...t.taken, [pid]: (t.taken[pid] ?? 0) + 1 }
  const order = next.seatOrder, n = order.length
  if (order.every(id => (taken[id] ?? 0) >= next.settings.turnsPerAge)) {
    if (next.age >= CR_AGES) finish(next)
    else { next.firstSeat = (next.firstSeat + 1) % n; startAge(next, (next.age + 1) as 2 | 3, now) }
    return next
  }
  const i = order.indexOf(pid)
  beginTurn(next, order[(i + 1) % n], taken)
  return next
}

/** The ranking: VP, then the biggest order delivered, then the essence left in the Crucible. */
export function rankKey(p: CrPlayer): [number, number, number] {
  return [vpOf(p), Math.max(0, ...p.delivered.map(d => d.size)), essTotal(p.pool)]
}
export function ranking(st: CrState): string[] {
  return [...st.seatOrder].sort((a, b) => {
    const x = rankKey(st.players[a]), y = rankKey(st.players[b])
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]
  })
}
/** Everyone tied with the first on every count: they share the win. */
export function winners(st: CrState): string[] {
  const r = ranking(st)
  if (!r.length) return []
  const top = JSON.stringify(rankKey(st.players[r[0]]))
  return r.filter(id => JSON.stringify(rankKey(st.players[id])) === top)
}
function finish(st: CrState) {
  st.phase = 'over'; st.turn = null
  st.ranking = ranking(st)
  log(st, `The last order is in: ${st.players[st.ranking[0]].name} wins`)
}

// ── Moves as data, and the host's step ──

export type CrMove =
  | { t: 'pick'; pid: string; pick: string[]; toss?: string[] }
  | { t: 'play'; pid: string; inst: string; ch?: CrChoice }
  | { t: 'tap'; pid: string; id: string; ch?: CrChoice }
  | { t: 'bank'; pid: string; give: Partial<EssMap>; get: Ess }
  | { t: 'recruit'; pid: string; id: string; pay?: Partial<EssMap> }
  | { t: 'build'; pid: string; id: string; replace?: string; pay?: Partial<EssMap> }
  | { t: 'deliver'; pid: string; id: string }
  | { t: 'end'; pid: string; keep?: Partial<EssMap> }

export function applyCrMove(st: CrState, m: CrMove, now = Date.now()): CrState | null {
  switch (m.t) {
    case 'pick': return crPick(st, m.pid, m.pick, m.toss ?? [])
    case 'play': return crPlay(st, m.pid, m.inst, m.ch ?? {})
    case 'tap': return crTap(st, m.pid, m.id, m.ch ?? {})
    case 'bank': return crBank(st, m.pid, m.give, m.get)
    case 'recruit': return crRecruit(st, m.pid, m.id, m.pay)
    case 'build': return crBuild(st, m.pid, m.id, m.replace, m.pay)
    case 'deliver': return crDeliver(st, m.pid, m.id)
    case 'end': return crEndTurn(st, m.pid, m.keep, now)
  }
}

/** Host, on a tick: pick for bots and away seats (and everyone, once the pick clock is out), resolve a finished draft
 *  round, or make one move for a bot or away seat whose turn it is. Null when there is nothing to do. */
export function crHostStep(st: CrState, away: ReadonlySet<string> = new Set(), now = Date.now()): CrState | null {
  if (st.phase === 'draft') {
    let next: CrState | null = null
    const clockOut = st.pickEndsAt > 0 && now >= st.pickEndsAt
    for (const p of seated(st)) {
      if (p.pick.length || picksDue(st, p.id) === 0) continue
      if (!p.bot && !away.has(p.id) && !clockOut) continue
      const cur: CrState = next ?? st
      const choice = botDraftPick(cur, p.id)
      next = crPick(cur, p.id, choice.pick, choice.toss) ?? next
    }
    if (next) return next
    return allPicked(st) ? resolvePicks(st, now) : null
  }
  if (st.phase === 'brew' && st.turn) {
    const p = st.players[st.turn.pid]
    if (!p.bot && !away.has(p.id)) return null
    const m = botNextMove(st, p.id)
    return applyCrMove(st, m, now) ?? crEndTurn(st, p.id, undefined, now)
  }
  return null
}
