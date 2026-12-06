// Last Light's rules: the room, the run, the rounds. Pure functions: state in, the next state (or null when a move isn't
// allowed) out. A player's move changes only `players[<them>]` (the rule that lets every phone play at once); the host's
// phone does everything shared: the reveal, the Line-Up, the Battery, the Reactions, the Respite's settling.
import { dcCard, PUNCH, VULNERABILITY } from '../../data/dcCards'
import { wlCommander } from '../../data/dcWolCards'
import type { WlColour } from '../../data/dcWolCards'
import { LL_CARDS, LL_COMMANDERS, LL_LENGTH, LL_SECTORS, llFoe, llFoeOrNull, llKit } from '../../data/llFoes'
import type { LlAsk, LlFight, LlFrame, LlPhase, LlPlayer, LlReact, LlReveal, LlState, LlTally } from '../../types/lastLight'
import { playsLeft, readBond, seated } from './bonds'
import { firstAppearance, foeColours, takeReaction } from './foes'
import * as ops from './ops'
import { baseId, cardOf, colourOf, draw, emptyTally, nextRand, shuffleWith, type LlEnv } from './ops'
import { syncWlPool } from '../dc/wolPatch'

export const LL_MIN_PLAYERS = 1
export const LL_MAX_PLAYERS = 4
export const LL_HAND = 5
export const LL_LINEUP = 5
/** Charge: 2 Power for 1 */
export const LL_CHARGE_COST = 2
export const LL_SHIELD = 1
export const LL_OVERCHARGE = 4
export const LL_EXTRA_THIN = 2
export const LL_REROLL = 1

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : v && typeof v === 'object' ? Object.values(v as object) as T[] : [])
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const strs = (v: unknown) => arr<unknown>(v).filter((x): x is string => typeof x === 'string')
const COLOURS: WlColour[] = ['yellow', 'black', 'red', 'white', 'blue', 'violet', 'orange', 'indigo', 'green']

// ── The room ──────────────────────────────────────────────────────────────────

export function buildLlPlayer(id: string, name: string, isHost: boolean, seatIndex: number): LlPlayer {
  return {
    id, name, isHost, connected: true, seatIndex,
    offer: [], commander: '', cmdCalled: false,
    deck: [], hand: [], discard: [], crypt: [], inPlay: [],
    power: 0, mem: {}, tally: emptyTally(), stack: [], buys: [], charged: 0, overcharge: false, done: false,
    rewards: [], reserve: [], picked: '', thins: 0, spend: 0, weapon: false, respiteDone: false,
    seed: 1 + seatIndex * 7919, made: 0,
  }
}

export function buildInitialLlState(roomCode: string, hostId: string, hostName: string): LlState {
  return {
    gameType: 'lastLight', roomCode, phase: 'lobby', hostId, seatOrder: [hostId], createdAt: Date.now(),
    seed: Math.floor(Math.random() * 2 ** 31),
    ascent: [], at: 0, lineUp: [], lineAge: [], mainDeck: [], battery: 0, escaped: [], beaten: [], dark: [], spoils: '', log: [],
    players: { [hostId]: buildLlPlayer(hostId, hostName, true, 0) },
  }
}

function normTally(v: unknown): LlTally {
  const t = (v && typeof v === 'object' ? v : {}) as Partial<LlTally>
  const colours: LlTally['colours'] = {}
  for (const c of COLOURS) { const n = num((t.colours as Record<string, unknown> | undefined)?.[c]); if (n) colours[c] = n }
  const seen: LlTally['seen'] = {}
  for (const c of COLOURS) { const n = num((t.seen as Record<string, unknown> | undefined)?.[c]); if (n) seen[c] = n }
  return {
    played: num(t.played), ids: strs(t.ids), colours, seen, power: num(t.power), madness: num(t.madness), undying: num(t.undying),
    devour: num(t.devour), resurrect: num(t.resurrect), attacks: num(t.attacks), destroyed: num(t.destroyed), mill: num(t.mill), raid: num(t.raid),
  }
}
function normAsk(v: unknown): LlAsk | undefined {
  if (!v || typeof v !== 'object') return undefined
  const a = v as Partial<LlAsk>
  const kinds = ['discard', 'destroy', 'devour', 'resurrect', 'take', 'play', 'surveil', 'topdeck']
  if (!a.kind || !kinds.includes(a.kind)) return undefined
  return { kind: a.kind, cards: strs(a.cards), min: num(a.min), max: num(a.max), src: typeof a.src === 'string' ? a.src : '', title: typeof a.title === 'string' ? a.title : '', ...(typeof a.need === 'number' ? { need: a.need } : {}) }
}
function normFrame(v: unknown): LlFrame | null {
  if (!v || typeof v !== 'object') return null
  const f = v as Partial<LlFrame>
  if (typeof f.src !== 'string' || typeof f.path !== 'string') return null
  return { src: f.src, path: f.path, i: num(f.i), ...(typeof f.last === 'number' ? { last: f.last } : {}), ...(typeof f.lastCost === 'number' ? { lastCost: f.lastCost } : {}) }
}
const isReact = (v: unknown): v is LlReact => v === 'take' || v === 'shield' || (typeof v === 'string' && v.startsWith('defend:'))

