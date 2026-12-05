// What the tuner tries on a card, in order: its cost and copies, then its numbers, then a whole line, then a hand-written
// makeover (reworks.json). A card climbs a rung when every candidate there has been tried and none accepted. Every candidate is
// a patch of whole keys (`cost`, `copies`, `wl.fx`, `wl.madness`…), built against the card as the composite has it now,
// and measured against the printed card for its budget. Pure: no games.
import type { WlOp, WlInfo, WlTrigger, WlUse } from '../../../data/dcWolCards'
import type { DcCard } from '../../../types/dc'
import type { Patch } from '../patch'
import { opValue, swapsFor, type LibOp } from './library'

export type Rung = 'cost' | 'number' | 'line' | 'makeover'
export const RUNGS: Rung[] = ['cost', 'number', 'line', 'makeover']
export type Dir = 'nerf' | 'buff'

export interface Cand {
  /** unique: `<card>|<label>` or `rule|<key>=<value>` */
  id: string
  rung: Rung | 'rule'
  dir: Dir
  card?: string
  label: string
  patch: Patch
  /** the cards and rules it touches (merge.ts patchKeys) */
  keys: string[]
}

/** A hand-written makeover for a card (src/sim/dc/rebalance/reworks.json holds a list of these). */
export interface Rework { card: string; label?: string; why?: string; cost?: number; copies?: number; wl?: Record<string, unknown> }

export interface Tried { k: string; at: number; retried?: boolean }
export interface Ladder { /** a number on a card that the printed one has no counterpart for (an added or swapped op): its value when first seen, so it cannot drift past the budget from there */ intro?: Record<string, number>; id: string; rung: Rung; tried: Tried[]; accepted: string[]; status: 'open' | 'spent' | 'wanted' }
export const newLadder = (id: string): Ladder => ({ id, rung: 'cost', tried: [], accepted: [], status: 'open' })

/** A rejected candidate is tried once more after this many accepts. */
export const RETRY_AFTER = 3
/** A number may move this far from its printed value, a cost this far. */
export const BUDGET = 2

type Top = 'fx' | 'madness' | 'defend' | 'on' | 'use'
const TOPS: Top[] = ['fx', 'madness', 'defend', 'on', 'use']

// ── reading and writing the op lists inside a card's `wl` ──
function opsAt(wl: WlInfo, top: Top, sub: number | undefined): WlOp[] | undefined {
  if (top === 'on') return wl.on?.[sub ?? 0]?.ops
  if (top === 'use') return wl.use?.ops
  return wl[top]
}
/** The new value of the `wl` key `top` with its op list replaced (null: the key goes). */
function withOps(wl: WlInfo, top: Top, sub: number | undefined, ops: WlOp[]): unknown {
  if (top === 'on') {
    const on = (wl.on ?? []).map((t, i): WlTrigger | null => (i === (sub ?? 0) ? (ops.length ? { ...t, ops } : null) : t)).filter((t): t is WlTrigger => !!t)
    return on.length ? on : null
  }
  if (top === 'use') return ops.length && wl.use ? ({ ...wl.use, ops } as WlUse) : null
  if (top === 'fx') return ops
  return ops.length ? ops : null
}

/** Edit the op at `path` (indices and then/else steps, as walk gives them); `f` returns the new op or null to remove it. An
 *  `if` or `devour` left with nothing to do goes too. */
export function editOp(ops: readonly WlOp[], path: readonly string[], f: (o: WlOp) => WlOp | null): WlOp[] {
  const idx = Number(path[0]), o = ops[idx]
  const swap = (n: WlOp | null) => (n ? ops.map((x, j) => (j === idx ? n : x)) : ops.filter((_x, j) => j !== idx))
  if (path.length === 1) return swap(f(o))
  const key = path[1] as 'then' | 'else'
  const inner = editOp((o as unknown as Record<string, WlOp[]>)[key] ?? [], path.slice(2), f)
  if (inner.length) return swap({ ...o, [key]: inner } as WlOp)
  if (key === 'then') return swap(null)
  const { else: _e, ...rest } = o as WlOp & { else?: WlOp[] }
  return swap(rest as WlOp)
}

interface Leaf {
  top: Top
  sub?: number
  /** to the op: indices and then/else steps */
  path: string[]
  /** the field a number lives in: 'n', 'max', 'costMax', or a condition's key ('c.tithe', 'c.min') */
  field: string
  /** the op kind it lives in (a leaf matches the printed one only if this is the same) */
  op: string
  value: number
  /** amount: nerf takes 1 off; cond: nerf makes the condition harder by `step` */
  kind: 'amount' | 'cond'
  step: number
  /** the op goes when this reaches 0 */
  removable: boolean
  /** a stand-in for the floor of a cond */
  floor: number
}

