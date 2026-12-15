// DC Deck-Building Game: War of Light (docs/games/dc-war-of-light.md), a set of its own played on the base set's rules
// (base.ts) in place of its main deck. Every card's effect is data (`wl` on the card, data/dcWolCards.ts); this module
// runs it:
//   the effect interpreter (runOps: Power, draws, Surveil, discards, destroys, taking from the pile or the Crypt,
//   playing from them, gaining, Attacks), the foes' side of an Attack and of a First Appearance (runFoe), the keywords
//   (Madness: discarded from your hand or the top of your deck on your turn; Undying: one a turn played from your
//   discard pile; Devour N: destroy a card of yours, and if it cost N or more the effect happens; Resurrect N: a card
//   costing N or less from any Crypt into your hand, a foe's only for the turn; Dredge N: instead of a draw, destroy the
//   top N cards of your deck and take the card back from your pile; Tithe N: your Crypt's cards cost N or more in all;
//   Mill N: N cards went from your deck or your hand into your discard pile this turn; Delirium: four or more card
//   types in your discard pile; Evolve: a Black Lantern side's counters, one each time it's destroyed), the passives of Ongoing cards, Locations, commanders and cards in the pile
//   (fire), the commanders (called for Power, knocked out by Attacks on Ongoing cards), the abilities used from the
//   screen, the line-up moving on, the deal and the VP.
// What it remembers of a turn is in `turn.mem` (bn.ts's): the counts named by WlMem, `t:<source>:<i>` for a passive's
// uses, `u:<inst>` for an ability used, `seen` for a look at the deck.
import type { DcAnswer, DcCont, DcLogEntry, DcOp, DcState } from '../../types/dc'
import { bindWlRules, syncWlPool, wlb, wlbOn } from './wolPatch'
import type { WlCond, WlCount, WlFoeOp, WlInfo, WlOp, WlUse, WlVp, WlWhen } from '../../data/dcWolCards'
import {
  isConstruct, wlbDid, wlbBatch, wlbCallCost, wlbInPlay, wlbClear, wlbCommanderIds, wlbConstructs, wlbDelveFodder, wlbDelvePlus, wlbDelveStep, wlbDelveSteps,
  wlbGainWill, wlbSafe, wlbSpendWill, wlbUnlock, wlbWill, wlbWillOnDestroy,
} from './wolb'
import { WLB_RULES } from './wolbRules'
import { ALL_WL_HEROES, WL_VP, WL_HEROES, WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_SV_IN_GAME, WL_SV_SURCHARGE, WL_WEAPON_VP, wlCardOrNull, wlCommander } from '../../data/dcWolCards'
import { SR_CALAMITIES, SR_DUST, SR_MAIN_DECK, SR_MASTERS, SR_MIRAGE, SR_RATION, SR_THIRST, SR_WATERSKIN } from '../../data/dcSaltroadCards'
import {
  SR_RULES, SR_TRACE, isBoon, cacheTargets, cachedCards, cachedOn, caravanOf, srLeftCaravan, housesOf, isMirage, isOfHouse, srAligned, srBegan, srCacheOn, srHitch, srMirage, srMove, srMoves,
  srInPlay, srOmen, srOn, srStep, srTrailed, srUnearthAll,
} from './saltroad'
import { PUNCH, VULNERABILITY, WEAKNESS, dcCard, dcHero } from '../../data/dcCards'
import {
  HAND_SIZE, P, answersOf, arr, ask, attack, baseId, beginTurn, canAct, cardOf, clone, copiesOf, dataList, destroy,
  LINE_UP_SIZE, discardCard, draw, drawRaw, foesOf, gain as gainCard, gainWeakness, log, noteGained, optionOf, picked, rand, rec, refillLineUp,
  remove, run, show, shuffle, staysInPlay, takeFromLineUp, takeFromPlayer, toTop, topCards, topOfDeck, turnOf,
  spend, wlbInEndDraw
  , ownedCards, vpIn,
} from './core'
import type { PromptIn } from './core'
import { bnBump, bnMem, bnSurveil, startDraft } from './bn'
import { AGES_RULES, agesAim, agesCanSalvage, agesDeal, agesSalvage, agesUnshot } from './wolAges'
import type { DcAbility } from './jld'
import { WL_PASSIVE_RULES, wolPassiveRulesFrom } from './wolPassiveRules'
import { drawAllowed, vpBought } from './wolLevers'
import { forgeLineText } from '../../data/dcForgeLines'
import { FORGE_RULES, forgeBegan, forgeDredged, forgeMove, forgeMoves, forgeOn, forgeSources, forgeStep } from './forge'
import { WLB_SV_OPENERS, WLB_VILLAINS } from '../../data/wolbVillains'
import { wolDark, wolLocked, wolStolenFrom, passiveAbilities, passiveNoSweep, passivePileExile, passiveResToPile, passiveSlots, wolSealed, passiveActivate, passiveClaimSwept, passiveKeyword, passiveLeave, passiveLineUp, passiveResolve, passiveStep, wolTurnStart } from './wolPassives'

type Ctx = { last?: number; lastCost?: number }

// ── Small helpers ───────────────────────────────────────────────────────────────────────────────────────────────

const mem = bnMem
const bump = (st: DcState, k: string) => bnBump(st, k)
const ownTurn = (st: DcState, pid: string) => !!pid && !!st.turn && st.turn.pid === pid && !st.turn.ending
const info = (inst: string): WlInfo | undefined => (inst ? wlCardOrNull(baseId(inst))?.wl : undefined)
/** Power counts only on your own turn. */
const gainPower = (st: DcState, pid: string, n: number) => { if (n > 0 && ownTurn(st, pid)) turnOf(st).power += n }
const isHero = (src: string) => ALL_WL_HEROES.some(h => h.id === src)
const nameOf = (src: string) => (isHero(src) ? dcHero(src).name : cardOf(src).name)
/** The card a question shows: the card itself, or none (a hero's passive). */
const asker = (src: string) => (!src || isHero(src) ? '_wl' : baseId(src))
/** The card types that count for "card types played" (not the starters, not a Weakness). */
const typed = (type: string) => type !== 'starter' && type !== 'weakness'
const typesPlayed = (st: DcState) => (st.turn?.types ?? []).filter(typed)
const random = <T,>(st: DcState, list: T[]): T | undefined => (list.length ? list[Math.floor(rand(st) * list.length)] : undefined)
const plural = (n: number, one: string, many = one + 's') => (n === 1 ? `a ${one}` : `${n} ${many}`)

/** Ops run after the step under way (a passive, Madness, Fallen, Reborn): never in the middle of another card's step,
 *  which may be about to ask something itself. */
function later(st: DcState, pid: string, src: string, ops: WlOp[], ctx: Ctx = {}) {
  if (ops.length) st.queue.unshift({ k: 'cont', cont: { card: '_wl', step: 'ops', by: pid, data: { src, ops, ctx } } })
}

/** An Ongoing card or Location taken out of play by a foe's card or Relic's kin goes into its owner's discard pile, not the Crypt (the user, 2026-11-25). */
function discardInPlay(st: DcState, pid: string, inst: string) {
  P(st, pid).discard.push(inst)
  log(st, 'discard', pid, inst, undefined, { from: 'locations' })
}

// ── What a card counts and checks ───────────────────────────────────────────────────────────────────────────────

/** Delirium's count: the card types in pid's discard pile, starters and Weaknesses too. */
const pileTypes = (st: DcState, pid: string) => new Set(P(st, pid).discard.map(x => cardOf(x).type)).size
/** Delirium's count: the card types in pid's discard pile and Crypt together (the Crypt counts since the user's ruling of
 *  2026-11-24, so Delirium survives a reshuffle). Volthoom's and Wonder Woman's "types in your discard pile" stay the pile's. */
const deliriumTypeList = (st: DcState, pid: string) => [...new Set([...P(st, pid).discard, ...(P(st, pid).crypt ?? [])].map(x => cardOf(x).type))]
/** Delirium on the pile rail: pid's card types in the pile. */
export const wolPileTypes = (st: DcState, pid: string) => pileTypes(st, pid)
/** A card that's always on while it's in your discard pile (Sapphire Crystal): the pile sheet's WORKS FROM HERE (W6c). */
export const wolWorksFromPile = (inst: string) => !!info(inst)?.pile
/** The card types in pid's discard pile, for the Delirium gauge's marks (README_ROUND_W.md W6). */
/** Delirium's gauge: the types in pid's discard pile and Crypt. */
export const wolPileTypeList = (st: DcState, pid: string) => deliriumTypeList(st, pid)
/** Card types a Delirium effect is excused (Violet Central Battery), so the tag's "met" matches `holds`. */
export const wolDeliriumLess = (st: DcState, pid: string) => Math.max(0, ...P(st, pid).locations.map(l => info(l)?.deliriumLess ?? 0))
/** Mill's count: cards that went from the deck or the hand into the discard pile this turn (two more with Aquaman). */
const mill = (st: DcState) => mem(st, 'milled') + mem(st, 'discHand')
  + (st.turn && st.players[st.turn.pid] ? Math.max(0, ...P(st, st.turn.pid).locations.map(l => info(l)?.millPlus ?? 0)) : 0)
