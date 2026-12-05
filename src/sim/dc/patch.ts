// A balance patch for the simulator only (the user, 2026-11-15: "change what you think is good within testing, nothing
// goes to main without my approval"). A patch is a JSON file under sim-out/patches/ that changes numbers on War of
// Light's card objects and the set's global rules IN THE PROCESS THAT LOADS IT, before a game is dealt. The card data
// in src/data/dcWolCards.ts is never written. `resetPatch` puts everything back, so one worker can test many patches.
//
//   { "name": "ss-cost5", "why": "…",
//     "cards": { "wlcStarSapphire": { "cost": 5 }, "wlZamaron": { "copies": 1, "wl": { "use": { … } } } },
//     "set":   [ { "id": "wlBleez", "path": "wl.fx.0.n", "value": 3 } ],
//     "rules": { "vpCost": 4, "vpCopies": 60, "sweep": 1, "cycleCost": 2, "koTax": 2, "svInGame": 7, "colourCap": 3,
//                  "svSurcharge": 2, "weaponVp": 0 } }
//
// `cards` merges: cost, copies, vp at the top; under `wl` each key given replaces that key whole (fx, madness, on, use,
// dredge…). `set` writes one value at a path. The text on the card is not kept in step: a patch is for measuring.
import { readFileSync } from 'node:fs'
import { WL_BACKS, WL_COMMANDERS, WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_VP } from '../../data/dcWolCards'
import type { DcCard } from '../../types/dc'
import { WL_RULES } from '../../utils/dcLogic'
import { WL_LEVERS } from '../../utils/dc/wolLevers'
import { clearCryptMemo } from '../../utils/dc/bots/crypt'
import { clearTagMemo } from '../../utils/dc/bots/expert'
import { clearCardFeatureCache } from '../../utils/dc/ml/features'
import { Net } from '../../utils/dc/ml/net'

export interface Patch {
  name?: string
  why?: string
  cards?: Record<string, Partial<Pick<DcCard, 'cost' | 'copies' | 'vp'>> & { wl?: Record<string, unknown> }>
  set?: { id: string; path: string; value: unknown }[]
  rules?: Partial<typeof WL_RULES> & Partial<typeof WL_LEVERS> & { vpCost?: number; vpCopies?: number }
  /** how the lab's patch stage tests it: the hero or card it is about (else the whole game only) */
  test?: { hero?: string; card?: string }
}

Net.track()
const ALL: DcCard[] = [...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS, WL_VP]
const BY_ID = new Map(ALL.map(c => [c.id, c]))
const PRISTINE = JSON.stringify(ALL)
const RULES0 = { ...WL_RULES }
const LEVERS0 = { ...WL_LEVERS }
const PRISTINE_BY_ID = new Map((JSON.parse(PRISTINE) as DcCard[]).map(c => [c.id, c]))

/** Forget what bots and nets worked out from card data for these cards (all when none are named). A patch changes the
 *  data in place, so a worker that plays one patch after another would otherwise read the last patch's numbers. */
export function clearCardCaches(ids?: ReadonlySet<string>) {
  clearCardFeatureCache(ids); Net.clearCardCaches(ids); clearTagMemo(ids); clearCryptMemo(ids)
}

/** The cards the patch now in force touches (what the next change has to forget as well). */
let touched = new Set<string>()
let current: Patch | null = null
// the Victory Point is a card of the net's card space (its cost is a feature), so changing its cost or copies is a card change too
const idsOf = (p: Patch | null) => new Set([...Object.keys(p?.cards ?? {}), ...(p?.set ?? []).map(s => s.id), ...(p?.rules?.vpCost !== undefined || p?.rules?.vpCopies !== undefined ? [WL_VP.id] : [])])

/** The patch in force (null: the game as shipped). */
export const currentPatch = (): Patch | null => current
/** A card as it is now (patched) and as the game ships it. */
export const patchedCard = (id: string): DcCard => { const c = BY_ID.get(id); if (!c) throw new Error(`patch: no card ${id}`); return c }
export const pristineCard = (id: string): DcCard => { const c = PRISTINE_BY_ID.get(id); if (!c) throw new Error(`patch: no card ${id}`); return c }

/** Every card and rule as the game ships them. */
export function resetPatch() {
  restore()
  const was = touched
  touched = new Set(); current = null
  // only the cards a patch touched have anything stale; none touched: nothing to forget
  if (was.size) clearCardCaches(was)
}

function restore() {
  const fresh = JSON.parse(PRISTINE) as DcCard[]
  fresh.forEach((f, i) => {
    const c = ALL[i] as unknown as Record<string, unknown>
    for (const k of Object.keys(c)) delete c[k]
    Object.assign(c, f)
  })
  Object.assign(WL_RULES, RULES0)
  Object.assign(WL_LEVERS, LEVERS0)
}

export function applyPatch(patch: Patch) {
  restore()
  const was = touched
  touched = idsOf(patch); current = patch
  for (const [id, ch] of Object.entries(patch.cards ?? {})) {
    const c = BY_ID.get(id)
    if (!c) throw new Error(`patch: no card ${id}`)
    const { wl, ...top } = ch
    Object.assign(c, top)
    if (wl) {
      const w = c.wl as unknown as Record<string, unknown>
      for (const [k, v] of Object.entries(wl)) { if (v === null) delete w[k]; else w[k] = v }
    }
  }
  for (const { id, path, value } of patch.set ?? []) {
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
  const { vpCost, vpCopies, ...rules } = patch.rules ?? {}
  const { vpPerTurn, vpStep, drawCap, ...plain } = rules
  Object.assign(WL_RULES, plain)
  Object.assign(WL_LEVERS, { ...(vpPerTurn !== undefined ? { vpPerTurn } : {}), ...(vpStep !== undefined ? { vpStep } : {}), ...(drawCap !== undefined ? { drawCap } : {}) })
  if (vpCost !== undefined) WL_VP.cost = vpCost
  if (vpCopies !== undefined) WL_VP.copies = vpCopies
  clearCardCaches(new Set([...was, ...touched]))
}

export const loadPatch = (file: string): Patch => JSON.parse(readFileSync(file, 'utf8')) as Patch
