// The expert bot (the user, 2026-11-15: "as strong as possible without slowing the game", a fourth level above Hard).
// War of Light and the base set (2026-12-02: the base set's cards are described for it in baseOps.ts); on the other sets it
// plays as Hard.
//   · Its turn is ordered by a small search over its own moves with the real engine (applyMove), counting NODES, never
//     milliseconds, so every phone gives the same answer. It only follows moves that reveal nothing hidden (no draw, no
//     look at a deck, nothing a foe answers): those it can truly look ahead on. Cards that draw go first when their
//     conditions are met, cards that discard before drawing go last, and junk is kept back to pay for a discard.
//     With model.human (decision 463) it also plays the odds on a draw (searching a few guesses at its own deck, made
//     from what its seat knows), plays out its discard and destroy answers, and plans the whole turn's buy as a bundle.
//   · What it buys comes from a table of learned values (tuned/wolExpert.json, fitted from self-play by src/sim/dc/fit.ts):
//     what buying this card at this stage of the game adds to the chance of winning, with a few slopes for how the card
//     fits the deck. A Victory Point, the Super-Villain, calling the commander, cycling the Line-Up and stopping are
//     options in the same table, so they are weighed against each other instead of fired on sight.
// It reads only what its seat can see: its own hand and piles, what is face up, and the sizes of the rest.
import { WL_HEROES, type WlCond, type WlOp } from '../../../data/dcWolCards'
import type { DcAnswer, DcCard, DcPrompt, DcState } from '../../../types/dc'
import { defaultAnswer, priceOf, promptOf, scoresOf, waitingOn, wolHolds } from '../../dcLogic'
import { wolCallCostOf } from '../wol'
import { baseId, cardOf, knownTopOf, staysInPlay } from '../core'
import { deckOf, nextCards } from './deck'
import { applyMove, legalMoves } from './moves'
import { heroTags, holdOf, keepOf, madnessGain, plannerFor, scoreOf, tagsOf, madnessEdge } from './planner'
import { bestCall, heroOfCommander, wlbTarget } from './wlb'
import { cryptGain } from './crypt'
import { clampAnswers, DEFAULT_ANSWER_PARAMS, sensibleAnswer, type AnswerParams } from './answers'
import { mix, mulberry32, type Rng } from './rng'
import type { Bot, BotSet, Move, View } from './types'
import { viewOf } from './view'
import type { BotWeights } from './weights'
import { BASE_FEEDS, BASE_HEROES, BASE_OPS, BASE_TRICKY, BASE_VPSET, baseHeroFit, baseLinked, baseTags } from './baseOps'
import { KICK } from '../../../data/dcCards'
import { onWlPatchChange } from '../wolPatch'
import { SR_MAIN_DECK, SR_MASTERS, type SrHouse } from '../../../data/dcSaltroadCards'
import { cachedTotal, camelsOf, caravanOf, housesOf, neighboursOf, srOn, srUnearthNow, vowProgress } from '../saltroad'

// ── The model ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The stages of a game: by the Super-Villains left (8 a game). */
export const PHASES = 3
export const phaseOf = (svLeft: number) => (svLeft >= 6 ? 0 : svLeft >= 3 ? 1 : 2)
/** Saltroad's stages go by the round (1-6, 7-12, 13 on): with 6 Calamities a game, staging by the ones left made stage 0
 *  the first Calamity alone, and a table that valued it below 0 there locked every game (P4). */
export const srPhaseOf = (st: DcState) => { const r = Math.floor((st.turnCount ?? 0) / Math.max(1, st.seatOrder.length)); return r < 6 ? 0 : r < 12 ? 1 : 2 }
/** Saltroad: the Calamity is never worth less than this to the Expert (it ends the game; a table must not stall it) */
const SR_SV_FLOOR = 0.01
/** Saltroad (P4 round 3): a seat's Master's House counts as this many cards already held (a Master starts in their
 *  House: without it the first buys' House snowballed, and Sefa bought almost no Dunerunners); a card that moves an unkept
 *  Vow on is worth at least SR_VOW_FLOOR; a Master's House weight is never below 0. */
const SR_HOME_SEED = 2
const SR_VOW_FLOOR = 0.03

export const SLOPES = ['colourShare', 'heroColour', 'tagFit', 'heroTag', 'drawNeed', 'dupes', 'attackFoes', 'powerLeft', 'vpLead', 'svLosing', 'cyclePower', 'ownedCount', 'lateVp'] as const
export type SlopeKey = typeof SLOPES[number]

export interface ExpertModel {
  /** what choosing this option adds to the chance of winning, by stage: a card id, 'vp', 'sv', 'cycle', 'call:<commander id>' */
  values: Record<string, number[]>
  slopes: Partial<Record<SlopeKey, number>>
  /** a card with no value of its own: by stage, then cost */
  costCurve?: number[][]
  /** nodes the turn search may look at for one move */
  nodes?: number
  trainedAt?: string
  note?: string
  /** the answers' thresholds (absent: the defaults); learned by the simulator's champion loop */
  answers?: Partial<AnswerParams>
  /** what an enabler and a payoff are worth together, by PAIR_KEYS (absent: none, and play is as without them) */
  pairs?: Record<string, number>
  /** fit with what the deck already holds, by stage, and each commander's own lean, by EXT_KEYS (absent: none) */
  ext?: Record<string, number>
  /** decision 463's deeper play, each part on its own (absent: plays as before): turnBuy plans the whole buy; odds, the
   *  number of guesses at my deck's unknown order to weigh a card that draws; look plays my own answers out */
  human?: HumanPlay
}
export interface HumanPlay { turnBuy?: number; odds?: number; look?: number }

/** A buy-phase option: what the table calls it, and the move that takes it. */
export interface BuyOption { id: string; move: Move; price: number; card?: DcCard }
export interface BuyCtx {
  phase: number
  players: number
  power: number
  svLeft: number
  owned: DcCard[]
  hero: string
  /** my score less the best foe's, in tens of VP (clamped to -1..1) */
  lead: number
  /** the Super-Villain on top is the last and buying it would leave me behind */
  svLosing: boolean
  /** the leading foe's cards (public: every buy is seen), the most VP, ties to the more non-starter cards; absent: none read */
  leader?: DcCard[]
  /** the Line-Up cards swept next (NEXT OUT): denying one of them denies nothing */
  nextOut?: readonly string[]
  /** the set being played: the base set's cards have their own features (absent: War of Light's) */
  set?: BotSet
  /** Saltroad: the Master's Vow is kept (its Boon is in play) */
  vowKept?: boolean
  /** Saltroad: empty camels in my Caravan */
  camelsFree?: number
}
/** A card's effect words: War of Light's own, or the base set's description (baseOps.ts). */
export const fxOf = (c: DcCard): WlOp[] | undefined => c.wl?.fx ?? BASE_OPS[c.id]

const isStarter = (c: DcCard) => c.type === 'starter' || c.type === 'weakness'
const hasOp = (ops: WlOp[] | undefined, k: string): boolean => JSON.stringify(ops ?? []).includes(`"k":"${k}"`)

/** The numbers a buy option's value leans on besides its own entry in the table. The fit (src/sim/dc/fit.ts) and the bot
 *  both read them from here. */
export function buyFeatures(o: BuyOption, x: BuyCtx): Partial<Record<SlopeKey, number>> {
  const f: Partial<Record<SlopeKey, number>> = {}
  if (o.id !== 'stop') f.powerLeft = Math.min(8, x.power - o.price) / 8
  if (o.id === 'vp') { f.vpLead = x.lead; return f }
  if (o.id === 'sv') { if (x.svLosing) f.svLosing = 1; return f }
  if (o.id === 'cycle') { f.cyclePower = Math.min(10, x.power - o.price) / 10; return f }
  const c = o.card
  if (c && x.set === 'base') return baseBuyFeatures(f, c, x)
  if (!c?.wl) return f
  const mine = x.owned.filter(q => !isStarter(q) && q.wl)
  if (mine.length >= 2) f.colourShare = mine.filter(q => q.wl!.colour === c.wl!.colour).length / mine.length
  const hero = WL_HEROES.find(h => h.id === x.hero)
  if (hero && hero.wl.colour === c.wl.colour) f.heroColour = 1
  const tags = tagsOf(c)
  let fit = 0
  for (const q of mine) { const t = tagsOf(q); for (const k of tags) if (t.has(k)) { fit += 1; break } }
  f.tagFit = Math.min(6, fit) / 6
  if (heroTags(x.hero).some(t => tags.has(t))) f.heroTag = 1
  if (hasOp(c.wl.fx, 'draw')) f.drawNeed = Math.min(30, x.owned.length) / 30
  const same = x.owned.filter(q => q.id === c.id).length
  if (same) f.dupes = same
  if (c.attack) f.attackFoes = (x.players - 3) / 2
  f.ownedCount = (Math.min(40, x.owned.length) - 15) / 25
  if (x.phase === 2) f.lateVp = (c.vp ?? 0) / 2
  return f
}

/** The base set's slopes, under the same names (a model file belongs to one set): colourShare is the share of my cards of
 *  this card's type, heroColour what my Super Hero rewards (baseOps.ts), tagFit the cards that share a keyword with it. */