/** A Black Lantern side's Evolve counters: one each time it's been destroyed, up to five. */
export const WL_EVOLVE_MAX = 5
const evKey = (inst: string) => inst.replace(/#/g, '_')
export const wolEvolve = (st: DcState, inst: string) => Math.min(WL_EVOLVE_MAX, st.wlEvolve?.[evKey(inst)] ?? 0)
/** Tithe's count: what the cards in pid's Crypt cost in total (starters cost 0). */
export const wolTithe = (st: DcState, pid: string) => (st.players[pid]?.crypt ?? []).reduce((n, c) => n + cardOf(c).cost, 0)
/** What a Devour N needs the card eaten to cost: N, less Mera's 2 while she's in play. */
const devourNeed = (st: DcState, pid: string, n: number) => Math.max(0, n - Math.max(0, ...srInPlay(st, pid).map(l => info(l)?.devourLess ?? 0)))
/** Mill's count on the screen: this turn's, for the player whose turn it is (README_ROUND_W.md W7). */
export const wolMillCount = (st: DcState) => (st.wol && st.turn ? mill(st) : 0)
/** A commander's card (in its owner's in-play row while called). */
/** What a knock-out adds to calling a commander again (the user, 2026-11-08: +1, was +2). */
export const KO_TAX = 1
/** The set's global numbers as the engine reads them. The app never changes them (they are the constants beside each rule);
 *  the simulator's patches do (src/sim/dc/patch.ts), to test a rule change without touching the game. */
export const WL_RULES = { koTax: 1, sweep: 2, colourCap: 2, cycleCost: 1, svInGame: WL_SV_IN_GAME, svSurcharge: WL_SV_SURCHARGE, weaponVp: WL_WEAPON_VP, /** Sinestro doubles this many Madness cards a turn */ sinestroMax: 3,
  /** The Super-Villains' passives (wolPassives.ts): their numbers sit here too, so a patch can change them */
  ...WL_PASSIVE_RULES }
wolPassiveRulesFrom(() => WL_RULES)
bindWlRules(WL_RULES)
const isCommander = (inst: string) => !!wlCommander(baseId(inst))
/** pid's commander card, called or not: one instance, named for its owner. */
const commanderOf = (st: DcState, pid: string): string | undefined => {
  // War of Light Balanced, commanders open to everyone: the one pid called (none until they call one)
  if (wlb(st, 'wlbCmdOpen')) { const c = st.players[wolStolenFrom(st, pid) ?? pid]?.wlbCmd; return c ? `${c}#${pid}` : undefined }
  // the ONE place a commander is chosen (Volthoom on top: the commander of the player on your left); the instance stays named for the user
  const h = ALL_WL_HEROES.find(x => x.id === P(st, wolStolenFrom(st, pid) ?? pid).hero)
  return h ? `${h.cmd}#${pid}` : undefined
}
/** pid's commander card (its instance, named for its owner), for the screen. */
export const wolCommanderInst = (st: DcState, pid: string) => commanderOf(st, pid)
/** What calling pid's commander costs now: its cost, 2 more for each time it's been knocked out (and Volthoom). */
export const wolCallCost = (st: DcState, pid: string): number | null => {
  // Saltroad: a Boon is never called; it unlocks when its Vow is kept (saltroad.ts srVows)
  if (srOn(st)) return null
  const c = commanderOf(st, pid)
  return c ? cardOf(c).cost + (P(st, pid).cmdTax ?? 0) : null
}
/** pid's commander is in play with this id. */
export const wolCommanding = (st: DcState, pid: string, id: string) => !!st.wol && !!pid && !!st.players[pid] && P(st, pid).locations.some(l => baseId(l) === id)
function count(st: DcState, pid: string, c: WlCount, ctx: Ctx, src = ''): number {
  const p = P(st, pid)
  switch (c.of) {
    case 'pileType': return p.discard.filter(x => cardOf(x).type === c.type).length
    case 'pileTypes': return pileTypes(st, pid)
    case 'pileCryptTypes': return deliriumTypeList(st, pid).length
    case 'crypt': return (p.crypt ?? []).length
    case 'mem': return mem(st, c.key)
    case 'last': return ctx.last ?? 0
    case 'lastCost': return ctx.lastCost ?? 0
    case 'playedTypes': return typesPlayed(st).length
    case 'mill': return mill(st)
    case 'foes': return foesOf(st, pid).length
    case 'pileUndying': return p.discard.filter(x => wolHasUndying(st, x, pid)).length
    case 'evolve': return wolEvolve(st, src)
    case 'caravan': return caravanOf(st, pid).filter(x => x !== src || c.self).length
    case 'cachedCards': return cachedCards(st, pid)
    // War of Light Balanced's
    case 'will': return wlbWill(st, pid)
    case 'pileRecall': return p.discard.filter(x => !!info(x)?.recall).length
  }
  return 0
}

function holds(st: DcState, pid: string, src: string, c: WlCond): boolean {
  // Relic: a dark colour's keyword conditions (Mill, Delirium, Tithe, Evolve) never hold
  if (KEYWORD_CONDS.some(k => k in c) && wolDark(st, src)) return false
  if ('mill' in c) return mill(st) >= c.mill
  if ('delirium' in c) return deliriumTypeList(st, pid).length >= c.delirium - Math.max(0, ...P(st, pid).locations.map(l => info(l)?.deliriumLess ?? 0))
  if ('mem' in c) return mem(st, c.mem) >= (c.min ?? 1)
  if ('handEmpty' in c) return !P(st, pid).hand.length
  if ('played' in c) {
    // "already played another": what was played before, less this card
    const ids = [...(st.turn?.playedIds ?? [])]
    const i = ids.lastIndexOf(baseId(src))
    if (i >= 0) ids.splice(i, 1)
    return ids.filter(id => dcCard(id).type === c.played).length >= (c.min ?? 1)
  }
  if ('playedTypes' in c) return typesPlayed(st).length >= c.playedTypes
  if ('cryptMin' in c) return (P(st, pid).crypt ?? []).length >= c.cryptMin
  if ('tithe' in c) return wolTithe(st, pid) >= c.tithe
  if ('evolved' in c) return wolEvolve(st, src) >= c.evolved
  // Saltroad's
  if ('align' in c) return srAligned(st, src, c.align)
  if ('trail' in c) return srTrailed(st, src)
  if ('caravan' in c) return caravanOf(st, pid).length >= c.caravan
  // War of Light Balanced's
  if ('will' in c) return wlbWill(st, pid) >= c.will
  if ('recalled' in c) return (P(st, pid).wlbRecalled ?? 0) >= c.recalled
  return false
}

/** The cards an op may play: from the pile, your Crypt or anyone's, never a card that stays in play (its effect is
 *  being in play) nor the card playing it. */
/** For the bots: whether this condition on one of pid's cards holds now (Mill, Delirium, Tithe, "discarded two"…).
 *  Reads only what pid can see. */
/** The conditions that are keywords (Mill, Delirium, Tithe, Evolve): met, they write a 'keyword' entry. */
const KEYWORD_CONDS = ['mill', 'delirium', 'tithe', 'evolved', 'align', 'trail', 'will', 'recalled'] as const

/** A Location's trigger ("the first time each turn…") has already gone off this turn. */
export const wolWent = (st: DcState, inst: string): boolean => (info(inst)?.on ?? []).some((tr, i) => mem(st, `t:${inst}:${tr.key ?? i}`) > 0)

export const wolHolds = (st: DcState, pid: string, inst: string, c: WlCond): boolean => holds(st, pid, inst, c)

function playable(st: DcState, pid: string, src: string, op: Extract<WlOp, { k: 'play' }>): string[] {
  const p = P(st, pid)
  const pool = op.from === 'pile' ? p.discard : op.from === 'crypt' ? (p.crypt ?? []) : st.seatOrder.flatMap(id => P(st, id).crypt ?? [])
  return [...new Set(pool)].filter(c => c !== src && !staysInPlay(c, st) && cardOf(c).type !== 'weakness'
    && (op.costMax === undefined || cardOf(c).cost <= op.costMax) && (!op.type || cardOf(c).type === op.type)
    && (!op.newType || !mem(st, 'bh:' + cardOf(c).type)))
}

// ── The passives: Ongoing cards, Locations, heroes and cards in the pile ────────────────────────────────────────

/** Something happened on pid's turn: every passive listening for it goes off (each its `limit` times a turn, once by
 *  default), after the step under way. `n` is the count a `min` checks; `type` the card type a `type` checks. */
function fire(st: DcState, pid: string, when: WlWhen, o: FireOpts = {}) {
  if (!st.wol || !ownTurn(st, pid)) return
  // ('destroyed' is counted in wolDestroyed, on anyone's turn)
  if (when !== 'destroyed') wlbDid(st, pid, when)
  const p = P(st, pid)
  const sources: [string, NonNullable<WlInfo['on']>][] = [
    ...srInPlay(st, pid).flatMap(l => (info(l)?.on ? [[l, info(l)!.on!] as [string, NonNullable<WlInfo['on']>]] : [])),
    ...p.discard.flatMap(c => (info(c)?.pile ? [[c, info(c)!.pile!] as [string, NonNullable<WlInfo['on']>]] : [])),
    // War of Light Balanced: the face-up Super-Villain on top works on every player's turn (its `top` lines)
    ...(wlb(st, 'wlbSv') && st.svFaceUp && st.superVillains[0] && info(st.superVillains[0])?.top
      // under their own `top` keys, so a line that went off while he waited doesn't use up his Owned line once beaten
      ? [[st.superVillains[0], info(st.superVillains[0])!.top!.map((tr, i) => ({ ...tr, key: tr.key ?? `top${i}` }))] as [string, NonNullable<WlInfo['on']>]] : []),
  ]
  // Lantern Forge: the Battery's lines (forge.ts), each counted under its own `tb:` key
  const battery = forgeSources(st, pid)
  for (const [src, triggers, charged] of [...sources.map(([s, t]) => [s, t, false] as const), ...battery.map(([s, t]) => [s, t, true] as const)]) {
    // Saltroad: a card just hitched doesn't set off its own line ("when you hitch another card"); Forge: nor one charged
    if (src === o.except) continue
    triggers.forEach((tr, i) => {
      if (tr.when !== when || (tr.type && tr.type !== o.type) || (tr.notType && tr.notType.includes(o.type as never)) || (tr.min && (o.n ?? 0) < tr.min)) return
      if (tr.kw && tr.kw !== o.kw) return
      // Saltroad: only a card of this House, or costing this or less; Forge: only a card of this colour
      if (tr.house && !(o.inst && (charged ? cardOf(o.inst).wl?.colour === tr.house : isOfHouse(baseId(o.inst), tr.house)))) return
      if (tr.costMax !== undefined && !(o.inst && cardOf(o.inst).cost <= tr.costMax)) return
      const key = charged ? `tb:${src}:${i}` : tr.key ? `t:${src}:${tr.key}` : `t:${src}:${i}`
      // the trigger lever reaches Caravan lines only: a Boon's "the first time each turn" stays once
      // "the second time … each turn": count every time it is set off, and go off only on the nth
      if (tr.nth) { bump(st, key + ':seen'); if (mem(st, key + ':seen') !== tr.nth) return }
      const limit = tr.limit ?? (charged ? FORGE_RULES.trigLimit : srOn(st) && !isBoon(src) ? SR_RULES.trigLimit : 1)
      if (mem(st, key) >= limit) return
      bump(st, key)
      if (charged) log(st, 'ongoing', pid, src, undefined, { note: 'battery' })
      else if (!isHero(src)) log(st, 'ongoing', pid, src)
      later(st, pid, src, tr.ops)
    })
  }
}
type FireOpts = { n?: number; type?: string; inst?: string; except?: string; kw?: string }

/** For saltroad.ts and forge.ts: a passive going off (hitching, charging, a Dredge). */
export const wolFire = (st: DcState, pid: string, when: WlWhen, o: FireOpts = {}) => fire(st, pid, when, o)

/** Saltroad, Cache: `amount` Water onto a Caravan card, out of the turn's Water unless it comes from the bank. Every
 *  Cache that puts Water on a card (from the bank too, P4 round 4) sets off "when you Cache" and counts for the
 *  Vizier's Vow. */
function cacheInto(st: DcState, pid: string, inst: string, amount: number, bank: boolean, src = '') {
  const put = srCacheOn(st, inst, amount)
  if (!put) return
  const p = P(st, pid)
  p.srCaches = (p.srCaches ?? 0) + 1
  if (!bank && ownTurn(st, pid)) { spend(st, put); SR_TRACE.water?.(st, pid, inst, -put, 'cache') }
  log(st, 'keyword', pid, inst, undefined, { note: 'cache', count: put })
  // a Cache made by a "when you Cache" line (Merit's Boon) sets off nothing: no chains, and the Boon can't feed itself
  if (!cachesOnCache(src)) fire(st, pid, 'cache', { n: put })
}
const cachesOnCache = (src: string) => !!src && (wlCardOrNull(baseId(src))?.wl?.on ?? []).some(t => t.when === 'cache' && t.ops.some(o => o.k === 'cache'))

/** Saltroad, an Offer: pid's card `c` (already taken out of `from`) is destroyed into their Tomb. On their own turn it sets
 *  off "when you Offer" whatever it cost, and counts for the Ember Vows. `src`: the card whose Offer it is; `fed`: it cost
 *  enough for the Offer line (the log's count 1). */
export function srOffer(st: DcState, pid: string, c: string, from: DcLogEntry['from'], src = '', fed = false) {
  const cost = cardOf(c).cost
  log(st, 'keyword', pid, src || c, undefined, { note: 'offer', count: fed ? 1 : 0 })
  destroy(st, pid, c, from)
  if (!ownTurn(st, pid)) return
  bump(st, 'offer')
  if (cost > mem(st, 'offerMax')) bnBump(st, 'offerMax', cost - mem(st, 'offerMax'))
  fire(st, pid, 'offer', { n: cost })
}

// ── The effect interpreter ──────────────────────────────────────────────────────────────────────────────────────

/** Run a card's ops for pid, in order. An op that asks something stops here and carries on with the rest once it's
 *  answered (wolStep). `src` is the card (an instance), or a hero's id for its passive. */
function runOps(st: DcState, pid: string, src: string, ops: WlOp[], ctx: Ctx = {}) {
  if (!pid || !st.players[pid]) return
  const p = P(st, pid)
  const nm = nameOf(src)
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]
    const rest = ops.slice(i + 1)
    // Relic: a dark colour's Devour and Resurrect do nothing
    if ((op.k === 'devour' || op.k === 'resurrect' || op.k === 'entomb') && wolDark(st, src)) continue
    const cont = (step: string, data: Record<string, unknown> = {}): DcCont => ({ card: '_wl', step, by: pid, data: { src, ops: rest, ctx, ...data } })
    const choose = (cards: string[], min: number, max: number, text: string, step: string, verb: string, data: Record<string, unknown> = {}) =>
      ask(st, asker(src), pid, { [pid]: { kind: 'choose', min: Math.min(min, cards.length), max: Math.min(max, cards.length), cards, text, verb } }, cont(step, data))
    switch (op.k) {
      case 'power': {
        const n = (op.n ?? 0) + (op.per ? Math.min(op.max ?? 99, Math.floor(count(st, pid, op.per, ctx, src) / (op.div ?? 1))) : 0)
        gainPower(st, pid, n)
        if (SR_TRACE.water && ownTurn(st, pid)) SR_TRACE.water(st, pid, src, n, 'power')
        break
      }
      case 'draw': {
        const n = drawAllowed(st, pid, op.n + (op.per ? Math.min(op.max ?? 99, count(st, pid, op.per, ctx, src)) : 0))
        if (n <= 0) break
        // Dredge: a card in the pile may come back in a drawn card's place
        if (wolDredgeAsk(st, pid, n, cont('dredged', { n }))) return
        draw(st, pid, n, src)
        break
      }
      case 'surveil': bnSurveil(st, pid, op.n, baseId(src), cont('surveilled')); return
      case 'mill': {
        const top = topCards(st, pid, op.n + (op.per ? count(st, pid, op.per, ctx, src) : 0))
        if (top.length && st.turn?.pid === pid) bump(st, 'seen')
        for (const c of top) discardCard(st, pid, c, 'deck')
        ctx = { ...ctx, last: top.length }
        break
      }
      case 'discardRandom': {
        const c = random(st, p.hand)
        if (c) discardCard(st, pid, c)
        break
      }
      case 'discard':
        if (!p.hand.length) break
        choose([...p.hand], op.may ? 0 : op.n, op.n, `${nm}: ${op.may ? 'you may discard' : 'discard'} ${plural(op.n, 'card')}.`, 'discarded', 'DISCARD', { op })
        return
      case 'destroy': {
        const cards = op.from === 'hand' ? [...p.hand] : op.from === 'pile' ? [...p.discard] : [...p.hand, ...p.discard]
        if (!cards.length) break
        const where = op.from === 'hand' ? 'your hand' : op.from === 'pile' ? 'your discard pile' : 'your hand or discard pile'
        // "may" unless it's an exact cost (the user, 2026-11-08)
        const may = op.may || !op.exact
        choose(cards, may ? 0 : op.n, op.n, `${nm}: ${may ? 'you may destroy' : 'destroy'} ${op.n === 1 ? 'a card' : `up to ${op.n} cards`} in ${where}.`, 'destroyed', 'DESTROY', { op })
        return
      }
      case 'devour': {
        // Saltroad, `from: 'caravan'`: another of your Caravan cards holding no Water (Mortuary Vault)
        const fromCaravan = op.from === 'caravan'
        const cards = fromCaravan ? caravanOf(st, pid).filter(c => c !== src && !cachedOn(st, c)) : [...p.hand, ...p.discard]
        if (!cards.length) break
        const need = devourNeed(st, pid, op.n)
        // a Battery line's own Devour (Rage Plasma) says its own reward, not the printed card's
        const said = forgeOn(st) && (p.wlBattery ?? []).includes(src) ? forgeLineText(baseId(src)) : cardOf(src).text
        const what = said.split('\n').map(l => /(?:Devour|Offer) \d+ — (.*)/.exec(l)?.[1]).find(Boolean) ?? 'its effect happens.'
        if (srOn(st)) choose(cards, 0, 1, `${nm}: Offer ${op.n}. You may destroy a card ${fromCaravan ? 'from your Caravan (one holding no Water)' : 'in your hand or discard pile'} into your Tomb.${op.then.length ? ` If it costs ${need} or more: ${what}` : ''}`, 'devoured', 'OFFER', { op, need })
        else choose(cards, 0, 1, `${nm}: Devour ${op.n}. You may destroy a card in your hand or discard pile. If it costs ${need} or more: ${what}`, 'devoured', 'DEVOUR', { op, need })
        return
      }
      case 'resurrect': {
        const most = op.n + (op.evolve ? wolEvolve(st, src) : 0)
        const pool = resurrectable(st, pid, most, op, src)
        if (!pool.length) break
        choose(pool, 0, 1, `${nm}: Resurrect ${most}${op.other ? ' another card' : ''}. You may put a card costing ${most} or less from ${op.foe ? 'a foe\'s Crypt' : 'any player\'s Crypt'} into your hand. ${op.keep ? 'A foe\'s card stays yours.' : 'A foe\'s card goes back to their Crypt at the end of the turn.'}`, 'resurrected', 'RESURRECT', { op })
        return
      }
      case 'take': {
        const pool = (op.from === 'pile' ? p.discard : (p.crypt ?? [])).filter(c => !op.type || cardOf(c).type === op.type)
        if (!pool.length) break
        const what = op.n === 1 ? 'a card' : `up to ${op.n} cards`
        const from = op.from === 'pile' ? 'your discard pile' : 'your Crypt'
        const may = op.may || op.from === 'crypt'
        choose([...pool], may ? 0 : 1, op.n, `${nm}: ${may ? 'you may put' : 'put'} ${what} from ${from} ${op.to === 'hand' ? 'into your hand' : 'on top of your deck'}.`, 'took', op.to === 'hand' ? 'TAKE' : 'ON TOP', { op })
        return
      }
      case 'play': {
        const pool = playable(st, pid, src, op)
        if (!pool.length) break
        const from = op.from === 'pile' ? 'your discard pile' : op.from === 'crypt' ? 'your Crypt' : 'any player\'s Crypt'
        const then = op.after === 'destroy' ? 'Then it\'s destroyed.' : op.after === 'bottom' ? 'Then it goes to the bottom of your deck.' : op.after === 'pile' ? 'Afterwards it goes into your discard pile.' : op.after === 'stay' ? '' : 'It goes back there.'
        const costs = op.costMax === undefined ? '' : ` costing ${op.costMax} or less`
        const may = op.may || op.from !== 'pile'
        choose(pool, may ? 0 : 1, op.n, `${nm}: ${may ? 'you may play' : 'play'} ${op.n === 1 ? 'a card' : `up to ${op.n} cards`}${costs} from ${from}.${then ? ' ' + then : ''}`, 'played', 'PLAY', { op })
        return
      }
      case 'gain': {
        const most = op.plusLast !== undefined ? (ctx.lastCost ?? 0) + op.plusLast : op.costMax
        const pool = st.lineUp.filter(c => c && cardOf(c).cost <= most && (!op.type || cardOf(c).type === op.type))
        if (!pool.length) break
        choose(pool, 1, 1, `${nm}: gain a card costing ${most} or less from the Line-Up.`, 'gained', 'GAIN', { op })
        return
      }
      case 'steal': {
        // Agent Orange: any of the top cards of the foes' discard piles (the user, 2026-11-24)
        const pool = foesOf(st, pid).map(f => P(st, f).discard[P(st, f).discard.length - 1]).filter((c): c is string => !!c)
        if (!pool.length) break
        choose(pool, 0, pool.length, `${nm}: gain any of the top cards of your foes' discard piles.`, 'stolen', 'GAIN', { op })
        return
      }
      case 'attack': {
        const foe = arr<WlFoeOp>(op.foe)
        const aimed = foe.length === 1 && (foe[0].k === 'destroyOngoing' || foe[0].k === 'bounceOngoing') ? foe[0].k : null
        if (aimed) {
          // pick the card first; only its owner is attacked (and can defend). Nothing in play: nobody is attacked
          // (Lantern Ages: only the foes this turn's Attacks haven't reached yet)
          const pool = agesUnshot(st, pid, foesOf(st, pid)).flatMap(f => P(st, f).locations).filter(c => !isCommander(c) && !wlbSafe(st, c))
          if (!pool.length) break
          choose(pool, 1, 1, aimed === 'destroyOngoing' ? `${nm}: pick the Ongoing card or Location to discard. Only its owner is attacked.` : `${nm}: pick the Ongoing card or Location to put on top of its owner's deck. Only its owner is attacked.`,
            'aim', aimed === 'destroyOngoing' ? 'DISCARD' : 'ON TOP', { foe })
          return
        }
        // Lantern Ages: one Attack each foe a turn
        const foes = agesAim(st, pid, foesOf(st, pid))
        if (foes.length) attack(st, pid, baseId(src), foes, 'wlHit', { wlSrc: src, wlFoe: op.foe })
        break
      }
      case 'eachFoe': runFoe(st, pid, src, foesOf(st, pid), arr<WlFoeOp>(op.foe), cont('ops')); return
      case 'if': {
        const met = holds(st, pid, src, op.c)
        // a keyword going off is marked in the log, so every phone hears it (its own sound: the motion plays it)
        const kw = met ? KEYWORD_CONDS.find(k => k in op.c) : undefined
        if (kw) log(st, 'keyword', pid, src, undefined, { note: kw === 'evolved' ? 'evolve' : kw })
        // the passive on top hears it (the Sphinx's Riddle: the first Align each turn)
        if (kw) passiveKeyword(st, pid, kw)
        // Saltroad: meeting Trail sets off "whenever you meet Trail" (and counts for Sefa's Vow)
        if (met && kw === 'trail' && ownTurn(st, pid)) { bump(st, 'trail'); p.srTrails = (p.srTrails ?? 0) + 1; fire(st, pid, 'trail') }
        // Lantern Forge: "Whenever Mill / Delirium / Tithe is met" (a Battery line's own condition counts too)
        if (kw && forgeOn(st) && ownTurn(st, pid)) fire(st, pid, 'met', { kw })
        return runOps(st, pid, src, [...arr<WlOp>(met ? op.then : op.else), ...rest], ctx)
      }
      case 'toTop':
        if (!p.hand.length) break
        choose([...p.hand], op.n, op.n, `${nm}: put ${plural(op.n, 'card')} from your hand on top of your deck.`, 'topped', 'ON TOP')
        return
      case 'svDiscount': if (ownTurn(st, pid)) turnOf(st).svDiscount += op.n; break
      case 'destroyInPlay': {
        const pool = st.seatOrder.flatMap(id => P(st, id).locations).filter(c => !isCommander(c) && !wlbSafe(st, c))
        if (!pool.length) break
        // a "may" (the user, 2026-11-23): you are never forced to destroy your own cards; commanders can't be destroyed
        choose(pool, 0, 1, `${nm}: you may discard ${wlbOn(st) ? 'a Construct' : 'an Ongoing card or a Location'} in play (it goes to its owner's discard pile).`, 'unmade', 'DISCARD')
        return
      }
      case 'destroySelf': if (remove(p.discard, src)) destroy(st, pid, src, 'discard'); break
      // ── Saltroad's (saltroad.ts) ──
      case 'mirage': srMirage(st, pid, op.n); break
      case 'omen': srOmen(st, pid, op.n); break
      case 'cache': {
        const amount = op.bank ? op.n : Math.min(op.n, ownTurn(st, pid) ? turnOf(st).power : 0)
        const targets = cacheTargets(st, pid, op.self ? src : undefined)
        if (amount <= 0 || !targets.length) break
        if (targets.length > 1) {
          choose(targets, 1, 1, `${nm}: Cache ${amount}${op.bank ? ' (from the bank)' : ''}. Which Caravan card holds it?`, 'srCached', 'CACHE', { op, amount })
          return
        }
        cacheInto(st, pid, targets[0], amount, !!op.bank, src)
        break
      }
      case 'unearth': {
        const n = srUnearthAll(st, pid)
        if (ownTurn(st, pid)) { gainPower(st, pid, n); SR_TRACE.water?.(st, pid, src, n, 'unearth'); if (n > mem(st, 'unearthMax')) bnBump(st, 'unearthMax', n - mem(st, 'unearthMax')); bnBump(st, 'unearthLast', n - mem(st, 'unearthLast')) }
        log(st, 'keyword', pid, src, undefined, { note: 'unearth', count: n })
        if (n > 0) fire(st, pid, 'unearth', { n })
        break
      }
      case 'hitchSelf':
        // a Wardens Ward, from the discard pile into the Caravan (the rest of the Ward's ops go on after)
        if (p.discard.includes(src)) { choose([src], 0, 1, `${nm}: you may hitch it into your Caravan.`, 'srHitchSelf', 'HITCH'); return }
        break
      case 'recall': {
        const t = st.turn
        const pool = t && t.pid === pid ? t.played.filter(c => c !== src && isOfHouse(baseId(c), op.house)) : []
        if (!pool.length) break
        choose(pool, 0, 1, `${nm}: you may return a card you played this turn to your hand.`, 'srRecalled', 'TAKE')
        return
      }
      case 'undying':
        if (!ownTurn(st, pid)) break
        if (op.all) bump(st, 'undyingAll')
        for (let k = 0; k < (op.more ?? 0); k++) bump(st, 'undyingMore')
        break
      // ── War of Light Balanced's ──
      case 'entomb': {
        // Entomb N: a Line-Up card costing N or less into your Crypt; it counts as destroyed (Will, Ember)
        const pool = st.lineUp.filter((c): c is string => !!c && cardOf(c).cost <= op.n && !cardOf(c).superVillain)
        if (!pool.length) break
        choose(pool, 0, 1, `${nm}: Entomb ${op.n}. You may put a card costing ${op.n} or less from the Line-Up into your Crypt.`, 'wlbEntombed', 'ENTOMB')
        return
      }
      case 'will': {
        const n = wlbGainWill(st, pid, op.n)
        if (n) { log(st, 'keyword', pid, src, undefined, { note: 'willGain', count: n }); fire(st, pid, 'will', { n }) }
        break
      }
    }
  }
}

