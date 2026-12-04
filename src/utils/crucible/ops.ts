// Crucible's interpreter: essence sums, paying, and running a card's ops on the active player. Everything works on a
// state the caller has already copied. A move carries its answers (CrChoice); a missing answer is filled the same way on
// every phone (autoAny, autoConvert…), so a bot and a player who leaves a choice to the game get the same thing.
import { COLOURS, crCard, ESSES, pipCount } from '../../data/crucible'
import type { CrApparatus, CrCommission, CrCond, CrOp, Ess, Pips } from '../../data/crucible'
import type { CrPlayer, CrState, CrTurn, EssMap } from '../../types/crucible'

export const CR_HAND = 5
export const CR_SLOTS = 5
export const CR_KEEP = 2
export const CR_RESERVE = 8
export const CR_BANK = 3
export const CR_WARD_MAX = 2
export const CR_SOUR_MAX = 2

// ── Randomness: one seed in the room; whoever's move shuffles moves it on ──
export function nextRand(seed: number): [number, number] {
  let t = (seed + 0x6d2b79f5) | 0
  const s = t
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}
export function shuffleSt<T>(st: CrState, arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const [r, n] = nextRand(st.seed); st.seed = n
    const j = Math.floor(r * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ── Essence ──
export const emptyEss = (): EssMap => ({ ember: 0, tide: 0, bloom: 0, gold: 0 })
export const essTotal = (m: EssMap) => m.ember + m.tide + m.bloom + m.gold
const most = (m: EssMap, from: readonly Ess[] = ESSES): Ess => [...from].sort((a, b) => m[b] - m[a] || ESSES.indexOf(b) - ESSES.indexOf(a))[0]

/** An order's need after Ease: the biggest colour needs come down first; never Gold. */
export function eased(need: Pips, ease: number): EssMap {
  const n: EssMap = { ember: need.ember ?? 0, tide: need.tide ?? 0, bloom: need.bloom ?? 0, gold: need.gold ?? 0 }
  for (let i = 0; i < ease; i++) {
    const c = most(n, COLOURS)
    if (n[c] <= 0) break
    n[c]--
  }
  return n
}

/** What paying `cost` takes from `pool`: the exact essences, then `any` from the most plentiful (Gold kept last). A given
 *  `pay` is used as it is if it covers the cost. Null when it can't be paid. */
export function payFrom(pool: EssMap, cost: Pips, pay?: Partial<EssMap>): EssMap | null {
  const take = emptyEss()
  if (pay) {
    for (const e of ESSES) take[e] = pay[e] ?? 0
    for (const e of ESSES) if (take[e] < (cost[e] ?? 0) || take[e] > pool[e]) return null
    return essTotal(take) === pipCount(cost) ? take : null
  }
  for (const e of ESSES) { take[e] = cost[e] ?? 0; if (take[e] > pool[e]) return null }
  for (let i = 0; i < (cost.any ?? 0); i++) {
    const left = emptyEss()
    for (const e of ESSES) left[e] = pool[e] - take[e]
    const order: Ess[] = ['ember', 'tide', 'bloom', 'gold']
    const e = order.filter(x => left[x] > 0).sort((a, b) => left[b] - left[a] || order.indexOf(a) - order.indexOf(b))[0]
    if (!e) return null
    take[e]++
  }
  return take
}
export const canPay = (pool: EssMap, cost: Pips) => payFrom(pool, cost) !== null
export const subEss = (pool: EssMap, take: EssMap) => { for (const e of ESSES) pool[e] -= take[e] }

/** Can this player deliver this order now (essence and condition; not the once-a-turn limit)? */
export function canDeliver(st: CrState, p: CrPlayer, c: CrCommission): boolean {
  if (c.cond && !condHolds(st, p, c.cond)) return false
  const n = eased(c.need, st.turn?.pid === p.id ? st.turn.ease : 0)
  return ESSES.every(e => p.pool[e] >= n[e])
}

// ── Players and turns ──
export const vpOf = (p: CrPlayer) => p.delivered.reduce((n, d) => n + d.vp, 0)
export const seated = (st: CrState) => st.seatOrder.map(id => st.players[id]).filter(Boolean)
export const wardOf = (p: CrPlayer) => Math.min(CR_WARD_MAX, p.apparatus.reduce((n, id) => n + ((crCard(id) as CrApparatus).ward ?? 0), 0))
export const keepCap = (st: CrState, p: CrPlayer) => CR_KEEP + p.apparatus.reduce((n, id) => n + ((crCard(id) as CrApparatus).keep ?? 0), 0) + (st.turn?.pid === p.id ? st.turn.keep : 0)
export const reserveCap = (p: CrPlayer) => CR_RESERVE + p.apparatus.reduce((n, id) => n + ((crCard(id) as CrApparatus).reserve ?? 0), 0)
export const holdsPrivate = (p: CrPlayer) => p.reserve.some(id => { const c = crCard(id); return c.kind === 'commission' })

export function newTurn(pid: string, taken: Record<string, number>, crucibleStart: number, sour: number): CrTurn {
  return { pid, taken, played: [], made: emptyEss(), keep: 0, ease: 0, delivered: false, spoiled: [], tapped: [], fired: [], sourLeft: sour, crucibleStart }
}

/** Draw from the deck. Never a reshuffle in the middle of a turn: an empty deck just stops the draw. */
export function drawCards(p: CrPlayer, n: number) {
  for (let i = 0; i < n && p.deck.length; i++) p.hand.push(p.deck.shift()!)
}
/** The hand for next turn: the discard pile is shuffled in only now. */
export function drawHand(st: CrState, p: CrPlayer) {
  while (p.hand.length < CR_HAND) {
    if (!p.deck.length) {
      if (!p.discard.length) break
      p.deck = shuffleSt(st, p.discard); p.discard = []
    }
    p.hand.push(p.deck.shift()!)
  }
}

export function condHolds(st: CrState, p: CrPlayer, c: CrCond): boolean {
  const t = st.turn?.pid === p.id ? st.turn : null
  if ('chain' in c) return (t?.made[c.chain] ?? 0) > 0
  if ('playedMin' in c) return Math.max(0, (t?.played.length ?? 0) - 1) >= c.playedMin
  if ('reservePrivate' in c) return holdsPrivate(p)
  if ('crucibleMin' in c) return (t?.crucibleStart ?? essTotal(p.pool)) >= c.crucibleMin
  if ('deliveredLastTurn' in c) return p.deliveredLast
  return (t?.spoiled.length ?? 0) > 0
}

// ── What a player is after (the answers filled in when a move leaves them out; the bot uses them too) ──

/** The order this player is working toward: the best VP of those they could reach, weighted by how far off it is. */
export function targetOrder(st: CrState, p: CrPlayer): CrCommission | null {
  const orders = [...st.board.map(b => b.id), ...p.reserve].map(crCard).filter((c): c is CrCommission => c.kind === 'commission')
  let best: CrCommission | null = null, bestScore = -Infinity
  for (const c of orders) {
    const n = eased(c.need, st.turn?.pid === p.id ? st.turn.ease : 0)
    const short = ESSES.reduce((s, e) => s + Math.max(0, n[e] - p.pool[e]), 0)
    const score = c.vp - short * 1.2
    if (score > bestScore) { best = c; bestScore = score }
  }
  return best
}
/** What the target order still lacks, per essence. */
export function shortfall(st: CrState, p: CrPlayer): EssMap {
  const c = targetOrder(st, p)
  const out = emptyEss()
  if (!c) return out
  const n = eased(c.need, st.turn?.pid === p.id ? st.turn.ease : 0)
  for (const e of ESSES) out[e] = Math.max(0, n[e] - p.pool[e])
  return out
}
export function autoAny(st: CrState, p: CrPlayer): Ess {
  const s = shortfall(st, p)
  return essTotal(s) > 0 ? most(s) : 'gold'
}
/** A convert's from and to: out of the essence the target needs least, into what it lacks most. Null: nothing worth it. */
export function autoConvert(st: CrState, p: CrPlayer): { from: Ess; to: Ess } | null {
  const s = shortfall(st, p)
  if (essTotal(s) === 0) return null
  const to = most(s)
  const c = targetOrder(st, p)
  const need = c ? eased(c.need, 0) : emptyEss()
  const spare = emptyEss()
  for (const e of ESSES) spare[e] = e === to ? 0 : Math.max(0, p.pool[e] - need[e])
  if (essTotal(spare) === 0) return null
  return { from: most(spare), to }
}
/** Spoil's target: the foe with the most VP among those you may Spoil (as many VP as you or more, not yet Spoiled). */
export function spoilTargets(st: CrState, pid: string): string[] {
  const me = st.players[pid]
  return seated(st).filter(f => f.id !== pid && vpOf(f) >= vpOf(me) && !(st.turn?.spoiled ?? []).includes(f.id)).map(f => f.id)
}

// ── Running ops ──

export interface CrChoice {
  /** each `any` made, in order */
  any?: Ess[]
  from?: Ess
  to?: Ess
  target?: string
  /** essence given up to `lose` */
  lose?: Ess[]
}

export interface RunCtx { ch: CrChoice; anyAt: number; loseAt: number; madeHere: Set<Ess>; log: string[] }
export const newCtx = (ch: CrChoice = {}): RunCtx => ({ ch, anyAt: 0, loseAt: 0, madeHere: new Set(), log: [] })

function addEss(st: CrState, p: CrPlayer, e: Ess, n: number, ctx: RunCtx) {
  for (let i = 0; i < n; i++) {
    if (st.turn && st.turn.pid === p.id && st.turn.sourLeft > 0) { st.turn.sourLeft--; continue }
    p.pool[e]++
    ctx.madeHere.add(e)
  }
}

/** Run ops for the active player (st.turn.pid), changing st. */
export function runOps(st: CrState, pid: string, fx: CrOp[], ctx: RunCtx) {
  const p = st.players[pid]
  for (const o of fx) {
    if ('make' in o) {
      for (const e of ESSES) if (o.make[e]) addEss(st, p, e, o.make[e]!, ctx)
      for (let i = 0; i < (o.make.any ?? 0); i++) {
        const want = ctx.ch.any?.[ctx.anyAt++]
        addEss(st, p, want && ESSES.includes(want) ? want : autoAny(st, p), 1, ctx)
      }
    } else if ('draw' in o) drawCards(p, o.draw)
    else if ('lose' in o) {
      for (let i = 0; i < o.lose; i++) {
        const want = ctx.ch.lose?.[ctx.loseAt++]
        const e = want && p.pool[want] > 0 ? want : (ESSES.filter(x => p.pool[x] > 0).sort((a, b) => p.pool[b] - p.pool[a])[0])
        if (e) p.pool[e]--
      }
    } else if ('convert' in o) {
      const auto = autoConvert(st, p)
      const from = ctx.ch.from ?? auto?.from, to = ctx.ch.to ?? auto?.to
      if (!from || !to || from === to) continue
      const { n, ratio } = o.convert
      if (ratio) {
        if (p.pool[from] >= ratio[0]) { p.pool[from] -= ratio[0]; p.pool[to] += ratio[1] }
      } else {
        const k = n === 'all' ? p.pool[from] : Math.min(n, p.pool[from])
        p.pool[from] -= k; p.pool[to] += k
      }
    } else if ('spoil' in o) spoil(st, pid, o.spoil, ctx)
    else if ('keep' in o) { if (st.turn) st.turn.keep += o.keep }
    else if ('ease' in o) { if (st.turn) st.turn.ease += o.ease }
    else if (condHolds(st, p, o.if)) runOps(st, pid, o.then, ctx)
  }
}

function spoil(st: CrState, pid: string, s: { curdle?: number; sour?: number }, ctx: RunCtx) {
  const ok = spoilTargets(st, pid)
  const target = ctx.ch.target && ok.includes(ctx.ch.target) ? ctx.ch.target
    : [...ok].sort((a, b) => vpOf(st.players[b]) - vpOf(st.players[a]) || essTotal(st.players[b].pool) - essTotal(st.players[a].pool))[0]
  if (!target || !st.turn) return
  const f = st.players[target]
  const ward = wardOf(f)
  const curdle = Math.max(0, (s.curdle ?? 0) - ward), sour = Math.max(0, (s.sour ?? 0) - ward)
  for (let i = 0; i < curdle; i++) { const e = most(f.pool); if (f.pool[e] > 0) f.pool[e]-- }
  f.sour = Math.min(CR_SOUR_MAX, f.sour + sour)
  st.turn.spoiled.push(target)
  ctx.log.push(`spoiled ${f.name}${curdle ? `: Curdle ${curdle}` : ''}${sour ? `${curdle ? ',' : ':'} Sour ${sour}` : ''}${ward && (s.curdle || s.sour) ? ' (Ward)' : ''}`)
  fireAfter(st, pid, 'spoil', 0, ctx)
}

/** An Apparatus's `after` (once a turn each). */
export function fireAfter(st: CrState, pid: string, on: 'deliver' | 'spoil' | 'recruit', size: number, ctx: RunCtx) {
  const p = st.players[pid]
  if (!st.turn) return
  for (const id of p.apparatus) {
    const a = crCard(id) as CrApparatus
    if (!a.after || a.after.on !== on || st.turn.fired.includes(id)) continue
    if (a.after.maxSize !== undefined && size > a.after.maxSize) continue
    st.turn.fired.push(id)
    runOps(st, pid, a.after.fx, ctx)
  }
}