function baseBuyFeatures(f: Partial<Record<SlopeKey, number>>, c: DcCard, x: BuyCtx): Partial<Record<SlopeKey, number>> {
  const mine = x.owned.filter(q => !isStarter(q))
  if (mine.length >= 2) f.colourShare = mine.filter(q => q.type === c.type).length / mine.length
  if (baseHeroFit(x.hero, c, x.owned)) f.heroColour = 1
  const tags = baseTags(c)
  let fit = 0
  for (const q of mine) { const t = baseTags(q); for (const k of tags) if (t.has(k)) { fit += 1; break } }
  f.tagFit = Math.min(6, fit) / 6
  if (tags.has('draw')) f.drawNeed = Math.min(30, x.owned.length) / 30
  const same = x.owned.filter(q => q.id === c.id).length
  if (same) f.dupes = same
  if (c.attack) f.attackFoes = (x.players - 3) / 2
  f.ownedCount = (Math.min(40, x.owned.length) - 15) / 25
  if (x.phase === 2) f.lateVp = (c.vp ?? 0) / 2
  return f
}

/** Enablers and payoffs that work together (wol.ts): cards that throw cards away, cards that send them to the Crypt, and what pays for each. */
export const TOSS = ['discard', 'mill', 'surveil'] as const
export const CRYPT = ['destroy', 'devour', 'dredge'] as const
export const PAYOFFS = ['madness', 'mill', 'delirium', 'undying', 'tithe', 'resurrect'] as const
const GROUPS = [['toss', TOSS], ['crypt', CRYPT]] as const
/** a payoff valued by my enablers ('madness<toss'), then an enabler valued by my payoffs ('toss>madness') */
export const PAIR_KEYS: string[] = [...PAYOFFS.flatMap(p => GROUPS.map(([g]) => `${p}<${g}`)), ...GROUPS.flatMap(([g]) => PAYOFFS.map(p => `${g}>${p}`))]

const tagMemo = new Map<string, Set<string>>()
/** Forget the tags worked out from card data (the simulator's patches change it): these cards, or all. */
export function clearTagMemo(ids?: ReadonlySet<string>) { if (!ids) tagMemo.clear(); else for (const id of ids) tagMemo.delete(id) }
onWlPatchChange(clearTagMemo)
function tagsOfId(c: DcCard): Set<string> {
  let t = tagMemo.get(c.id)
  if (!t) { t = tagsOf(c); tagMemo.set(c.id, t) }
  return t
}
interface Shares { toss: number; crypt: number; p: number[] }
const sharesMemo = new WeakMap<BuyCtx, Shares>()
function sharesOf(x: BuyCtx): Shares {
  let s = sharesMemo.get(x)
  if (!s) {
    const mine = x.owned.filter(q => !isStarter(q) && q.wl)
    const d = mine.length + 3
    let toss = 0, crypt = 0
    const p = PAYOFFS.map(() => 0)
    for (const q of mine) {
      const t = tagsOfId(q)
      if (TOSS.some(k => t.has(k))) toss += 1
      if (CRYPT.some(k => t.has(k))) crypt += 1
      PAYOFFS.forEach((k, i) => { if (t.has(k)) p[i] += 1 })
    }
    s = { toss: toss / d, crypt: crypt / d, p: p.map(v => v / d) }
    sharesMemo.set(x, s)
  }
  return s
}
/** the deck's make-up as eight numbers (the enablers' shares, then each payoff's): what the fit holds fixed */
export function deckShares(x: BuyCtx): number[] { const s = sharesOf(x); return [s.toss, s.crypt, ...s.p] }

/** The enabler/payoff features of a card option (only the ones that are not zero). */
export function pairFeatures(o: BuyOption, x: BuyCtx): Record<string, number> {
  const f: Record<string, number> = {}
  const c = o.card
  if (!c?.wl || o.id === 'stop' || o.id === 'vp' || o.id === 'sv' || o.id === 'cycle' || o.id.startsWith('call:')) return f
  const t = tagsOfId(c), s = sharesOf(x)
  PAYOFFS.forEach(p => { if (t.has(p)) { if (s.toss) f[`${p}<toss`] = s.toss; if (s.crypt) f[`${p}<crypt`] = s.crypt } })
  GROUPS.forEach(([g, tags]) => { if (tags.some(k => t.has(k))) PAYOFFS.forEach((p, i) => { if (s.p[i]) f[`${g}>${p}`] = s.p[i] }) })
  return f
}

// ── Building toward what the deck holds (the user, 2026-11-26) ──────────────────────────────────────────────────
// "later on when we've taken some cards then the cards that work with what we have should be more inclined to buy;
// same with our commander, a bit of a bias towards our commander and what it works with". Early buys go on a card's
// own strength; what fits the deck gets a weight for each stage of the game, so the fit can learn that fit counts for
// more later. The count is curved: the first few cards of a theme matter most, the eighth adds little. Each commander
// has its own weights for its colour and for the keywords it rewards, so one commander's plan can be learned without
// another's dragging it to zero. Three kinds of fit (the user: "madness cards want cards that discard both from hand
// and the top of the deck but also give a slight bump, not as big, to other madness and mill cards… they end up in
// similar decks"): link, a card that feeds this one or that this one feeds (FEEDS, by the rules); fit, a card with the
// same keyword; family, a card of the same kind of deck (FAMILY). Each owned card counts once, in the first that holds.
const STAGES = Array.from({ length: PHASES }, (_, p) => p)
export const EXT_KEYS: string[] = [
  ...STAGES.map(p => `fit@${p}`), ...STAGES.map(p => `link@${p}`),
  ...WL_HEROES.flatMap(h => [`tag:${h.id}`, `col:${h.id}`]),
  ...STAGES.map(p => `fam@${p}`),
  // the user: "things like dredge and devour should be more likely to be picked with more junk in our deck"
  ...STAGES.map(p => `junk@${p}`),
  // decision 463 (the user: "add them all"): what a human weighs beyond fit. deny: the card is what the leading foe builds
  // with (a hate-buy, and nothing if it is swept next anyway); hlink: a card my commander rewards that also feeds or is fed
  // by my deck; crit: two or more cards already feeding it, or fed by it (critical mass, on top of the smooth curve); pp: the
  // enabler/payoff pairs together, by stage; vpLead: a Victory Point by how far ahead or behind I am, by stage.
  ...STAGES.map(p => `deny@${p}`), ...STAGES.map(p => `hlink@${p}`), ...STAGES.map(p => `crit@${p}`), ...STAGES.map(p => `pp@${p}`), ...STAGES.map(p => `vpLead@${p}`),
]
/** What is good to destroy: starters, Weaknesses, and Black Lantern fronts (destroyed, they flip and evolve). */
export const isJunk = (c: DcCard) => isStarter(c) || !!c.blBack
/** What each payoff is fed by (the keyword rules): Madness, Mill N and Undying by cards going to the discard pile;
 *  Tithe and Resurrect by cards going to the Crypt; Delirium by both. */
export const FEEDS: Record<string, readonly string[]> = {
  madness: TOSS, mill: TOSS, undying: TOSS, delirium: [...TOSS, ...CRYPT], tithe: CRYPT, resurrect: CRYPT,
}
/** The two kinds of deck: the discard pile's, and the Crypt's (Delirium is in both). */
export const FAMILY: readonly (readonly string[])[] = [
  [...TOSS, 'madness', 'mill', 'undying', 'delirium'], [...CRYPT, 'tithe', 'resurrect', 'delirium'],
]
const feeds = (pay: Set<string>, en: Set<string>) => [...pay].some(p => (FEEDS[p] ?? []).some(k => en.has(k)))
/** a card that feeds the other, either way round */
export const linked = (a: Set<string>, b: Set<string>) => feeds(a, b) || feeds(b, a)
export const sameFamily = (a: Set<string>, b: Set<string>) => FAMILY.some(fm => fm.some(k => a.has(k)) && fm.some(k => b.has(k)))
/** Where a fit starts before any data on a weight: a small lean toward the commander's keywords and colour. */
export const EXT_PRIOR: Record<string, number> = Object.fromEntries(WL_HEROES.flatMap(h => [[`tag:${h.id}`, 0.005], [`col:${h.id}`, 0.002]]))
/** 0 for none, rising toward 1: 1 card 0.25, 3 cards 0.58, 6 cards 0.82 */
export const curved = (n: number) => 1 - 0.75 ** n

/** The base set's fit features (BASE_EXT_KEYS): link, a card that feeds or is fed by one I own (Batcave and Equipment, Swamp
 *  Thing and Locations…); vpset, the end-game VP cards and what they count; junk, a destroyer by my deck's junk; deny, a
 *  card that feeds the leader's deck; type, more of a type I already lean on; hero:<id>, what my Super Hero rewards. */