/** The foes' side of an Attack (the players hit) or of a First Appearance (everyone, `by` ''); then `after`. */
function runFoe(st: DcState, by: string, src: string, hits: string[], ops: WlFoeOp[], after?: DcCont) {
  const id = baseId(src)
  const nm = cardOf(src).name
  const discardRandom = (f: string, n: number) => { for (let i = 0; i < n; i++) { const c = random(st, P(st, f).hand); if (c) discardCard(st, f, c) } }
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]
    const goOn = (sub: string): DcCont => ({ card: '_wl', step: 'foe', by, data: { src, hits, foe: ops.slice(i + 1), sub, ...(after ? { after } : {}) } })
    const askBy = (cards: string[], min: number, text: string, sub: string, verb: string) =>
      ask(st, id, by, { [by]: { kind: 'choose', min: Math.min(min, cards.length), max: Math.min(1, cards.length), cards, text, verb } }, goOn(sub))
    switch (op.k) {
      case 'discardRandom': for (const f of hits) discardRandom(f, op.n); break
      case 'mill': for (const f of hits) for (const c of topCards(st, f, op.n)) discardCard(st, f, c, 'deck'); break
      case 'weakness': for (const f of hits) gainWeakness(st, f); break
      case 'destroyRandomHand':
        for (const f of hits) { const c = random(st, P(st, f).hand); if (c && remove(P(st, f).hand, c)) destroy(st, f, c, 'hand') }
        break
      case 'destroyRandomOngoing':
        for (const f of hits) {
          const c = random(st, P(st, f).locations.filter(x => !isCommander(x) && !wlbSafe(st, x)))
          if (c && remove(P(st, f).locations, c)) discardInPlay(st, f, c)
          else discardRandom(f, 1)
        }
        break
      case 'weaknessPerOngoing': for (const f of hits) for (let n = P(st, f).locations.filter(x => (wlbOn(st) ? isConstruct(x) : !wlbSafe(st, x))).length; n > 0; n--) gainWeakness(st, f); break
      // commanders can't be destroyed (the user, 2026-11-23): Relic's First Appearance now weighs on a commander in play
      case 'weaknessIfCommander':
        for (const f of hits) if (P(st, f).locations.some(isCommander)) gainWeakness(st, f)
        break
      // Agent Orange's First Appearance: a random card from each hand goes under him; who it came from is kept beside it
      case 'hoardSteal':
        for (const f of hits) {
          // Saltroad: never a Mirage (it goes back to its stack at the end of the turn)
          const c = random(st, P(st, f).hand.filter(x => !srOn(st) || !isMirage(x)))
          if (!c || !remove(P(st, f).hand, c)) continue
          st.wlHoard = [...(st.wlHoard ?? []), c]
          st.wlHoardFrom = [...(st.wlHoardFrom ?? []), f]
          log(st, 'keyword', f, c, undefined, { note: 'stolen' })
        }
        break
      case 'taxUp': for (const f of hits) P(st, f).cmdTax = (P(st, f).cmdTax ?? 0) + 2; break
      case 'destroyTopIfCost':
        for (const f of hits) {
          const top = topOfDeck(st, f)
          if (!top) continue
          const costs = cardOf(top).cost >= 1
          show(st, f, top, id, costs ? 'Discarded · destroyed' : 'Discarded · costs 0, kept')
          discardCard(st, f, top, 'deck')
          if (costs && remove(P(st, f).discard, top)) destroy(st, f, top, 'discard')
        }
        break
      case 'destroyOngoing':
      case 'bounceOngoing': {
        const pool = hits.flatMap(f => P(st, f).locations).filter(c => !isCommander(c) && !wlbSafe(st, c))
        if (!pool.length || !by) break
        askBy(pool, 1, op.k === 'destroyOngoing' ? `${nm}: discard an Ongoing card or a Location a foe has in play.` : `${nm}: put an Ongoing card or a Location a foe has in play on top of its owner's deck.`,
          op.k, op.k === 'destroyOngoing' ? 'DISCARD' : 'ON TOP')
        return
      }
      case 'stealDiscard': {
        const out: string[] = []
        for (const f of hits) { const c = random(st, P(st, f).hand); if (c) { discardCard(st, f, c); out.push(c) } }
        if (!out.length || !by) break
        askBy(out, 0, `${nm}: you may put one of the discarded cards into your discard pile.`, 'steal', 'TAKE')
        return
      }
      case 'playTop': {
        const out: string[] = []
        for (const f of hits) {
          const top = topOfDeck(st, f)
          if (!top) continue
          show(st, f, top, id, 'Discarded')
          discardCard(st, f, top, 'deck')
          if (!staysInPlay(top, st) && cardOf(top).type !== 'weakness') out.push(top)
        }
        if (!out.length || !by) break
        askBy(out, 0, `${nm}: you may play one of the discarded cards.`, 'playTop', 'PLAY')
        return
      }
      case 'topdeckStarter': {
        const prompts: Record<string, PromptIn> = {}
        for (const f of hits) {
          const cards = P(st, f).discard.filter(c => ['punch', 'vulnerability'].includes(baseId(c)))
          if (cards.length) prompts[f] = { kind: 'choose', min: 1, max: 1, cards, verb: 'ON TOP', text: `${nm}: put a Punch or a Vulnerability from your discard pile on top of your deck.` }
        }
        if (!Object.keys(prompts).length) break
        ask(st, id, by, prompts, goOn('topdeck'))
        return
      }
      case 'discardOrWeakness': {
        // a foe with no cards has nothing to discard: the Weakness (the empty choice answers itself)
        const prompts: Record<string, PromptIn> = {}
        for (const f of hits) prompts[f] = { kind: 'choose', min: 0, max: 1, cards: [...P(st, f).hand], verb: 'DISCARD', text: `${nm}: discard a card, or pick none and gain a Weakness.` }
        if (!hits.length) break
        ask(st, id, by, prompts, goOn('discardOrWeakness'))
        return
      }
      case 'topdeckHand': {
        const prompts: Record<string, PromptIn> = {}
        for (const f of hits) {
          // Saltroad: a Mirage isn't offered (it would only go back to its stack)
          const cards = P(st, f).hand.filter(x => !srOn(st) || !isMirage(x))
          if (cards.length) prompts[f] = { kind: 'choose', min: 1, max: 1, cards, verb: 'ON TOP', text: `${nm}: put a card from your hand on top of your deck.` }
        }
        if (!Object.keys(prompts).length) break
        ask(st, id, by, prompts, goOn('topdeckHand'))
        return
      }
      // ── Saltroad's Risings ──
      // the Glutton Sands: the top card of each deck into its Tomb (a Thirst back to its stack)
      case 'buryTop':
        for (const f of hits) {
          const top = topOfDeck(st, f)
          if (top && remove(P(st, f).deck, top)) destroy(st, f, top, 'deck')
        }
        break
      // Sethakar: each player may Offer a card from their hand (Offer 0: nothing comes of it)
      case 'offerHand': {
        const prompts: Record<string, PromptIn> = {}
        for (const f of hits) {
          const cards = [...P(st, f).hand]
          if (cards.length) prompts[f] = { kind: 'choose', min: 0, max: 1, cards, verb: 'OFFER', text: `${nm}: you may Offer a card from your hand (destroy it into your Tomb). Nothing comes of it.` }
        }
        if (!Object.keys(prompts).length) break
        ask(st, id, by, prompts, goOn('offerHand'))
        return
      }
      // Hathrax: each player sends one of their Caravan cards to their discard pile
      case 'sendAwayCaravan': {
        const prompts: Record<string, PromptIn> = {}
        for (const f of hits) {
          const cards = caravanOf(st, f)
          if (cards.length) prompts[f] = { kind: 'choose', min: 1, max: 1, cards, verb: 'SEND AWAY', text: `${nm}: send one of your Caravan cards to your discard pile.` }
        }
        if (!Object.keys(prompts).length) break
        ask(st, id, by, prompts, goOn('sendAwayCaravan'))
        return
      }
      case 'destroyHighest': {
        const prompts: Record<string, PromptIn> = {}
        for (const f of hits) {
          const hand = P(st, f).hand
          if (!hand.length) continue
          const most = Math.max(...hand.map(c => cardOf(c).cost))
          prompts[f] = { kind: 'choose', min: 1, max: 1, cards: hand.filter(c => cardOf(c).cost === most), verb: 'DESTROY', text: `${nm} appears: destroy the card with the highest cost in your hand.` }
        }
        if (!Object.keys(prompts).length) break
        ask(st, id, by, prompts, goOn('highest'))
        return
      }
    }
  }
  if (after) st.queue.unshift({ k: 'cont', cont: after })
}

