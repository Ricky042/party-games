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

export interface Patch {
  name?: string
  why?: string
  cards?: Record<string, Partial<Pick<DcCard, 'cost' | 'copies' | 'vp'>> & { wl?: Record<string, unknown> }>
  set?: { id: string; path: string; value: unknown }[]
  rules?: Partial<typeof WL_RULES> & { vpCost?: number; vpCopies?: number }
  /** how the lab's patch stage tests it: the hero or card it is about (else the whole game only) */
  test?: { hero?: string; card?: string }
}

const ALL: DcCard[] = [...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS, WL_VP]
const BY_ID = new Map(ALL.map(c => [c.id, c]))
const PRISTINE = JSON.stringify(ALL)
const RULES0 = { ...WL_RULES }

/** Every card and rule as the game ships them. */
export function resetPatch() {
  const fresh = JSON.parse(PRISTINE) as DcCard[]
  fresh.forEach((f, i) => {
    const c = ALL[i] as unknown as Record<string, unknown>
    for (const k of Object.keys(c)) delete c[k]
    Object.assign(c, f)
  })
  Object.assign(WL_RULES, RULES0)
}

export function applyPatch(patch: Patch) {
  resetPatch()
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
  Object.assign(WL_RULES, rules)
  if (vpCost !== undefined) WL_VP.cost = vpCost
  if (vpCopies !== undefined) WL_VP.copies = vpCopies
}

export const loadPatch = (file: string): Patch => JSON.parse(readFileSync(file, 'utf8')) as Patch
