// War of Light ML bot (docs/ml.md): each card as a fixed-length feature vector built from its data, never from a learned
// per-card id, so a patched or new card means something at once. Two parts: plain columns (type, cost, VP, colour,
// keywords), then every leaf of the card's `wl` effect tree hashed into buckets (signed feature hashing), at two
// granularities (the full path, and the op plus field alone). A new op kind or field lands in some bucket by itself.
// Engine-coded behaviour not in the data (a Super-Villain's passive, a commander, a starter's or Weakness's fixed text)
// gets its id hashed in as well.
import { dcCard } from '../../../data/dcCards'
import type { DcCard, DcCardType } from '../../../types/dc'
import type { WlColour } from '../../../data/dcWolCards'

/** Bumped whenever the card columns or the option encoding change meaning (a model trained on another version is
 *  stale). 2: options say where a picked card lies and whose it is; option ids don't share a kind. 3: the Super-Villain
 *  passives and the turn's counts are in the globals; options carry Evolve counters and dark colours. */
export const FEATURE_VERSION = 3

const TYPES: DcCardType[] = ['hero', 'villain', 'superPower', 'equipment', 'location', 'starter', 'weakness', 'none']
export const COLOURS: WlColour[] = ['yellow', 'black', 'red', 'white', 'blue', 'violet', 'orange', 'indigo', 'green']
const VP_KINDS = ['madness', 'undying', 'mill', 'delirium', 'locations', 'types']

/** plain columns, then the hashed buckets */
export const PLAIN = 48
export const BUCKETS = 256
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

/** Every leaf of an effect tree, as (path, short, value). Arrays of ops carry the op kind `k` into the path. */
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

function build(c: DcCard): Float32Array {
  const out = new Float32Array(CARD_DIM)
  let i = 0
  const col = (x: number) => { out[i++] = x }
  for (const t of TYPES) col(c.type === t ? 1 : 0) // 8
  col(c.cost / 5); col(c.vp === null ? 0 : c.vp / 3); col(c.vp === null ? 1 : 0) // 11
  const wl = c.wl
  for (const k of COLOURS) col(wl?.colour === k ? 1 : 0) // 20
  col(c.attack ? 1 : 0); col(c.defense ? 1 : 0); col(c.ongoing ? 1 : 0); col(c.superVillain ? 1 : 0)
  col(c.blBack ? 1 : 0); col(c.blFront ? 1 : 0); col(wl ? 1 : 0); col(c.id.startsWith('wlc') ? 1 : 0) // 28
  col(wl?.undying ? 1 : 0); col((wl?.dredge ?? 0) / 3); col((wl?.devourLess ?? 0) / 2); col((wl?.deliriumLess ?? 0) / 2)
  col((wl?.millPlus ?? 0) / 2); col(wl?.undyingPlus === 'all' ? 1 : (wl?.undyingPlus ?? 0) / 2); col((wl?.undyingGrant ?? 0) / 3) // 35
  for (const k of VP_KINDS) col(wl?.vp === k ? 1 : 0) // 41
  col(wl?.double ? 1 : 0); col(wl?.role?.includes('enabler') ? 1 : 0); col(wl?.role?.includes('payoff') ? 1 : 0) // 44
  col(wl?.use ? 1 : 0); col(wl?.use?.any ? 1 : 0); col(wl?.on?.length ?? 0); col(wl?.pile?.length ?? 0) // 48
  if (i !== PLAIN) throw new Error(`features: ${i} plain columns, not ${PLAIN}`)
  if (wl) {
    const { colour: _c, role: _r, ...rest } = wl
    for (const [section, v] of Object.entries(rest)) {
      walk(v, section, '', (path, short, value) => { hashInto(out, `p:${path}`, value); hashInto(out, `s:${short}`, value) })
      if (typeof v === 'number' || typeof v === 'string') hashInto(out, `k:${section}=${typeof v === 'string' ? v : '#'}`, typeof v === 'number' ? v / 3 : 1)
    }
  }
  // what the data doesn't say: the engine's own code for this card
  if (!wl || c.superVillain || c.id.startsWith('wlc')) hashInto(out, `id:${c.id}`, 1)
  return out
}

const CACHE = new Map<string, Float32Array>()

/** A card's features by card id (an instance's suffix after '#' is ignored). */
export function cardFeatures(id: string): Float32Array {
  const base = id.includes('#') ? id.slice(0, id.indexOf('#')) : id
  let f = CACHE.get(base)
  if (!f) { f = build(dcCard(base)); CACHE.set(base, f) }
  return f
}