// ── Keywords and moves between piles ────────────────────────────────────────────────────────────────────────────

/** Back from pid's own Crypt (a Black Lantern side stays Black Lantern, with its Evolve counters). */
function fromCrypt(st: DcState, pid: string, inst: string): string | null {
  const p = P(st, pid)
  if (!remove(p.crypt ?? [], inst)) return null
  resurrected(st, pid)
  return inst
}
/** pid Resurrected a card: it counts, and the passives listening go off (on their own turn). */
function resurrected(st: DcState, pid: string) {
  if (ownTurn(st, pid)) bump(st, 'resurrect')
  fire(st, pid, 'resurrect')
}
/** The cards a Resurrect N may take: costing N or less, from pid's own Crypt (unless `foe`) and, on their own turn, from
 *  a foe's: never a foe's card that stays in play (it's only borrowed), unless it's kept. */
function resurrectable(st: DcState, pid: string, most: number, op: { foe?: true; keep?: true; other?: true }, src?: string): string[] {
  // Balanced, `other`: never the card that is resurrecting, nor one Entombed this turn (Entomb is no free gain to hand)
  if (wolSealed(st)) return []
  const fits = (c: string) => cardOf(c).cost <= most && !(op.other && (c === src || mem(st, 'wlbEnt:' + c) > 0))
  const own = op.foe ? [] : (P(st, pid).crypt ?? []).filter(fits)
  const foes = ownTurn(st, pid) ? foesOf(st, pid).flatMap(f => P(st, f).crypt ?? []).filter(c => fits(c) && (op.keep || !staysInPlay(c, st))) : []
  return [...new Set([...own, ...foes])]
}
/** The foe a card in pid's hands was borrowed from this turn (Resurrect), if it was. */
const lender = (st: DcState, inst: string) => (st.turn?.wlBorrowed ?? []).find(b => b.startsWith(inst + '|'))?.split('|')[1]
const unborrow = (st: DcState, inst: string) => { if (st.turn?.wlBorrowed) st.turn.wlBorrowed = st.turn.wlBorrowed.filter(b => !b.startsWith(inst + '|')) }
/** The end of pid's turn: every card borrowed from a foe's Crypt goes back to it, played or not (base.ts). */
export function wolReturnBorrowed(st: DcState, pid: string) {
  const t = st.turn
  if (!st.wol || !t?.wlBorrowed?.length) return
  const p = P(st, pid)
  for (const b of t.wlBorrowed) {
    const [inst, owner] = b.split('|')
    const found = remove(p.hand, inst) || remove(t.played, inst) || remove(p.discard, inst) || remove(p.deck, inst) || remove(p.locations, inst)
    if (!found) continue
    if (st.players[owner]) P(st, owner).crypt = [...(P(st, owner).crypt ?? []), inst]
    else st.destroyed.push(inst)
  }
  delete t.wlBorrowed
}

// ── Dredge ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The Dredge cards in pid's discard pile they could take back now: the deck must hold the N cards to destroy (it's
 *  never reshuffled for it). */
export function wolDredgeCards(st: DcState, pid: string, ignoreDark = false): string[] {
  if (!st.wol || !st.players[pid]) return []
  const p = P(st, pid)
  return [...new Set(p.discard)].filter(c => { const n = info(c)?.dredge; return !!n && p.deck.length >= n && (ignoreDark || !wolDark(st, c)) })
}
/** pid is about to draw n cards: with a Dredge card in their pile they're asked first (true: asked, carry on at `cont`
 *  with wolDredgeTake). Each card taken back takes the place of one card of the draw. */
export function wolDredgeAsk(st: DcState, pid: string, n: number, cont: DcCont, ignoreDark = false): boolean {
  const cards = wolDredgeCards(st, pid, ignoreDark)
  if (!cards.length || n <= 0) return false
  // the card shown asking is the first Dredge card (there's no one card behind a draw)
  ask(st, baseId(cards[0]), pid, { [pid]: { kind: 'choose', min: 0, max: Math.min(n, cards.length), cards, verb: 'DREDGE',
    text: `Dredge: you're about to draw ${plural(n, 'card')}. Take any of these back from your discard pile instead of a draw? Each destroys the top cards of your deck (its Dredge number), into your Crypt.` } }, cont)
  return true
}
/** The Dredge cards picked: for each, the top N cards of the deck are destroyed and it comes back to the hand. How
 *  many of the n cards are still to draw. */
export function wolDredgeTake(st: DcState, pid: string, cards: string[], n: number): number {
  const p = P(st, pid)
  let left = n
  for (const c of cards) {
    const need = info(c)?.dredge
    if (!need || left <= 0 || p.deck.length < need || !p.discard.includes(c)) continue
    log(st, 'ongoing', pid, c)
    log(st, 'keyword', pid, c, undefined, { note: 'dredge' })
    for (const top of p.deck.splice(0, need)) destroy(st, pid, top, 'deck', undefined, c)
    if (!remove(p.discard, c)) continue
    p.hand.push(c)
    log(st, 'take', pid, c, undefined, { from: 'discard', source: c })
    forgeDredged(st, pid)
    left -= 1
  }
  return left
}

/** Play a card from pid's discard pile; afterwards it's destroyed or goes to the bottom of the deck. The ops to queue. */
function fromPile(st: DcState, pid: string, inst: string, after: 'destroy' | 'bottom' | 'stay'): DcOp[] {
  if (!remove(P(st, pid).discard, inst)) return []
  // Black Hand on top: what is raised from the pile is destroyed after it resolves
  if (passivePileExile(st) && !staysInPlay(inst, st)) after = 'destroy'
  // War of Light Balanced: a Construct (Undying) goes into the Battery, not the played cards
  if (after === 'stay' && staysInPlay(inst, st)) P(st, pid).locations.push(inst)
  else turnOf(st).played.push(inst)
  log(st, 'replay', pid, inst)
  bump(st, 'pilePlay')
  fire(st, pid, 'pilePlay')
  // 'stay': played as if from the hand, into the discard pile with the rest at the end of the turn (Undying)
  if (after === 'stay') return [{ k: 'play', pid, inst }]
  return [{ k: 'play', pid, inst }, { k: 'cont', cont: { card: '_bn', step: after, by: pid, data: { inst } } }]
}

/** Play a card from pid's own Crypt: it comes back, is played, and goes into the discard pile with the rest at the end
 *  of the turn. */
function fromCryptPlay(st: DcState, pid: string, inst: string): DcOp[] {
  const back = fromCrypt(st, pid, inst)
  if (!back) return []
  turnOf(st).played.push(back)
  log(st, 'replay', pid, back)
  return [{ k: 'play', pid, inst: back }]
}

/** Undying (#306, in Rise's place): a card in pid's discard pile has it printed, or Black Central Battery gives it. */
export function wolHasUndying(st: DcState, inst: string, pid: string): boolean {
  if (!st.wol || !pid || !st.players[pid]) return false
  if (wolDark(st, inst) || wolSealed(st)) return false
  if (info(inst)?.undying) return true
  const grant = Math.max(0, ...wlbInPlay(st, pid).map(l => info(l)?.undyingGrant ?? 0))
  return grant > 0 && cardOf(inst).cost <= grant && P(st, pid).discard.includes(inst)
}
/** How many more Undying cards pid may play from the pile this turn: one, plus Kid Eternity's and Scythe of Nekron's;
 *  no limit after Necromancy or with Black Hand in play. */
export function wolUndyingLeft(st: DcState, pid: string): number {
  if (!st.wol || !ownTurn(st, pid) || wolSealed(st)) return 0
  const plus = wlbInPlay(st, pid).map(l => info(l)?.undyingPlus ?? 0)
  if (mem(st, 'undyingAll') || plus.includes('all')) return Infinity
  // War of Light Balanced: one more for each card pid discarded on their turn (from the hand or the top of the deck)
  // every card discarded on your own turn (not Aquaman's Mill bonus)
  const discarded = wlb(st, 'wlbUndying') ? mem(st, 'milled') + mem(st, 'discHand') : 0
  const most = 1 + discarded + mem(st, 'undyingMore') + plus.reduce<number>((a, b) => a + (typeof b === 'number' ? b : 0), 0)
  return Math.max(0, most - mem(st, 'undying'))
}
/** The Undying cards pid can play from their pile now (never a card that stays in play, nor a Weakness; in War of Light
 *  Balanced, never one already played from the pile this turn). */
export function wolUndyingCards(st: DcState, pid: string): string[] {
  const once = wlb(st, 'wlbUndying')
  return wolUndyingLeft(st, pid) ? [...new Set(P(st, pid).discard)].filter(c => wolUndyingPlayable(st, c, pid) && !(once && mem(st, 'ud:' + c) > 0)) : []
}
/** A card in pid's pile the pile sheet lists under UNDYING (used up this turn or not). War of Light Balanced: a Construct
 *  with Undying may come back too, into the Battery (a Location still can't). */
export const wolUndyingPlayable = (st: DcState, inst: string, pid: string) => wolHasUndying(st, inst, pid)
  && (!staysInPlay(inst, st) || (wlbOn(st) && isConstruct(inst))) && cardOf(inst).type !== 'weakness'

// ── The hooks base.ts calls ─────────────────────────────────────────────────────────────────────────────────────

/** A card went into pid's discard pile from their hand or the top of their deck. On their own turn it counts for Mill,
 *  and a card with Madness goes off from either (#306: the deck too, the same effect; never on a foe's turn). */
