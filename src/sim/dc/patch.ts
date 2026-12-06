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
//
// The mechanism lives in src/utils/dc/wolPatch.ts (shared with War of Light Balanced, whose own patch is laid under this one
// when the game being played is a Balanced room). A simulator patch is laid ON TOP of the room's pool, so a candidate is
// tested against Balanced as it stands.
import { readFileSync } from 'node:fs'
import { WL_VP } from '../../data/dcWolCards'
import { Net } from '../../utils/dc/ml/net'
import { activeWlPatch, patchedCard, pristineCard, setWlSimExtra, type WlPatch } from '../../utils/dc/wolPatch'

export type Patch = WlPatch
export { patchedCard, pristineCard }

Net.track()
void WL_VP

/** The patch in force: the pool's with the simulator's on top (null: the game as shipped). */
export const currentPatch = (): Patch | null => activeWlPatch()

/** The simulator's patch goes off (the room's pool stays). */
export function resetPatch() { setWlSimExtra(null) }

export function applyPatch(patch: Patch) { setWlSimExtra(patch) }

export const loadPatch = (file: string): Patch => JSON.parse(readFileSync(file, 'utf8')) as Patch