export const BASE_EXT_KEYS: string[] = [
  ...STAGES.map(p => `link@${p}`), ...STAGES.map(p => `vpset@${p}`), ...STAGES.map(p => `junk@${p}`),
  ...STAGES.map(p => `deny@${p}`), ...STAGES.map(p => `type@${p}`),
  ...BASE_HEROES.map(h => `hero:${h}`),
]
export const BASE_EXT_PRIOR: Record<string, number> = Object.fromEntries(BASE_HEROES.map(h => [`hero:${h}`, 0.004]))
function baseExtFeatures(o: BuyOption, x: BuyCtx): Record<string, number> {
  const f: Record<string, number> = {}
  const c = o.card
  if (!c || o.id === 'stop' || o.id === 'sv' || o.id === 'riddler') return f
  const mine = x.owned.filter(q => !isStarter(q))
  let link = 0, type = 0
  for (const q of mine) { if (baseLinked(c, q)) link += 1; if (q.type === c.type) type += 1 }
  if (link) f[`link@${x.phase}`] = curved(link)
  if (type) f[`type@${x.phase}`] = curved(type)
  // an end-game VP card, by how much of what it counts I have; a card it counts, by the VP cards I have
  const counts = (key: string, q: DcCard) => (key === 'suicideSquad' ? q.id === 'suicideSquad' : key === 'weakness' ? q.type === 'weakness' : q.type === key)
  let vs = 0
  const own = BASE_VPSET[c.id]
  if (own) vs += curved(x.owned.filter(q => counts(own, q)).length) - 0.5
  for (const q of mine) { const k = BASE_VPSET[q.id]; if (k && k !== 'weakness' && counts(k, c)) vs += 0.25 }
  if (vs) f[`vpset@${x.phase}`] = vs
  if (x.owned.length && baseTags(c).has('destroy')) { const j = x.owned.filter(isJunk).length / x.owned.length; if (j) f[`junk@${x.phase}`] = j }
  if (x.leader && !(x.nextOut ?? []).includes(o.move.kind === 'buy' && o.move.buy.from === 'lineUp' ? o.move.buy.inst : '')) {
    let n = 0
    for (const q of x.leader) if (!isStarter(q) && (BASE_FEEDS[q.id] ?? []).length && baseLinked(c, q)) n += 1
    if (n) f[`deny@${x.phase}`] = curved(n)
  }
  if (baseHeroFit(x.hero, c, x.owned)) f[`hero:${x.hero}`] = 1
  return f
}

/** The fit and commander features of a card option (only the ones that are not zero). */
export function extFeatures(o: BuyOption, x: BuyCtx): Record<string, number> {
  if (x.set === 'base') return baseExtFeatures(o, x)
  if (x.set === 'saltroad') return srExtFeatures(o, x)
  const f: Record<string, number> = {}
  if (o.id === 'vp') { if (x.lead) f[`vpLead@${x.phase}`] = x.lead; return f }
  const c = o.card
  if (!c?.wl || o.id === 'stop' || o.id === 'sv' || o.id === 'cycle' || o.id.startsWith('call:')) return f
  const t = tagsOfId(c)
  let same = 0, link = 0, fam = 0
  if (t.size) for (const q of x.owned) {
    if (isStarter(q) || !q.wl) continue
    const u = tagsOfId(q)
    if (linked(t, u)) link += 1
    else if ([...t].some(k => u.has(k))) same += 1
    else if (sameFamily(t, u)) fam += 1
  }
  if (same) f[`fit@${x.phase}`] = curved(same)
  if (link) f[`link@${x.phase}`] = curved(link)
  if (fam) f[`fam@${x.phase}`] = curved(fam)
  // a card that destroys my own cards (Dredge, Devour, destroy) is worth more the more of my deck is junk
  if (x.owned.length && CRYPT.some(k => t.has(k))) { const j = x.owned.filter(isJunk).length / x.owned.length; if (j) f[`junk@${x.phase}`] = j }
  const hero = WL_HEROES.find(h => h.id === x.hero)
  if (hero) {
    const heroTag = heroTags(hero.id).some(k => t.has(k))
    if (heroTag) f[`tag:${hero.id}`] = 1
    if (hero.wl.colour === c.wl.colour) f[`col:${hero.id}`] = 1
    if (heroTag && link) f[`hlink@${x.phase}`] = curved(link)
  }
  if (link >= 2) f[`crit@${x.phase}`] = 1
  let pp = 0
  for (const v of Object.values(pairFeatures(o, x))) pp += v
  if (pp) f[`pp@${x.phase}`] = pp
  if (x.leader && t.size && !(x.nextOut ?? []).includes(o.move.kind === 'buy' && o.move.buy.from === 'lineUp' ? o.move.buy.inst : '')) {
    let n = 0
    for (const q of x.leader) { if (isStarter(q) || !q.wl) continue; const u = tagsOfId(q); if (linked(t, u) || [...t].some(k => u.has(k))) n += 1 }
    if (n) f[`deny@${x.phase}`] = curved(n)
  }
  return f
}

/** Saltroad's fit features (SR_EXT_KEYS, docs/games/dc-saltroad.md P4): house, more of a House I already hold (a pair card
 *  counts for both); near, cards of a neighbouring House (Align counts them half); master:<id>, a card of my Master's House;
 *  vow, a card that moves my unkept Vow on; camel, a Caravan card while a camel is free; omen, a card that makes Omens;
 *  junk, an Offer by my deck's junk; deny, the leading foe's main House. */
const SR_STAGES = Array.from({ length: PHASES }, (_, p) => p)
export const SR_EXT_KEYS: string[] = [
  ...['house', 'near', 'vow', 'camel', 'omen', 'junk', 'deny'].flatMap(k => SR_STAGES.map(p => `${k}@${p}`)),
  ...SR_MASTERS.map(m => `master:${m.id}`),
]
export const SR_EXT_PRIOR: Record<string, number> = Object.fromEntries([...SR_MASTERS.map(m => [`master:${m.id}`, 0.005]), ...SR_STAGES.map(p => [`vow@${p}`, 0.01])])
const opsJson = (c: DcCard) => JSON.stringify(c.wl ?? {})
/** Whether a card moves a Vow of this kind on. */
function srMovesVow(kind: string, c: DcCard): boolean {
  const j = opsJson(c)
  switch (kind) {
    case 'caravanAt': case 'hitchGame': return !!c.wl?.caravan
    case 'trailTurn': case 'trailGame': return j.includes('"trail":true')
    case 'mirageTurn': return j.includes('"k":"mirage"')
    case 'playTurn': return c.cost <= 2 || j.includes('"k":"draw"')
    case 'tombAt': case 'offerCost': case 'offerTurn': return j.includes('"k":"devour"')
    case 'cachedAt': case 'cacheGame': return j.includes('"k":"cache"')
    default: return false
  }
}
function srExtFeatures(o: BuyOption, x: BuyCtx): Record<string, number> {
  const f: Record<string, number> = {}
  const c = o.card
  if (!c?.wl || o.id === 'stop' || o.id === 'sv' || o.id === 'vp' || o.id === 'cycle') return f
  const ph = x.phase
  const hs = housesOf(c.id)
  const m = SR_MASTERS.find(q => q.id === x.hero)
  if (hs.length) {
    const near = new Set(hs.flatMap(h => neighboursOf(h)).filter(h => !hs.includes(h)))
    let same = 0, nb = 0
    for (const q of x.owned) { const qh = housesOf(q.id); if (qh.some(h => hs.includes(h))) same += 1; else if (qh.some(h => near.has(h))) nb += 1 }
    if (m && hs.includes(m.wl.colour as SrHouse)) same += SR_HOME_SEED
    else if (m && near.has(m.wl.colour as SrHouse)) nb += SR_HOME_SEED
    if (same) f[`house@${ph}`] = curved(same)
    if (nb) f[`near@${ph}`] = curved(nb)
    if (x.leader) {
      const lc: Partial<Record<SrHouse, number>> = {}
      for (const q of x.leader) for (const h of housesOf(q.id)) lc[h] = (lc[h] ?? 0) + 1
      const top = Object.entries(lc).sort((a, b) => b[1] - a[1])[0]
      if (top && top[1] >= 3 && hs.includes(top[0] as SrHouse) && !(x.nextOut ?? []).includes(o.move.kind === 'buy' && o.move.buy.from === 'lineUp' ? o.move.buy.inst : '')) f[`deny@${ph}`] = curved(top[1])
    }
  }
  if (m) {
    if (hs.includes(m.wl.colour as SrHouse)) f[`master:${m.id}`] = 1
    if (!x.vowKept && srMovesVow(m.vow.kind, c)) f[`vow@${ph}`] = 1
  }
  if (c.wl.caravan && (x.camelsFree ?? 0) > 0) f[`camel@${ph}`] = Math.min(3, x.camelsFree ?? 0) / 3
  if (opsJson(c).includes('"k":"omen"')) f[`omen@${ph}`] = 1
  if (x.owned.length && opsJson(c).includes('"k":"devour"')) { const j = x.owned.filter(isJunk).length / x.owned.length; if (j) f[`junk@${ph}`] = j }
  return f
}
/** Saltroad's buy options: its Road's cards, a Waterskin ('vp': the Kick's place), the Calamity, a cycle. */
export const SR_FIT_IDS = [...SR_MAIN_DECK.map(c => c.id), 'vp', 'sv', 'cycle']