export function wolDiscarded(st: DcState, pid: string, inst: string, from: 'hand' | 'deck') {
  // War of Light Balanced: Madness set off during pid's own end-of-turn draw (Recall's discards) waits for their next turn
  if (st.wol && st.turn?.pid === pid && wlbInEndDraw() && wlb(st, 'wlbMadDelay') && arr<WlOp>(info(inst)?.madness).length && !wolDark(st, inst)) {
    const p = P(st, pid)
    p.wlbMad = [...(p.wlbMad ?? []), inst]
    log(st, 'keyword', pid, inst, undefined, { note: 'madHeld' })
    return
  }
  if (!st.wol || !ownTurn(st, pid)) return
  if (from === 'deck') {
    bump(st, 'milled')
    fire(st, pid, 'mill', { n: mem(st, 'milled') })
  } else {
    bump(st, 'discHand')
    fire(st, pid, 'discard', { type: cardOf(inst).type })
  }
  madnessGoes(st, pid, inst)
}
/** Psycho-Pirate: a muted card still goes mad. */
export const wolGoMad = (st: DcState, pid: string, inst: string) => madnessGoes(st, pid, inst)
/** A card's Madness goes off for pid (discarded on their turn, or held from their last end-of-turn draw). */
function madnessGoes(st: DcState, pid: string, inst: string) {
  const madness = arr<WlOp>(info(inst)?.madness)
  if (!madness.length || wolDark(st, inst)) return
  bump(st, 'madness')
  log(st, 'madness', pid, inst)
  fire(st, pid, 'madness')
  later(st, pid, inst, madness)
  // Sinestro: it happens twice, for the first three Madness cards a turn (the user, 2026-11-24)
  if (P(st, pid).locations.some(l => info(l)?.double === 'madness') && mem(st, 'sinDouble') < WL_RULES.sinestroMax) {
    bump(st, 'sinDouble')
    later(st, pid, inst, madness)
  }
}

/** Where pid's destroyed card goes: their Crypt; a Black Lantern front flips into their discard pile as its Black Lantern side;
 *  a Weakness goes back to its stack. The Line-Up's and the main deck's go to the destroyed pile. */
export function wolBuried(st: DcState, pid: string, inst: string, from?: DcLogEntry['from']): boolean {
  if (!st.wol || !pid || from === 'lineUp' || from === 'mainDeck') return false
  const c = cardOf(inst)
  if (c.type === 'weakness') { st.weaknesses.push(inst); return true }
  // Saltroad: an Offered Mirage goes back to its stack, not the Tomb
  if (isMirage(inst)) { st.srMirages = [...(st.srMirages ?? []), inst]; return true }
  const p = P(st, pid)
  // a commander is knocked out: back beside its player, calling it costs 2 more
  if (isCommander(inst)) { p.cmdTax = (p.cmdTax ?? 0) + WL_RULES.koTax; p.cmdKo = (p.cmdKo ?? 0) + 1; return true }
  // a Black Lantern card's front flips to its Black Lantern side, into the discard pile (#310)
  if (c.blBack) {
    const back = `${c.blBack}#${inst.split('#')[1]}`
    // War of Light Balanced: into the Crypt (it comes back at a reshuffle, wlbReturnCards)
    if (wlb(st, 'wlbBlCrypt')) p.crypt = [...(p.crypt ?? []), back]
    else p.discard.push(back)
    // the first flip is its first Evolve (the user, 2026-11-14): each later destruction adds one
    st.wlEvolve = { ...(st.wlEvolve ?? {}), [evKey(back)]: Math.max(1, st.wlEvolve?.[evKey(back)] ?? 0) }
    log(st, 'rebirth', pid, inst, c.blBack)
    return true
  }
  // its Black Lantern side goes into the Crypt with one more Evolve counter
  if (c.blFront) st.wlEvolve = { ...(st.wlEvolve ?? {}), [evKey(inst)]: Math.min(WL_EVOLVE_MAX, (st.wlEvolve?.[evKey(inst)] ?? 0) + 1) }
  // a card borrowed from a foe's Crypt this turn goes back to it
  const owner = lender(st, inst)
  unborrow(st, inst)
  const to = owner && st.players[owner] ? P(st, owner) : p
  to.crypt = [...(to.crypt ?? []), inst]
  return true
}

/** An Entomb destroys a Line-Up card into your Crypt: it was never yours, so no commander counts it. */
let entombing = false

/** pid's card was destroyed: it counts on their turn (a Balanced commander's unlock counts it on anyone's). */
export function wolDestroyed(st: DcState, pid: string, inst: string, from?: DcLogEntry['from']) {
  if (!st.wol || !pid || from === 'lineUp' || from === 'mainDeck' || isCommander(inst)) return
  if (ownTurn(st, pid)) { bump(st, 'destroyed'); fire(st, pid, 'destroyed') }
  if (!wlbOn(st)) return
  if (!entombing) wlbDid(st, pid, 'destroyed')
  // War of Light Balanced: Will (one for a batch of destroys), then Ember (on a foe's turn its Power is lost: gainPower)
  const n = wlbWillOnDestroy(st, pid)
  if (n) { log(st, 'keyword', pid, inst, undefined, { note: 'willGain', count: n }); fire(st, pid, 'will', { n }) }
  const ember = arr<WlOp>(info(inst)?.ember)
  if (ember.length && !wolDark(st, inst)) {
    log(st, 'keyword', pid, inst, undefined, { note: 'ember' })
    later(st, pid, inst, ember)
  }
}

/** How many Constructs pid's Battery holds: 3, Ranx on top makes it fewer, Ranx beaten makes it one more; never under 1. */
export const wolSlots = (st: DcState, pid: string): number =>
  Math.max(1, (passiveSlots(st) ?? WLB_RULES.constructSlots) + wlbInPlay(st, pid).reduce((n, l) => n + (info(l)?.slotsPlus ?? 0), 0))

/** A card is played (base.ts's play, before it's noted): the first card, the card types. */
export function wolPlayed(st: DcState, pid: string, inst: string) {
  if (!st.wol || !ownTurn(st, pid)) return
  const t = turnOf(st)
  const type = cardOf(inst).type
  if (!t.playedIds.length) fire(st, pid, 'firstPlay')
  if (isMirage(inst)) bump(st, 'miragePlayed')
  fire(st, pid, 'play', { type, inst })
  // (one that asks BUILD or PLAY IT fires once it's built: wlbBuilt)
  if (wlbOn(st) && isConstruct(inst) && !wlbAsksBuild(st, pid, inst)) fire(st, pid, 'construct', { inst })
  if (type === 'hero') fire(st, pid, 'playHero')
  if (type === 'villain') fire(st, pid, 'playVillain')
  if (typed(type) && !t.types.includes(type) && typesPlayed(st).length === 2) fire(st, pid, 'typesPlayed3')
  // War of Light Balanced, the Battery: a Construct past its slots destroys one of the others (asked after the card's effect)
  if (wlb(st, 'constructSlots') && isConstruct(inst) && wlbConstructs(st, pid).length > wolSlots(st, pid))
    st.queue.unshift({ k: 'cont', cont: { card: '_wl', step: 'wlbBattery', by: pid, data: { inst } } })
}

/** The start of pid's turn. */
export function wolBegan(st: DcState, pid: string) {
  if (!st.wol || !st.players[pid]) return
  // only the game's real first turn: a room already under way when this shipped keeps none, and ends as it did
  if (!st.wlFirst && st.turnCount === 1) st.wlFirst = pid
  wolTurnStart(st, pid)
  srBegan(st, pid)
  fire(st, pid, 'turnStart')
  forgeBegan(st, pid)
  // War of Light Balanced: the Madness held from the end-of-turn draw goes off now
  const held = P(st, pid).wlbMad
  if (held) {
    delete P(st, pid).wlbMad
    for (const inst of arr<string>(held)) madnessGoes(st, pid, inst)
  }
}

/** Equal turns (the user, 2026-11-29): the game has reached its end after pid's turn (the last Super-Villain beaten, or
 *  the main deck can't refill the Line-Up). True when the round is complete (the next player took the first turn), so
 *  the game ends now; otherwise the last round starts (once, with news) and the seats still to go each take a turn. */
export function wolGameOver(st: DcState, pid: string): boolean {
  const next = foesOf(st, pid)[0]
  if (!st.wlFirst || !st.seatOrder.includes(st.wlFirst) || !next || next === st.wlFirst) return true
  if (!st.wlFinal) {
    st.wlFinal = true
    // the turns still to go: everyone after pid up to the seat before the first
    const n = st.seatOrder.length
    const left = (st.seatOrder.indexOf(st.wlFirst) - st.seatOrder.indexOf(pid) - 1 + n) % n
    log(st, 'keyword', pid, undefined, undefined, { note: 'final', count: left })
  }
  return false
}

/** The Defenses that do something once used: queued, one defender after another, before the hit (base.ts). */
export function wolDefends(st: DcState, list: [string, string][], after: DcCont) {
  st.queue.unshift(...list.map(([f, d]): DcOp => ({ k: 'cont', cont: { card: '_wl', step: 'ops', by: f, data: { src: d, ops: arr<WlOp>(info(d)?.defend), ctx: {} } } })), { k: 'cont', cont: after })
}

// ── The deal ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Deal a War of Light game: the base set's starters and Weaknesses, the Victory Points in the Kicks' place; War of
 *  Light's main deck alone; Nekron face up on top of seven of the other nine Super-Villains; its twelve heroes, drafted
 *  (players + 1 on the rack) or dealt, each a commander waiting to be called; a Crypt each. */
export function wolSetup(s: DcState) {
  syncWlPool(s)
  const ids = s.seatOrder
  // War of Light Balanced, commanders open to everyone: nobody is drafted or dealt a hero
  const open = !!wlb(s, 'wlbCmdOpen')
  const drafting = !!s.draft && !open
  const salt = srOn(s)
  const heroes = shuffle(s, (salt ? SR_MASTERS : WL_HEROES).map(h => h.id))
  ids.forEach((id, i) => {
    const p = s.players[id]
    p.hero = drafting || open ? '' : heroes[i]
    p.crypt = []
    p.wlVp = []
    p.wlTrophies = []
    p.deck = shuffle(s, salt ? [...copiesOf(SR_RATION, i * 7, 7), ...copiesOf(SR_DUST, i * 3, 3)] : [...copiesOf(PUNCH, i * 7, 7), ...copiesOf(VULNERABILITY, i * 3, 3)])
    drawRaw(s, id, HAND_SIZE)
  })
  s.wlEvolve = {}
  s.wlWeapons = []
  // Saltroad (saltroad.ts): its Road, Waterskins in the Kicks' place, Thirst, the Mirage stack, the Calamities
  s.mainDeck = shuffle(s, (salt ? SR_MAIN_DECK : WL_MAIN_DECK).flatMap(c => copiesOf(c)))
  s.kicks = copiesOf(salt ? SR_WATERSKIN : WL_VP)
  s.weaknesses = copiesOf(salt ? SR_THIRST : WEAKNESS)
  if (salt) { s.srMirages = copiesOf(SR_MIRAGE); s.srCache = {} }
  else { delete s.srMirages; delete s.srCache }
  const [top, ...others] = salt ? SR_CALAMITIES : WL_SUPER_VILLAINS
  const svIn = salt ? SR_RULES.svInGame : s.wlAges ? AGES_RULES.svInGame : WL_RULES.svInGame
  s.superVillains = [`${top.id}#0`, ...shuffle(s, others.map(c => `${c.id}#0`)).slice(0, svIn - 1)]
  // War of Light Balanced: its own seven (tier order, a spread of colours), the first face up and priced
  if (wlb(s, 'wlbSv')) { wlbSvDeal(s); wlbSvReveal(s) }
  // Lantern Ages: the three Ages' structures in the Line-Up's place (wolAges.ts); no Victory Points to buy
  if (s.wlAges) agesDeal(s)
  else {
    refillLineUp(s)
    wolLineUpOrder(s)
  }
  s.log = []
  s.logCount = 0
  if (drafting) return startDraft(s)
  beginTurn(s, ids[Math.floor(rand(s) * ids.length)])
}

// ── Super-Villains: trophy or weapon, and the leader pays more ──────────────────────────────────────────────────

/** What the top Super-Villain costs pid over its printed price: `svSurcharge` for each one they've beaten beyond
 *  whoever has beaten the fewest (`fewest`; a player removed from the game doesn't hold the count down). */
export function wolSvExtra(st: DcState, pid: string): { n: number; beat: number; least: number; fewest: string[] } {
  const beaten = (id: string) => st.players[id]?.wlBeat ?? 0
  const there = st.seatOrder.filter(id => !st.kicked?.includes(id))
  const field = there.length ? there : st.seatOrder
  const least = Math.min(...field.map(beaten))
  const beat = beaten(pid)
  return { n: Math.max(0, beat - least) * WL_RULES.svSurcharge, beat, least, fewest: field.filter(id => beaten(id) === least) }
}

/** War of Light Balanced's Super-Villains: one of the openers face up, the places under it filled from the other seventeen,
 *  which stay in the pool; each is only really chosen as it turns face up (wlbSvPick). */
function wlbSvDeal(s: DcState) {
  const first = shuffle(s, [...WLB_SV_OPENERS])[0]
  const rest = shuffle(s, WLB_VILLAINS.map(c => c.id).filter(id => id !== first))
  const n = Math.max(0, WLB_RULES.svCount - 1)
  s.superVillains = [first, ...rest.slice(0, n)].map(id => `${id}#0`)
  s.wlbSvPool = rest.slice(n).map(id => `${id}#0`)
  delete s.wlbSvLast
}

const stillIn = (st: DcState) => st.seatOrder.filter(id => st.players[id] && !st.kicked?.includes(id))
const colourOf = (inst: string) => cardOf(inst).wl?.colour

/** A player's colours so far, biggest share first (Emerald Dawn's seat ring, until a commander is called): each
 *  coloured card they own counts once; starters and Weaknesses have no colour and are not in it. */
export function wlbSpectrum(st: DcState, pid: string): { colour: string; n: number }[] {
  const p = st.players[pid]
  if (!p) return []
  const tally: Record<string, number> = {}
  for (const c of [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(p.wlBattery ?? [])]) { const k = colourOf(c); if (k) tally[k] = (tally[k] ?? 0) + 1 }
  return Object.entries(tally).map(([colour, n]) => ({ colour, n })).sort((a, b) => b.n - a.n || a.colour.localeCompare(b.colour))
}

/** How much each colour matters to this table: each player's share of their own cards in it (Crypt apart), a little more
 *  for their commander's colour, and the trailing players count for more. */
