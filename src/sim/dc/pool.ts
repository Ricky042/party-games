// Many games at once (the plan's A0): the games of a run are dealt out in chunks to worker processes
// (child_process.fork of this same program with --worker), each of which plays its chunk and sends back one compact
// row a game, never the log. A game is the same whichever worker plays it: runGame is seeded by (seed, game).
import { fork, type ChildProcess } from 'node:child_process'
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { baseId, cardOf } from '../../utils/dcLogic'
import type { DcState } from '../../types/dc'
import { ownedCards } from '../../utils/dc/core'
import { mix, mulberry32 } from '../../utils/dc/bots/rng'
import { AP_GAME, botOf, commitSpec, DECISIONS, loadNet, type Decision } from './bots'
import { commitOf } from './plans'
import { answerSigns } from './answerSearch'
import { applyPatch, loadPatch, resetPatch, type Patch } from './patch'
import { THIN_LOG, type ThinRec } from './policies/thin'
import type { GameLedger } from './value/ledger'
import { runGame, type SeatStats } from './runGame'
import type { SetKey, SetupOptions } from './setups'

export interface Task {
  /** the card value ledger (value/ledger.ts): each row carries its game's ledger (Row.lv) */
  value?: boolean
  id?: number
  set: SetKey
  players: number
  seed: number
  /** game indices from..to-1 */
  from: number
  to: number
  /** bot names (bots.ts), dealt to the seats in turn, a seat on each game */
  bots: string[]
  setup?: SetupOptions
  /** a patch file (sim-out/patches/x.json), or the patch itself */
  patch?: string | Patch
  /** 0: who won; 1: and what each seat owned and bought; 2: and what was offered, the turn peaks, the conditions met; 3: and the
   *  per-turn series, keyword counts, behaviour by seat and the end deck (the full stage) */
  detail?: 0 | 1 | 2 | 3
  /** hero for the seat a named bot takes: { '<bot name>': '<hero id>' } (the others are dealt at random from the rest) */
  heroFor?: Record<string, string>
  /** the rebalance tuner's early turns E: rows get `s[].e` = [Power made, Line-Up cost bought, cards bought] in each seat's first E own turns */
  early?: number
  /** the balance suite's trace: 1: the Victory Points by round (Row.cv) and the opening deal (SeatRow.op, Row.lu); 2: and the win chance
   *  from the net at this path (Row.od) */
  curve?: 0 | 1 | 2
  /** the net the win-chance curve reads (a weights file) */
  oddsNet?: string
  /** replay the deal with the bots' choices drawn differently (0: the plain game) */
  salt?: number
  /** the seat each bot takes (runGame's botAt): bots[botAt[seat]] */
  botAt?: number[]
  /** the same deal with the bots shifted this many seats round the table (`bots` has one per seat: seat s plays bots[(s + rot) % players]);
   *  rows carry `ro`. Playing every shift of one deal separates the deal and seat from the players (suite/metrics.ts dealShares) */
  rot?: number
}

export interface SeatRow {
  b: string
  h: string
  /** win share (a tie shares it) */
  w: number
  vp: number
  /** Victory Points bought, Super-Villains defeated */
  vb: number
  sv: number
  /** War of Light: Super-Villains beaten, and how many of them are trophies */
  bt?: number
  tr?: number
  /** turn order: 0 went first */
  pos: number
  own?: string[]
  /** with Task.early: [Power made, Line-Up cost bought, Line-Up cards bought] in the first E own turns */
  e?: [number, number, number]
  st?: SeatStats
  /** detail 3: this seat's non-zero behaviour rows, key → [offered, used] */
  bh?: Record<string, [number, number]>
  /** detail 3: the seat as it ended */
  en?: SeatEnd
  /** a thin-deck bot's record of its game (policies/thin.ts) */
  t?: ThinRow
  /** an apx bot's answer nudges this game (±1 a threshold, answerSearch.ts) */
  ap?: number[]
  /** a pcx bot's whole-game plan this game (plans.ts) */
  pc?: string
  /** Task.curve: the opening deal: Punches in the first hand, and in the next five cards of the deck */
  op?: [number, number]
}
export type ThinRow = Omit<ThinRec, 'pid'>
const thinRow = ({ pid: _pid, ...r }: ThinRec): ThinRow => r
/** What a seat held when the game ended. */
export interface SeatEnd {
  /** card ids in its Crypt */
  crypt: string[]
  cryptCost: number
  /** times its commander was knocked out */
  ko: number
  /** the most Evolve counters on a Black Lantern side it owns, and how many such sides */
  evMax: number
  blSides: number
  /** every card it owned that was not in the Crypt or a Victory Point (starters and Weaknesses too) */
  deckEnd: string[]
}
export interface Row {
  /** Task.value: what each card did (value/ledger.ts) */
  lv?: GameLedger
  g: number
  n: number
  seed: number
  end: string
  turns: number
  moves: number
  issue?: string
  s: SeatRow[]
  off?: Record<string, number>
  d?: Decision[]
  /** Task.curve: Victory Points by seat after each round (round 1 first) */
  cv?: number[][]
  /** Task.curve 2: win chance by seat after each round (3 places) */
  od?: number[][]
  /** the Line-Up as dealt: cards costing 3 or less, 5 or less */
  lu?: [number, number]
  /** Task.salt: the replay number */
  sa?: number
  /** Task.rot */
  ro?: number
}