/** The value before any model is fitted (and the fall-back for an option a model has no entry for). */
function priorValue(o: BuyOption, x: BuyCtx, view: View, bw: BotWeights | undefined): number {
  if (o.id === 'stop') return 0
  if (o.id === 'sv') return x.svLosing ? -0.2 : 0.25
  if (o.id === 'vp') return [-0.012, 0.0, 0.05][x.phase] + 0.02 * Math.max(0, -x.lead)
  if (o.id.startsWith('call:')) return 0.08
  // the base set before any fit buys as Hard does (2026-12-02: a threshold made it stop where every card is worth a VP):
  // the best Line-Up card, then a Kick, then the Riddler's top card, and stops only when nothing is left to pay for
  if (x.set === 'base') {
    if (o.id === 'sv') return 1
    if (o.id === 'riddler') return 0.002
    if (o.id === 'kick') return 0.004
    if (o.card) return 0.01 + 0.012 * Math.max(0, scoreOf(o.card, view, x.owned, undefined, bw))
  }
  // the Riddler: 3 Power for the main deck's top card, a card of about average cost
  if (o.id === 'riddler') return [0.01, 0.002, -0.01][x.phase]
  if (o.id === 'cycle') return -0.045 + 0.011 * (x.power - o.price)
  return o.card ? 0.012 * (scoreOf(o.card, view, x.owned, undefined, bw) - 1.5) : -1
}

export function optionValue(o: BuyOption, x: BuyCtx, view: View, model: ExpertModel | undefined, bw?: BotWeights): number {
  if (o.id === 'stop') return 0
  if (!model) return priorValue(o, x, view, bw)
  const base = model.values[o.id]?.[x.phase] ?? (o.card ? model.costCurve?.[x.phase]?.[Math.min(8, o.card.cost)] : undefined)
  if (base === undefined) return priorValue(o, x, view, bw)
  let v = x.set === 'saltroad' && o.id === 'sv' ? Math.max(SR_SV_FLOOR, base) : base
  const f = buyFeatures(o, x)
  for (const k of Object.keys(f) as SlopeKey[]) v += (model.slopes[k] ?? 0) * (f[k] ?? 0)
  if (model.pairs) { const p = pairFeatures(o, x); for (const k in p) v += (model.pairs[k] ?? 0) * p[k] }
  if (model.ext) {
    const e = extFeatures(o, x)
    for (const k in e) {
      let w = model.ext[k] ?? 0
      if (x.set === 'saltroad') w = k.startsWith('vow@') ? Math.max(SR_VOW_FLOOR, w) : k.startsWith('master:') ? Math.max(0, w) : w
      v += w * e[k]
    }
  }
  return v
}

/** What the seat may choose between once its cards are played: each Line-Up card it can pay for, a Victory Point, the
 *  Super-Villain, its commander, a cycle of the Line-Up, or stopping. */
export function buyOptions(st: DcState, pid: string, legal: readonly Move[]): BuyOption[] {
  const out: BuyOption[] = []
  for (const m of legal) {
    if (m.kind === 'buy') {
      const price = priceOf(st, m.buy) ?? 0
      if (m.buy.from === 'lineUp' || m.buy.from === 'reserve') out.push({ id: baseId(m.buy.inst), move: m, price, card: cardOf(m.buy.inst) })
      // Nekron's Open Graves: the Expert does not buy from a Crypt (the bots are rebuilt later, decision 471)
      else if (m.buy.from === 'crypt') continue
      else if (m.buy.from === 'kick') {
        if (st.wol) out.push({ id: 'vp', move: m, price })
        // the base set's Kick is a card: +2 Power, 1 VP
        else if (!st.bn && st.set !== 'jld') out.push({ id: 'kick', move: m, price, card: KICK })
      }
      else out.push({ id: 'sv', move: m, price })
    } else if (m.kind === 'ability' && m.key.startsWith('call:')) out.push({ id: `call:${baseId(m.key.slice(5))}`, move: m, price: wolCallCostOf(st, pid, m.key.slice(5)) })
    else if (m.kind === 'cycle') out.push({ id: 'cycle', move: m, price: 1 })
    else if (m.kind === 'riddler') out.push({ id: 'riddler', move: m, price: 3 })
    else if (m.kind === 'end') out.push({ id: 'stop', move: m, price: 0 })
  }
  // War of Light Balanced, commanders open to everyone: only the one my deck suits best is weighed
  const calls = out.filter(o => o.id.startsWith('call:'))
  if (calls.length > 1) {
    const best = bestCall(viewOwned(st, pid), calls.map(o => ({ key: (o.move as Extract<Move, { kind: 'ability' }>).key, o })))?.o
    for (const o of calls) if (o !== best) out.splice(out.indexOf(o), 1)
  }
  // one copy of a card is enough
  return out.filter((o, i) => out.findIndex(q => q.id === o.id) === i)
}

/** The cards a seat owns outside its Crypt (View.owned's). */
const viewOwned = (st: DcState, pid: string): string[] => { const p = st.players[pid]; return [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(st.turn?.pid === pid ? st.turn.played : [])] }

/** The leading foe from what my seat can see: the most VP, ties to the more non-starter cards. */
function leaderOf(view: View): { leader?: DcCard[] } {
  let best: View['players'][number] | null = null, bestK = -Infinity
  for (const q of view.players) {
    if (q.pid === view.me) continue
    const k = q.vp * 100 + q.owned.filter(c => !isStarter(cardOf(c))).length
    if (k > bestK) { bestK = k; best = q }
  }
  return best ? { leader: best.owned.map(cardOf) } : {}
}
/** War of Light Balanced: the hero of the commander pid calls or builds toward (wlb.ts wlbTarget); undefined elsewhere. */
function balancedHero(st: DcState, pid: string): string | undefined {
  const target = wlbTarget(st, pid)
  return target ? heroOfCommander(target) : undefined
}
export function buyCtxOf(st: DcState, pid: string, view: View): BuyCtx {
  const svLeft = st.superVillains.length
  const scores = scoresOf(st)
  const mine = scores.find(s => s.pid === pid)?.vp ?? 0
  const foe = Math.max(0, ...scores.filter(s => s.pid !== pid).map(s => s.vp))
  const top = st.svFaceUp ? st.superVillains[0] : undefined
  return {
    phase: view.set === 'saltroad' ? srPhaseOf(st) : phaseOf(svLeft), players: st.seatOrder.length, power: st.turn?.power ?? 0, svLeft,
    // (War of Light Balanced: the hero of the commander the seat builds toward, whose keyword its buys lean to)
    owned: view.owned.map(cardOf), hero: balancedHero(st, pid) ?? st.players[pid].hero, ...leaderOf(view), nextOut: view.nextOut,
    ...(view.set === 'base' ? { set: 'base' as const } : {}),
    ...(view.set === 'saltroad' ? { set: 'saltroad' as const, vowKept: !!st.players[pid].srVowKept, camelsFree: Math.max(0, camelsOf(st, pid) - caravanOf(st, pid).length) } : {}),
    lead: Math.max(-1, Math.min(1, (mine - foe) / 10)),
    svLosing: svLeft === 1 && !!top && mine + (cardOf(top).vp ?? 0) < foe,
  }
}

// ── The turn: what to play next ──────────────────────────────────────────────────────────────────────────────────

type Kind = 'det' | 'reveal' | 'attack'

/** What a card is worth played on an ordinary turn, in Power (a draw about a card and a half of Power). `holds` says
 *  whether an "if" line would happen (absent: half the time). */
function opsWorth(ops: WlOp[] | undefined, holds?: (c: WlCond) => boolean): number {
  let v = 0
  for (const o of ops ?? []) {
    switch (o.k) {
      case 'power': v += (o.n ?? 0) + (o.per ? Math.min(o.max ?? 3, 1.5) : 0); break
      case 'draw': v += 1.5 * (o.n + (o.per ? 1 : 0)); break
      case 'surveil': v += 0.25 * o.n; break
      case 'mill': v += 0.15 * o.n; break
      case 'devour': v += 0.3 + 0.55 * opsWorth(o.then, holds); break
      case 'resurrect': v += 0.5 + 0.12 * o.n; break
      case 'if': v += (holds ? (holds(o.c) ? 1 : 0.2) : 0.5) * opsWorth(o.then, holds); break
      case 'discard': v += o.may ? 0.5 * opsWorth(o.then, holds) : -0.4 * o.n; break
      case 'destroy': v += 0.3 + 0.5 * opsWorth(o.then, holds); break
      case 'gain': v += 2; break
      case 'steal': v += 1.5; break
      case 'take': v += 1.2; break
      case 'play': v += 1.5; break
      case 'undying': v += 1; break
      // Saltroad's: an Omen is worth 2 (it buys Legend and pays the toll), Cached Water comes back with an Unearth
      case 'omen': v += 2 * o.n; break
      case 'mirage': v += 0.8 * o.n; break
      case 'cache': v += 0.7 * o.n; break
      case 'unearth': v += 1.5; break
      // War of Light Balanced's
      case 'will': v += 0.5 * o.n; break
      case 'entomb': v += 0.8; break
      default: break
    }
  }
  return v
}
export function playWorth(inst: string, st?: DcState, pid?: string): number {
  const c = cardOf(inst)
  if (!c.wl) {
    if (c.type === 'starter' || c.type === 'weakness') return c.id === 'punch' ? 1 : 0
    const b = BASE_OPS[c.id]
    return b ? opsWorth(b) : c.cost * 0.6
  }
  return opsWorth(c.wl.fx, st && pid ? cond => wolHolds(st, pid, inst, cond) : undefined)
}