function wlbColourWeights(st: DcState): Record<string, number> {
  const ids = stillIn(st)
  const vp = new Map(ids.map(id => [id, vpIn(st, ownedCards(st.players[id]))]))
  const best = Math.max(0, ...vp.values())
  const out: Record<string, number> = {}
  for (const id of ids) {
    const p = st.players[id]
    const w = 1 + 0.5 * (best - (vp.get(id) ?? 0)) / Math.max(1, best)
    const cards = [...p.deck, ...p.hand, ...p.discard, ...p.locations, ...(p.wlBattery ?? [])].map(colourOf).filter((c): c is NonNullable<typeof c> => !!c)
    for (const c of cards) out[c] = (out[c] ?? 0) + w / cards.length
    const cmd = p.wlbCmd ? cardOf(`${p.wlbCmd}#0`).wl?.colour : undefined
    if (cmd) out[cmd] = (out[cmd] ?? 0) + 0.35 * w
  }
  return out
}

/** Choose who turns face up next and put him on top: the villain whose colour the table is building (never the last
 *  one's colour, never a colour a third time), ties and near-ties by the game's own dice. */
export function wlbSvPick(st: DcState) {
  if (!wlb(st, 'wlbSvAdapt') || !st.superVillains.length) return
  const candidates = [...st.superVillains, ...(st.wlbSvPool ?? [])]
  const used = st.seatOrder.flatMap(id => st.players[id]?.wlTrophies ?? []).map(colourOf)
  const last = st.wlbSvLast ? colourOf(st.wlbSvLast) : undefined
  const fresh = candidates.filter(c => colourOf(c) !== last && used.filter(u => u === colourOf(c)).length < 2)
  const weights = wlbColourWeights(st)
  // every svWildEvery-th villain (the 3rd, the 6th) is drawn at random, not to suit the table: villains nobody builds for come up too
  const nth = st.seatOrder.reduce((n, id) => n + (st.players[id]?.wlBeat ?? 0), 0) + 1
  const wild = WLB_RULES.svWildEvery > 0 && nth % WLB_RULES.svWildEvery === 0
  const scored = shuffle(st, fresh.length ? fresh : candidates).map((c, i, all) => ({ c, score: wild ? i : (weights[colourOf(c) ?? ''] ?? 0) + 0.15 * i / all.length }))
  const pick = scored.sort((a, b) => b.score - a.score)[0].c
  const at = st.superVillains.indexOf(pick)
  if (at >= 0) st.superVillains[at] = st.superVillains[0]
  else st.wlbSvPool = (st.wlbSvPool ?? []).map(c => (c === pick ? st.superVillains[0] : c))
  st.superVillains[0] = pick
}