let patched = ''
function setPatch(p: Task['patch']) {
  const key = p === undefined ? '' : typeof p === 'string' ? p : JSON.stringify(p)
  if (key === patched) return
  if (p === undefined) resetPatch()
  else applyPatch(typeof p === 'string' ? loadPatch(p) : p)
  patched = key
}

const HEROES = ['wlhPsychoPirate', 'wlhSinestro', 'wlhHawkman', 'wlhBlackHand', 'wlhMera', 'wlhBlackRacer', 'wlhDeadEarth', 'wlhKyle', 'wlhAtom', 'wlhAquaman', 'wlhStarSapphire', 'wlhWonderWoman']

/** What a seat held when the game ended (detail 3). */
function endOf(end: DcState, pid: string): SeatEnd {
  const p = end.players[pid]
  const evolve = end.wlEvolve ?? {}
  const sides = ownedCards(p).filter(c => cardOf(c).blFront)
  return {
    crypt: (p.crypt ?? []).map(baseId), cryptCost: (p.crypt ?? []).reduce((n, c) => n + cardOf(c).cost, 0), ko: p.cmdKo ?? 0,
    evMax: Math.max(0, ...sides.map(c => Math.min(5, evolve[c.replace(/#/g, '_')] ?? 0))), blSides: sides.length,
    deckEnd: [...p.deck, ...p.hand, ...p.discard, ...p.locations].filter(c => !baseId(c).startsWith('wlc')).map(baseId),
  }
}

/** [Power, Line-Up cost bought, cards bought] over a seat's first `early` own turns. */
export function earlyOf(st: SeatStats, early: number): [number, number, number] {
  let spend = 0, buys = 0
  for (const [turn, id] of st.buys) {
    if (turn > early || id === 'vp' || id === 'sv' || id === '?') continue
    spend += cardOf(id).cost; buys += 1
  }
  return [st.pwE ?? 0, spend, buys]
}

/** Play a task's games in this process. */
export function playTask(t: Task): Row[] {
  setPatch(t.patch)
  const bots = t.bots.map(b => botOf(b, t.set === 'wolAges' || t.set === 'forge' ? 'wol' : t.set))
  // the bots exploring their answers (apx), by the name they play under
  const apxNames = new Set(bots.filter((_b, i) => /^x:(.*,)?apx=/.test(t.bots[i])).map(b => b.name))
  const commits = new Map(bots.map((b, i) => [b.name, commitSpec(t.bots[i])] as const).filter(([, c]) => c))
  const detail = t.detail ?? 0
  const rows: Row[] = []
  for (let g = t.from; g < t.to; g++) {
    AP_GAME.seed = t.seed; AP_GAME.g = g
    DECISIONS.length = 0
    THIN_LOG.length = 0
    // the draft off: heroes dealt uniformly. A hero named for a bot: that bot's seat gets it, the rest of the deal stands
    // unless it dealt the same hero to someone else (who then takes the hero the bot's seat was dealt).
    const setup: SetupOptions = { draft: false, ...t.setup }
    if (t.heroFor && t.set === 'wol') {
      // our own uniform deal of heroes (seeded by the game), with the named hero on the named bot's seat; whoever was
      // dealt that hero takes the one that seat had
      const r = mulberry32(mix(t.seed, g, 31))
      const deal = [...HEROES]
      for (let a = deal.length - 1; a > 0; a--) { const b = Math.floor(r() * (a + 1)); [deal[a], deal[b]] = [deal[b], deal[a]] }
      const heroes = deal.slice(0, t.players)
      for (let seat = 0; seat < t.players; seat++) {
        const want = t.heroFor[bots[(seat + g) % bots.length].name]
        if (!want || heroes[seat] === want) continue
        const at = heroes.indexOf(want)
        if (at >= 0) heroes[at] = heroes[seat]
        heroes[seat] = want
      }
      setup.heroes = heroes
    }
    const rec = runGame({ set: t.set, players: t.players, seed: t.seed, game: g, bots, setup, roundTripEvery: 0, keepLog: false, keepEnd: true, stats: detail >= 2 || !!t.early, ...(t.value ? { ledger: true } : {}), ...(t.curve ? { curve: true, keepStart: true, ...(t.curve > 1 && t.oddsNet ? { oddsNet: loadNet(t.oddsNet) } : {}) } : {}), ...(t.salt ? { salt: t.salt } : {}), ...(t.botAt ? { botAt: t.botAt } : t.rot !== undefined ? { botAt: Array.from({ length: t.players }, (_v, s) => (s + t.rot!) % t.players) } : {}), ...(t.early ? { early: t.early } : {}), trace: detail >= 3, moveCap: 6000 })
    const end = rec.end!
    const share = (pid: string) => (rec.winners.includes(pid) ? 1 / rec.winners.length : 0)
    const first = rec.firstSeat ?? 0
    const row: Row = {
      g, n: t.players, seed: t.seed, end: rec.endReason, turns: rec.turns, moves: rec.moves,
      ...(rec.issues.length ? { issue: `${rec.issues[0].kind}: ${rec.issues[0].message}`.slice(0, 300) } : {}),
      s: rec.seats.map((pid, i) => {
        const p = end.players[pid]
        const own = ownedCards(p)
        return {
          b: rec.policies[i], h: rec.heroes[i], w: share(pid), vp: rec.scores.find(x => x.pid === pid)?.vp ?? 0,
          vb: (p.wlVp ?? []).length, sv: own.filter(c => baseId(c).startsWith('wlSv')).length,
          ...((t.set === 'wol' || t.set === 'forge') ? { bt: p.wlBeat ?? 0, tr: (p.wlTrophies ?? []).length } : {}),
          pos: (i - first + t.players) % t.players,
          ...(detail >= 1 ? { own: own.map(baseId).filter(c => c !== 'punch' && c !== 'vulnerability' && c !== 'wlVp') } : {}),
          ...(detail >= 2 && rec.stats ? { st: rec.stats[i] } : {}),
          ...(t.early && rec.stats ? { e: earlyOf(rec.stats[i], t.early) } : {}),
          ...(THIN_LOG.find(r => r.pid === pid) ? { t: thinRow(THIN_LOG.find(r => r.pid === pid)!) } : {}),
          ...(apxNames.has(rec.policies[i]) ? { ap: answerSigns(t.seed, g, pid) } : {}),
          ...((pc => (pc ? { pc } : {}))(commits.has(rec.policies[i]) ? commitOf(t.seed, g, pid, commits.get(rec.policies[i])!.rate, commits.get(rec.policies[i])!.ids) : null)),
          ...(detail >= 3 ? { bh: Object.fromEntries(Object.entries(rec.seatBehaviour?.[i] ?? {}).filter(([, r]) => r.offered || r.used).map(([k, r]) => [k, [r.offered, r.used]])), en: endOf(end, pid) } : {}),
        }
      }),
      ...(detail >= 2 && rec.offered ? { off: rec.offered } : {}),
      ...(t.curve && rec.curve ? { cv: rec.curve, ...(rec.odds ? { od: rec.odds.map(r => r.map(x => Math.round(x * 1e3) / 1e3)) } : {}), ...(t.salt ? { sa: t.salt } : {}) } : {}),
      ...(t.rot !== undefined ? { ro: t.rot } : {}),
      ...(rec.ledger ? { lv: rec.ledger } : {}),
      ...(t.curve && rec.start ? { lu: [rec.start.lineUp.filter(c => c && cardOf(c).cost <= 3).length, rec.start.lineUp.filter(c => c && cardOf(c).cost <= 5).length] as [number, number] } : {}),
    }
    if (t.curve && rec.start) rec.seats.forEach((pid, i) => { const q = rec.start!.players[pid]; const pn = (cs: string[]) => cs.filter(c => baseId(c) === 'punch').length; row.s[i].op = [pn(q.hand), pn(q.deck.slice(0, 5))] })
    if (DECISIONS.length) row.d = DECISIONS.map(d => ({ ...d, y: share(d.pid) }))
    rows.push(row)
  }
  return rows
}
export { HEROES }

/** The worker's side: play what it's sent, send the rows back. */
export function workerMain() {
  process.on('message', (t: Task | 'bye') => {
    if (t === 'bye') process.exit(0)
    try { process.send!({ id: t.id, rows: playTask(t) }) } catch (e) { process.send!({ id: t.id, rows: [], error: e instanceof Error ? `${e.message}\n${e.stack}` : String(e) }) }
  })
}

export interface PoolOptions {
  workers?: number
  /** each row appended here as a line of JSON */
  jsonl?: string
  onRows?: (task: Task, rows: Row[]) => void
  onProgress?: (done: number, total: number) => void
  /** a chunk that takes longer than this many ms is given up on, its worker killed and replaced (default 15 minutes) */
  taskTimeout?: number
  /** asked before each chunk is handed out: once true no more go out, and the run ends when those being played do */
  stop?: () => boolean
  /** each thing that went wrong, as it does (a failed or timed-out chunk, a worker gone) */
  onError?: (message: string) => void
}

/** Play every task, `workers` at a time. Errors are thrown at the end (the rest still plays). */
export function runPool(tasks: Task[], o: PoolOptions = {}): Promise<void> {
  const n = Math.max(1, Math.min(o.workers ?? 12, tasks.length))
  if (o.jsonl) mkdirSync(dirname(o.jsonl), { recursive: true })
  tasks.forEach((t, i) => { t.id = i })
  const total = tasks.reduce((s, t) => s + (t.to - t.from), 0)
  let next = 0, done = 0, live = 0
  const errors: string[] = []
  const fail = (message: string) => { errors.push(message); o.onError?.(message) }
  return new Promise((resolve, reject) => {
    const kids = new Set<ChildProcess>()
    const timers = new Map<ChildProcess, ReturnType<typeof setTimeout>>()
    let over = false
    const finish = () => {
      if (over) return
      over = true
      for (const k of kids) { try { k.send('bye') } catch { /* gone */ } }
      for (const t of timers.values()) clearTimeout(t)
      if (errors.length) reject(new Error(`${errors.length} error(s): ${errors.slice(0, 3).join('\n')}`)); else resolve()
    }
    const give = (k: ChildProcess) => {
      if (next >= tasks.length || o.stop?.()) { if (live === 0) finish(); return }
      live += 1
      const t = tasks[next++]
      timers.set(k, setTimeout(() => {
        // stuck: give the chunk up, replace the worker
        fail(`chunk timed out: ${t.players}p games ${t.from}-${t.to} seed ${t.seed} bots ${t.bots.join(' ')}`)
        kids.delete(k); timers.delete(k)
        k.removeAllListeners(); k.kill()
        live -= 1; done += t.to - t.from
        spawn()
      }, o.taskTimeout ?? 15 * 60_000))
      k.send(t)
    }
    const spawn = () => {
      const k = fork(process.argv[1], ['--worker'], { execArgv: process.execArgv, env: process.env })
      kids.add(k)
      k.on('message', (m: { id: number; rows: Row[]; error?: string }) => {
        live -= 1
        clearTimeout(timers.get(k)); timers.delete(k)
        const t = tasks[m.id]
        if (m.error) fail(m.error)
        if (o.jsonl && m.rows.length) appendFileSync(o.jsonl, m.rows.map(r => JSON.stringify(r)).join('\n') + '\n')
        try { o.onRows?.(t, m.rows) } catch (e) { fail(String(e)) }
        done += t.to - t.from
        o.onProgress?.(done, total)
        give(k)
      })
      k.on('exit', code => {
        if (!kids.has(k) || over) return
        kids.delete(k); clearTimeout(timers.get(k)); timers.delete(k)
        fail(`worker exited ${code}`); live = Math.max(0, live - 1)
        if (next < tasks.length && !o.stop?.()) spawn(); else if (live === 0) finish()
      })
      give(k)
    }
    if (o.stop?.()) { finish(); return }
    for (let i = 0; i < n && !over; i++) spawn()
  })
}

/** Split a run into chunks: `games` games at each player count, the same game indices at every count. */
export function chunks(base: Omit<Task, 'from' | 'to' | 'players'>, counts: number[], games: number, size = 20, from = 0): Task[] {
  const out: Task[] = []
  for (const players of counts) for (let g = from; g < from + games; g += size) out.push({ ...base, players, from: g, to: Math.min(from + games, g + size) })
  // dealt round-robin over the counts so a run cut short has every count
  return out.sort((a, b) => a.from - b.from || a.players - b.players)
}
