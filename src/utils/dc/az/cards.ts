// War of Light "az" (docs/az.md, S4): every card a War of Light game can hold, in a fixed order, each described by its
// data and never by a learned id alone, so a patched or new card means something at once. The ideas are the v4 net's
// (src/utils/dc/ml/features.ts, frozen), copied and widened: no hand-written labels (`role`, the commander "suits"
// guess), the Black Lantern side a front flips into, the First Appearance and every Super-Villain's engine-coded passive.
//
// A card's row: PLAIN plain columns, then BUCKETS signed hash buckets over every leaf of its `wl` effect tree at two
// granularities (the full path, and the op plus field alone). A new op kind or field lands in some bucket by itself.
// What the engine's own code does for a card (a Super-Villain's passive, a commander, a starter, a Weakness) gets the
// card's id hashed in as well. Sim and training only: the app never loads az.
import { PUNCH, VULNERABILITY, WEAKNESS, dcCard } from '../../../data/dcCards'
import { WL_BACKS, WL_COMMANDERS, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_VP, type WlColour } from '../../../data/dcWolCards'
import type { DcCard, DcCardType } from '../../../types/dc'
import { WL_RULES } from '../wol'

export const TYPES: readonly DcCardType[] = ['hero', 'villain', 'superPower', 'equipment', 'location', 'starter', 'weakness', 'none']
export const COLOURS: readonly WlColour[] = ['yellow', 'black', 'red', 'white', 'blue', 'violet', 'orange', 'indigo', 'green']
const VP_KINDS = ['madness', 'undying', 'mill', 'delirium', 'locations', 'types']

/** plain columns (with spare ones at the end), then the hashed buckets: the card MLP's input (net v5: 304 → 256 → 256 → 96) */
export const PLAIN = 64
export const BUCKETS = 240
export const CARD_DIM = PLAIN + BUCKETS

/** FNV-1a, 32 bits */
export function fnv(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

function hashInto(out: Float32Array, token: string, value: number) {
  const h = fnv(token)
  out[PLAIN + (h % BUCKETS)] += (h & 0x80000000 ? -1 : 1) * value
}

/** Every leaf of an effect tree, as (path, short, value). Arrays of ops carry the op kind `k` into the path. The
 *  `label` of an ability is prose (the screen's), so it is left out. */
function walk(v: unknown, path: string, short: string, emit: (path: string, short: string, value: number) => void) {
  if (v === null || v === undefined) return
  if (Array.isArray(v)) { for (const x of v) walk(x, path, short, emit); return }
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    const k = typeof o.k === 'string' ? o.k : typeof o.when === 'string' ? `@${o.when}` : typeof o.of === 'string' ? `of:${o.of}` : ''
    const here = k ? `${path}>${k}` : path
    const sh = k || short
    if (k) emit(here, sh, 1)
    for (const [f, x] of Object.entries(o)) {
      if (f === 'k' || f === 'when' || f === 'of' || f === 'label') continue
      if (typeof x === 'number') emit(`${here}.${f}#`, `${sh}.${f}#`, x / 3)
      else if (typeof x === 'string') emit(`${here}.${f}=${x}`, `${sh}.${f}=${x}`, 1)
      else if (typeof x === 'boolean') emit(`${here}.${f}`, `${sh}.${f}`, x ? 1 : 0)
      else walk(x, `${here}.${f}`, sh ? `${sh}.${f}` : f, emit)
    }
  }
}

/** Every section of a card's `wl` into the buckets, under `pre` (the card's own: '', its Black Lantern side: 'bl'). */
function hashWl(out: Float32Array, wl: DcCard['wl'], pre: string) {
  if (!wl) return
  // `colour` is a plain column; `role` is the workbook's label for a card (a designer's judgement, not a rule); `risen` is a
  // Saltroad Calamity's passive in words (the passive itself is the id hashed below)
  const { colour: _c, role: _r, risen: _s, ...rest } = wl
  for (const [section, v] of Object.entries(rest)) {
    walk(v, pre + section, '', (path, short, value) => { hashInto(out, `p:${path}`, value); hashInto(out, `s:${pre}${short}`, value) })
    if (typeof v === 'number' || typeof v === 'string') hashInto(out, `k:${pre}${section}=${typeof v === 'string' ? v : '#'}`, typeof v === 'number' ? v / 3 : 1)
  }
}

const count = (ops: unknown) => (Array.isArray(ops) ? ops.length : 0)