/** The villain on top turns face up: his price, his VP, and his Reign begins. */
export function wlbSvReveal(st: DcState) {
  const top = st.superVillains[0]
  if (!top || !wlb(st, 'wlbSv')) return
  const made = stillIn(st).map(id => st.wlLastPower?.[id] ?? 0).filter(n => n > 0).sort((a, b) => a - b)
  const mid = made.length ? (made[Math.floor((made.length - 1) / 2)] + made[Math.ceil((made.length - 1) / 2)]) / 2 : 6
  const beaten = st.seatOrder.reduce((n, id) => n + (st.players[id]?.wlBeat ?? 0), 0)
  const price = Math.max(WLB_RULES.svPriceMin, Math.min(WLB_RULES.svPriceMax, Math.round(mid * WLB_RULES.svPriceMul / 10) + beaten))
  st.wlbSvPrice = price
  st.wlbSvWear = 0
  st.wlbSvVp = { ...(st.wlbSvVp ?? {}), [top.replace(/#/g, '_')]: Math.ceil(price / 3) }
  st.wlbReign = wlb(st, 'wlbReign') ? stillIn(st).length : 0
  st.wlbSvLast = top
}

/** The turns his Reign still has to run; 0 once he can be beaten. */
export const wlbSvReigns = (st: DcState): number => (wlb(st, 'wlbReign') && st.svFaceUp && (st.wlbReign ?? 0) > 0 ? st.wlbReign! : 0)
export const wlbSvLocked = (st: DcState): boolean => wlbSvReigns(st) > 0
/** The face-up villain's price before the surcharge, Reigning or not; null outside War of Light Balanced. */
export const wlbSvPriceNow = (st: DcState): number | null => (wlb(st, 'wlbSv') && st.svFaceUp && st.wlbSvPrice ? st.wlbSvPrice - (st.wlbSvWear ?? 0) : null)
/** What this villain is worth in this game (set as he turned face up); undefined: as printed. */
export const wlbSvVp = (st: DcState, inst: string): number | undefined => st.wlbSvVp?.[inst.replace(/#/g, '_')]

/** A turn ended with no villain turned up: the Reign counts down; once it is over his price wears down. */
export function wlbSvTick(st: DcState) {
  if (!wlb(st, 'wlbSv') || !st.svFaceUp) return
  if ((st.wlbReign ?? 0) > 0) st.wlbReign = (st.wlbReign ?? 0) - 1
  else st.wlbSvWear = Math.min(WLB_RULES.svWearMax, (st.wlbSvWear ?? 0) + 1)
}

/** pid beat a Super-Villain: it waits among their trophies while they choose. A trophy stays there; a weapon goes to
 *  their discard pile, worth `weaponVp` from then on. The last one asks nothing: whoever beat him takes no
 *  more turns (the round plays out to the seat before the first player), so a weapon could never be drawn. */
export function wolDefeated(st: DcState, pid: string, sv: string) {
  // his passive ends here, before the trophy-or-weapon question (the hoard, the raid's assist)
  passiveLeave(st, pid, sv)
  const p = P(st, pid)
  // War of Light Balanced: a beaten villain joins its beater's Battery (outside the slots) and asks nothing
  if (wlb(st, 'wlbSv')) {
    p.wlBeat = (p.wlBeat ?? 0) + 1
    p.wlTrophies = [...(p.wlTrophies ?? []), sv]
    noteGained(st, pid, sv)
    log(st, 'defeat', pid, sv, undefined, { from: 'superVillain', note: 'battery' })
    return
  }
  p.wlBeat = (p.wlBeat ?? 0) + 1
  p.wlTrophies = [...(p.wlTrophies ?? []), sv]
  noteGained(st, pid, sv)
  const last = !st.superVillains.length
  log(st, 'defeat', pid, sv, undefined, { from: 'superVillain', ...(last ? { note: 'trophy' } : {}) })
  if (last) return
  const card = cardOf(sv)
  const options = [
    { id: 'trophy', label: `TROPHY · ${card.vp} VP` },
    { id: 'weapon', label: `WEAPON · ${WL_RULES.weaponVp} VP` },
  ]
  const text = `You beat ${card.name}. A Trophy is worth ${card.vp} VP and never joins your deck. A Weapon goes into your deck and is worth ${WL_RULES.weaponVp} VP. You can't change it later.`
  ask(st, baseId(sv), pid, { [pid]: { kind: 'option', cards: [], min: 0, max: 0, show: [sv], options, text } }, { card: '_wl', step: 'spoils', by: pid, data: { sv } })
}

// ── The line-up moves on ────────────────────────────────────────────────────────────────────────────────────

/** The end of a turn, before the refill: the two cards that have been in the Line-Up longest go to the bottom of the
 *  main deck, every turn, whatever was bought (the user, 2026-11-08: expensive cards sat there all game; two since
 *  2026-11-10, to see more cards a game). */
export const WL_SWEEP = 2
/** The Line-Up's slots that refill now: all five, or fewer while a passive says so (Agent Orange: 4). */
export const wolLineUpOpen = (st: DcState): number => passiveLineUp(st) ?? LINE_UP_SIZE
export function wolSweep(st: DcState) {
  if (!st.wol || passiveNoSweep(st)) return
  for (let n = 0; n < WL_RULES.sweep && st.mainDeck.length; n++) {
    const live = st.lineUp.slice(0, LINE_UP_SIZE).filter((c): c is string => !!c)
    if (!live.length) return
    const old = (st.wlOrder ?? []).find(c => live.includes(c)) ?? live[0]
    const slot = takeFromLineUp(st, old)
    if (!passiveClaimSwept(st, old, 'sweep')) st.mainDeck.push(old)
    log(st, 'sweep', '', old, undefined, { slot })
  }
}

/** At most two cards of one colour in the Line-Up (the user, 2026-11-10). The next card to come in is the first on the
 *  main deck whose colour isn't there twice already; the ones passed over go to the bottom. If every card left would
 *  break it, the top card comes in anyway. */
export const WL_COLOUR_CAP = 2
export function wolNextIn(st: DcState): string | undefined {
  // Saltroad: a pair card is of both its Houses, for the cap on either
  const colours = (c: string): string[] => (srOn(st) ? housesOf(baseId(c)) : [cardOf(c).wl?.colour].filter((x): x is NonNullable<typeof x> => !!x))
  const there = st.lineUp.filter(Boolean).flatMap(colours)
  const full = (c: string) => colours(c).some(k => there.filter(x => x === k).length >= WL_RULES.colourCap)
  const i = st.mainDeck.findIndex(c => !full(c))
  if (i < 0) return st.mainDeck.shift()
  const passed = st.mainDeck.splice(0, i)
  const next = st.mainDeck.shift()
  st.mainDeck.push(...passed)
  return next
}

/** A Victory Point bought goes in front of the player, never into the discard pile (it still shows as bought this turn). */
export function wolGained(st: DcState, pid: string, inst: string) {
  if (!st.wol || baseId(inst) !== WL_VP.id) return
  const p = P(st, pid)
  remove(p.discard, inst)
  p.wlVp = [...(p.wlVp ?? []), inst]
  vpBought(st)
}

/** Cycling the Line-Up (the user, 2026-11-10: to see more cards a game): once each turn, pay 1 Power and every card in
 *  the Line-Up goes to the bottom of the main deck, oldest first; it refills from the top. */
export const WL_CYCLE_COST = 1
export const wolCanCycle = (st: DcState, pid: string) => !!st.wol && !st.wlAges && canAct(st, pid) && !!st.turn && !st.turn.ending
  && st.turn.power >= WL_RULES.cycleCost && !bnMem(st, 'cycled') && st.mainDeck.length > 0 && st.lineUp.some(Boolean)
export function wolCycle(st: DcState, pid: string): DcState | null {
  if (!wolCanCycle(st, pid)) return null
  const s: DcState = clone(st)
  spend(s, WL_RULES.cycleCost)
  bnBump(s, 'cycled')
  const live = s.lineUp.slice(0, LINE_UP_SIZE).filter((c): c is string => !!c)
  const order = [...(s.wlOrder ?? []).filter(c => live.includes(c)), ...live.filter(c => !(s.wlOrder ?? []).includes(c))]
  for (const c of order) {
    const slot = takeFromLineUp(s, c)
    if (!passiveClaimSwept(s, c, 'cycle')) s.mainDeck.push(c)
    log(s, 'sweep', pid, c, undefined, { slot })
  }
  refillLineUp(s)
  wolLineUpOrder(s)
  return s
}

/** After a refill: the Line-Up's cards oldest first, new ones at the end. */
export function wolLineUpOrder(st: DcState) {
  if (!st.wol) return
  const now = st.lineUp.filter(Boolean)
  const kept = (st.wlOrder ?? []).filter(c => now.includes(c))
  st.wlOrder = [...kept, ...now.filter(c => !kept.includes(c))]
}

// ── Rise and the Ongoing abilities, used from the screen ────────────────────────────────────────────────────────

function payable(st: DcState, pid: string, u: WlUse, src: string): boolean {
  const p = P(st, pid)
  switch (u.cost.k) {
    case 'discard': { const type = u.cost.type; return p.hand.some(c => !type || cardOf(c).type === type) }
    case 'destroyHand':
    case 'topFromHand': return p.hand.length > 0
    case 'destroyPile': return p.discard.length >= u.cost.n
    case 'self': return true
    case 'will': return wlbWill(st, pid) >= u.cost.n
    case 'none': {
      const first = u.ops[0]
      if (first?.k === 'take' && first.from === 'pile') return p.discard.length > 0
      if (first?.k === 'resurrect') return resurrectable(st, pid, first.n, first).length > 0
      return first?.k === 'play' ? playable(st, pid, src, first).length > 0 : true
    }
  }
}

/** What pid can do now besides playing and buying: play an Undying card from their discard pile, and use their
 *  Ongoing cards' abilities. */
export function wolAbilities(st: DcState, pid: string): DcAbility[] {
  if (!st.wol || !canAct(st, pid)) return []
  const p = P(st, pid)
  // Krona's clock struck: no more cards can be played this turn, so no Undying plays and no ability that begins by playing one
  const locked = wolLocked(st)
  const undying: DcAbility[] = locked ? [] : wolUndyingCards(st, pid)
    .map(c => ({ key: `undying:${c}`, source: c, label: `Undying: play ${cardOf(c).name} from your discard pile`, ready: true }))
  const uses: DcAbility[] = srInPlay(st, pid).flatMap(l => {
    const u = info(l)?.use
    if (!u || (locked && u.ops[0]?.k === 'play')) return []
    const used = mem(st, 'u:' + l) > 0
    return [{ key: `use:${l}`, source: l, label: u.label, ready: (!!u.any || !used) && payable(st, pid, u, l), ...(u.any ? { paid: true as const } : {}) }]
  })
  // the commander, waiting beside you: call it into play for its cost
  const cmd = commanderOf(st, pid)
  const cost = wolCallCost(st, pid)
  const calls: DcAbility[] = wlb(st, 'wlbCmdOpen') ? wlbCalls(st, pid) : cmd && cost !== null && !p.locations.some(isCommander)
    ? [{ key: `call:${cmd}`, source: cmd, label: `Call ${cardOf(cmd).name}: ${cost} Power`, ready: turnOf(st).power >= cost }] : []
  // Lantern Ages: Salvage an uncovered card (offered on the structure's own cover; the bots ask agesBotSalvage)
  const salvage: DcAbility[] = st.wlAges ? st.lineUp.filter(c => c && agesCanSalvage(st, pid, c))
    .map(c => ({ key: `salvage:${c}`, source: c, label: `Salvage ${cardOf(c).name}: +${AGES_RULES.salvage} Power`, ready: true })) : []
  // Saltroad: hitch, reserve, Inscribe (saltroad.ts)
  return [...calls, ...undying, ...uses, ...passiveAbilities(st, pid), ...salvage, ...srMoves(st, pid), ...forgeMoves(st, pid)]
}

/** War of Light Balanced, commanders open to everyone: every commander, each with its unlock (`(MADNESS 2/3)`), until pid
 *  calls one; then only that one, called back after a knock-out as in War of Light. */
function wlbCalls(st: DcState, pid: string): DcAbility[] {
  const p = P(st, pid)
  if (p.locations.some(isCommander)) return []
  const power = turnOf(st).power
  // Volthoom on top: the commander the player on your left has called (none if they've called none), whatever you've unlocked
  const from = wolStolenFrom(st, pid)
  if (from !== undefined) {
    const lc = st.players[from]?.wlbCmd
    if (!lc) return []
    const c = `${lc}#${pid}`
    return [{ key: `call:${c}`, source: c, label: `Call ${cardOf(c).name}: ${wlbCallCost(st, pid, c)} Power`, ready: power >= wlbCallCost(st, pid, c) }]
  }
  if (p.wlbCmd) {
    const c = `${p.wlbCmd}#${pid}`, cost = wlbCallCost(st, pid, c)
    return [{ key: `call:${c}`, source: c, label: `Call ${cardOf(c).name}: ${cost} Power`, ready: power >= cost }]
  }
  return wlbCommanderIds().map(id => {
    const c = `${id}#${pid}`, cost = wlbCallCost(st, pid, c), u = wlbUnlock(st, pid, c)
    const progress = u.terms.length === 1 && u.kw ? ` (${u.kw.toUpperCase()} ${u.have}/${u.need})` : u.kw ? ` (${u.have}/${u.need})` : ''
    return { key: `call:${c}`, source: c, label: `Call ${cardOf(c).name}: ${cost} Power${progress}`, ready: u.have >= u.need && power >= cost }
  })
}
/** What calling the commander `inst` costs pid now (War of Light: their own; Balanced: any of them). */
export const wolCallCostOf = (st: DcState, pid: string, inst: string): number => (wlb(st, 'wlbCmdOpen') ? wlbCallCost(st, pid, inst) : wolCallCost(st, pid) ?? 0)

/** `undying:<inst>` plays that card from the discard pile, as if from the hand. `use:<inst>` pays the ability's cost
 *  (asking what with), then runs it. */
export function activateWolAbility(st: DcState, pid: string, key: string): DcState | null {
  const [base] = key.split('|')
  if (base.startsWith('salvage:')) return agesSalvage(st, pid, base.slice(8))
  if (base.startsWith('sr:')) return srMove(st, pid, base)
  if (base.startsWith('fg:')) return forgeMove(st, pid, base)
  const a = wolAbilities(st, pid).find(x => x.key === base)
  if (!a || !a.ready) return null
  const s: DcState = clone(st)
  const p = P(s, pid)
  // the Super-Villain on top's passive abilities (wolPassives.ts)
  if (base.startsWith('pv:')) {
    if (!passiveActivate(s, pid, base)) return null
    run(s)
    return s
  }
  const choose = (cards: string[], n: number, text: string, step: string, verb: string, data: Record<string, unknown>) =>
    ask(s, baseId(a.source), pid, { [pid]: { kind: 'choose', min: Math.min(n, cards.length), max: Math.min(n, cards.length), cards, text, verb } }, { card: '_wl', step, by: pid, data })
  if (base.startsWith('call:') && wlb(s, 'wlbCmdOpen')) {
    // Balanced: any commander pid has unlocked (wlbCalls says which are ready); their first call clears their starters
    const cost = wlbCallCost(s, pid, a.source)
    if (turnOf(s).power < cost || p.locations.some(isCommander)) return null
    const stolen = wolStolenFrom(s, pid) !== undefined
    // Volthoom: the commander borrowed from your left; your own pick stays unmade (wolPassives.ts sends it home with him)
    if (stolen && baseId(a.source) !== s.players[wolStolenFrom(s, pid)!]?.wlbCmd) return null
    const first = !p.wlbCmd
    spend(s, cost)
    if (!stolen) p.wlbCmd = baseId(a.source)
    p.locations.push(a.source)
    log(s, 'play', pid, a.source)
    if (first && wlb(s, 'wlbCallClears')) {
      const out = wlbClear(s, pid)
      if (out.length) log(s, 'keyword', pid, a.source, undefined, { note: 'cleared', count: out.length })
    }
    run(s)
    return s
  }
  if (base.startsWith('call:')) {
    const cost = wolCallCost(s, pid)
    if (cost === null || turnOf(s).power < cost || p.locations.some(isCommander)) return null
    spend(s, cost)
    p.locations.push(a.source)
    log(s, 'play', pid, a.source)
    run(s)
    return s
  }
  if (base.startsWith('undying:')) {
    bump(s, 'undying')
    if (wlb(s, 'wlbUndying')) bump(s, 'ud:' + a.source)
    log(s, 'keyword', pid, a.source, undefined, { note: 'undying' })
    s.queue.unshift(...fromPile(s, pid, a.source, 'stay'))
    run(s)
    return s
  }
  const u = info(a.source)?.use
  if (!u) return null
  if (!u.any) bump(s, 'u:' + a.source)
  log(s, 'ongoing', pid, a.source)
  const data = { src: a.source, ops: u.ops, ctx: {}, cost: u.cost.k }
  const nm = cardOf(a.source).name
  switch (u.cost.k) {
    case 'discard': { const type = u.cost.type; choose(p.hand.filter(c => !type || cardOf(c).type === type), 1, `${nm}: discard a card.`, 'use', 'DISCARD', data); break }
    case 'destroyHand': choose([...p.hand], 1, `${nm}: destroy a card in your hand.`, 'use', 'DESTROY', data); break
    case 'destroyPile': choose([...p.discard], u.cost.n, `${nm}: destroy ${plural(u.cost.n, 'card')} in your discard pile.`, 'use', 'DESTROY', data); break
    case 'topFromHand': choose([...p.hand], 1, `${nm}: put a card from your hand on top of your deck.`, 'use', 'ON TOP', data); break
    case 'self':
      if (!remove(p.locations, a.source)) return null
      destroy(s, pid, a.source, 'locations')
      runOps(s, pid, a.source, u.ops)
      break
    case 'none': runOps(s, pid, a.source, u.ops); break
    case 'will':
      if (!wlbSpendWill(s, pid, u.cost.n)) return null
      log(s, 'keyword', pid, a.source, undefined, { note: 'will', count: u.cost.n })
      wlbDid(s, pid, 'willSpent')
      runOps(s, pid, a.source, u.ops)
      break
  }
  run(s)
  return s
}

/** War of Light Balanced: a card with Delve or Will asks how it's played (its plain effect, Delve, or spending Will) when
 *  there's more than the plain way. True: asked. */
/** War of Light Balanced: whether playing this Construct asks BUILD or PLAY IT: it has nothing to do on the way into the
 *  Battery (it can be played once instead), or the Battery is full. */
function wlbAsksBuild(st: DcState, pid: string, inst: string): boolean {
  const wl = info(inst)
  if (!wlb(st, 'constructSlots') || !wl || !isConstruct(inst) || wolDark(st, inst) || !ownTurn(st, pid) || !st.players[pid].locations.includes(inst)) return false
  if (!arr<WlOp>(wl.play ?? wl.fx).length) return false
  return !arr<WlOp>(wl.fx).length || wlbConstructs(st, pid).length > wolSlots(st, pid)
}

function wlbAskBuild(st: DcState, pid: string, inst: string): boolean {
  if (!wlbAsksBuild(st, pid, inst)) return false
  const full = wlbConstructs(st, pid).length > wolSlots(st, pid)
  ask(st, baseId(inst), pid, { [pid]: { kind: 'option', min: 1, max: 1, cards: [], options: [{ id: 'build', label: 'BUILD IT' }, { id: 'playit', label: 'PLAY IT' }],
    text: `${cardOf(inst).name}: build it into your Battery${full ? ' (full: one of the others goes)' : ''}, or play it once for the smaller effect?` } },
    { card: '_wl', step: 'wlbBuilt', by: pid, data: { src: inst, ops: [], ctx: {} } })
  return true
}

function wlbPlayMode(st: DcState, pid: string, inst: string): boolean {
  const wl = info(inst)
  if (!wlbOn(st) || !wl || (!wl.delve && !wl.will) || wolDark(st, inst) || !ownTurn(st, pid)) return false
  const options = [{ id: 'plain', label: 'PLAIN' }]
  if (wl.delve && wlbDelveFodder(st, pid).length) options.push({ id: 'delve', label: `DELVE ${wlbDelveSteps(wl.delve)}` })
  if (wl.will && wlb(st, 'willMax') && wlbWill(st, pid) >= wl.will.n) options.push({ id: 'will', label: `SPEND ${wl.will.n} WILL` })
  if (options.length < 2) return false
  ask(st, baseId(inst), pid, { [pid]: { kind: 'option', min: 1, max: 1, cards: [], options, text: `${cardOf(inst).name}: play it plain, or ${options.slice(1).map(o => o.id === 'delve' ? 'Delve' : 'spend Will').join(' or ')}?` } },
    { card: '_wl', step: 'wlbMode', by: pid, data: { src: inst, ops: [], ctx: {} } })
  return true
}

// ── Steps ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** A War of Light card's effect, an Attack's hit, a First Appearance, or a step the interpreter asked for. False: not
 *  this module's. */
export function wolStep(st: DcState, cont: DcCont, answers?: Record<string, DcAnswer>): boolean {
  const by = cont.by
  const d = cont.data ?? {}
  const card = wlCardOrNull(cont.card)
  // a played card the Super-Villain's passive takes over (Atrocitus: a Weakness)
  if (cont.step === 'play' && passiveResolve(st, by, (d.inst as string) ?? '')) return true
  if (card && cont.step === 'play' && wlbAskBuild(st, by, (d.inst as string) ?? `${card.id}#0`)) return true
  if (card && cont.step === 'play' && wlbPlayMode(st, by, (d.inst as string) ?? `${card.id}#0`)) return true
  if (card && cont.step === 'play') { runOps(st, by, (d.inst as string) ?? `${card.id}#0`, arr<WlOp>(card.wl?.fx)); return true }
  if (card && cont.step === 'fa') { runFoe(st, '', `${card.id}#0`, dataList(cont, 'hits'), arr<WlFoeOp>(card.wl?.fa)); return true }
  if (cont.step === 'wlHit') {
    // an aimed Attack (above): the card picked goes, if its owner didn't block
    const aim = d.aim as string | undefined
    const k = arr<WlFoeOp>(d.wlFoe)[0]?.k
    if (aim) {
      const f = dataList(cont, 'hits').find(id => P(st, id).locations.includes(aim))
      if (f && remove(P(st, f).locations, aim)) {
        if (k === 'bounceOngoing' && !isCommander(aim)) { toTop(st, f, aim); log(st, 'topdeck', f, aim) }
        else discardInPlay(st, f, aim)
      }
      return true
    }
    runFoe(st, by, d.wlSrc as string, dataList(cont, 'hits'), arr<WlFoeOp>(d.wlFoe)); return true
  }
  if (srStep(st, cont, answers)) return true
  if (forgeStep(st, cont, answers)) return true
  if (cont.card !== '_wl') return false
  if (cont.step.startsWith('pv:')) return passiveStep(st, cont, answers) || true

  const src = (d.src as string) ?? ''
  const ops = arr<WlOp>(d.ops)
  const ctx = rec<number>(d.ctx) as Ctx
  const op = d.op as WlOp | undefined
  const p = by ? P(st, by) : undefined
  const got = by ? picked(cont, answers, by) : []
  const goOn = (c: Ctx = ctx, more: WlOp[] = []) => runOps(st, by, src, [...more, ...ops], c)

  switch (cont.step) {
    case 'ops': goOn(); return true
    case 'spoils': {
      const sv = d.sv as string
      if (!p?.wlTrophies?.includes(sv)) return true
      const weapon = answers?.[by]?.option === 'weapon'
      if (weapon) {
        remove(p.wlTrophies, sv)
        p.discard.push(sv)
        st.wlWeapons = [...(st.wlWeapons ?? []), sv]
      }
      log(st, 'spoils', by, sv, undefined, { note: weapon ? 'weapon' : 'trophy', count: weapon ? WL_RULES.weaponVp : cardOf(sv).vp ?? 0 })
      return true
    }
    case 'aim': {
      const c = got[0]
      const owner = c ? st.seatOrder.find(id => id !== by && P(st, id).locations.includes(c)) : undefined
      if (c && owner && agesAim(st, by, [owner]).length) attack(st, by, baseId(src), [owner], 'wlHit', { wlSrc: src, wlFoe: d.foe, aim: c })
      goOn(); return true
    }
    case 'surveilled': fire(st, by, 'surveil'); goOn({ ...ctx, last: (d.binned as number) ?? 0 }); return true
    case 'discarded': {
      const cs = got.filter(c => p?.hand.includes(c))
      for (const c of cs) discardCard(st, by, c)
      goOn({ ...ctx, last: cs.length }, cs.length && op?.k === 'discard' ? arr<WlOp>(op.then) : [])
      return true
    }
    case 'destroyed': {
      let n = 0, cost = 0
      wlbBatch(() => {
        for (const c of got) {
          const from = p ? takeFromPlayer(p, c) : null
          if (!from) continue
          if (!n) cost = cardOf(c).cost
          destroy(st, by, c, from)
          n += 1
        }
      })
      goOn({ ...ctx, last: n, lastCost: cost }, n && op?.k === 'destroy' ? arr<WlOp>(op.then) : [])
      return true
    }
    case 'dredged': {
      const left = wolDredgeTake(st, by, got, (d.n as number) ?? 0)
      if (left > 0) draw(st, by, left, src)
      goOn()
      return true
    }
    case 'srCached': {
      const c = got[0]
      if (c && op?.k === 'cache') cacheInto(st, by, c, Math.min((d.amount as number) ?? 0, op.bank ? 99 : ownTurn(st, by) ? turnOf(st).power : 0), !!op.bank, src)
      goOn(); return true
    }
    case 'srHitchSelf': {
      const c = got[0]
      if (c && p?.discard.includes(c)) { srHitch(st, by, c, ops.length ? { ...cont, step: 'ops' } : undefined); return true }
      goOn(); return true
    }
    case 'srRecalled': {
      const c = got[0]
      const t = st.turn
      if (c && p && t && remove(t.played, c)) { p.hand.push(c); log(st, 'take', by, c, undefined, { from: 'played' }) }
      goOn(); return true
    }
    case 'devoured': {
      const c = got[0]
      const fromCaravan = !!c && !!p && op?.k === 'devour' && op.from === 'caravan' && remove(p.locations, c)
      if (fromCaravan) srLeftCaravan(st, c)
      const from = fromCaravan ? 'locations' : c && p ? takeFromPlayer(p, c) : null
      if (!c || !from || op?.k !== 'devour') { goOn(); return true }
      const cost = cardOf(c).cost, fed = cost >= ((d.need as number) ?? op.n)
      // count 1: it cost enough, so the Devour effect happens
      if (srOn(st)) srOffer(st, by, c, from, src, fed)
      else {
        log(st, 'keyword', by, src, undefined, { note: 'devour', count: fed ? 1 : 0 })
        destroy(st, by, c, from)
        // Lantern Forge: "Whenever you Devour" (n: the card's cost)
        if (forgeOn(st)) fire(st, by, 'devour', { n: cost })
      }
      goOn({ ...ctx, last: 1, lastCost: cost }, fed ? arr<WlOp>(op.then) : [])
      return true
    }
    case 'resurrected': {
      const c = got[0]
      const owner = c ? st.seatOrder.find(id => (P(st, id).crypt ?? []).includes(c)) : undefined
      if (!c || !owner || !p || op?.k !== 'resurrect' || !remove(P(st, owner).crypt ?? [], c)) { goOn(); return true }
      ;(passiveResToPile(st) && owner === by ? p.discard : p.hand).push(c)
      // a foe's card is only borrowed: back to their Crypt at the end of the turn, unless it's kept (Hal Jordan Reborn)
      if (owner !== by && !op.keep) turnOf(st).wlBorrowed = [...(turnOf(st).wlBorrowed ?? []), `${c}|${owner}`]
      log(st, 'keyword', by, c, undefined, { note: 'resurrect' })
      log(st, 'take', by, c, owner !== by ? owner : undefined, { from: 'crypt' })
      resurrected(st, by)
      goOn()
      return true
    }
    case 'took': {
      if (!p || op?.k !== 'take') return true
      for (const c of got) {
        const moved = op.from === 'pile' ? (remove(p.discard, c) ? c : null) : fromCrypt(st, by, c)
        if (!moved) continue
        // Ryut and the like: a card put on top of your deck logs a topdeck, not a take (a take reads BACK IN YOUR HAND!)
        const from = op.from === 'pile' ? 'discard' : 'crypt'
        if (op.to === 'hand') { p.hand.push(moved); log(st, 'take', by, moved, undefined, { from }) }
        else { toTop(st, by, moved); log(st, 'topdeck', by, moved, undefined, { from }) }
      }
      goOn()
      return true
    }
    case 'played': {
      if (!p || op?.k !== 'play') return true
      if (op.newType) for (const c of got) bump(st, 'bh:' + cardOf(c).type)
      const plays: DcOp[] = got.flatMap(c => (op.after === 'return' ? [{ k: 'play' as const, pid: by, inst: c, replay: true }]
        : op.from === 'crypt' ? fromCryptPlay(st, by, c)
        : op.after === 'pile' ? [] : fromPile(st, by, c, op.after)))
      st.queue.unshift(...plays, { k: 'cont', cont: { card: '_wl', step: 'ops', by, data: { src, ops, ctx } } })
      return true
    }
    case 'gained': {
      for (const c of got) {
        const slot = takeFromLineUp(st, c)
        if (slot < 0) continue
        gainCard(st, by, c, 'gain', { from: 'lineUp', slot })
        if (op?.k === 'gain' && op.to === 'hand' && p && remove(p.discard, c)) p.hand.push(c)
      }
      goOn()
      return true
    }
    case 'stolen': {
      for (const c of got) {
        const owner = st.seatOrder.find(id => id !== by && P(st, id).discard[P(st, id).discard.length - 1] === c)
        if (!owner) continue
        P(st, owner).discard.pop()
        gainCard(st, by, c, 'gain', { from: 'discard', victim: owner })
      }
      goOn()
      return true
    }
    case 'topped':
      for (const c of got) if (p && remove(p.hand, c)) { toTop(st, by, c); log(st, 'topdeck', by, c, undefined, { from: 'hand' }) }
      goOn()
      return true
    case 'unmade':
      for (const c of got) {
        if (isCommander(c)) continue
        const owner = st.seatOrder.find(id => P(st, id).locations.includes(c))
        if (owner && remove(P(st, owner).locations, c)) discardInPlay(st, owner, c)
      }
      goOn()
      return true
    case 'use': {
      if (!p) return true
      let n = 0, cost = 0
      wlbBatch(() => {
        for (const c of got) {
          if (d.cost === 'discard' && p.hand.includes(c)) discardCard(st, by, c)
          else if (d.cost === 'topFromHand' && remove(p.hand, c)) { toTop(st, by, c); log(st, 'topdeck', by, c, undefined, { from: 'hand' }) }
          else if ((d.cost === 'destroyHand' && remove(p.hand, c)) || (d.cost === 'destroyPile' && remove(p.discard, c))) {
            if (!n) cost = cardOf(c).cost
            destroy(st, by, c, d.cost === 'destroyHand' ? 'hand' : 'discard')
          } else continue
          n += 1
        }
      })
      // a cost not paid (nothing picked) does nothing
      if (n) goOn({ ...ctx, last: n, lastCost: cost })
      return true
    }
    // ── War of Light Balanced's ──
    case 'wlbBuilt': {
      const mine = P(st, by)
      if (optionOf(cont, answers, by) === 'playit') {
        // played once: it goes with the played cards, takes no slot, and the Battery asks nothing for it
        if (remove(mine.locations, src)) turnOf(st).played.push(src)
        runOps(st, by, src, arr<WlOp>(info(src)?.play ?? info(src)?.fx))
        return true
      }
      fire(st, by, 'construct', { inst: src })
      if (!wlbPlayMode(st, by, src)) runOps(st, by, src, arr<WlOp>(info(src)?.fx))
      return true
    }
    case 'wlbMode': {
      // how a Delve or Will card is played: plain (its fx), Delve (destroy from the pile, the step met), or spending Will
      const wl = info(src)
      const how = optionOf(cont, answers, by)
      if (how === 'delve' && wl?.delve) {
        const steps = wlbDelveSteps(wl.delve)
        ask(st, baseId(src), by, { [by]: { kind: 'choose', min: 1, max: wlbDelveFodder(st, by).length, cards: wlbDelveFodder(st, by), verb: 'DELVE',
          text: `${cardOf(src).name}: Delve ${steps}. Destroy any cards costing 1 or more from your discard pile; the effect goes by their total cost.` } },
          { card: '_wl', step: 'wlbDelved', by, data: { src, ops: [], ctx: {} } })
        return true
      }
      if (how === 'will' && wl?.will && wlbSpendWill(st, by, wl.will.n)) {
        log(st, 'keyword', by, src, undefined, { note: 'will', count: wl.will.n })
        wlbDid(st, by, 'willSpent')
        runOps(st, by, src, arr<WlOp>(wl.will.ops))
        return true
      }
      runOps(st, by, src, arr<WlOp>(wl?.fx))
      return true
    }
    case 'wlbDelved': {
      const wl = info(src)
      if (!p || !wl?.delve) return true
      let total = 0, n = 0
      wlbBatch(() => {
        for (const c of got) {
          if (!wlbDelveFodder(st, by).includes(c) || !remove(p.discard, c)) continue
          total += cardOf(c).cost
          n += 1
          destroy(st, by, c, 'discard')
        }
      })
      if (n) total += wlbDelvePlus(st, by)
      const step = wlbDelveStep(wl.delve, total)
      log(st, 'keyword', by, src, undefined, { note: 'delve', count: total })
      if (n) fire(st, by, 'delve', { n: total })
      // nothing met: the cards are gone all the same (the user, 2026-12-08)
      if (step) runOps(st, by, src, arr<WlOp>(step.ops), { last: n, lastCost: total })
      return true
    }
    case 'wlbEntombed': {
      const c = got[0]
      const slot = c ? takeFromLineUp(st, c) : -1
      if (c && slot >= 0) {
        log(st, 'keyword', by, src, undefined, { note: 'entomb' })
        bump(st, 'wlbEnt:' + c)
        // into pid's Crypt as their own card, destroyed (wolBuried: no `from`, so not the destroyed pile)
        entombing = true
        wlbBatch(() => destroy(st, by, c, undefined, slot, src))
        entombing = false
        fire(st, by, 'entomb')
      }
      goOn()
      return true
    }
    case 'wlbBattery': {
      // the Battery is full: one of the other Constructs goes (still full when asked: one may have left meanwhile)
      const inst = d.inst as string
      // (played once instead of built: nothing to make room for)
      const others = p?.locations.includes(inst) ? wlbConstructs(st, by).filter(c => c !== inst) : []
      const slots = wolSlots(st, by)
      const excess = others.length + 1 - slots
      if (excess < 1) return true
      ask(st, baseId(inst), by, { [by]: { kind: 'choose', min: excess, max: excess, cards: others, verb: 'DESTROY',
        text: excess === 1 ? `Your Battery is full: destroy one of your ${others.length === 3 ? 'three' : others.length} other Constructs.`
          : `Your Battery holds ${slots}: destroy ${excess} of your other Constructs.` } }, { card: '_wl', step: 'wlbBatteryOut', by, data: { inst } })
      return true
    }
    case 'wlbBatteryOut': {
      const out = got.filter(c => p && isConstruct(c) && c !== d.inst && remove(p.locations, c))
      if (out.length) wlbBatch(() => { for (const c of out) destroy(st, by, c, 'locations') })
      return true
    }
    case 'foe': {
      const hits = dataList(cont, 'hits')
      const rest = arr<WlFoeOp>(d.foe)
      const after = d.after as DcCont | undefined
      const all = answersOf(cont, answers)
      const owner = (c: string, pile: 'locations' | 'discard') => hits.find(f => P(st, f)[pile].includes(c))
      const plays: DcOp[] = []
      switch (d.sub) {
        case 'destroyOngoing':
          for (const c of got) { const f = owner(c, 'locations'); if (f && remove(P(st, f).locations, c)) discardInPlay(st, f, c) }
          break
        case 'bounceOngoing':
          // a commander isn't a card of the deck: put back, it's knocked out
          for (const c of got) {
            const f = owner(c, 'locations')
            if (!f || !remove(P(st, f).locations, c)) continue
            if (isCommander(c)) destroy(st, f, c, 'locations')
            else { toTop(st, f, c); log(st, 'topdeck', f, c) }
          }
          break
        case 'steal':
          for (const c of got) { const f = owner(c, 'discard'); if (f && p && remove(P(st, f).discard, c)) { p.discard.push(c); log(st, 'take', by, c, f) } }
          break
        case 'playTop':
          for (const c of got) plays.push({ k: 'play', pid: by, inst: c, replay: true })
          break
        case 'topdeck':
          for (const [f, a] of Object.entries(all)) for (const c of a.cards) if (remove(P(st, f).discard, c)) { toTop(st, f, c); log(st, 'topdeck', f, c, undefined, { from: 'discard' }) }
          break
        case 'topdeckHand':
          for (const [f, a] of Object.entries(all)) for (const c of a.cards) if (remove(P(st, f).hand, c)) { toTop(st, f, c); log(st, 'topdeck', f, c, undefined, { from: 'hand' }) }
          break
        case 'discardOrWeakness':
          for (const f of hits) {
            const c = all[f]?.cards[0]
            if (c && P(st, f).hand.includes(c)) discardCard(st, f, c)
            else gainWeakness(st, f)
          }
          break
        case 'highest':
          wlbBatch(() => { for (const [f, a] of Object.entries(all)) for (const c of a.cards) if (remove(P(st, f).hand, c)) destroy(st, f, c, 'hand') })
          break
        case 'offerHand':
          for (const [f, a] of Object.entries(all)) { const c = a.cards[0]; if (c && hits.includes(f) && remove(P(st, f).hand, c)) srOffer(st, f, c, 'hand', src) }
          break
        case 'sendAwayCaravan':
          for (const [f, a] of Object.entries(all)) {
            const c = a.cards[0]
            if (!c || !hits.includes(f) || !caravanOf(st, f).includes(c) || !remove(P(st, f).locations, c)) continue
            srLeftCaravan(st, c)
            P(st, f).discard.push(c)
            log(st, 'discard', f, c, undefined, { from: 'locations' })
          }
          break
      }
      runFoe(st, by, src, hits, rest, after)
      if (plays.length) st.queue.unshift(...plays)
      return true
    }
  }
  return true
}

// ── VP ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const HAS: Record<WlVp, (id: string) => boolean> = {
  madness: id => !!dcCard(id).wl?.madness,
  undying: id => !!dcCard(id).wl?.undying,
  mill: id => JSON.stringify(dcCard(id).wl?.fx ?? []).includes('"mill"'),
  delirium: id => JSON.stringify(dcCard(id).wl ?? {}).includes('"delirium"'),
  locations: id => dcCard(id).type === 'location',
  types: () => false,
}
const WORD: Record<WlVp, string> = {
  madness: 'with Madness', undying: 'with Undying', mill: 'with Mill', delirium: 'with Delirium',
  locations: 'Locations', types: '',
}

/** A War of Light card worth VP at the end of the game: 1 for each card you own with its keyword (up to 5). */
export function wlWorth(id: string, ids: string[]): number {
  const v = wlCardOrNull(id)?.wl?.vp
  return v ? Math.min(5, ids.filter(HAS[v]).length) : 0
}
export function wlWhy(id: string, ids: string[]): string {
  const v = wlCardOrNull(id)?.wl?.vp
  return v ? `${ids.filter(HAS[v]).length} ${v === 'locations' ? 'Locations' : `cards ${WORD[v]}`} (max 5)` : ''
}