/** Whether these ops would show something hidden as things stand (a draw, a look at the deck, cards off its top). The
 *  top `known` cards of my deck are not hidden: a draw or a mill that stays within them shows me nothing new, counted op
 *  by op (decision 458). */
function revealsNow(ops: WlOp[] | undefined, holds: (c: WlCond) => boolean, known = 0): boolean | 'maybe' {
  let maybe = false, left = known
  for (const o of ops ?? []) {
    if (o.k === 'draw' || o.k === 'mill') {
      if (o.per || o.n > left) return true
      left -= o.n
      continue
    }
    if (o.k === 'surveil' || o.k === 'eachFoe') return true
    if (o.k === 'if') {
      const branch = holds(o.c) ? o.then : o.else
      const r = revealsNow(branch, holds, left)
      if (r === true) return true
      if (r) maybe = true
      if (hasOp(branch, 'draw') || hasOp(branch, 'mill')) left = 0
    }
    if ((o.k === 'devour' || o.k === 'discard' || o.k === 'destroy') && o.then && hasOp(o.then, 'draw')) maybe = true
    if (o.k === 'devour' || o.k === 'destroy' || o.k === 'resurrect' || o.k === 'take' || o.k === 'play' || o.k === 'gain' || o.k === 'steal') maybe = true
  }
  return maybe ? 'maybe' : false
}
const hasAttack = (ops: WlOp[] | undefined, holds: (c: WlCond) => boolean): boolean =>
  (ops ?? []).some(o => o.k === 'attack' || o.k === 'destroyInPlay' || (o.k === 'if' && hasAttack(holds(o.c) ? o.then : o.else, holds)) || (o.k === 'devour' && hasAttack(o.then, holds)))
/** A card or ability that discards before it draws: best with junk kept back for it, or last. */
const discardsFirst = (ops: WlOp[] | undefined) => !!ops?.length && ops[0].k === 'discard' && hasOp(ops, 'draw')
/** The "if" lines on a card that would not happen now. */
const unmet = (ops: WlOp[] | undefined, holds: (c: WlCond) => boolean) => (ops ?? []).filter(o => o.k === 'if' && !holds(o.c)).length

const instOf = (m: Move): string => (m.kind === 'play' ? m.inst : m.kind === 'ability' ? m.key.slice(m.key.indexOf(':') + 1).split('|')[0] : '')
const opsOf = (m: Move): WlOp[] | undefined => {
  const c = cardOf(instOf(m)), w = c.wl
  return m.kind === 'ability' && m.key.startsWith('use:') ? w?.use?.ops : fxOf(c)
}

/** Nothing hidden came to light between the two states, and no one else was touched or asked. */
function sameHidden(a: DcState, b: DcState, pid: string): boolean {
  if (b.phase !== 'playing' || b.turn?.pid !== pid || b.turn.ending) return false
  if (a.seed !== b.seed || a.mainDeck.length !== b.mainDeck.length || a.mainDeck[0] !== b.mainDeck[0]) return false
  // my own deck may lose k cards off its top when I know them (a draw or mill of known cards shows me nothing new); a look
  // at the deck (the 'seen' count rising) is only excused then
  const k = a.players[pid].deck.length - b.players[pid].deck.length
  if (k < 0 || k > knownTopOf(a, pid).length || b.players[pid].deck[0] !== a.players[pid].deck[k]) return false
  if (k === 0 && (b.turn.mem?.seen ?? 0) !== (a.turn?.mem?.seen ?? 0)) return false
  if (k > 0) {
    // a look at the deck is excused only when it showed nothing new: every card that left my deck was one I knew on its
    // top, and the top I know after holds no card I did not know before (a Madness surveil set off by a mill would)
    const knew = knownTopOf(a, pid), gone = new Set(knew.slice(0, k)), deckA = new Set(a.players[pid].deck)
    const q = b.players[pid]
    for (const c of [...q.hand, ...q.discard, ...q.locations, ...(q.crypt ?? []), ...(b.turn.played ?? [])]) if (deckA.has(c) && !gone.has(c)) return false
    const knewSet = new Set(knew)
    if (knownTopOf(b, pid).some(c => !knewSet.has(c))) return false
  }
  if (waitingOn(b).some(id => id !== pid)) return false
  if (!!b.bg !== !!a.bg) return false
  for (const id of b.seatOrder) {
    const p = a.players[id], q = b.players[id]
    if (id !== pid && (p.deck.length !== q.deck.length || p.deck[0] !== q.deck[0])) return false
    if (id !== pid && (p.hand.length !== q.hand.length || p.discard.length !== q.discard.length || p.locations.length !== q.locations.length || (p.crypt?.length ?? 0) !== (q.crypt?.length ?? 0))) return false
  }
  return true
}

/** counters for the simulator's speed checks */
export const SOLVES = { n: 0, nodes: 0, steps: 0 }
interface Solver { st: DcState; pid: string; set: BotSet; answer: Bot['answer']; nodes: number; cap: number }

/** Make the move and answer my own questions about it. null when the engine refuses. */
function simulate(z: Solver, st: DcState, m: Move): { s: DcState; kind: Kind } | null {
  z.nodes += 1
  let s = applyMove(st, m)
  if (!s) return null
  for (let i = 0; i < 8; i++) {
    const w = waitingOn(s)
    if (!w.length) break
    if (w.some(id => id !== z.pid)) return { s, kind: 'attack' }
    const found = promptOf(s, z.pid)
    if (!found) break
    const rng = mulberry32(mix(s.seed, s.logCount, 7))
    const next: DcState | null = applyMove(s, { kind: 'answer', pid: z.pid, answer: z.answer(viewOf(s, z.pid, z.set), found.prompt, rng) })
      ?? applyMove(s, { kind: 'answer', pid: z.pid, answer: defaultAnswer(found.prompt) })
    if (!next) return null
    s = next
  }
  return { s, kind: sameHidden(st, s, z.pid) ? 'det' : 'reveal' }
}

/** What thinning or flipping this card is worth to the deck, in Power: junk gone is a gain, a good card gone a loss. */
function goneWorth(inst: string, svLeft: number): number {
  const c = cardOf(inst)
  const k = 0.25 + 0.06 * svLeft
  if (c.type === 'weakness') return 1.6 * k + 0.5
  if (c.blBack) return 0.8
  const avg = 1.5
  return (avg - playWorth(inst)) * k + (c.type === 'starter' ? 0 : 0.05 * c.cost)
}

/** How good the turn looks from here: the Power in hand, what the cards still to play should bring, and what the deck
 *  gained or lost for good. */
function leafEval(z: Solver, s: DcState): number {
  const p = s.players[z.pid], p0 = z.st.players[z.pid]
  let v = s.turn?.power ?? 0
  for (const c of p.hand) v += Math.max(0, playWorth(c, s, z.pid)) * 0.9
  // cards that left my deck for good this turn (into my Crypt, or a Weakness back to its stack)
  const before = new Set(p0.crypt ?? [])
  for (const c of p.crypt ?? []) if (!before.has(c)) v += goneWorth(c, s.superVillains.length)
  const weak = (q: typeof p) => [...q.hand, ...q.discard, ...q.deck].filter(c => cardOf(c).type === 'weakness').length
  v += (weak(p0) - weak(p)) * goneWorth('weakness#0', s.superVillains.length)
  // the base set destroys into one pile for everyone (Lobo, Heat Vision, Nth Metal…): my cards that went there this turn
  if (z.set === 'base' && s.destroyed.length > z.st.destroyed.length) {
    const was = new Set([...p0.hand, ...p0.discard, ...p0.deck, ...(z.st.turn?.played ?? [])])
    for (const c of s.destroyed.slice(z.st.destroyed.length)) if (was.has(c) && cardOf(c).type !== 'weakness') v += goneWorth(c, s.superVillains.length)
  }
  // a card resurrected into my hand is in the hand's count already; a Location put into play is worth its keep
  v += (p.locations.length - p0.locations.length) * 1.5
  // Saltroad: Omens gained, Water Cached (the Cache took it off the turn's Water: it comes back), the Vow
  if (srOn(s)) {
    v += 2 * ((p.srOmen ?? 0) - (p0.srOmen ?? 0))
    v += 0.9 * (cachedTotal(s, z.pid) - cachedTotal(z.st, z.pid))
    if (p.srVowKept && !p0.srVowKept) v += 3
    else if (!p.srVowKept) v += 0.5 * (vowProgress(s, z.pid) - vowProgress(z.st, z.pid))
  }
  return v
}

interface Cand { m: Move; inst: string; ops: WlOp[] | undefined }

/** The moves that play something: cards from the hand, Undying cards from the pile, abilities. One of each card. */
function candidates(legal: readonly Move[]): Cand[] {
  const seen = new Set<string>()
  const out: Cand[] = []
  for (const m of legal) {
    if (m.kind !== 'play' && !(m.kind === 'ability' && !m.key.includes('|') && (m.key.startsWith('undying:') || m.key.startsWith('use:')))) continue
    const inst = instOf(m)
    const key = m.kind + ':' + (m.kind === 'ability' ? m.key.split(':')[0] : '') + baseId(inst)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ m, inst, ops: opsOf(m) })
  }
  // Undying is one card a turn as a rule: the best one stands for them all (with no limit, the next is found next move)
  const undying = out.filter(c => c.m.kind === 'ability' && c.m.key.startsWith('undying:'))
  if (undying.length > 1) {
    const top = undying.reduce((a, b) => (playWorth(b.inst) > playWorth(a.inst) ? b : a))
    return out.filter(c => !undying.includes(c) || c === top)
  }
  return out
}