/** A card's row, from its data alone (exported for the tests: a changed field must change the row). */
export function cardRow(c: DcCard): Float32Array {
  const out = new Float32Array(CARD_DIM)
  let i = 0
  const col = (x: number) => { out[i++] = x }
  for (const t of TYPES) col(c.type === t ? 1 : 0) // 8
  col(c.cost / 5); col(c.vp === null ? 0 : c.vp / 3); col(c.vp === null ? 1 : 0); col(c.copies / 3) // 12
  const wl = c.wl
  for (const k of COLOURS) col(wl?.colour === k ? 1 : 0) // 21
  col(c.attack ? 1 : 0); col(c.defense ? 1 : 0); col(c.ongoing ? 1 : 0); col(c.superVillain ? 1 : 0)
  col(c.blBack ? 1 : 0); col(c.blFront ? 1 : 0); col(wl ? 1 : 0); col(c.id.startsWith('wlc') ? 1 : 0)
  col(c.type === 'location' || c.ongoing ? 1 : 0); col(c.rise ? 1 : 0); col(c.unavoidable ? 1 : 0) // 32
  col(wl?.undying ? 1 : 0); col((wl?.dredge ?? 0) / 3); col((wl?.devourLess ?? 0) / 2); col((wl?.deliriumLess ?? 0) / 2)
  col((wl?.millPlus ?? 0) / 2); col(wl?.undyingPlus === 'all' ? 1 : (wl?.undyingPlus ?? 0) / 2); col((wl?.undyingGrant ?? 0) / 3) // 39
  for (const k of VP_KINDS) col(wl?.vp === k ? 1 : 0) // 45
  col(wl?.double ? 1 : 0); col(wl?.use ? 1 : 0); col(wl?.use?.any ? 1 : 0); col(count(wl?.on) / 3); col(count(wl?.pile) / 3) // 50
  col(count(wl?.fx) / 5); col(count(wl?.madness) / 3); col(count(wl?.defend) / 3); col(count(wl?.fa) / 3) // 54
  // the Black Lantern side a front flips into when destroyed
  const back = c.blBack ? dcCard(c.blBack) : null
  col(back ? back.cost / 5 : 0); col(back?.vp ? back.vp / 3 : 0); col(back?.wl?.undying ? 1 : 0) // 57
  if (i > PLAIN) throw new Error(`az cards: ${i} plain columns, room for ${PLAIN}`)
  hashWl(out, wl, '')
  if (back) hashWl(out, back.wl, 'bl')
  // what the data doesn't say: the engine's own code for this card (a Super-Villain's passive, a commander, a starter)
  if (!wl || c.superVillain || c.id.startsWith('wlc')) hashInto(out, `id:${c.id}`, 1)
  return out
}

/** Every card a War of Light game can hold, in a fixed order; 0 is "no card". A hero (the draft offers them) is its
 *  commander's card. */
export const CARD_IDS: readonly string[] = ['', PUNCH.id, VULNERABILITY.id, WEAKNESS.id, WL_VP.id,
  ...new Set([...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS].map(c => c.id))]
export const NCARDS = CARD_IDS.length
const INDEX = new Map(CARD_IDS.map((id, i) => [id, i]))
for (const h of WL_HEROES) INDEX.set(h.id, INDEX.get(h.cmd)!)
export const HERO_CMD: ReadonlyMap<string, string> = new Map(WL_HEROES.map(h => [h.id, h.cmd]))

/** The card table: NCARDS rows of CARD_DIM (row 0 all zero). The net runs its card MLP over it once per weight load. */
export const CARD_TABLE = new Float32Array(NCARDS * CARD_DIM)
/** Per card: its type (index into TYPES), its colour (index into COLOURS, -1 none), cost, whether it is a Black Lantern
 *  side (Evolve counters), a Super-Villain, a commander. */
export const CARD_TYPE = new Uint8Array(NCARDS)
export const CARD_COLOUR = new Int8Array(NCARDS).fill(-1)
export const CARD_COST = new Float32Array(NCARDS)
export const CARD_BACK = new Uint8Array(NCARDS)
export const CARD_SV = new Uint8Array(NCARDS)
export const CARD_CMD = new Uint8Array(NCARDS)
for (let i = 1; i < NCARDS; i++) {
  const c = dcCard(CARD_IDS[i])
  CARD_TABLE.set(cardRow(c), i * CARD_DIM)
  CARD_TYPE[i] = TYPES.indexOf(c.type)
  CARD_COLOUR[i] = c.wl ? COLOURS.indexOf(c.wl.colour) : -1
  CARD_COST[i] = c.cost
  CARD_BACK[i] = c.blFront ? 1 : 0
  CARD_SV[i] = c.superVillain ? 1 : 0
  CARD_CMD[i] = c.id.startsWith('wlc') ? 1 : 0
}
/** The Super-Villains, in the order the passive one-hot uses. */
export const SV_IDX: readonly number[] = WL_SUPER_VILLAINS.map(c => INDEX.get(c.id)!)

// an instance's card index, cached by the instance string (a few hundred in a game; strings keep their hash)
const INST = new Map<string, number>()
/** The card index of a card id or instance; 0 for anything that isn't a card ('_wl', '_draft', '', an unknown id). */
export function cardIdx(inst: string): number {
  let i = INST.get(inst)
  if (i !== undefined) return i
  const h = inst.indexOf('#')
  i = INDEX.get(h < 0 ? inst : inst.slice(0, h)) ?? 0
  INST.set(inst, i)
  return i
}
/** Whether an id names a card (or a hero) in the table. */
export const isCardId = (id: string) => INDEX.has(id)

function hashBytes(h: number, a: ArrayLike<number>): number {
  const f = new Float32Array(a.length)
  f.set(a)
  const b = new Uint8Array(f.buffer)
  for (let i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

/** A model's manifest carries these: a card set or a rule changed since it was trained shows as a different hash. */
export const CARD_HASH = hashBytes(fnv(CARD_IDS.join(',')), CARD_TABLE).toString(16).padStart(8, '0')
/** The rules' numbers as they stand (WL_RULES, which a sim patch changes): read when asked, so a patch counts. */
export const rulesHash = () => fnv(JSON.stringify(Object.keys(WL_RULES).sort().map(k => [k, WL_RULES[k as keyof typeof WL_RULES]]))).toString(16).padStart(8, '0')