function walk(ops: readonly WlOp[], top: Top, sub: number | undefined, prefix: string[], out: Leaf[]) {
  ops.forEach((o, i) => {
    const path = [...prefix, String(i)]
    const leaf = (field: string, value: number | undefined, kind: Leaf['kind'], step = 1, removable = false, floor = 1) => {
      if (typeof value === 'number') out.push({ top, sub, path, field, op: o.k, value, kind, step, removable, floor })
    }
    switch (o.k) {
      case 'power': leaf('n', o.n, 'amount', 1, true, 0); leaf('max', o.max, 'amount', 1, false, 1); break
      case 'draw': leaf('n', o.n, 'amount', 1, true, 0); leaf('max', o.max, 'amount', 1, false, 1); break
      case 'surveil': case 'mill': leaf('n', o.n, 'amount', 1, true, 0); break
      case 'resurrect': leaf('n', o.n, 'amount', 1, false, 1); break
      case 'gain': if (o.costMax > 0) leaf('costMax', o.costMax, 'amount', 1, false, 1); break
      case 'play': leaf('costMax', o.costMax, 'amount', 1, false, 1); break
      case 'devour': leaf('n', o.n, 'cond', 1, false, 1); walk(o.then, top, sub, [...path, 'then'], out); break
      case 'discard': case 'destroy': if (o.then) walk(o.then, top, sub, [...path, 'then'], out); break
      case 'if': {
        const c = o.c as Record<string, number>
        if ('delirium' in c) leaf('c.delirium', c.delirium, 'cond', 1, false, 1)
        else if ('mill' in c) leaf('c.mill', c.mill, 'cond', 1, false, 1)
        else if ('tithe' in c) leaf('c.tithe', c.tithe, 'cond', 2, false, 2)
        else if ('cryptMin' in c) leaf('c.cryptMin', c.cryptMin, 'cond', 1, false, 1)
        else if ('mem' in c) leaf('c.min', c.min ?? 1, 'cond', 1, false, 1)
        walk(o.then, top, sub, [...path, 'then'], out)
        if (o.else) walk(o.else, top, sub, [...path, 'else'], out)
        break
      }
      default: break
    }
  })
}

/** Every number a card has that a candidate may move. */
export function leavesOf(wl: WlInfo): Leaf[] {
  const out: Leaf[] = []
  for (const top of TOPS) {
    if (top === 'on') (wl.on ?? []).forEach((t, i) => walk(t.ops, 'on', i, [], out))
    else { const ops = opsAt(wl, top, undefined); if (ops) walk(ops, top, undefined, [], out) }
  }
  return out
}

const same = (a: Leaf, b: Leaf) => a.op === b.op && a.top === b.top && a.sub === b.sub && a.field === b.field && a.path.join('.') === b.path.join('.')
const leafName = (l: Leaf) => `${l.top}${l.sub !== undefined ? `[${l.sub}]` : ''}.${l.path.join('.')}.${l.field}`

/** The op with the leaf's number changed (null: removed). */
function setLeaf(o: WlOp, l: Leaf, v: number): WlOp | null {
  if (v <= 0 && l.removable) return null
  if (l.field.startsWith('c.')) {
    const key = l.field.slice(2)
    return { ...o, c: { ...(o as { c: Record<string, unknown> }).c, [key]: v } } as WlOp
  }
  return { ...o, [l.field]: v } as WlOp
}

// ── the rungs ──
const cand = (card: string, rung: Rung, dir: Dir, label: string, patch: Patch): Cand => ({ id: `${card}|${rung}:${label}`, rung, dir, card, label: `${rung}:${label}`, patch, keys: [`card:${card}`] })

function costCands(current: DcCard, printed: DcCard, dir: Dir): Cand[] {
  const out: Cand[] = []
  const step = dir === 'nerf' ? 1 : -1
  for (const d of [1, 2]) {
    const cost = current.cost + step * d
    if (cost < 1 || cost > 10 || Math.abs(cost - printed.cost) > BUDGET) continue
    out.push(cand(current.id, 'cost', dir, `cost ${current.cost}→${cost}`, { cards: { [current.id]: { cost } } }))
  }
  const copies = current.copies + step * -1
  if (copies >= 1 && Math.abs(copies - printed.copies) <= BUDGET && (dir === 'buff' || current.copies >= 2)) {
    out.push(cand(current.id, 'cost', dir, `copies ${current.copies}→${copies}`, { cards: { [current.id]: { copies } } }))
  }
  return out
}