/** The room as Firebase returns it (empty lists and objects dropped) → the state the screens read. */
export function normalizeLl(raw: unknown): LlState {
  syncWlPool(null) // Last Light reads War of Light's cards as printed, whatever room this device played before
  const g = (raw ?? {}) as Partial<LlState> & Record<string, unknown>
  const players: Record<string, LlPlayer> = {}
  for (const [id, pv] of Object.entries((g.players ?? {}) as Record<string, unknown>)) {
    if (!pv || typeof pv !== 'object') continue
    const p = pv as Partial<LlPlayer>
    const memIn = (p.mem && typeof p.mem === 'object' ? p.mem : {}) as Record<string, unknown>
    const mem: Record<string, number> = {}
    for (const [k, n] of Object.entries(memIn)) if (typeof n === 'number') mem[k] = n
    const ask = normAsk(p.ask)
    players[id] = {
      id, name: typeof p.name === 'string' ? p.name : '', isHost: !!p.isHost, connected: p.connected !== false, seatIndex: num(p.seatIndex),
      offer: strs(p.offer), commander: typeof p.commander === 'string' ? p.commander : '', cmdCalled: !!p.cmdCalled,
      deck: strs(p.deck), hand: strs(p.hand), discard: strs(p.discard), crypt: strs(p.crypt), inPlay: strs(p.inPlay),
      power: num(p.power), mem, tally: normTally(p.tally), stack: arr<unknown>(p.stack).map(normFrame).filter((f): f is LlFrame => !!f),
      ...(ask ? { ask } : {}),
      buys: arr<{ inst?: unknown; at?: unknown }>(p.buys).filter(b => b && typeof b.inst === 'string').map(b => ({ inst: b.inst as string, at: num(b.at) })),
      charged: num(p.charged), overcharge: !!p.overcharge, ...(isReact(p.react) ? { react: p.react } : {}), done: !!p.done,
      rewards: strs(p.rewards), reserve: strs(p.reserve), picked: typeof p.picked === 'string' ? p.picked : '', thins: num(p.thins), spend: num(p.spend),
      weapon: !!p.weapon, respiteDone: !!p.respiteDone, seed: num(p.seed, 1), made: num(p.made),
    }
  }
  const phases: LlPhase[] = ['lobby', 'muster', 'play', 'react', 'respite', 'won', 'lost']
  const phase = phases.includes(g.phase as LlPhase) ? g.phase as LlPhase : 'lobby'
  const f = g.fight as Partial<LlFight> | undefined
  const fight: LlFight | undefined = f && typeof f === 'object' && typeof f.foe === 'string' && llFoeOrNull(f.foe) ? {
    foe: f.foe, round: num(f.round, 1), clock: num(f.clock), broken: arr<unknown>(f.broken).map(n => num(n, -1)).filter(n => n >= 0),
    raid: num(f.raid), riders: strs(f.riders), overcharged: !!f.overcharged,
  } : undefined
  const r = g.reveal as Partial<LlReveal> | undefined
  const reveal: LlReveal | undefined = r && typeof r === 'object' && typeof r.foe === 'string' ? {
    round: num(r.round), foe: r.foe, broke: arr<unknown>(r.broke).map(n => num(n)), values: arr<unknown>(r.values).map(n => num(n)), needs: arr<unknown>(r.needs).map(n => num(n)),
    outcome: r.outcome === 'beaten' || r.outcome === 'escaped' || r.outcome === 'lost' ? r.outcome : 'on', refunds: num(r.refunds),
  } : undefined
  return {
    gameType: 'lastLight', roomCode: typeof g.roomCode === 'string' ? g.roomCode : '', phase, hostId: typeof g.hostId === 'string' ? g.hostId : '',
    seatOrder: strs(g.seatOrder).filter(id => players[id]), createdAt: num(g.createdAt), seed: num(g.seed, 1),
    ascent: arr<{ foe?: unknown; sector?: unknown }>(g.ascent).filter(a => a && typeof a.foe === 'string' && llFoeOrNull(a.foe as string)).map(a => ({ foe: a.foe as string, sector: num(a.sector) })),
    at: num(g.at), ...(fight ? { fight } : {}),
    lineUp: strs(g.lineUp), lineAge: arr<unknown>(g.lineAge).map(n => num(n)), mainDeck: strs(g.mainDeck), battery: num(g.battery),
    escaped: strs(g.escaped), beaten: strs(g.beaten), dark: strs(g.dark).filter((c): c is WlColour => COLOURS.includes(c as WlColour)),
    ...(reveal ? { reveal } : {}), spoils: typeof g.spoils === 'string' ? g.spoils : '',
    log: arr<{ t?: unknown; by?: unknown }>(g.log).filter(e => e && typeof e.t === 'string').map(e => ({ t: e.t as string, ...(typeof e.by === 'string' ? { by: e.by } : {}) })),
    players,
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const PLAYER_FIELDS: Array<keyof LlPlayer> = ['name', 'isHost', 'seatIndex', 'offer', 'commander', 'cmdCalled', 'deck', 'hand', 'discard', 'crypt', 'inPlay',
  'power', 'mem', 'tally', 'stack', 'ask', 'buys', 'charged', 'overcharge', 'react', 'done', 'rewards', 'reserve', 'picked', 'thins', 'spend', 'weapon', 'respiteDone', 'seed', 'made']

/** What to send to Firebase for a move: only changed fields, `connected` left to presence, gone keys as null. */
export function llPatch(prev: LlState, next: LlState): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<keyof LlState>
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

// ── Helpers ───────────────────────────────────────────────────────────────────

const envOf = (st: LlState): LlEnv => ({ dark: st.dark })
const log = (st: LlState, t: string, by?: string) => { st.log = [...st.log, { t, ...(by ? { by } : {}) }].slice(-40) }
/** The state's own shuffles (the host's moves): a new seed each time. */
function stShuffle<T>(st: LlState, a: T[]): T[] { const [out, s] = shuffleWith(a, st.seed); st.seed = s; return out }
function stRand(st: LlState): number { const [r, s] = nextRand(st.seed); st.seed = s; return r }

/** The Battery as everyone sees it: Charge in it, plus what's been put in this round, less what's been asked of it. */
export function batteryShown(st: LlState): number {
  const ps = seated(st)
  if (st.phase === 'respite') return st.battery - ps.reduce((n, p) => n + p.spend, 0)
  return st.battery + ps.reduce((n, p) => n + p.charged, 0)
}
/** The foes whose Reactions land this round: the foe, and any villains riding with it. */
export const reactors = (st: LlState): string[] => st.fight ? [st.fight.foe, ...st.fight.riders].filter(id => llFoe(id).reaction.length) : []
/** Line-Up cards claimed by anyone this round. */
export const claimed = (st: LlState): Map<string, string> => {
  const m = new Map<string, string>()
  for (const p of seated(st)) for (const b of p.buys) if (!m.has(b.inst)) m.set(b.inst, p.id)
  return m
}
/** The two Line-Up cards swept at the end of this round (NEXT OUT). */
export function nextOut(st: LlState): string[] {
  const idx = st.lineUp.map((c, i) => ({ c, i, age: st.lineAge[i] ?? 0 })).sort((a, b) => a.age - b.age || a.i - b.i)
  return idx.slice(0, 2).map(x => x.c)
}
export const callCost = (p: LlPlayer) => (p.commander ? wlCommander(p.commander)?.cost ?? 0 : 0)
/** The run's current foe. */
export const foeNow = (st: LlState) => (st.fight ? llFoe(st.fight.foe) : null)

// ── Starting ──────────────────────────────────────────────────────────────────

/** Deal the Ascent: each sector's villains (of its tier), then one of its bosses. */
export function dealAscent(st: LlState): { foe: string; sector: number }[] {
  const out: { foe: string; sector: number }[] = []
  const sectors = LL_LENGTH === 'short' ? LL_SECTORS.slice(0, 1) : LL_SECTORS
  sectors.forEach((sec, i) => {
    const pool = stShuffle(st, ['wlArkillo', 'wlZox', 'wlBlackCorps', 'wlMaxLord', 'wlCaptainCold', 'wlPredator'].filter(id => llFoe(id).tier === sec.tier))
    for (const foe of pool.slice(0, sec.villains)) out.push({ foe, sector: i })
    out.push({ foe: sec.bosses[Math.floor(stRand(st) * sec.bosses.length)], sector: i })
  })
  return out
}

/** Start: deal two commanders to each player, the Ascent and the main deck. Host only, from the lobby. */
export function startLl(st: LlState): LlState | null {
  if (st.phase !== 'lobby') return null
  const ids = st.seatOrder.filter(id => st.players[id])
  if (ids.length < LL_MIN_PLAYERS || ids.length > LL_MAX_PLAYERS) return null
  const s = clone(st)
  // no commander dealt twice: two each while there are enough (six for three players), else one each
  const cmds = stShuffle(s, LL_COMMANDERS.map(c => c.id))
  const per = Math.max(1, Math.min(2, Math.floor(cmds.length / ids.length)))
  ids.forEach((id, i) => {
    const p = s.players[id]
    p.seatIndex = i
    p.offer = cmds.slice(i * per, i * per + per)
    p.commander = ''
    p.seed = Math.floor(stRand(s) * 2 ** 31) + 1
  })
  s.seatOrder = ids
  s.ascent = dealAscent(s)
  s.at = 0
  let k = 0
  s.mainDeck = stShuffle(s, LL_CARDS.flatMap(c => Array.from({ length: c.copies }, () => `${c.id}#m${k++}`)))
  s.battery = 3 + ids.length
  s.escaped = []; s.beaten = []; s.dark = []; s.spoils = ''; s.log = []
  delete s.fight; delete s.reveal
  s.phase = 'muster'
  return s
}

/** The muster: pick one of the two commanders dealt. */
export function pickCommander(st: LlState, pid: string, cmd: string): LlState | null {
  const p = st.players[pid]
  if (st.phase !== 'muster' || !p || !p.offer.includes(cmd)) return null
  const s = clone(st)
  s.players[pid].commander = cmd
  return s
}

function resetRound(p: LlPlayer) {
  p.power = 0; p.mem = {}; p.tally = emptyTally(); p.stack = []; delete p.ask
  p.buys = []; p.charged = 0; p.overcharge = false; p.done = false; delete p.react
}

/** Everyone has a commander: build the decks and begin the first fight. Host. */
export function beginRun(st: LlState): LlState | null {
  if (st.phase !== 'muster') return null
  const ps = seated(st)
  if (ps.some(p => !p.commander)) return null
  const s = clone(st)
  for (const p of seated(s)) {
    const kit = llKit(p.commander)
    const cards = [
      ...Array.from({ length: 6 }, (_, k) => `${PUNCH.id}#${p.seatIndex}.${k}`),
      ...Array.from({ length: 2 }, (_, k) => `${VULNERABILITY.id}#${p.seatIndex}.${k}`),
      ...kit.map((id, k) => `${id}#k${p.seatIndex}.${k}`),
    ]
    const [deck, seed] = shuffleWith(cards, p.seed)
    Object.assign(p, { deck, seed, hand: [], discard: [], crypt: [], inPlay: [], cmdCalled: false })
    resetRound(p)
  }
  s.lineUp = []; s.lineAge = []
  refill(s, 1)
  setupFight(s)
  return s
}

/** The next foe on the Ascent: the clock, the riders, the Line-Up answering its colours, five cards each, its First
 *  Appearance. */
function setupFight(s: LlState) {
  const { foe, sector } = s.ascent[s.at]
  const f = llFoe(foe)
  const riders = f.tier === 3 ? s.escaped.filter(id => s.ascent.some(a => a.foe === id && a.sector === sector)) : []
  s.fight = { foe, round: 1, clock: f.clock, broken: [], raid: 0, riders, overcharged: false }
  s.dark = []
  s.spoils = ''
  delete s.reveal
  // a fresh Line-Up clock for a fresh fight (fight.round restarts at 1), then full to five
  s.lineAge = s.lineUp.map(() => 0)
  refill(s, 1)
  lightAnswers(s, foe)
  const env = envOf(s)
  for (const p of seated(s)) {
    resetRound(p)
    draw(p, LL_HAND)
    if (f.fa) { firstAppearance(p, env, foe); ops.run(p, env) }
    p.mem = {}; p.tally = emptyTally()
  }
  s.phase = 'play'
  log(s, `${dcCard(foe).name} arrives${riders.length ? ` with ${riders.map(r => dcCard(r).name).join(' and ')} riding beside` : ''}.`)
}

// ── The Line-Up ───────────────────────────────────────────────────────────────

const colourCount = (s: LlState, c: WlColour | undefined) => (c ? s.lineUp.filter(x => colourOf(x) === c).length : 0)
/** Fill the Line-Up to five from the main deck, no more than two of a colour. */
function refill(s: LlState, round: number) {
  let tries = s.mainDeck.length
  while (s.lineUp.length < LL_LINEUP && s.mainDeck.length && tries-- > 0) {
    const c = s.mainDeck.shift()!
    if (colourCount(s, colourOf(c)) >= 2) { s.mainDeck.push(c); continue }
    s.lineUp.push(c); s.lineAge.push(round)
  }
}
/** The light answers: each colour the foe's Bonds call for is in the Line-Up, swapped in for the oldest card. */
function lightAnswers(s: LlState, foe: string) {
  const want = foeColours(foe)
  for (const col of want) {
    if (s.lineUp.some(c => colourOf(c) === col)) continue
    const i = s.mainDeck.findIndex(c => colourOf(c) === col)
    if (i < 0) continue
    const [card] = s.mainDeck.splice(i, 1)
    const out = s.lineUp.map((c, j) => ({ c, j, age: s.lineAge[j] ?? 0 })).filter(x => !want.includes(colourOf(x.c)!)).sort((a, b) => a.age - b.age || a.j - b.j)[0]
    if (out && s.lineUp.length >= LL_LINEUP) {
      s.mainDeck.push(out.c)
      s.lineUp[out.j] = card; s.lineAge[out.j] = s.fight?.round ?? 1
    } else { s.lineUp.push(card); s.lineAge.push(s.fight?.round ?? 1) }
  }
}
/** End of a round: the two oldest swept to the bottom of the main deck, then the refill. */
function sweep(s: LlState, round: number) {
  for (const c of nextOut(s)) {
    const i = s.lineUp.indexOf(c)
    if (i < 0) continue
    s.lineUp.splice(i, 1); s.lineAge.splice(i, 1)
    s.mainDeck.push(c)
  }
  refill(s, round)
}

// ── A player's moves (each changes only players[pid]) ─────────────────────────

function mine(st: LlState, pid: string, phases: LlPhase[], fn: (p: LlPlayer, s: LlState) => boolean): LlState | null {
  const p0 = st.players[pid]
  if (!p0 || !phases.includes(st.phase)) return null
  const s = { ...st, players: { ...st.players, [pid]: clone(p0) } }
  return fn(s.players[pid], s) ? s : null
}
const playing = (p: LlPlayer) => !p.done && !p.ask

/** Play a card from your hand. Krona's Shared Clock may have stopped play this round. */
export const llPlay = (st: LlState, pid: string, inst: string) =>
  mine(st, pid, ['play'], (p, s) => playing(p) && playsLeft(s) > 0 && ops.playCard(p, envOf(s), inst))
/** Undying: play a card from your discard pile. */
export const llUndying = (st: LlState, pid: string, inst: string) =>
  mine(st, pid, ['play'], (p, s) => playing(p) && playsLeft(s) > 0 && ops.playUndying(p, envOf(s), inst))
/** Answer what you were asked (a card's choice, or Maxwell Lord's topdeck). */
export const llAnswer = (st: LlState, pid: string, picks: string[]) =>
  mine(st, pid, ['play', 'react'], (p, s) => ops.answer(p, envOf(s), picks))
/** Call your commander into play for its cost. It stays for the whole run. */
export const llCall = (st: LlState, pid: string) =>
  mine(st, pid, ['play'], p => {
    const cost = callCost(p)
    if (!playing(p) || p.cmdCalled || !p.commander || p.power < cost) return false
    p.power -= cost; p.cmdCalled = true
    return true
  })
/** Your called commander's once-a-round ability. */
export const llUse = (st: LlState, pid: string) => mine(st, pid, ['play'], (p, s) => playing(p) && ops.useCommander(p, envOf(s)))
/** Claim a Line-Up card for its cost: it's yours at the reveal unless someone claimed it first. */
export const llBuy = (st: LlState, pid: string, inst: string, at: number) =>
  mine(st, pid, ['play'], (p, s) => {
    if (!playing(p) || !s.lineUp.includes(inst) || claimed(s).has(inst)) return false
    const cost = cardOf(inst).cost
    if (p.power < cost) return false
    p.power -= cost; p.buys = [...p.buys, { inst, at }]
    return true
  })
/** CHARGE: 2 Power for 1 Charge in the Battery. */
export const llCharge = (st: LlState, pid: string) =>
  mine(st, pid, ['play'], p => {
    if (!playing(p) || p.power < LL_CHARGE_COST) return false
    p.power -= LL_CHARGE_COST; p.charged++
    return true
  })
/** The Anti-Monitor's Raid Boss: pour Power into him; it stays across rounds. */
export const llPour = (st: LlState, pid: string, n: number) =>
  mine(st, pid, ['play'], (p, s) => {
    if (!playing(p) || foeNow(s)?.passive !== 'raid' || n < 1 || p.power < n) return false
    p.power -= n; p.tally.raid += n
    return true
  })
/** OVERCHARGE: ask for 4 Charge to give the foe's clock one more round (once a fight). */
export const llOvercharge = (st: LlState, pid: string, on: boolean) =>
  mine(st, pid, ['play'], (p, s) => {
    if (!playing(p) || !s.fight || s.fight.overcharged) return false
    if (on && batteryShown(s) < LL_OVERCHARGE) return false
    p.overcharge = on
    return true
  })
/** END ROUND: you're done playing this round. */
export const llEndRound = (st: LlState, pid: string) => mine(st, pid, ['play'], p => { if (p.ask) return false; p.done = true; return true })
/** Take back END ROUND, while the round is still open: once every seat is done the host is revealing it. */
export const llUndoEnd = (st: LlState, pid: string) =>
  allDone(st) ? null : mine(st, pid, ['play'], p => { if (!p.done) return false; p.done = false; return true })

/** Whether this player has a choice to make against the Reaction (a Defense in hand, or Charge for a Shield). */
export function hasReactChoice(st: LlState, p: LlPlayer): boolean {
  if (!reactors(st).length) return false
  return p.hand.some(c => !!cardOf(c).defense) || st.battery >= LL_SHIELD
}
/** The Reaction: a Defense from your hand, a Shield for 1 Charge, or take it. */
export const llReact = (st: LlState, pid: string, choice: LlReact) =>
  mine(st, pid, ['react'], (p, s) => {
    if (p.react) return false
    if (choice === 'shield' && s.battery < LL_SHIELD) return false
    if (choice.startsWith('defend:')) { const c = choice.slice(7); if (!p.hand.includes(c) || !cardOf(c).defense) return false }
    p.react = choice
    return true
  })

// ── The host: the reveal ──────────────────────────────────────────────────────

/** Every player has pressed END ROUND (and has nothing left to answer). */
export const allDone = (st: LlState) => seated(st).every(p => p.done && !p.ask)

/** The reveal: the claims settled, the Charge in, the Bonds read and broken; then the foe beaten, away, or another round
 *  (the clean-up, the Line-Up, Relic's dark, the clock) and its Reaction. Host. */
export function resolveRound(st: LlState): LlState | null {
  if (st.phase !== 'play' || !st.fight || !allDone(st)) return null
  const s = clone(st)
  const fight = s.fight!
  const foe = llFoe(fight.foe)
  const ps = seated(s)

  // the Line-Up claims: the earliest wins (ties by seat); a later claim's Power comes back as Charge
  const claims = ps.flatMap(p => p.buys.map(b => ({ pid: p.id, seat: p.seatIndex, ...b }))).sort((a, b) => a.at - b.at || a.seat - b.seat)
  const won = new Set<string>()
  let refunds = 0
  for (const c of claims) {
    const i = s.lineUp.indexOf(c.inst)
    if (!won.has(c.inst) && i >= 0) {
      won.add(c.inst)
      s.lineUp.splice(i, 1); s.lineAge.splice(i, 1)
      s.players[c.pid].discard.push(c.inst)
    } else refunds += Math.floor(cardOf(c.inst).cost / LL_CHARGE_COST)
  }
  s.battery += refunds + ps.reduce((n, p) => n + p.charged, 0)
  for (const p of ps) if (p.overcharge && !fight.overcharged && s.battery >= LL_OVERCHARGE) {
    s.battery -= LL_OVERCHARGE; fight.clock++; fight.overcharged = true
    log(s, `${p.name} overcharged the Battery: one more round.`, p.id)
  }

  const reads = foe.bonds.map(b => readBond(b, ps, fight.raid))
  fight.raid += ps.reduce((n, p) => n + p.tally.raid, 0)
  const broke = reads.map((r, i) => (r.met && !fight.broken.includes(i) ? i : -1)).filter(i => i >= 0)
  fight.broken = [...fight.broken, ...broke]
  const reveal: LlReveal = { round: fight.round, foe: fight.foe, broke, values: reads.map(r => r.value), needs: reads.map(r => r.need), outcome: 'on', refunds }
  const name = dcCard(fight.foe).name

  if (fight.broken.length >= foe.bonds.length) {
    reveal.outcome = 'beaten'
    s.reveal = reveal
    s.beaten = [...s.beaten, fight.foe]
    log(s, `${name} is beaten.`)
    if (s.at >= s.ascent.length - 1) { endFightZones(s); s.phase = 'won'; return s }
    enterRespite(s, true)
    return s
  }

  fight.clock--
  if (fight.clock <= 0) {
    if (foe.tier === 3) {
      reveal.outcome = 'lost'; s.reveal = reveal
      log(s, `${name} outlasted the clock. The light goes out.`)
      endFightZones(s); s.phase = 'lost'
      return s
    }
    reveal.outcome = 'escaped'; s.reveal = reveal
    s.escaped = [...s.escaped, fight.foe]
    log(s, `${name} got away. He rides with the Super-Villain.`)
    enterRespite(s, false)
    return s
  }

  // another round: Relic darkens what was played; the clean-up; the Line-Up; the Reaction
  s.reveal = reveal
  // every colour played this round goes dark, a dark one included (it was still played): no flipping every other round
  s.dark = foe.passive === 'relic' ? [...new Set(ps.flatMap(p => (Object.keys(p.tally.seen) as WlColour[]).filter(c => (p.tally.seen[c] ?? 0) > 0)))] : []
  for (const p of seated(s)) cleanup(p)
  fight.round++
  sweep(s, fight.round)
  s.phase = 'react'
  for (const p of seated(s)) if (!hasReactChoice(s, p)) p.react = 'take'
  if (seated(s).every(p => p.react)) return applyReactions(s)
  return s
}

/** The clean-up: hand and played cards into the discard pile, five new cards, the round forgotten. */
function cleanup(p: LlPlayer) {
  p.discard.push(...p.hand, ...p.inPlay)
  p.hand = []; p.inPlay = []
  resetRound(p)
  draw(p, LL_HAND)
}
/** A fight over: everything back into each deck (the Crypt stays). */
function endFightZones(s: LlState) {
  for (const p of seated(s)) {
    p.deck = [...p.deck, ...p.hand, ...p.discard, ...p.inPlay]
    p.hand = []; p.discard = []; p.inPlay = []
    resetRound(p)
  }
}

/** Every player has chosen: the Reaction lands (Shields in seat order while the Battery lasts), then play. Host. */
export function applyReactions(st: LlState): LlState | null {
  if (st.phase !== 'react' || seated(st).some(p => !p.react)) return null
  const s = clone(st)
  const env = envOf(s)
  const foes = reactors(s)
  for (const p of seated(s)) {
    const r = p.react!
    delete p.react
    if (r === 'shield' && s.battery >= LL_SHIELD) { s.battery -= LL_SHIELD; continue }
    if (r.startsWith('defend:') && ops.defend(p, env, r.slice(7))) continue
    takeReaction(p, env, foes)
    if (!p.ask) ops.run(p, env)
  }
  // what the Reaction did (and a Defense's draw) is not this round's work for the Bonds
  for (const p of seated(s)) { p.mem = {}; p.tally = emptyTally() }
  s.phase = 'play'
  return s
}

// ── The Respite ───────────────────────────────────────────────────────────────

/** The reward cards' floor: 4 in Sector I, 5 in Sector II. */
const rewardFloor = (s: LlState) => ((s.ascent[s.at + 1]?.sector ?? 0) >= 1 ? 5 : 4)

function enterRespite(s: LlState, beaten: boolean) {
  endFightZones(s)
  s.spoils = beaten && s.fight ? s.fight.foe : ''
  s.phase = 'respite'
  const next = s.ascent[s.at + 1]?.foe
  const want = next ? foeColours(next) : []
  const floor = rewardFloor(s)
  for (const p of seated(s)) {
    const pick = (n: number, colours: WlColour[]): string[] => {
      const out: string[] = []
      if (colours.length) {
        const i = s.mainDeck.findIndex(c => cardOf(c).cost >= floor && colours.includes(colourOf(c)!))
        if (i >= 0) out.push(...s.mainDeck.splice(i, 1))
      }
      while (out.length < n) {
        const i = s.mainDeck.findIndex(c => cardOf(c).cost >= floor && !out.some(o => baseId(o) === baseId(c)))
        if (i < 0) break
        out.push(...s.mainDeck.splice(i, 1))
      }
      return out
    }
    p.rewards = pick(3, want)
    p.reserve = pick(3, want)
    p.picked = ''; p.thins = 0; p.spend = 0; p.weapon = false; p.respiteDone = false; p.mem = {}
  }
}

/** Claim the beaten foe as a Weapon in your deck (else it's a Trophy: Charge equal to its VP). */
export const llWeapon = (st: LlState, pid: string, on: boolean) =>
  mine(st, pid, ['respite'], (p, s) => { if (!s.spoils || p.respiteDone) return false; p.weapon = on; return true })
/** Pick one of your three reward cards. */
export const llPickReward = (st: LlState, pid: string, inst: string) =>
  mine(st, pid, ['respite'], p => { if (p.respiteDone || !p.rewards.includes(inst)) return false; p.picked = p.picked === inst ? '' : inst; return true })
/** Thin your deck: a card into your Crypt (a Weakness leaves the game). One free; more for 2 Charge each. */
export const llThin = (st: LlState, pid: string, inst: string) =>
  mine(st, pid, ['respite'], p => {
    if (p.respiteDone || !p.deck.includes(inst) || p.thins >= 1 + (p.mem.xthin ?? 0)) return false
    p.deck = p.deck.filter(c => c !== inst)
    if (!ops.isWeakness(inst)) p.crypt.push(inst)
    p.thins++
    return true
  })
/** Spend 2 Charge for another thin. */
export const llBuyThin = (st: LlState, pid: string) =>
  mine(st, pid, ['respite'], (p, s) => {
    if (p.respiteDone || batteryShown(s) < LL_EXTRA_THIN) return false
    p.mem = { ...p.mem, xthin: (p.mem.xthin ?? 0) + 1 }; p.spend += LL_EXTRA_THIN
    return true
  })
/** Spend 1 Charge for a fresh set of three reward cards (once). */
export const llReroll = (st: LlState, pid: string) =>
  mine(st, pid, ['respite'], (p, s) => {
    if (p.respiteDone || p.mem.reroll || !p.reserve.length || batteryShown(s) < LL_REROLL) return false
    const old = p.rewards
    p.rewards = p.reserve; p.reserve = old
    p.picked = ''; p.mem = { ...p.mem, reroll: 1 }; p.spend += LL_REROLL
    return true
  })
/** Ready for the next fight. */
export const llRespiteDone = (st: LlState, pid: string, on = true) =>
  mine(st, pid, ['respite'], p => { p.respiteDone = on; return true })

/** Everyone is ready: the spoils settled (a Weapon to the first who claimed it, else a Trophy), Charge spent, the reward
 *  cards into decks, the next foe. Host. */
export function nextFight(st: LlState): LlState | null {
  if (st.phase !== 'respite' || seated(st).some(p => !p.respiteDone)) return null
  const s = clone(st)
  const ps = seated(s)
  if (s.spoils) {
    const taker = ps.find(p => p.weapon)
    if (taker) { taker.deck.push(`${s.spoils}#spoil${s.at}`); log(s, `${taker.name} takes ${dcCard(s.spoils).name} as a Weapon.`, taker.id) }
    else { const vp = dcCard(s.spoils).vp ?? 1; s.battery += vp; log(s, `${dcCard(s.spoils).name} kept as a Trophy: +${vp} Charge.`) }
  }
  for (const p of ps) {
    s.battery = Math.max(0, s.battery - p.spend)
    if (p.picked && p.rewards.includes(p.picked)) p.deck.push(p.picked)
    s.mainDeck.push(...p.rewards.filter(c => c !== p.picked), ...p.reserve)
    p.rewards = []; p.reserve = []; p.picked = ''; p.thins = 0; p.spend = 0; p.weapon = false; p.respiteDone = false; p.mem = {}
    const [deck, seed] = shuffleWith(p.deck, p.seed)
    p.deck = deck; p.seed = seed
  }
  s.spoils = ''
  s.at++
  setupFight(s)
  return s
}

// ── What the host's phone does next ───────────────────────────────────────────

/** Stand in for players who have been away (disconnected past the host's grace period) so the run never stalls on
 *  them: done at END ROUND (an open choice dropped), "take it" at the Reaction, the first commander at the muster,
 *  Ready with no pick at the Respite. Only a seat still marked `connected === false` is stood in for. */
function standInAway(st: LlState, away: readonly string[]): LlState {
  const ids = away.filter(id => st.players[id] && st.players[id].connected === false)
  if (!ids.length) return st
  const s = clone(st)
  for (const id of ids) {
    const p = s.players[id]
    if (s.phase === 'muster' && !p.commander && p.offer.length) p.commander = p.offer[0]
    if (s.phase === 'play' && (!p.done || p.ask)) { delete p.ask; p.stack = []; p.done = true }
    if (s.phase === 'react' && !p.react) p.react = 'take'
    if (s.phase === 'respite' && !p.respiteDone) { p.picked = ''; p.weapon = false; p.respiteDone = true }
  }
  return s
}

/** The host's next job, if any: begin the run, resolve the round, land the Reaction, or start the next fight. `away`:
 *  the players the host's phone has seen disconnected for longer than its grace period. */
export function llHostStep(st: LlState, away: readonly string[] = []): LlState | null {
  const s = standInAway(st, away)
  switch (s.phase) {
    case 'muster': return beginRun(s)
    case 'play': return resolveRound(s)
    case 'react': return applyReactions(s)
    case 'respite': return nextFight(s)
    default: return null
  }
}

/** Play again: back to the lobby with the same seats. Host. */
export function llPlayAgain(st: LlState): LlState | null {
  if (st.phase !== 'won' && st.phase !== 'lost') return null
  const fresh = buildInitialLlState(st.roomCode, st.hostId, st.players[st.hostId]?.name ?? '')
  const players: Record<string, LlPlayer> = {}
  seated(st).forEach((p, i) => { players[p.id] = { ...buildLlPlayer(p.id, p.name, p.isHost, i), connected: p.connected } })
  return { ...fresh, createdAt: st.createdAt, seatOrder: st.seatOrder.filter(id => players[id]), players }
}
