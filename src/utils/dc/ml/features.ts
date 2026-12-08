// War of Light ML bot (docs/ml.md): each card as a fixed-length feature vector built from its data, never from a learned
// per-card id, so a patched or new card means something at once. Two parts: plain columns (type, cost, VP, colour,
// keywords), then every leaf of the card's `wl` effect tree hashed into buckets (signed feature hashing), at two
// granularities (the full path, and the op plus field alone). A new op kind or field lands in some bucket by itself.
// Engine-coded behaviour not in the data (a Super-Villain's passive, a commander, a starter's or Weakness's fixed text)
// gets its id hashed in as well.
// The base set (no `wl`): each card's rough effect in the same words (bots/baseOps.ts BASE_OPS) is walked in as its `fx`,
// beside its id; the starters, Weakness and Kick keep only their id, as War of Light's do. A base hero is a pseudo-card
// 'hero:<id>' (encode.ts's base card space): its id alone.
import { dcCard } from '../../../data/dcCards'
import type { DcCard, DcCardType } from '../../../types/dc'
import { wlCommander, type WlColour, type WlbKw } from '../../../data/dcWolCards'
import { WLB_RULES } from '../wolbRules'
import { BASE_OPS } from '../bots/baseOps'
import { onWlPatchChange } from '../wolPatch'

/** Bumped whenever the card columns or the option encoding change meaning (a model trained on another version is
 *  stale). 2: options say where a picked card lies and whose it is; option ids don't share a kind. 3: the Super-Villain
 *  passives and the turn's counts are in the globals; options carry Evolve counters and dark colours. 4: the last round,
 *  the seats still to play and the deck's fit with the commander are in the globals; options say whether their card
 *  suits the commander. A version 3 net plays the same once its weights on those inputs are zeroed
 *  (ml/wolml/surgery.py). 5: War of Light Balanced's seat facts (Will, held Madness, Constructs, the best commander
 *  unlock, Recall) are 32 more globals, 0 in War of Light; the keywords gain Balanced's (Recall, Delve, Will, Entomb,
 *  Ember, Construct). A version 4 net plays the same once its global weights are padded with zero columns. */
export const FEATURE_VERSION = 5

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

/** Cards that keep only their id, in War of Light's card space as in the base set's (its cards.bin is unchanged by this). */
const PLAIN_STACKS = new Set(['punch', 'vulnerability', 'weakness', 'kick'])

/** A base hero as a pseudo-card ('hero:<id>'): no type a card has, no cost or VP, its id. */
function buildHero(id: string): Float32Array {
  const out = new Float32Array(CARD_DIM)
  out[TYPES.indexOf('none')] = 1
  out[TYPES.length + 2] = 1 // no VP
  hashInto(out, 'hero', 1)
  hashInto(out, `id:${id}`, 1)
  return out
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
  } else if (!PLAIN_STACKS.has(c.id) && BASE_OPS[c.id]) {
    walk(BASE_OPS[c.id], 'fx', '', (path, short, value) => { hashInto(out, `p:${path}`, value); hashInto(out, `s:${short}`, value) })
  }
  // what the data doesn't say: the engine's own code for this card
  if (!wl || c.superVillain || c.id.startsWith('wlc')) hashInto(out, `id:${c.id}`, 1)
  return out
}

export type Kw = 'Madness' | 'Undying' | 'Devour' | 'Resurrect' | 'Mill' | 'Delirium' | 'Dredge' | 'Tithe' | 'Surveil'
  | 'Black Lantern' | 'Attack' | 'Defense' | 'Ongoing' | 'Discard' | 'PilePlay' | 'Destroy'
  /** War of Light Balanced's (docs/games/dc-war-of-light-rework.md): none of War of Light's cards has one */
  | 'Recall' | 'Delve' | 'Will' | 'Entomb' | 'Ember' | 'Construct'

/** A commander's unlock keyword (War of Light Balanced) as the Kw it rewards. */
const UNLOCK_KW: Record<WlbKw, Kw> = {
  madness: 'Madness', undying: 'Undying', recall: 'Recall', delve: 'Delve', will: 'Will', resurrect: 'Resurrect', construct: 'Construct', ember: 'Ember', entomb: 'Entomb',
}

const baseOf = (id: string) => (id.includes('#') ? id.slice(0, id.indexOf('#')) : id)

/** Every object in a card's data, leaving out what it does to the foes (an Attack that mills them is no Mill card). */
function ownParts(v: unknown, see: (o: Record<string, unknown>) => void) {
  if (Array.isArray(v)) { for (const x of v) ownParts(x, see); return }
  if (!v || typeof v !== 'object') return
  const o = v as Record<string, unknown>
  see(o)
  for (const [f, x] of Object.entries(o)) if (f !== 'foe' && f !== 'fa') ownParts(x, see)
}

const KEYS = new Map<string, ReadonlySet<Kw>>()

/** The keywords a card has or works with, read from its data. Discard: from your own hand. PilePlay: playing from your
 *  discard pile. Destroy: destroying a card of yours (Devour is its own keyword). */