function numberCands(current: DcCard, printed: DcCard, dir: Dir, intro: Record<string, number>): Cand[] {
  const wl = current.wl, pw = printed.wl
  if (!wl) return []
  const pl = pw ? leavesOf(pw) : []
  const out: Cand[] = []
  for (const l of leavesOf(wl)) {
    const delta = (l.kind === 'amount' ? 1 : l.step) * (dir === 'nerf' ? (l.kind === 'amount' ? -1 : 1) : (l.kind === 'amount' ? 1 : -1))
    const v = l.value + delta
    if (l.kind === 'cond' && v < l.floor) continue
    if (l.kind === 'amount' && v < (l.removable ? 0 : l.floor)) continue
    const p = pl.find(x => same(x, l))
    const ik = `${leafName(l)}:${l.op}`
    if (!p && intro[ik] === undefined) intro[ik] = l.value
    const from = p ? p.value : intro[ik]
    if (Math.abs(v - from) > BUDGET) continue
    const ops = opsAt(wl, l.top, l.sub)!
    const next = editOp(ops, l.path, o => setLeaf(o, l, v))
    const patch: Patch = { cards: { [current.id]: { wl: { [l.top]: withOps(wl, l.top, l.sub, next) } } } }
    out.push(cand(current.id, 'number', dir, `${leafName(l)} ${l.value}→${v}${v <= 0 && l.removable ? ' (removed)' : ''}`, patch))
  }
  return out
}

const hasEffect = (wl: WlInfo, without?: Top) => TOPS.filter(t => t !== without).some(t => (t === 'fx' || t === 'madness' ? (wl[t]?.length ?? 0) > 0 : !!wl[t]))

function lineCands(current: DcCard, dir: Dir, lib: readonly LibOp[], ladder: Ladder): Cand[] {
  const wl = current.wl
  if (!wl || ladder.accepted.some(a => a.startsWith('line:'))) return []
  const out: Cand[] = []
  const fx = wl.fx ?? []
  const colour = wl.colour
  fx.forEach((op, i) => {
    const v = opValue(op, colour)
    if (dir === 'nerf') {
      if (fx.length > 1 || hasEffect(wl, 'fx')) {
        const next = fx.filter((_o, j) => j !== i)
        out.push(cand(current.id, 'line', dir, `drop fx.${i}`, { cards: { [current.id]: { wl: { fx: next } } } }))
      }
      for (const s of swapsFor(lib, op, v, 0.5, 2.5)) {
        out.push(cand(current.id, 'line', dir, `swap fx.${i} for ${s.op.k}(${s.from})`, { cards: { [current.id]: { wl: { fx: fx.map((o, j) => (j === i ? s.op : o)) } } } }))
      }
    } else {
      for (const s of swapsFor(lib, op, v, -2.5, -0.5)) {
        out.push(cand(current.id, 'line', dir, `swap fx.${i} for ${s.op.k}(${s.from})`, { cards: { [current.id]: { wl: { fx: fx.map((o, j) => (j === i ? s.op : o)) } } } }))
      }
    }
  })
  if (dir === 'nerf' && wl.madness?.length) {
    out.push(cand(current.id, 'line', dir, 'drop madness', { cards: { [current.id]: { wl: { madness: null } } } }))
    if (wl.madness.length > 1) wl.madness.forEach((_o, i) => out.push(cand(current.id, 'line', dir, `drop madness.${i}`, { cards: { [current.id]: { wl: { madness: wl.madness!.filter((_x, j) => j !== i) } } } })))
  }
  // a weak card with one line or none gets a second line from the library (worth 0.5 to 1.5)
  if (dir === 'buff' && fx.length <= 1) {
    const adds = lib.filter(l => l.value >= 0.5 && l.value <= 1.5 && !fx.some(o => JSON.stringify(o) === JSON.stringify(l.op))).sort((a, b) => Math.abs(a.value - 1) - Math.abs(b.value - 1)).slice(0, 2)
    for (const s of adds) out.push(cand(current.id, 'line', dir, `add ${s.op.k}(${s.from})`, { cards: { [current.id]: { wl: { fx: [...fx, s.op] } } } }))
  }
  return out
}

function makeoverCands(current: DcCard, dir: Dir, reworks: readonly Rework[]): Cand[] {
  return reworks.filter(r => r.card === current.id).map((r, i) => {
    const { card: _c, label, why: _w, ...patch } = r
    return cand(current.id, 'makeover', dir, label ?? `rework ${i + 1}`, { cards: { [current.id]: patch } })
  })
}