function search(z: Solver, s: DcState, depth: number): number {
  let best = leafEval(z, s)
  if (depth >= 7 || z.nodes >= z.cap) return best
  const holds = (inst: string) => (c: WlCond) => wolHolds(s, z.pid, inst, c)
  // answers are in before anything else is tried
  for (const c of candidates(legalMoves(s, z.pid))) {
    if (z.nodes >= z.cap) break
    const h = holds(c.inst)
    if (revealsNow(c.ops, h, knownTopOf(s, z.pid).length) === true || hasAttack(c.ops, h)) continue
    const r = simulate(z, s, c.m)
    if (!r || r.kind !== 'det') continue
    best = Math.max(best, search(z, r.s, depth + 1))
  }
  return best
}

/** A line's Mill N counts as met when my Mill, with what these ops mill themselves, reaches N (a Rising Hope or Hope Flare
 *  can play now, not only at the end of the hand). */
function ownMill(ops: WlOp[] | undefined, mill: number, holds: (c: WlCond) => boolean): (c: WlCond) => boolean {
  const own = (ops ?? []).reduce((n, o) => n + (o.k === 'mill' && !o.per ? o.n : 0), 0)
  return c => holds(c) || ('mill' in c && mill + own >= c.mill)
}
/** A card or ability whose first card-moving op is a mill (Odym mills, then draws). */
function millsFirst(ops: WlOp[] | undefined): boolean {
  for (const o of ops ?? []) { if (o.k === 'draw' || o.k === 'surveil') return false; if (o.k === 'mill') return true }
  return false
}
const millAmount = (ops: WlOp[] | undefined) => (ops ?? []).reduce((n, o) => n + (o.k === 'mill' && !o.per ? o.n : 0), 0) || 1

/** Which first: milling n or drawing. The top card I know being worse than the rest of my deck by `edge` (milling a Madness
 *  card adds what its Madness is worth) says mill first, to dig past it; better by `edge` says draw first. With
 *  nothing known on top, or a deck of n or fewer cards (milling it takes the lot), the deck's own average stands in. */
function millLean(view: View, owned: DcCard[], bw: BotWeights | undefined, edge: number, n: number): 'mill' | 'draw' | null {
  const deck = deckOf(view)
  if (!deck.length) return null
  const val = (c: string) => keepOf(c, view, owned, undefined, bw)
  const milled = (c: string) => val(c) - madnessGain(c, view, owned, bw)
  const mean = (xs: readonly string[], f: (c: string) => number) => xs.reduce((t, c) => t + f(c), 0) / xs.length
  let diff: number
  if (view.myDeckSize <= n) {
    // the whole deck goes; the draws after come from the pile reshuffled
    if (!view.discard.length) return null
    diff = mean(view.discard, val) - mean(deck, milled)
  } else {
    const top = nextCards(view, n).filter((c): c is string => c !== null)
    if (!top.length) return null
    const rest = deck.filter(c => !top.includes(c))
    if (!rest.length) return null
    diff = mean(rest, val) - mean(top, milled)
  }
  return diff >= edge ? 'mill' : diff <= -edge ? 'draw' : null
}

// ── Playing the odds (decision 463) ──────────────────────────────────────────────────────────────────────────────
// A card that draws shows cards I cannot know, so the search stops there. A human plays the odds instead: my deck holds
// what I own less what I can see, so a guess at its order (the top I know kept, the rest shuffled; the main deck shuffled)
// is a game I could be in. The guess's seed comes from the turn and the seat, never the game's own seed.
export function determinize(st: DcState, pid: string, d: number): DcState {
  const p = st.players[pid]
  const k = knownTopOf(st, pid).length
  const rng = mulberry32(mix(st.logCount, st.seatOrder.indexOf(pid) + 1, 9173 + d))
  const shuffle = <T>(xs: T[]) => { for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]] } return xs }
  return { ...st, seed: mix(st.logCount, 31337, d), mainDeck: shuffle([...st.mainDeck]), players: { ...st.players, [pid]: { ...p, deck: [...p.deck.slice(0, k), ...shuffle(p.deck.slice(k))] } } }
}
/** What a move is worth on average over some guesses at my deck: the move made in each guess, then the search there. */
function oddsValue(z: Solver, st: DcState, m: Move, guesses: number): number | null {
  let t = 0, n = 0
  const home = z.st
  for (let d = 0; d < guesses; d++) {
    const g = determinize(st, z.pid, d)
    z.st = g
    z.cap = z.nodes + 4
    const r = simulate(z, g, m)
    if (r) { t += r.kind === 'det' ? search(z, r.s, 1) : leafEval(z, r.s); n += 1 }
  }
  z.st = home
  return n ? t / n : null
}
export const ODDS_NODES = 60

