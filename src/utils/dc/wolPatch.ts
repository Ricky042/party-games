// War of Light's card and rule overlay. One mechanism for two users:
//   - the simulator's patches (src/sim/dc/patch.ts), set with `setWlSimExtra`;
//   - the "War of Light Balanced" expansion (docs/games/dc-wol-balanced.md): a room with st.wlPool 'balanced' plays War of
//     Light's own cards with src/data/wolBalanced.json's patch laid over them. `syncWlPool(st)` switches the live card objects
//     to the room's pool; with the pool absent every card and rule is as War of Light prints it (src/data/dcWolCards.ts is
//     never written, and neither are WL_RULES / WL_LEVERS's defaults).
// Cards keep their ids (the nets, the learned values and the bots' tables are keyed by id): a cut card is `copies: 0`, a new
// card takes a cut card's id. This module imports only data, so core.ts can import it without a cycle; the rule objects and
// the bots' caches register themselves (`bindWlRules`, `onWlPatchChange`).
import { WL_BACKS, WL_COMMANDERS, WL_HEROES, WL_INFO_KEYS, WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_VP, heroText, type WlColour } from '../../data/dcWolCards'
import { WOLB } from '../../data/wolBalanced'
import { WLB_VILLAINS } from '../../data/wolbVillains'
import type { DcCard } from '../../types/dc'
import { WLB_RULES, type WlbRule } from './wolbRules'

type Obj = Record<string, number>
export interface WlPatch {
  name?: string
  why?: string
  /** top-level numbers and words of a card; under `wl` each key given replaces that key whole (fx, madness, on, use, dredge…);
   *  null deletes the key */
  cards?: Record<string, Partial<Pick<DcCard, 'cost' | 'copies' | 'vp' | 'name' | 'text' | 'type'>> & {
    /** War of Light Balanced: a card's flags and its Black Lantern link (null deletes) */
    attack?: true | null; defense?: true | null; ongoing?: true | null; blBack?: string | null; blFront?: string | null
    wl?: Record<string, unknown> }>
  /** War of Light Balanced: a hero's name and colour (its text follows its commander's card) */
  heroes?: Record<string, { name?: string; colour?: WlColour }>
  /** one value at a path inside a card */
  set?: { id: string; path: string; value: unknown }[]
  /** WL_RULES (koTax, sweep, colourCap…), WL_LEVERS (vpPerTurn, vpStep, drawCap…), and the Victory Point's cost and copies */
  rules?: Record<string, number> & { vpCost?: number; vpCopies?: number }
  /** how the lab's patch stage tests it: the hero or card it is about (else the whole game only) */
  test?: { hero?: string; card?: string }
}

const ALL: DcCard[] = [...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WLB_VILLAINS, ...WL_COMMANDERS, WL_VP]
const BY_ID = new Map(ALL.map(c => [c.id, c]))
const PRISTINE = JSON.stringify(ALL)
const PRISTINE_BY_ID = new Map((JSON.parse(PRISTINE) as DcCard[]).map(c => [c.id, c]))
const HEROES_PRISTINE = JSON.stringify(WL_HEROES)
const WL_KEYS = new Set(WL_INFO_KEYS)

// the rule objects (wol.ts, wolLevers.ts bind theirs) and what they were as shipped
const ruleObjs: { live: Obj; shipped: Obj }[] = []
/** A rule object whose keys a patch's `rules` may set; the values now are what "as shipped" means. */
export function bindWlRules(live: object) { ruleObjs.push({ live: live as Obj, shipped: { ...(live as Obj) } }) }
bindWlRules(WLB_RULES)
/** A War of Light Balanced rule is on: the room is Balanced and the rule's number is above 0 (src/utils/dc/wolbRules.ts). */
export const wlb = (st: { wol?: unknown; wlPool?: string } | null | undefined, k: WlbRule): boolean => wlbOn(st) && WLB_RULES[k] > 0

// the caches the bots and nets build from card data (each registers its own clearer)
const listeners: ((ids?: ReadonlySet<string>) => void)[] = []
export function onWlPatchChange(cb: (ids?: ReadonlySet<string>) => void) { listeners.push(cb) }
const forget = (ids?: ReadonlySet<string>) => { for (const l of listeners) l(ids) }

let touched = new Set<string>()
let poolKey = 'wol'
let extra: WlPatch | null = null
let active: WlPatch | null = null

/** The patch in force: Balanced's (when the room is Balanced) with the simulator's laid on top; null: the game as shipped. */
export const activeWlPatch = (): WlPatch | null => active
/** A card as it is now and as War of Light prints it. */
export const patchedCard = (id: string): DcCard => { const c = BY_ID.get(id); if (!c) throw new Error(`patch: no card ${id}`); return c }
export const pristineCard = (id: string): DcCard => { const c = PRISTINE_BY_ID.get(id); if (!c) throw new Error(`patch: no card ${id}`); return c }
export const wlbOn = (st: { wol?: unknown; wlPool?: string } | null | undefined): boolean => !!st?.wol && st.wlPool === 'balanced'
/** The cards the patch in force has remade: renamed from what War of Light prints (their art, pills and the artifact differ). */
export const wlbRemade = (): Set<string> => new Set(ALL.filter(c => c.name !== PRISTINE_BY_ID.get(c.id)?.name).map(c => c.id))