export interface LadderCtx {
  current: DcCard
  printed: DcCard
  dir: Dir
  reworks: readonly Rework[]
  lib: readonly LibOp[]
  /** accepts so far in the run (for retrying what was rejected long ago) */
  accepts: number
  /** at most this many candidates a round */
  per: number
}

/** The candidates this card has to try now, and its ladder moved on (rung, what's been tried, whether it wants a rework). */
export function ladderCandidates(l: Ladder, ctx: LadderCtx): { cands: Cand[]; ladder: Ladder } {
  const ladder: Required<Pick<Ladder, 'intro'>> & Ladder = { ...l, intro: { ...(l.intro ?? {}) }, tried: l.tried.map(t => ({ ...t })), accepted: [...l.accepted] }
  const eligible = (c: Cand) => {
    const t = ladder.tried.find(x => x.k === c.label)
    return !t || (!t.retried && ctx.accepts - t.at >= RETRY_AFTER)
  }
  for (let r = RUNGS.indexOf(ladder.rung); r < RUNGS.length; r++) {
    const rung = RUNGS[r]
    const all = rung === 'cost' ? costCands(ctx.current, ctx.printed, ctx.dir)
      : rung === 'number' ? numberCands(ctx.current, ctx.printed, ctx.dir, ladder.intro)
        : rung === 'line' ? lineCands(ctx.current, ctx.dir, ctx.lib, ladder)
          : makeoverCands(ctx.current, ctx.dir, ctx.reworks)
    const fresh = all.filter(eligible).slice(0, ctx.per)
    if (!fresh.length) continue
    ladder.rung = rung
    for (const c of fresh) {
      const t = ladder.tried.find(x => x.k === c.label)
      if (t) { t.retried = true; t.at = ctx.accepts } else ladder.tried.push({ k: c.label, at: ctx.accepts })
    }
    ladder.status = 'open'
    return { cands: fresh, ladder }
  }
  ladder.rung = 'makeover'
  ladder.status = ctx.reworks.some(r => r.card === ctx.current.id) ? 'spent' : 'wanted'
  return { cands: [], ladder }
}

/** A candidate was accepted: its card's ladder remembers it and starts over at the cost rung for the card as it now is. */
export function acceptOn(l: Ladder, label: string): Ladder {
  return { ...l, accepted: [...l.accepted, label], rung: 'cost', status: 'open' }
}

/** A merge was undone by the verify step: the card's ladder forgets it accepted this. */
export function undoAccept(l: Ladder, label: string): Ladder {
  const i = l.accepted.lastIndexOf(label)
  return i < 0 ? l : { ...l, accepted: l.accepted.filter((_x, j) => j !== i) }
}

// ── the rule levers ──
export type Rules = Record<string, number>
/** The values each lever is tried at, in seed order; `cur` is the composite's value now. */
export const LEVERS: { key: string; values: (cur: number) => number[] }[] = [
  { key: 'vpCost', values: () => [4, 5] },
  { key: 'vpCopies', values: () => [30, 40] },
  { key: 'sweep', values: () => [1, 3] },
  { key: 'cycleCost', values: () => [2] },
  { key: 'koTax', values: () => [2] },
  { key: 'svInGame', values: () => [7, 10] },
  { key: 'colourCap', values: () => [3] },
  { key: 'svSurcharge', values: cur => [cur - 1, cur + 1] },
  { key: 'weaponVp', values: () => [0, 2] },
  { key: 'vpPerTurn', values: () => [1, 2] },
  { key: 'vpStep', values: () => [1] },
  { key: 'drawCap', values: () => [6, 8] },
]

/** Up to `max` rule candidates: levers in `order` (the seed's, then the rest), each value not already in force and not yet tried
 *  at this composite (`tried`: `key=value`). */
export function ruleCandidates(cur: Rules, order: readonly string[], tried: ReadonlySet<string>, max: number): Cand[] {
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? order.length : i }
  const out: Cand[] = []
  for (const lv of [...LEVERS].sort((a, b) => rank(a.key) - rank(b.key))) {
    for (const v of lv.values(cur[lv.key] ?? 0)) {
      const label = `${lv.key}=${v}`
      if (v === (cur[lv.key] ?? 0) || v < 0 || tried.has(label)) continue
      out.push({ id: `rule|${label}`, rung: 'rule', dir: 'nerf', label: `rule:${label}`, patch: { rules: { [lv.key]: v } }, keys: [`rule:${lv.key}`] })
    }
  }
  // one value a lever a round, so the six are six different levers
  const seen = new Set<string>()
  return out.filter(c => { const k = c.keys[0]; if (seen.has(k)) return false; seen.add(k); return true }).slice(0, max)
}