/** The next card or ability to play, or null when the playing is done and it is time to buy. */
export function nextPlay(st: DcState, pid: string, set: BotSet, legal: readonly Move[], answer: Bot['answer'], view: View, cap: number, bw?: BotWeights, millEdge = DEFAULT_ANSWER_PARAMS.millEdge, odds = 0): Move | null {
  // an any-number ability (Book of Parallax) is left alone after sixty discards in a turn: with a Madness card that draws
  // itself back from an empty deck it would never stop
  const spent = (st.turn?.mem?.discHand ?? 0) >= 60
  const all = candidates(legal).filter(c => !(spent && c.m.kind === 'ability' && cardOf(c.inst).wl?.use?.any))
  if (!all.length) return null
  const owned = view.owned.map(cardOf)
  const holds = (inst: string) => (c: WlCond) => wolHolds(st, pid, inst, c)
  // a card that stays in play goes down first: it works for the rest of the turn
  // the base set's Batmobile: played first, it throws the hand away for five new cards; first only when five cards from my
  // deck beat the rest of this hand, and never first by accident
  let pool = all
  if (set === 'base' && !(st.turn?.playedIds.length)) {
    const bat = all.find(c => c.m.kind === 'play' && baseId(c.inst) === 'batmobile')
    if (bat) {
      if (batmobileFirst(st, pid, view, bat.inst)) return bat.m
      const rest = all.filter(c => !(c.m.kind === 'play' && baseId(c.inst) === 'batmobile'))
      if (rest.length) pool = rest
    }
  }
  const stays = pool.find(c => c.m.kind === 'play' && staysInPlay(c.inst, st))
  if (stays) return stays.m
  // Saltroad: the cards of no House go first (Ration, Waterskin; Dust and Thirst unless an Offer in hand wants them):
  // between two Dunerunners they break Trail, and Align counts Houses whatever the order (P4 round 3: the search, short of
  // nodes, played Sand-Strider > Ration > Dust > Wind-Runner)
  if (set === 'saltroad') {
    const offers = pool.some(c => JSON.stringify(c.ops ?? []).includes('"k":"devour"'))
    const plain = pool.find(c => c.m.kind === 'play' && (['srRation', 'srWaterskin'].includes(baseId(c.inst)) || (!offers && ['srDust', 'srThirst'].includes(baseId(c.inst)))))
    if (plain) return plain.m
    // an Unearth waits for the Cache cards in hand (played first, it Unearthed nothing: the Vizier's Vow never came)
    const has = (c: Cand, k: string) => JSON.stringify(c.ops ?? []).includes(`"k":"${k}"`)
    if (cachedTotal(st, pid) < 2 && pool.some(c => has(c, 'cache') && !has(c, 'unearth'))) {
      const rest = pool.filter(c => !has(c, 'unearth') || has(c, 'cache'))
      if (rest.length) pool = rest
    }
    // a free once-a-turn Unearth (the Vizier's Boon, the House of Scales) waits until the Cached Water buys something
    // (P4 round 4: the search values Cached Water at 0.9 of Water in hand, so it would Unearth small sums it can't spend)
    if (!srUnearthNow(st, pid)) {
      const rest = pool.filter(c => !(c.m.kind === 'ability' && c.m.key.startsWith('use:') && has(c, 'unearth')))
      // the Unearth alone is left: keep the Water Cached and go to buying
      if (!rest.length) return null
      pool = rest
    }
  }

  // junk (and Madness cards better discarded than played) kept back for the cards and abilities that discard
  const outlets = all.filter(c => discardsFirst(c.ops) || (c.m.kind === 'ability' && c.m.key.startsWith('use:') && cardOf(c.inst).wl?.use?.cost.k === 'discard'))
  const need = outlets.reduce((n, c) => n + (c.ops?.[0]?.k === 'discard' ? c.ops[0].n : 1), 0)
  const hand = st.players[pid].hand
  const net = (inst: string) => playWorth(inst, st, pid) - madnessGain(inst, view, owned, bw)
  const fodder = need ? [...hand].filter(c => !outlets.some(o => o.inst === c) && net(c) <= 0.05).sort((a, b) => net(a) - net(b)).slice(0, need) : []
  const kept = new Set(fodder)
  const free = pool.filter(c => !(c.m.kind === 'play' && kept.has(c.inst)))
  const others = (c: Cand) => free.filter(o => o !== c && !outlets.includes(o))

  type Seen = Cand & { kind: Kind; ready: boolean }
  const seen: Seen[] = free.map(c => {
    const h = holds(c.inst)
    const first = discardsFirst(c.ops)
    const isUse = c.m.kind === 'ability' && c.m.key.startsWith('use:')
    const kind: Kind = hasAttack(c.ops, h) ? 'attack' : revealsNow(c.ops, h, view.deckTop.length) === true || first ? 'reveal' : 'det'
    // a discard-then-draw: once the junk for it is in hand, or once everything else is played
    const d = first && c.ops![0].k === 'discard' ? c.ops![0] : null
    const ready = d ? others(c).length === 0 || (fodder.length > 0 && (!!d.may || fodder.length >= Math.min(d.n, hand.length - (c.m.kind === 'play' ? 1 : 0))))
      : isUse && kind !== 'det' ? true
        : unmet(c.ops, ownMill(c.ops, view.mill, h)) === 0
    return { ...c, kind, ready }
  })

  // 1. cards that show new cards, conditions met: the sooner the hand is known the better the rest is ordered
  const ready = seen.filter(c => c.kind === 'reveal' && c.ready)
  if (ready.length) {
    // with the top of my deck known: mills before draws when it is worse than the rest (dig past it), draws first when it is better
    const lean = ready.some(c => millsFirst(c.ops)) && ready.some(c => !millsFirst(c.ops) && hasOp(c.ops, 'draw')) ? millLean(view, owned, bw, millEdge, Math.max(...ready.filter(c => millsFirst(c.ops)).map(c => millAmount(c.ops)))) : null
    const rank = (c: Seen) => (discardsFirst(c.ops) ? 0 : 10) + (hasOp(c.ops, 'draw') ? 2 : 0) + (hasOp(c.ops, 'discard') ? 1 : 0)
      + (lean === 'mill' && millsFirst(c.ops) ? 5 : 0) + (lean === 'draw' && !millsFirst(c.ops) && hasOp(c.ops, 'draw') ? 5 : 0)
    const byRank = [...ready].sort((a, b) => rank(b) - rank(a))
    // decision 463: with two or more to choose from (or one and a tricky card the engine can order), weigh them by the odds
    const detNow = seen.filter(c => c.kind === 'det' && c.ready)
    if (odds > 0 && (ready.length >= 2 || detNow.length >= 1)) {
      const z: Solver = { st, pid, set, answer, nodes: 0, cap: 0 }
      let best: Move | null = null, bestV = -Infinity
      for (const c of byRank.slice(0, 3)) {
        if (z.nodes >= ODDS_NODES) break
        const v = oddsValue(z, st, c.m, odds)
        if (v !== null && v > bestV + 1e-9) { bestV = v; best = c.m }
      }
      // scored on a guess too, never the real deck order, so both kinds are weighed alike
      const g0 = detNow.length ? determinize(st, pid, 0) : st
      for (const c of detNow.slice(0, 2)) {
        if (z.nodes >= ODDS_NODES) break
        z.st = g0
        z.cap = z.nodes + 6
        const r = simulate(z, g0, c.m)
        z.st = st
        if (!r) continue
        z.st = g0
        const v = r.kind === 'det' ? search(z, r.s, 1) : leafEval(z, r.s)
        z.st = st
        if (v > bestV + 1e-9) { bestV = v; best = c.m }
      }
      SOLVES.n += 1; SOLVES.nodes += z.nodes
      if (best) return best
    }
    return byRank[0].m
  }
  // 2. the cards the engine can be asked about: the order that leaves the turn best
  const det = seen.filter(c => c.kind === 'det')
  if (det.length) {
    const plain = (c: Seen) => {
      const cc = cardOf(c.inst), w = cc.wl
      if (c.m.kind !== 'play') return false
      if (!w) return set !== 'base' || (!BASE_TRICKY.has(cc.id) && (BASE_OPS[cc.id] ?? []).every(o => o.k === 'power' && !o.per))
      return !w.madness && (w.fx ?? []).every(o => o.k === 'power' && !o.per)
    }
    const waiting = seen.some(c => c.kind !== 'det' && !c.ready)
    const tricky = det.filter(c => !plain(c))
    if (!tricky.length || (det.length === 1 && !waiting)) return (tricky[0] ?? det[0]).m
    // one tricky card among plain ones: the plain ones first (a Devour or a discard then can't take them), no search needed
    if (tricky.length === 1 && !waiting && det.length > 1) return det.find(plain)!.m
    const z: Solver = { st, pid, set, answer, nodes: 0, cap }
    let best: Seen | null = null, bestV = -Infinity
    // the tricky ones first; one plain card stands for all of them
    const tries = [...tricky, ...det.filter(plain).slice(0, 1)]
    for (const c of tries) {
      const r = simulate(z, st, c.m)
      if (!r) continue
      // it showed something after all (a Devour that drew): worth it now if nothing waits on a condition
      const v = r.kind === 'det' ? search(z, r.s, 1) : leafEval(z, st) + playWorth(c.inst, st, pid) * (waiting ? 0.5 : 1.2)
      if (v > bestV + 1e-9) { bestV = v; best = c }
    }
    SOLVES.n += 1; SOLVES.nodes += z.nodes
    if (best) return best.m
    return det[0].m
  }
  // 3. Attacks (nothing can be looked ahead on while the foes answer), then what still waits on a condition
  const attack = seen.find(c => c.kind === 'attack')
  if (attack) return attack.m
  const rest = seen.filter(c => c.kind === 'reveal')
  if (rest.length) {
    const cost = (c: Seen) => (discardsFirst(c.ops) ? 50 : 0) + unmet(c.ops, ownMill(c.ops, view.mill, holds(c.inst))) * 10 + playWorth(c.inst)
    return rest.reduce((a, b) => (cost(b) < cost(a) ? b : a)).m
  }
  // only the junk kept back is left: play what plays
  const last = all.find(c => c.m.kind === 'play')
  return last ? last.m : null
}

/** Batmobile first: the hand without it (the Power it would make) against five cards from what my deck and, past its
 *  end, my discard pile hold, on average. */
function batmobileFirst(st: DcState, pid: string, view: View, bat: string): boolean {
  const hand = st.players[pid].hand.filter(c => c !== bat)
  const keep = hand.reduce((n, c) => n + Math.max(0, playWorth(c)), 0)
  const deck = deckOf(view)
  const from = deck.length >= 5 ? deck : [...deck, ...view.discard, ...hand]
  if (!from.length) return false
  const mean = from.reduce((n, c) => n + Math.max(0, playWorth(c)), 0) / from.length
  return 5 * mean > keep + 0.5
}

// ── The whole buy (decision 463) ─────────────────────────────────────────────────────────────────────────────────
// A human weighs the turn's Power as a whole: two 4s or one 8, a cheap card and a Victory Point. Every bundle of what can
// be paid for (at most four things, a Victory Point as often as there are and Power allows) is valued item by item, each
// with the deck as it would be after the ones before (owned grows, Power falls, a Victory Point lifts my lead). The fit's
// powerLeft slope is the worth of a follow-up buy after a single pick; a bundle plans that follow-up itself, so it is
// taken off every item. Cycling the Line-Up shows new cards, so it stays a single choice against the best bundle; a
// bundle worth nothing means stop. Budget: BUY_EVALS values, then the single best option as before.
export const BUY_EVALS = 160
export function planBuys(options: BuyOption[], ctx: BuyCtx, kicks: number, value: (o: BuyOption, x: BuyCtx) => number, powerLeftSlope: number): { pick: number; total: number } | null {
  const items = options.map((o, i) => ({ o, i })).filter(({ o }) => o.id !== 'stop' && o.id !== 'cycle')
  let evals = 0, best = { total: 0, first: -1 }
  const worth = (o: BuyOption, x: BuyCtx) => { evals += 1; return value(o, x) - powerLeftSlope * (o.id !== 'stop' ? Math.min(8, x.power - o.price) / 8 : 0) }
  const go = (from: number, x: BuyCtx, total: number, first: number, firstV: number, n: number, vps: number): boolean => {
    if (total > best.total + 1e-12) best = { total, first }
    if (n >= 4) return true
    for (let k = from; k < items.length; k++) {
      if (evals >= BUY_EVALS) return false
      const { o, i } = items[k]
      if (o.price > x.power) continue
      if ((o.id === 'vp' || o.id === 'kick') && vps >= kicks) continue
      const v = worth(o, x)
      if (v <= 0) continue
      const y: BuyCtx = { ...x, power: x.power - o.price, owned: o.card ? [...x.owned, o.card] : x.owned, lead: o.id === 'vp' ? Math.min(1, x.lead + 0.1) : x.lead }
      const pickFirst = first < 0 || v > firstV ? i : first
      const again = o.id === 'vp' || o.id === 'kick'
      if (!go(again ? k : k + 1, y, total + v, pickFirst, Math.max(firstV, v), n + 1, vps + (again ? 1 : 0))) return false
    }
    return true
  }
  if (!go(0, ctx, 0, -1, -Infinity, 0, 0)) return null
  return { pick: best.first, total: best.total }
}