/** Merge two patches (b over a): a card's keys merge, `wl` keys replace one by one, rules merge, `set`s append. */
export function mergeWlPatch(a: WlPatch | null, b: WlPatch | null): WlPatch | null {
  if (!a) return b
  if (!b) return a
  const cards: NonNullable<WlPatch['cards']> = { ...a.cards }
  for (const [id, ch] of Object.entries(b.cards ?? {})) {
    const was = cards[id]
    cards[id] = was ? { ...was, ...ch, ...(was.wl || ch.wl ? { wl: { ...was.wl, ...ch.wl } } : {}) } : ch
  }
  return { ...a, ...b, cards, set: [...(a.set ?? []), ...(b.set ?? [])], rules: { ...a.rules, ...b.rules } as WlPatch['rules'] }
}

const idsOf = (p: WlPatch | null) => new Set([...Object.keys(p?.cards ?? {}), ...(p?.set ?? []).map(s => s.id), ...(p?.rules?.vpCost !== undefined || p?.rules?.vpCopies !== undefined ? [WL_VP.id] : [])])

function restore() {
  const fresh = JSON.parse(PRISTINE) as DcCard[]
  fresh.forEach((f, i) => {
    const c = ALL[i] as unknown as Record<string, unknown>
    for (const k of Object.keys(c)) delete c[k]
    Object.assign(c, f)
  })
  const heroes = JSON.parse(HEROES_PRISTINE) as typeof WL_HEROES
  heroes.forEach((f, i) => {
    const h = WL_HEROES[i] as unknown as Record<string, unknown>
    for (const k of Object.keys(h)) delete h[k]
    Object.assign(h, f)
  })
  for (const r of ruleObjs) Object.assign(r.live, r.shipped)
}

function put(p: WlPatch | null) {
  restore()
  const was = touched
  touched = idsOf(p); active = p
  if (p) {
    for (const [id, ch] of Object.entries(p.cards ?? {})) {
      const c = BY_ID.get(id)
      if (!c) throw new Error(`patch: no card ${id}`)
      const { wl, ...top } = ch
      const cr = c as unknown as Record<string, unknown>
      for (const [k, v] of Object.entries(top)) { if (v === null) delete cr[k]; else cr[k] = v }
      if (wl) {
        if (!c.wl) throw new Error(`patch: ${id} has no wl`)
        const w = c.wl as unknown as Record<string, unknown>
        for (const [k, v] of Object.entries(wl)) {
          if (!WL_KEYS.has(k)) throw new Error(`patch: ${id} has no wl key ${k}`)
          if (v === null) delete w[k]; else w[k] = v
        }
      }
    }
    for (const { id, path, value } of p.set ?? []) {
      const c = BY_ID.get(id)
      if (!c) throw new Error(`patch: no card ${id}`)
      const keys = path.split('.')
      let at = c as unknown as Record<string, unknown>
      for (const k of keys.slice(0, -1)) {
        if (at[k] === undefined || at[k] === null) throw new Error(`patch: ${id} has no ${path}`)
        at = at[k] as Record<string, unknown>
      }
      at[keys[keys.length - 1]] = value
    }
    const { vpCost, vpCopies, ...rules } = p.rules ?? {}
    for (const [k, v] of Object.entries(rules)) for (const r of ruleObjs) if (k in r.live) r.live[k] = v
    if (vpCost !== undefined) WL_VP.cost = vpCost
    if (vpCopies !== undefined) WL_VP.copies = vpCopies
    // the heroes: names and colours patched, and every hero's text from its commander as it now stands
    for (const [id, ch] of Object.entries(p.heroes ?? {})) {
      const h = WL_HEROES.find(x => x.id === id)
      if (!h) throw new Error(`patch: no hero ${id}`)
      if (ch.name !== undefined) h.name = ch.name
      if (ch.colour !== undefined) h.wl.colour = ch.colour
    }
    for (const h of WL_HEROES) { const c = BY_ID.get(h.cmd); if (c) h.text = heroText(c) }
  }
  const all = new Set([...was, ...touched])
  if (all.size) forget(all)
}

let balancedOverride: WlPatch | null = null
const balancedPatch = (): WlPatch | null => balancedOverride ?? (Object.keys(WOLB.patch).length ? WOLB.patch as WlPatch : null)
const recompute = () => put(mergeWlPatch(poolKey === 'balanced' ? balancedPatch() : null, extra))

/** Put the live cards and rules in the room's pool. Cheap when nothing changes: called wherever a state is read or run. */
export function syncWlPool(st: { wol?: unknown; wlPool?: string } | null | undefined) {
  const key = wlbOn(st) ? 'balanced' : 'wol'
  if (key === poolKey) return
  poolKey = key
  recompute()
}

/** Tests only: stand in for src/data/wolBalanced.json's patch (null: back to the file's). */

export function setBalancedOverride(p: WlPatch | null) { balancedOverride = p; recompute() }

/** The simulator's patch, laid over the pool's (null: none). */
export function setWlSimExtra(p: WlPatch | null) { extra = p; recompute() }
export const wlSimExtra = (): WlPatch | null => extra
export const wlPoolKey = (): string => poolKey