export function cardKeywords(id: string): ReadonlySet<Kw> {
  const base = baseOf(id)
  let keys = KEYS.get(base)
  if (keys) return keys
  const d = dcCard(base)
  const wl = d.wl
  const kw = new Set<Kw>()
  ownParts(wl, o => {
    if (o.k === 'devour') kw.add('Devour')
    if (o.k === 'resurrect') kw.add('Resurrect')
    if (o.k === 'mill' || 'mill' in o || o.of === 'mill') kw.add('Mill')
    if (o.k === 'surveil') kw.add('Surveil')
    if ('delirium' in o) kw.add('Delirium')
    if ('tithe' in o) kw.add('Tithe')
    const counted = o.mem ?? (o.of === 'mem' ? o.key : undefined)
    if (o.k === 'discard' || o.when === 'discard' || counted === 'discHand') kw.add('Discard')
    if ((o.k === 'play' && o.from === 'pile') || o.k === 'undying' || o.when === 'pilePlay' || counted === 'pilePlay') kw.add('PilePlay')
    if (o.k === 'will' || o.of === 'will' || 'will' in o) kw.add('Will')
    if (o.k === 'entomb') kw.add('Entomb')
    if (o.k === 'destroy' || o.k === 'destroySelf' || o.k === 'destroyHand' || o.k === 'destroyPile' || o.after === 'destroy' || o.when === 'destroyed' || counted === 'destroyed') kw.add('Destroy')
  })
  if (wl?.madness) kw.add('Madness')
  if (wl?.undying || wl?.undyingGrant || wl?.undyingPlus) kw.add('Undying')
  if (wl?.dredge) kw.add('Dredge')
  if (wl?.millPlus) kw.add('Mill')
  if (wl?.deliriumLess) kw.add('Delirium')
  if (wl?.devourLess !== undefined) kw.add('Devour')
  if (d.blBack || d.blFront) kw.add('Black Lantern')
  if (d.attack) kw.add('Attack')
  if (d.defense) kw.add('Defense')
  if (d.ongoing) kw.add('Ongoing')
  if (wl?.recall || wl?.recallPlus || wl?.recallLess) kw.add('Recall')
  if (wl?.delve || wl?.delvePlus) kw.add('Delve')
  if (wl?.ember) kw.add('Ember')
  // a Construct: an Ongoing card in a Battery slot (only where there is a Battery: War of Light Balanced)
  if (WLB_RULES.constructSlots && d.ongoing && d.type !== 'location' && !wlCommander(base)) kw.add('Construct')
  keys = kw
  KEYS.set(base, keys)
  return keys
}

const COMMANDER_KEYS = new Map<string, readonly Kw[]>()

/** What a commander rewards, from its data: the kind of trigger, passive or ability it has. Wonder Woman counts the
 *  card types in the discard pile, which no keyword says: none. */
export function commanderKeys(cmdId: string): readonly Kw[] {
  const base = baseOf(cmdId)
  const known = COMMANDER_KEYS.get(base)
  if (known) return known
  const wl = dcCard(base).wl
  const keys = new Set<Kw>()
  const add = (...k: Kw[]) => { for (const x of k) keys.add(x) }
  const does = (v: unknown, k: string) => { let found = false; ownParts(v, o => { if (o.k === k) found = true }); return found }
  if (wl?.double === 'madness') add('Madness')
  if (wl?.undyingPlus) add('Undying', 'PilePlay')
  if (wl?.devourLess !== undefined) add('Devour')
  if (wl?.millPlus) add('Mill', 'Delirium')
  for (const t of wl?.on ?? []) {
    if (t.when === 'discard') add('Madness', 'Discard')
    if (t.when === 'pilePlay') add('Undying', 'Dredge', 'PilePlay')
    if (t.when === 'destroyed') add('Devour', 'Destroy')
    if (t.when === 'resurrect') add('Resurrect')
    if (t.when === 'firstPlay' && does(t.ops, 'mill')) add('Mill', 'Delirium')
  }
  if (wl?.use && does(wl.use, 'resurrect')) add('Resurrect')
  if (wl?.use && does(wl.use, 'discard')) add('Madness', 'Discard')
  // War of Light Balanced's: the keyword that unlocks it, and what it does with Recall, Delve and Will
  if (wl?.unlock) add(UNLOCK_KW[wl.unlock.kw])
  if (wl?.recallPlus || wl?.recallLess) add('Recall')
  if (wl?.delvePlus) add('Delve')
  if (wl?.use?.cost.k === 'will') add('Will')
  for (const t of wl?.on ?? []) {
    if (t.when === 'will') add('Will')
    if (t.when === 'delve') add('Delve')
    if (t.when === 'entomb') add('Entomb')
  }
  const out = [...keys]
  COMMANDER_KEYS.set(base, out)
  return out
}

/** 1 when the card has a keyword the commander rewards. */
export function suits(cardId: string, cmdId: string): 0 | 1 {
  const kw = cardKeywords(cardId)
  return commanderKeys(cmdId).some(k => kw.has(k)) ? 1 : 0
}

const CACHE = new Map<string, Float32Array>()

/** Forget what was worked out from card data (the simulator's patches change it): these card ids, or all. */
export function clearCardFeatureCache(ids?: ReadonlySet<string>) {
  if (!ids) { CACHE.clear(); KEYS.clear(); COMMANDER_KEYS.clear(); return }
  for (const id of ids) { CACHE.delete(id); KEYS.delete(id); COMMANDER_KEYS.delete(id) }
}

onWlPatchChange(clearCardFeatureCache)

/** A card's features by card id (an instance's suffix after '#' is ignored). */
export function cardFeatures(id: string): Float32Array {
  const base = id.includes('#') ? id.slice(0, id.indexOf('#')) : id
  let f = CACHE.get(base)
  if (!f) { f = base.startsWith('hero:') ? buildHero(base) : build(dcCard(base)); CACHE.set(base, f) }
  return f
}