// ── The bot ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface ExpertHooks {
  /** a buy decision is about to be made: return an index to take that option instead (the simulator's exploring and forced buys) */
  onBuy?: (options: BuyOption[], values: number[], ctx: BuyCtx, pid: string, st: DcState, rng: Rng) => number | undefined
  /** never call the commander / only from this many Super-Villains left or fewer (the simulator's ablation) */
  call?: 'never' | 'always'
  /** what a buy option is worth, in place of the table's value (the simulator's thin-deck bot); undefined: the table's value */
  value?: (o: BuyOption, ctx: BuyCtx, st: DcState, pid: string) => number | undefined
  /** an answer in place of the expert's (tried first; undefined: the expert's answer) */
  answer?: (view: View, pr: DcPrompt, rng: Rng) => DcAnswer | undefined
  /** the answers' thresholds for this seat in place of the model's (the simulator's exploring nudges) */
  answerParams?: (view: View) => AnswerParams | undefined
}

// ── Answers played out (decision 463) ────────────────────────────────────────────────────────────────────────────
// What to discard, destroy or devour on my own turn: a human tries the choices in their head. The thresholds' answer and
// a few others (each card chosen swapped for one not chosen; none, when none is allowed) are each made, my later answers
// left to the thresholds, and the turn searched on from there. The thresholds' answer starts LOOK_EDGE Power ahead, so it
// stands unless another is plainly better. Budget: LOOK_NODES.
export const LOOK_NODES = 24, LOOK_EDGE = 0.25
export function lookAnswer(st: DcState, pid: string, pr: DcPrompt, rng: Rng, set: BotSet, answer: Bot['answer']): DcAnswer | undefined {
  if (st.turn?.pid !== pid || pr.kind !== 'choose' || pr.ordered || !pr.cards.length) return undefined
  const verb = (pr.verb ?? '').toUpperCase()
  if (verb === 'DREDGE' || /^Dredge|^Surveil|^Look/i.test(pr.text)) return undefined
  if (!/DISCARD|DESTROY|DEVOUR/.test(verb) && !/^(You may )?(discard|destroy)/i.test(pr.text)) return undefined
  const base = answer(viewOf(st, pid, set), pr, rng)
  if (!base.cards) return undefined
  const ok = (n: number) => n >= pr.min && n <= pr.max && (!pr.counts || pr.counts.includes(n))
  const key = (cs: readonly string[]) => cs.map(baseId).sort().join(',')
  const cands: string[][] = [base.cards]
  const seenK = new Set([key(base.cards)])
  const add = (cs: string[]) => { const k = key(cs); if (cands.length < 7 && ok(cs.length) && !seenK.has(k)) { seenK.add(k); cands.push(cs) } }
  if (base.cards.length) add([])
  const out = pr.cards.filter(c => !base.cards!.includes(c))
  for (const c of base.cards) for (const u of out) add(base.cards.map(x => (x === c ? u : x)))
  if (cands.length < 2) return undefined
  const g0 = determinize(st, pid, 0) // never the real deck order
  const z: Solver = { st: g0, pid, set, answer, nodes: 0, cap: LOOK_NODES }
  let best = 0, bestV = -Infinity
  cands.forEach((cs, i) => {
    if (z.nodes >= LOOK_NODES) return
    z.cap = Math.min(LOOK_NODES, z.nodes + 3)
    const r = simulate(z, g0, { kind: 'answer', pid, answer: { cards: cs } })
    if (!r) return
    const v = (r.kind === 'det' ? search(z, r.s, 1) : leafEval(z, r.s)) + (i === 0 ? LOOK_EDGE : 0)
    if (v > bestV + 1e-9) { bestV = v; best = i }
  })
  SOLVES.n += 1; SOLVES.nodes += z.nodes
  return best === 0 ? base : { cards: cands[best] }
}

/** The app's node cap for one move's search. The simulator's research bots may use more. */
export const EXPERT_NODES = 40

function expertAnswer(view: View, pr: DcPrompt, rng: Rng, bw: BotWeights | undefined, ap?: AnswerParams): DcAnswer {
  const owned = view.owned.map(cardOf)
  return sensibleAnswer(view, pr, rng, { keep: i => keepOf(i, view, owned, undefined, bw), hold: i => holdOf(i, view, owned, undefined, bw), cryptGain: cards => cryptGain(view, cards), madnessEdge: i => madnessEdge(i, view, owned, bw), ...(ap ? { p: ap } : {}) }, bw?.junk)
}

/** The expert: `model` absent, it buys by the planner's own scores (its first generation, before any fit). */
export function expertFor(name: string, set: BotSet, model: ExpertModel | undefined, bw: BotWeights | undefined, hooks: ExpertHooks = {}): Bot {
  const hard = plannerFor(name, undefined, bw)
  if (set !== 'wol' && set !== 'base' && set !== 'saltroad') return hard
  const ap = model?.answers ? clampAnswers(model.answers) : undefined
  const answer: Bot['answer'] = (view, pr, rng) => hooks.answer?.(view, pr, rng) ?? expertAnswer(view, pr, rng, bw, hooks.answerParams?.(view) ?? ap)
  const cap = model?.nodes ?? EXPERT_NODES
  const look = !!model?.human?.look
  return {
    name,
    move: hard.move,
    answer,
    ...(look ? { answerAt: (st: DcState, pid: string, pr: DcPrompt, rng: Rng) => lookAnswer(st, pid, pr, rng, set, answer) } : {}),
    plan(st, pid, legal, rng) {
      SOLVES.steps += 1
      const view = viewOf(st, pid, set)
      const canCall = hooks.call !== 'never' && legal.some(m => m.kind === 'ability' && m.key.startsWith('call:'))
      const weigh = () => {
        const ctx = buyCtxOf(st, pid, view)
        const options = buyOptions(st, pid, legal).filter(o => !(hooks.call === 'never' && o.id.startsWith('call:')))
        return { ctx, options, values: options.map(o => hooks.value?.(o, ctx, st, pid) ?? optionValue(o, ctx, view, model, bw)) }
      }
      let w: ReturnType<typeof weigh> | null = null
      // the commander, as soon as it can be paid for, when it is the best thing this Power could buy now: called before
      // the rest of the hand is played, it works this turn
      if (canCall) {
        w = weigh()
        const { options, values, ctx } = w
        const call = options.findIndex(o => o.id.startsWith('call:'))
        if (call >= 0 && hooks.call === 'always') return options[call].move
        if (call >= 0 && values[call] > 0 && values.every((v, k) => k === call || options[k].id === 'cycle' || v <= values[call])) {
          const svPrice = st.svFaceUp && st.superVillains.length ? priceOf(st, { from: 'superVillain' }) : null
          const coming = st.players[pid].hand.reduce((n, c) => n + Math.max(0, playWorth(c, st, pid)), 0)
          const svSoon = svPrice !== null && ctx.power < svPrice && ctx.power + coming >= svPrice && ctx.power + coming < svPrice + options[call].price
          if (!svSoon) return options[call].move
        }
      }
      const play = nextPlay(st, pid, set, legal, answer, view, cap, bw, (hooks.answerParams?.(view) ?? ap)?.millEdge ?? DEFAULT_ANSWER_PARAMS.millEdge, model?.human?.odds ?? 0)
      if (play) return play
      // a Super-Villain's passive ability (the Butcher feeds): moves.ts offers it only when worth making
      const passive = legal.find(m => m.kind === 'ability' && m.key === 'pv:feed')
      if (passive) return passive
      // the Anti-Monitor: Power the seat would not spend goes to him (the rest of this turn's buying is decided first)
      const strike = legal.find(m => m.kind === 'ability' && m.key === 'pv:strike')
      // Saltroad's Simoom from round 13: strike before buying (late cards are worth little; struck only with Water left
      // over, it stood 50 rounds while every seat bought, and the Road, refilled by the sweep, never ran out)
      if (strike && set === 'saltroad' && srPhaseOf(st) >= 2) return strike
      const { options, values, ctx } = w ?? weigh()
      if (!options.length) return strike ?? null
      const forced = hooks.onBuy?.(options, values, ctx, pid, st, rng)
      if (forced !== undefined && options[forced]) return options[forced].move
      if (model?.human?.turnBuy) {
        const plan = planBuys(options, ctx, view.kicksLeft, (o, x) => hooks.value?.(o, x, st, pid) ?? optionValue(o, x, view, model, bw), model.slopes.powerLeft ?? 0)
        if (plan) {
          const cyc = options.findIndex(o => o.id === 'cycle')
          if (cyc >= 0 && values[cyc] > plan.total && values[cyc] > 0) return options[cyc].move
          if (plan.pick >= 0) return options[plan.pick].move
          if (strike) return strike
          const stop = options.findIndex(o => o.id === 'stop')
          return stop >= 0 ? options[stop].move : 'wait'
        }
      }
      let best = 0
      for (let k = 1; k < options.length; k++) if (values[k] > values[best] + 1e-12) best = k
      if (values[best] > 0 && options[best].id !== 'stop') return options[best].move
      // nothing worth more than stopping: strike the Anti-Monitor with what is left, or stop, or wait while End isn't offered (an Attack of mine still being answered)
      if (strike) return strike
      const stop = options.findIndex(o => o.id === 'stop')
      return stop >= 0 ? options[stop].move : 'wait'
    },
  }
}
