// War of Light: a DC set of its own, played instead of the base set's main deck (docs/games/dc-war-of-light.md). The
// Lantern Corps: six main colours, each with its keyword (Yellow Madness, Black Undying, Red Devour, White Resurrect,
// Blue Mill, Violet Delirium); Dredge and Tithe on Black, Red and White; three Black Lantern cards a colour, whose
// Black Lantern sides read their Evolve counters (#310). Each player's hero is a commander, called into play for Power (WL_COMMANDERS). Every card's effect
// is data (`wl`), run by src/utils/dc/wol.ts; the text says the same. Ids start with `wl`. Starters and Weaknesses are
// the base set's; Victory Points (3 Power each, never in the deck) are in the Kick's place.

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'
import { SR_ALL, SR_BOONS, SR_MASTERS } from './dcSaltroadCards'
import { WLB_VILLAINS } from './wolbVillains'

export type WlColour = 'yellow' | 'black' | 'red' | 'white' | 'blue' | 'violet' | 'orange' | 'indigo' | 'green'
  /** Saltroad's four Houses (data/dcSaltroadCards.ts), a ring: Wardens, Dunerunners, Embers, Ledgers */
  | 'wardens' | 'runners' | 'embers' | 'ledgers'
/** What the turn remembers (counts this turn, on your own turn). */
export type WlMem = 'madness' | 'pilePlay' | 'destroyed' | 'resurrect' | 'discHand' | 'milled' | 'undying' | 'undyingMore' | 'undyingAll'
  /** Saltroad: Mirages played, Offers made, Trails met, the most Water Unearthed at once, this turn */
  | 'miragePlayed' | 'offer' | 'trail' | 'unearthMax' | 'unearthLast'
export type WlCount =
  | { of: 'pileType'; type: DcCardType }
  /** card types in your discard pile, starters and Weaknesses too (Delirium's count) */
  | { of: 'pileTypes' }
  /** card types in your discard pile and Crypt together (The Zamarons, Delirium's own count) */
  | { of: 'pileCryptTypes' }
  | { of: 'crypt' }
  | { of: 'mem'; key: WlMem }
  /** Mill's count: cards that went from your deck or your hand into your discard pile this turn */
  | { of: 'mill' }
  | { of: 'last' }
  | { of: 'lastCost' }
  | { of: 'playedTypes' }
  | { of: 'foes' }
  /** the cards with Undying in your discard pile (William Hand) */
  | { of: 'pileUndying' }
  /** this card's Evolve counters (a Black Lantern side: one each time it's been destroyed, up to 5) */
  | { of: 'evolve' }
  /** Saltroad: the cards in your Caravan (not the Boon), other than this one */
  | { of: 'caravan'; self?: true }
  /** Saltroad: your Caravan cards with Water Cached on them */
  | { of: 'cachedCards' }
  /** War of Light Balanced: your Will */
  | { of: 'will' }
  /** War of Light Balanced: the cards with Recall in your discard pile */
  | { of: 'pileRecall' }
export type WlCond =
  /** Mill N: N or more cards went from your deck or your hand into your discard pile this turn */
  | { mill: number }
  /** Delirium X: X or more card types between your discard pile and Crypt (starters and Weaknesses count) */
  | { delirium: number }
  | { mem: WlMem; min?: number }
  | { handEmpty: true }
  | { played: DcCardType; min?: number }
  | { playedTypes: number }
  | { cryptMin: number }
  /** Tithe N: the cards in your Crypt cost N or more in total */
  | { tithe: number }
  /** this Black Lantern side has N or more Evolve counters */
  | { evolved: number }
  /** Saltroad, Align N: N or more cards of this card's House played this turn (a neighbouring House's count half) */
  | { align: number }
  /** Saltroad, Trail: the card played just before this one this turn is a Dunerunner card */
  | { trail: true }
  /** Saltroad: N or more cards in your Caravan */
  | { caravan: number }
  /** War of Light Balanced: you hold N or more Will */
  | { will: number }
  /** War of Light Balanced: you Recalled N or more cards at your last end-of-turn draw */
  | { recalled: number }
export type WlFoeOp =
  | { k: 'discardRandom'; n: number }
  | { k: 'mill'; n: number }
  | { k: 'weakness' }
  | { k: 'destroyOngoing' }
  | { k: 'bounceOngoing' }
  | { k: 'destroyTopIfCost' }
  | { k: 'stealDiscard' }
  | { k: 'topdeckStarter' }
  /** each foe puts a card of their choice from their hand on top of their deck (2026-11-10: an Attack that costs a turn's card, not the card) */
  | { k: 'topdeckHand' }
  /** each foe discards a card of their choice, or gains a Weakness (Terror Wave) */
  | { k: 'discardOrWeakness' }
  | { k: 'playTop' }
  | { k: 'destroyRandomHand' }
  | { k: 'destroyHighest' }
  | { k: 'destroyRandomOngoing' }
  | { k: 'weaknessPerOngoing' }
  /** a player with a commander in play gains a Weakness (Relic; commanders can't be destroyed) */
  | { k: 'weaknessIfCommander' }
  /** Agent Orange's First Appearance: a random card from each hand goes under him (st.wlHoard) */
  | { k: 'hoardSteal' }
  /** calling a commander costs 2 more for the rest of the game (Volthoom) */
  | { k: 'taxUp' }
  /** Saltroad, the Glutton Sands' Rising: the top card of each deck into its owner's Tomb */
  | { k: 'buryTop' }
  /** Saltroad, Sethakar's Rising: each player may Offer a card from their hand (Offer 0) */
  | { k: 'offerHand' }
  /** Saltroad, Hathrax's Rising: each player sends one of their Caravan cards to their discard pile */
  | { k: 'sendAwayCaravan' }
export type WlOp =
  | { k: 'power'; n?: number; per?: WlCount; max?: number; /** the count is divided by this, rounded down (Light of Life: for every 2 cards) */ div?: number }
  | { k: 'draw'; n: number; per?: WlCount; max?: number }
  | { k: 'surveil'; n: number }  | { k: 'mill'; n: number; per?: WlCount }
  /** Devour N: you may destroy a card from your hand or discard pile; if it cost N or more, `then` happens */
  | { k: 'devour'; n: number; then: WlOp[]; /** Saltroad: from your Caravan (a card holding no Water) instead */ from?: 'caravan' }
  /** Resurrect N: you may put a card costing N or less from any player's Crypt into your hand. A foe's goes back to
   *  their Crypt at the end of the turn unless `keep`; `foe`: only a foe's Crypt; `evolve`: N plus this card's Evolves */
  | { k: 'resurrect'; n: number; foe?: true; keep?: true; evolve?: true; /** War of Light Balanced: not this card, nor one Entombed this turn */ other?: true }
  | { k: 'discard'; n: number; may?: true; then?: WlOp[] }
  | { k: 'destroy'; from: 'hand' | 'pile' | 'both'; n: number; may?: true; exact?: true; then?: WlOp[] }
  | { k: 'take'; from: 'pile' | 'crypt'; n: number; to: 'hand' | 'top'; type?: DcCardType; may?: true }
  /** `after`: destroyed, to the bottom of the deck, back where it was (a Crypt card borrowed), or into the discard pile;
   *  `newType`: one card of each type a turn (Black Hand) */
  | { k: 'play'; from: 'pile' | 'crypt' | 'anyCrypt'; n: number; costMax?: number; type?: DcCardType; after: 'destroy' | 'bottom' | 'return' | 'pile' | 'stay'; may?: true; newType?: true }
  /** `plusLast`: the cost limit is the last card destroyed's cost plus this (Mera) */
  | { k: 'gain'; costMax: number; type?: DcCardType; to?: 'hand'; plusLast?: number }
  /** gain any of the top cards of the foes' discard piles (Agent Orange) */
  | { k: 'steal' }
  | { k: 'attack'; foe: WlFoeOp[] }
  | { k: 'eachFoe'; foe: WlFoeOp[] }
  | { k: 'if'; c: WlCond; then: WlOp[]; else?: WlOp[] }
  | { k: 'toTop'; n: number }
  | { k: 'svDiscount'; n: number }
  | { k: 'destroyInPlay' }
  /** this turn, more cards with Undying from your discard pile: `more` of them, or `all` (Kid Eternity, Necromancy) */
  | { k: 'undying'; more?: number; all?: true }
  /** destroy the card itself (a Defense once used: Red Lantern Oath) */
  | { k: 'destroySelf' }
  /** Saltroad, Mirage N: N Mirages from the stack into your hand */
  | { k: 'mirage'; n: number }
  | { k: 'omen'; n: number }
  /** Saltroad, Cache N: move N of your Water onto a Caravan card (at most 6 on a card); `bank`: the Water comes from
   *  the bank instead, and it isn't a Cache that sets off "when you Cache"; `self`: onto this card */
  | { k: 'cache'; n: number; bank?: true; self?: true }
  /** Saltroad, Unearth: gain all the Water Cached on your Caravan cards */
  | { k: 'unearth' }
  /** Saltroad, a Wardens Ward: this card, from your discard pile, into your Caravan */
  | { k: 'hitchSelf' }
  /** Saltroad, Kesh's Boon: another card of this House you played this turn back to your hand */
  | { k: 'recall'; house: WlColour }
  /** War of Light Balanced, Entomb N: you may put a card costing N or less from the Line-Up into your Crypt (it counts as
   *  destroyed: Will, Ember); its slot refills at the end of the turn */
  | { k: 'entomb'; n: number }
  /** War of Light Balanced: gain N Will (at most WLB_RULES.willMax) */
  | { k: 'will'; n: number }
  /** War of Light Balanced: discard N random cards from your own hand (a Super-Villain's passive) */
  | { k: 'discardRandom'; n: number }
/** When an Ongoing card's, a commander's or a pile card's passive goes off; `limit` times a turn (default 1), counted
 *  under `key` when triggers share a limit. `type` / `notType` check the card that set it off. */
export type WlWhen = 'turnStart' | 'discard' | 'destroyed' | 'resurrect' | 'mill' | 'pilePlay' | 'madness' | 'firstPlay' | 'play' | 'typesPlayed3'
  | 'surveil' | 'playHero' | 'playVillain'
  /** Saltroad: you hitch a card; you Offer (n: its cost); you Cache; you Unearth (n: the Water); you meet Trail */
  | 'hitch' | 'offer' | 'cache' | 'unearth' | 'trail'
  /** Lantern Forge (dcForgeLines.ts): you charge another card into your Battery; you Devour (n: the card's cost); you
   *  Dredge; a keyword (`kw`) is met on one of your cards */
  | 'charge' | 'devour' | 'dredge' | 'met'
  /** War of Light Balanced: you gain Will (n: how much); you Delve (n: the cost destroyed); you Entomb */
  | 'will' | 'delve' | 'entomb'
  /** War of Light Balanced: you play a Construct */
  | 'construct'
export interface WlTrigger { when: WlWhen; ops: WlOp[]; limit?: number; type?: DcCardType; notType?: DcCardType[]; min?: number; key?: string
  /** Emerald Dawn: only the nth time it is set off in a turn (Ra's al Ghul: the second play from the pile) */
  nth?: number
  /** Lantern Forge, `met`: which keyword */
  kw?: 'mill' | 'delirium' | 'tithe' | 'evolved'
  /** Saltroad: only a card of this House (a pair card is of both) sets it off; only a card costing this or less */
  house?: WlColour; costMax?: number }
/** An Ongoing card's (or a commander's) ability, used from the screen. */
export interface WlUse {
  cost: { k: 'discard'; type?: DcCardType } | { k: 'destroyHand' } | { k: 'destroyPile'; n: number } | { k: 'self' } | { k: 'topFromHand' } | { k: 'none' }
    /** War of Light Balanced: spend N Will */
    | { k: 'will'; n: number }
  ops: WlOp[]
  /** any number of times on your turn (else once each turn) */
  any?: true
  label: string
}
/** One line of a Balanced commander's unlock: cards you own (with a keyword, of a type, costing at least so much, or
 *  in your Crypt), or something you've done this game. */
export type WlbTerm = { n: number } & ({ own: WlbKw } | { type: DcCardType } | { cost: number } | { crypt: true } | { did: WlbDeed })
export type WlbDeed = 'madness' | 'construct' | 'surveil' | 'recall' | 'pilePlay' | 'delve' | 'entomb' | 'destroyed' | 'willSpent' | 'resurrect'

/** War of Light Balanced: what a commander's unlock counts among the cards you own outside your Crypt. */
export type WlbKw = 'madness' | 'undying' | 'recall' | 'delve' | 'will' | 'resurrect' | 'construct' | 'ember' | 'entomb'
/** War of Light Balanced, Delve: the plain effect is `fx`; Delve destroys any number of cards costing 1 or more from your
 *  discard pile (never a starter or a Weakness) and runs the top step whose `min` their total cost meets. */
export interface WlDelve { steps: { min: number; ops: WlOp[] }[] }
export type WlVp = 'madness' | 'undying' | 'mill' | 'delirium' | 'locations' | 'types'
export interface WlInfo {
  colour: WlColour
  fx?: WlOp[]
  madness?: WlOp[]
  /** Dredge N: when you would draw a card, you may instead destroy the top N cards of your deck and put this card
   *  from your discard pile into your hand */
  dredge?: number
  /** in play: your Devour effects happen if the card cost this much less than they say (Mera) */
  devourLess?: number
  /** in play: your Delirium effects need this many fewer card types (Violet Central Battery) */
  deliriumLess?: number
  /** in play: your Mill counts this many more cards (Aquaman) */
  millPlus?: number
  /** a Defense's effect once it's used to avoid an Attack */
  defend?: WlOp[]
  on?: WlTrigger[]
  /** while this card is in your discard pile */
  pile?: WlTrigger[]
  use?: WlUse
  /** Undying (#306): once each turn, one card with Undying may be played from your discard pile as if from your hand */
  undying?: true
  /** in play: this many more Undying plays each turn, or no limit (Scythe of Nekron, Black Hand) */
  undyingPlus?: number | 'all'
  /** in play: every card in your discard pile costing this or less has Undying (Black Central Battery) */
  undyingGrant?: number
  /** a Super-Villain's First Appearance, to every player */
  fa?: WlFoeOp[]
  /** end of the game: 1 VP for each card you own with this (up to 5) */
  vp?: WlVp
  /** a commander: this keyword goes off twice for its owner (Sinestro) */
  double?: 'madness'
  /** the role in its deck, for the workbook */
  role?: ('enabler' | 'payoff')[]
  /** Saltroad: a pair card's second House */
  pair?: WlColour
  /** Saltroad: it has a Caravan line (`on`), so it may be hitched instead of played; `caravanOnly`: it can only be hitched */
  caravan?: true
  caravanOnly?: true
  /** Saltroad: more camels while this is in your Caravan */
  camels?: number
  /** Saltroad: a Calamity's Omen toll, paid with its Water */
  toll?: number
  /** Saltroad: what a Calamity's passive does while it is risen (on top, face up), for the screen */
  risen?: string
  // ── War of Light Balanced (docs/games/dc-war-of-light-rework.md) ──
  /** Recall N: at your end-of-turn draw you may discard the top N cards of your deck instead of drawing one card; if you
   *  do, put this card from your discard pile into your hand */
  recall?: number
  /** in play: at your end-of-turn draw you may Recall this many more cards */
  recallPlus?: number
  /** in play: your Recall discards this many fewer cards (at least 1) */
  recallLess?: number
  /** Delve: the card's plain effect (fx), or Delve (see WlDelve) */
  delve?: WlDelve
  /** War of Light Balanced, a Construct: what it does if you play it once instead of building it */
  play?: WlOp[]
  /** in play: your Delve counts this much more cost */
  delvePlus?: number
  /** Will N: the card's plain effect (fx), or spend N Will for these ops instead */
  will?: { n: number; ops: WlOp[] }
  /** Ember: when this card is destroyed, these ops happen (its Power only on your own turn) */
  ember?: WlOp[]
  /** a commander: called only once you own `n` cards outside your Crypt carrying `kw` */
  /** `kw`: the commander's keyword (the bots and encoders read it). `terms`: what it asks for; without them, `n` cards with `kw`. */
  unlock?: { kw: WlbKw; n?: number; terms?: WlbTerm[] }
  /** War of Light Balanced, a Super-Villain: what it does for whoever's turn it is while it is the face-up top one
   *  (the same lines as `on`; its other passives are hooks in wolPassives.ts) */
  top?: WlTrigger[]
  /** in play (an owned Super-Villain too): the Battery holds this many more Constructs */
  slotsPlus?: number
}
/** Every key a WlInfo may hold: the overlay (wolPatch.ts) refuses any other. */
const WL_INFO_KEY_SET: Record<keyof WlInfo, true> = {
  colour: true, fx: true, play: true, madness: true, dredge: true, devourLess: true, deliriumLess: true, millPlus: true, defend: true, on: true,
  pile: true, use: true, undying: true, undyingPlus: true, undyingGrant: true, fa: true, vp: true, double: true, role: true, pair: true,
  caravan: true, caravanOnly: true, camels: true, toll: true, risen: true,
  recall: true, recallPlus: true, recallLess: true, delve: true, delvePlus: true, will: true, ember: true, unlock: true,
  top: true, slotsPlus: true,
}
export const WL_INFO_KEYS: readonly string[] = Object.keys(WL_INFO_KEY_SET)
/** A hero: drafted or dealt, it waits beside you as a commander (`cmd`, a card in WL_COMMANDERS) until called. */
export interface WlHero extends DcSuperHero { wl: { colour: WlColour; on: WlTrigger[] }; cmd: string }

type Opt = { attack?: true; defense?: true; ongoing?: true; blBack?: string; vp?: number | null }
/** Destroying a card of yours and bringing one back from your Crypt are "may" (the user, 2026-11-08): the text says so
 *  (wol.ts runs them as optional unless the destroy is an exact cost). */
const mayText = (t: string) => t
  .replace(/(^|\n|\. |— )Destroy (a card|up to)/g, (_, a, b) => a + (a === '— ' ? 'you may destroy ' : 'You may destroy ') + b)
  .replace(/(^|\n|\. |— )Put (a card|up to \w+ cards) from your Crypt/g, (_, a, b) => a + (a === '— ' ? 'you may put ' : 'You may put ') + b + ' from your Crypt')
  .replace(/Then put a card from your Crypt/g, 'Then you may put a card from your Crypt')
const card = (id: string, name: string, type: DcCardType, cost: number, copies: number, text: string, wl: WlInfo, o: Opt = {}): DcCard => ({
  id, name, type, cost, vp: o.vp === undefined ? (cost >= 6 ? 2 : 1) : o.vp, copies, text: mayText(text),
  ...(o.attack ? { attack: true as const } : {}), ...(o.defense ? { defense: true as const } : {}), ...(o.ongoing ? { ongoing: true as const } : {}),
  ...(o.blBack ? { blBack: o.blBack } : {}), wl,
})
const STAYS = 'When you play this card, leave it in front of you for the rest of the game.\n'
const P = (n: number): WlOp => ({ k: 'power', n })
const U = '\nUndying.'
const DEF = 'Defense: You may discard this card to avoid an Attack. If you do, '
const DRAW = (n: number): WlOp => ({ k: 'draw', n })
const MILL = (n: number): WlOp => ({ k: 'mill', n })
const SURV = (n: number): WlOp => ({ k: 'surveil', n })
const MILLIF = (n: number, then: WlOp[]): WlOp => ({ k: 'if', c: { mill: n }, then })
const DELI = (n: number, then: WlOp[]): WlOp => ({ k: 'if', c: { delirium: n }, then })
const TWO = (then: WlOp[]): WlOp => ({ k: 'if', c: { mem: 'discHand', min: 2 }, then })
const TITHE = (n: number, then: WlOp[]): WlOp => ({ k: 'if', c: { tithe: n }, then })
const DEV = (n: number, then: WlOp[]): WlOp => ({ k: 'devour', n, then })
const RES = (n: number): WlOp => ({ k: 'resurrect', n })
const EV: WlCount = { of: 'evolve' }
const WEAK: WlOp = { k: 'attack', foe: [{ k: 'weakness' }] }
const TOPHAND: WlOp = { k: 'attack', foe: [{ k: 'topdeckHand' }] }
const MAYDESTROY: WlOp = { k: 'destroy', from: 'hand', n: 1, may: true }

/** The main deck: 177 cards, 154 designs, the six colours about 30 each (#310: the whole-set rework). */
export const WL_MAIN_DECK: DcCard[] = [
  // ── Yellow · fear (the Sinestro Corps): discard from your hand. Madness. ──
  card('wlAmonSur', 'Amon Sur', 'villain', 3, 1, '+2 Power\nMadness — +1 Power and draw a card.', { colour: 'yellow', fx: [P(2)], madness: [P(1), DRAW(1)], role: ['payoff'] }, { blBack: 'wlBlAmonSur' }),
  card('wlYellowImpulse', 'Yellow Impulse', 'superPower', 2, 1, 'Surveil 2.\nMadness — Draw a card.', { colour: 'yellow', fx: [SURV(2)], madness: [DRAW(1)], role: ['enabler', 'payoff'] }),
  card('wlBlueBeetle', 'Blue Beetle', 'hero', 3, 1, '+2 Power\nMadness — +2 Power.', { colour: 'yellow', fx: [P(2)], madness: [P(2)], role: ['payoff'] }, { blBack: 'wlBlBlueBeetle' }),
  card('wlFirestorm', 'Firestorm', 'hero', 4, 1, '+1 Power\nMadness — Draw a card and +1 Power.', { colour: 'yellow', fx: [P(1)], madness: [DRAW(1), P(1)], role: ['payoff'] }, { blBack: 'wlBlFirestorm' }),
  card('wlFearGas', 'Fear Gas', 'superPower', 2, 2, '+1 Power\nMadness — +3 Power.', { colour: 'yellow', fx: [P(1)], madness: [P(3)], role: ['payoff'] }),
  card('wlDespotellis', 'Despotellis', 'villain', 2, 2, '+1 Power\nMadness — +2 Power and draw a card.', { colour: 'yellow', fx: [P(1)], madness: [P(2), DRAW(1)], role: ['payoff'] }),
  card('wlKryb', 'Kryb', 'villain', 2, 1, 'Draw a card, then discard a card.\nMadness — +1 Power.', { colour: 'yellow', fx: [DRAW(1), { k: 'discard', n: 1 }], madness: [P(1)], role: ['enabler', 'payoff'] }),
  card('wlRomatRu', 'Romat-Ru', 'villain', 2, 1, '+1 Power\n' + DEF + 'draw a card.\nMadness — +2 Power.', { colour: 'yellow', fx: [P(1)], defend: [DRAW(1)], madness: [P(2)], role: ['payoff'] }, { defense: true }),
  card('wlFearLantern', 'Fear Lantern', 'equipment', 2, 1, '+2 Power\nMadness — Draw a card.', { colour: 'yellow', fx: [P(2)], madness: [DRAW(1)], role: ['payoff'] }),
  card('wlScarecrow', 'Scarecrow', 'villain', 3, 2, 'Draw two cards, then discard two cards.', { colour: 'yellow', fx: [DRAW(2), { k: 'discard', n: 2 }], role: ['enabler'] }),
  card('wlYellowRing', 'Yellow Lantern Ring', 'equipment', 3, 2, 'You may discard a card. If you do, draw a card.\nMadness — +2 Power.', { colour: 'yellow', fx: [{ k: 'discard', n: 1, may: true, then: [DRAW(1)] }], madness: [P(2)], role: ['enabler', 'payoff'] }),
  card('wlSoranik', 'Soranik Natu', 'hero', 3, 2, "Draw a card, then discard a card.\nIf you've discarded two or more cards from your hand this turn, +2 Power.", { colour: 'yellow', fx: [DRAW(1), { k: 'discard', n: 1 }, TWO([P(2)])], role: ['enabler', 'payoff'] }),
  card('wlSlushh', 'Slushh', 'villain', 3, 1, '+2 Power\nYou may discard a card. If you do, +1 more Power.', { colour: 'yellow', fx: [P(2), { k: 'discard', n: 1, may: true, then: [P(1)] }], role: ['enabler'] }),
  card('wlWhisper', 'Parallax\'s Whisper', 'superPower', 5, 1, '+2 Power\nMadness — Draw two cards.', { colour: 'yellow', fx: [P(2)], madness: [DRAW(2)], role: ['payoff'] }),
  card('wlFearShield', 'Fear Shield', 'superPower', 3, 1, '+2 Power\n' + DEF + 'draw a card.', { colour: 'yellow', fx: [P(2)], defend: [DRAW(1)] }, { defense: true }),
  card('wlArkillo', 'Arkillo', 'villain', 4, 1, '+2 Power\nAttack: Each foe gains a Weakness.', { colour: 'yellow', fx: [P(2), WEAK] }, { attack: true }),
  card('wlTerrorWave', 'Terror Wave', 'superPower', 4, 1, '+2 Power\nAttack: Each foe discards a card or gains a Weakness (their choice).', { colour: 'yellow', fx: [P(2), { k: 'attack', foe: [{ k: 'discardOrWeakness' }] }] }, { attack: true }),
  card('wlLyssa', 'Lyssa Drak', 'villain', 5, 1, '+2 Power, and +1 Power for each card you\'ve discarded from your hand this turn (up to +4).', { colour: 'yellow', fx: [{ k: 'power', n: 2, per: { of: 'mem', key: 'discHand' }, max: 4 }], role: ['payoff'] }),
  card('wlBedovian', 'Bedovian', 'villain', 5, 1, '+2 Power\nIf you\'ve discarded two or more cards from your hand this turn, draw two cards.', { colour: 'yellow', fx: [P(2), TWO([DRAW(2)])], role: ['payoff'] }),
  card('wlBookOfParallax', 'Book of Parallax', 'equipment', 5, 1, STAYS + 'Ongoing: Discard a card: +1 Power. You may do this any number of times on your turn.', { colour: 'yellow', use: { cost: { k: 'discard' }, ops: [P(1)], any: true, label: 'Book of Parallax: discard a card, +1 Power' }, role: ['enabler'] }, { ongoing: true }),
  card('wlQward', 'Qward', 'location', 5, 1, STAYS + 'Ongoing: The first time you discard a card from your hand each turn, draw a card.', { colour: 'yellow', on: [{ when: 'discard', ops: [DRAW(1)] }], role: ['enabler'] }),
  card('wlYellowBattery', 'Yellow Central Battery', 'equipment', 6, 1, '+2 Power\n' + STAYS + 'Ongoing: Once each turn, discard a card: draw a card and +1 Power.', { colour: 'yellow', fx: [P(2)], use: { cost: { k: 'discard' }, ops: [DRAW(1), P(1)], label: 'Yellow Central Battery: discard a card, draw a card and +1 Power' }, role: ['enabler', 'payoff'] }, { ongoing: true }),
  card('wlMongul', 'Mongul', 'villain', 6, 1, '+3 Power\nAttack: Each foe gains a Weakness.\nIf you\'ve discarded two or more cards from your hand this turn, +1 more Power.', { colour: 'yellow', fx: [P(3), { k: 'attack', foe: [{ k: 'weakness' }] }, TWO([P(1)])], role: ['payoff'] }, { attack: true }),
  card('wlMaash', 'Maash', 'villain', 6, 1, '+3 Power\nIf you\'ve discarded two or more cards from your hand this turn, +3 more Power.', { colour: 'yellow', fx: [P(3), TWO([P(3)])], role: ['payoff'] }),
  card('wlFearIncarnate', 'Fear Incarnate', 'villain', 6, 1, '+3 Power\nMadness — Draw two cards.', { colour: 'yellow', fx: [P(3)], madness: [DRAW(2)], role: ['payoff'] }),

  // ── Black · death (the Black Lanterns): play from your discard pile. Undying (#306, in Rise's place): once each turn
  //    you may play one card with Undying from your discard pile, as if it were in your hand. ──
  card('wlBlackRing', 'Black Lantern Ring', 'equipment', 3, 2, '+2 Power' + U, { colour: 'black', fx: [P(2)], undying: true, role: ['payoff'] }),
  card('wlGentlemanGhost', 'Gentleman Ghost', 'villain', 2, 1, '+1 Power\nYou may put a card from your discard pile on top of your deck.' + U, { colour: 'black', fx: [P(1), { k: 'take', from: 'pile', n: 1, to: 'top', may: true }], undying: true, role: ['enabler', 'payoff'] }),
  card('wlUndyingWill', 'Undying Will', 'superPower', 3, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.' + U, { colour: 'black', fx: [P(1), MILL(2)], undying: true, role: ['enabler', 'payoff'] }),
  card('wlDarkSummons', 'Dark Summons', 'superPower', 3, 1, '+1 Power\nDredge 2.\nTithe 6 — +3 Power.', { colour: 'black', fx: [P(1), TITHE(6, [P(3)])], dredge: 2, role: ['enabler', 'payoff'] }),
  card('wlDeadman', 'Deadman', 'hero', 3, 1, '+1 Power\nSurveil 2.' + U, { colour: 'black', fx: [P(1), SURV(2)], undying: true, role: ['enabler', 'payoff'] }, { blBack: 'wlBlDeadman' }),
  card('wlTalia', 'Talia al Ghul', 'villain', 3, 2, '+2 Power\nIf you\'ve played a card from your discard pile this turn, +2 more Power.', { colour: 'black', fx: [P(2), { k: 'if', c: { mem: 'pilePlay' }, then: [P(2)] }], role: ['payoff'] }),
  card('wlResurrectionMan', 'Resurrection Man', 'hero', 3, 2, 'Draw two cards, then discard two cards.' + U, { colour: 'black', fx: [DRAW(2), { k: 'discard', n: 2 }], undying: true, role: ['enabler', 'payoff'] }),
  card('wlGraveChill', 'Grave Chill', 'superPower', 3, 1, '+1 Power\n' + DEF + 'surveil 2.' + U, { colour: 'black', fx: [P(1)], defend: [SURV(2)], undying: true }, { defense: true }),
  card('wlScar', 'Scar', 'villain', 5, 1, '+3 Power' + U, { colour: 'black', fx: [P(3)], undying: true, role: ['payoff'] }),
  card('wlGrundy', 'Solomon Grundy', 'villain', 4, 1, '+2 Power\nPut the top two cards of your deck into your discard pile.' + U, { colour: 'black', fx: [P(2), MILL(2)], undying: true, role: ['enabler', 'payoff'] }),
  card('wlDeathsEmbrace', 'Death\'s Embrace', 'superPower', 4, 1, '+2 Power\nDredge 2.\nTithe 7 — Draw a card.', { colour: 'black', fx: [P(2), TITHE(7, [DRAW(1)])], dredge: 2, role: ['enabler', 'payoff'] }),
  card('wlKidEternity', 'Kid Eternity', 'hero', 4, 1, '+1 Power\nYou may play a card costing 3 or less from your discard pile. Then it goes to the bottom of your deck.', { colour: 'black', fx: [P(1), { k: 'play', from: 'pile', n: 1, costMax: 3, after: 'bottom', may: true }], role: ['payoff'] }),
  card('wlWilliamHand', 'William Hand', 'villain', 4, 1, "+2 Power\nIf you've played a card from your discard pile this turn, you may put a card from your discard pile into your hand.", { colour: 'black', fx: [P(2), { k: 'if', c: { mem: 'pilePlay' }, then: [{ k: 'take', from: 'pile', n: 1, to: 'hand', may: true }] }], role: ['payoff'] }),
  card('wlBlackCorps', 'Black Lantern Corps', 'villain', 4, 1, '+2 Power\nAttack: Each foe puts a Punch or Vulnerability from their discard pile on top of their deck.', { colour: 'black', fx: [P(2), { k: 'attack', foe: [{ k: 'topdeckStarter' }] }] }, { attack: true }),
  card('wlMartianManhunter', 'Martian Manhunter', 'hero', 5, 1, '+2 Power and draw a card.' + U, { colour: 'black', fx: [P(2), DRAW(1)], undying: true, role: ['payoff'] }, { blBack: 'wlBlMartianManhunter' }),
  card('wlBlackSwarm', 'Black Lantern Swarm', 'villain', 5, 1, '+2 Power\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', { colour: 'black', fx: [P(2), { k: 'attack', foe: [{ k: 'playTop' }] }], role: ['payoff'] }, { attack: true }),
  card('wlSuperboy', 'Superboy', 'hero', 5, 1, '+3 Power' + U, { colour: 'black', fx: [P(3)], undying: true, role: ['payoff'] }, { blBack: 'wlBlSuperboy' }),
  card('wlPhantomStranger', 'Phantom Stranger', 'hero', 5, 1, 'Draw two cards.\nDredge 2.', { colour: 'black', fx: [DRAW(2)], dredge: 2, role: ['enabler'] }),
  card('wlLazarusPit', 'The Lazarus Pit', 'location', 5, 1, STAYS + 'Ongoing: Each time you play a card from your discard pile, +2 Power.', { colour: 'black', on: [{ when: 'pilePlay', ops: [P(2)], limit: 99 }], role: ['payoff'] }),
  card('wlRyut', 'Ryut', 'location', 5, 1, STAYS + 'Ongoing: Once each turn, you may put a card from your discard pile on top of your deck.', { colour: 'black', use: { cost: { k: 'none' }, ops: [{ k: 'take', from: 'pile', n: 1, to: 'top', may: true }], label: 'Ryut: put a card from your discard pile on top of your deck' }, role: ['enabler'] }),
  card('wlNecromancy', 'Necromancy', 'superPower', 4, 1, '+1 Power\nThis turn, you may play every card with Undying from your discard pile (no limit).', { colour: 'black', fx: [P(1), { k: 'undying', all: true }], role: ['payoff'] }),
  card('wlScythe', 'Scythe of Nekron', 'equipment', 5, 1, '+2 Power\n' + STAYS + 'Ongoing: Each turn, you may play a second card with Undying from your discard pile.', { colour: 'black', fx: [P(2)], undyingPlus: 1, role: ['payoff'] }, { ongoing: true }),
  card('wlBlackBattery', 'Black Central Battery', 'equipment', 6, 1, '+2 Power\n' + STAYS + 'Ongoing: Every card in your discard pile costing 3 or less has Undying.', { colour: 'black', fx: [P(2)], undyingGrant: 3, role: ['enabler'] }, { ongoing: true }),
  card('wlBlackestNight', 'The Blackest Night', 'superPower', 7, 1, '+4 Power' + U, { colour: 'black', fx: [P(4)], undying: true, role: ['payoff'] }),
  card('wlBookOfTheBlack', 'Book of the Black', 'equipment', 6, 1, '+3 Power\nDredge 3.', { colour: 'black', fx: [P(3)], dredge: 3, role: ['enabler'] }),

  // ── Red · rage (the Red Lanterns): destroy for value. Fallen. ──
  card('wlBloodRage', 'Blood Rage', 'superPower', 2, 2, '+1 Power\nDevour 3 — +3 Power.', { colour: 'red', fx: [P(1), DEV(3, [P(3)])], role: ['enabler', 'payoff'] }),
  card('wlDexStarr', 'Dex-Starr', 'villain', 2, 2, '+1 Power\nDevour 1 — Draw a card.', { colour: 'red', fx: [P(1), DEV(1, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlGravedigger', 'Gravedigger', 'hero', 2, 2, '+1 Power\nIf you have five or more cards in your Crypt, +2 more Power.', { colour: 'red', fx: [P(1), { k: 'if', c: { cryptMin: 5 }, then: [P(2)] }], role: ['payoff'] }),
  card('wlVeon', 'Veon', 'villain', 2, 1, '+1 Power\nDredge 2.', { colour: 'red', fx: [P(1)], dredge: 2, role: ['enabler'] }),
  card('wlRagePlasma', 'Rage Plasma', 'superPower', 2, 1, '+1 Power\nDevour 2 — +2 Power.', { colour: 'red', fx: [P(1), DEV(2, [P(2)])], role: ['enabler', 'payoff'] }),
  card('wlRazer', 'Razer', 'hero', 3, 1, '+2 Power\nDevour 2 — Draw a card.', { colour: 'red', fx: [P(2), DEV(2, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlBleez', 'Bleez', 'villain', 4, 1, '+2 Power\nDevour 4 — Draw two cards.', { colour: 'red', fx: [P(2), DEV(4, [DRAW(2)])], role: ['enabler', 'payoff'] }),
  card('wlSkallox', 'Skallox', 'villain', 3, 1, '+1 Power\nDredge 2.\nTithe 6 — +3 Power.', { colour: 'red', fx: [P(1), TITHE(6, [P(3)])], dredge: 2, role: ['enabler', 'payoff'] }),
  card('wlLaira', 'Laira', 'hero', 4, 1, '+2 Power\n' + DEF + 'draw a card, then you may destroy a card in your hand.', { colour: 'red', fx: [P(2)], defend: [DRAW(1), MAYDESTROY], role: ['enabler'] }, { defense: true }),
  card('wlVice', 'Vice', 'villain', 4, 1, '+1 Power\nDevour 2 — +3 Power.', { colour: 'red', fx: [P(1), DEV(2, [P(3)])], role: ['enabler', 'payoff'] }),
  card('wlBloodPact', 'Blood Pact', 'superPower', 3, 1, 'Devour 3 — Draw two cards.', { colour: 'red', fx: [DEV(3, [DRAW(2)])], role: ['enabler', 'payoff'] }),
  card('wlRedRing', 'Red Lantern Ring', 'equipment', 3, 2, '+1 Power\nDredge 2.\nTithe 6 — Draw a card.', { colour: 'red', fx: [P(1), TITHE(6, [DRAW(1)])], dredge: 2, role: ['enabler', 'payoff'] }),
  card('wlRedOath', 'Red Lantern Oath', 'superPower', 3, 1, '+2 Power\nDefense: You may destroy this card to avoid an Attack. If you do, draw a card.', { colour: 'red', fx: [P(2)], defend: [{ k: 'destroySelf' }, DRAW(1)] }, { defense: true }),
  card('wlHawk', 'Hawk', 'hero', 4, 1, '+2 Power\nDevour 2 — +1 Power.', { colour: 'red', fx: [P(2), DEV(2, [P(1)])], role: ['enabler', 'payoff'] }, { blBack: 'wlBlHawk' }),
  card('wlIce', 'Ice', 'hero', 3, 1, '+2 Power\nDevour 1 — +1 Power.', { colour: 'red', fx: [P(2), DEV(1, [P(1)])], role: ['enabler', 'payoff'] }, { blBack: 'wlBlIce' }),
  card('wlGuyRed', 'Guy Gardner, Red Lantern', 'hero', 4, 1, '+2 Power\nTithe 8 — +2 Power and draw a card.', { colour: 'red', fx: [P(2), TITHE(8, [P(2), DRAW(1)])], role: ['payoff'] }),
  card('wlBloodAltar', 'Blood Altar', 'villain', 5, 1, STAYS + 'Ongoing: Destroy a card in your hand: +Power equal to its cost (up to +4). Once each turn.', { colour: 'red', use: { cost: { k: 'destroyHand' }, ops: [{ k: 'power', per: { of: 'lastCost' }, max: 4 }], label: 'Blood Altar: destroy a card in your hand, +Power equal to its cost' }, role: ['enabler'] }, { ongoing: true }),
  card('wlZox', 'Zilius Zox', 'villain', 4, 1, '+2 Power\nAttack: Each foe discards the top card of their deck. If its cost is 1 or more, it\'s destroyed.', { colour: 'red', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyTopIfCost' }] }] }, { attack: true }),
  card('wlRageLantern', 'Lantern of Rage', 'equipment', 4, 1, '+2 Power\nDredge 3.', { colour: 'red', fx: [P(2)], dredge: 3, role: ['enabler'] }),
  card('wlRatchet', 'Ratchet', 'villain', 5, 1, '+3 Power\nDevour 4 — Draw two cards.', { colour: 'red', fx: [P(3), DEV(4, [DRAW(2)])], role: ['enabler', 'payoff'] }, { blBack: 'wlBlRatchet' }),
  card('wlAtrocitusFury', 'Atrocitus\'s Fury', 'superPower', 5, 1, '+1 Power\nDevour 3 — +4 Power.', { colour: 'red', fx: [P(1), DEV(3, [P(4)])], role: ['enabler', 'payoff'] }),
  card('wlYsmault', 'Ysmault', 'location', 5, 1, STAYS + 'Ongoing: Once each turn, destroy a card in your hand: gain a card costing up to 2 more than it.', { colour: 'red', use: { cost: { k: 'destroyHand' }, ops: [{ k: 'gain', costMax: 0, plusLast: 2 }], label: 'Ysmault: destroy a card in your hand, gain a card costing up to 2 more' }, role: ['enabler'] }),
  card('wlRedBattery', 'Red Central Battery', 'equipment', 5, 1, '+2 Power\n' + STAYS + 'Ongoing: The first time a card of yours is destroyed during each of your turns, draw a card.', { colour: 'red', fx: [P(2)], on: [{ when: 'destroyed', ops: [DRAW(1)] }], role: ['payoff'] }, { ongoing: true }),
  card('wlAtrocitus', 'Atrocitus', 'villain', 6, 1, '+3 Power\nDevour 3 — Attack: Each foe gains a Weakness.', { colour: 'red', fx: [P(3), DEV(3, [WEAK])], role: ['enabler', 'payoff'] }, { attack: true }),
  card('wlWrath', 'Wrath of the Red', 'superPower', 6, 1, '+3 Power\nDevour 4 — +3 Power and draw a card.', { colour: 'red', fx: [P(3), DEV(4, [P(3), DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlRageEternal', 'Rage Eternal', 'superPower', 6, 1, '+3 Power\nTithe 12 — +5 Power.', { colour: 'red', fx: [P(3), TITHE(12, [P(5)])], role: ['payoff'] }),

  // ── White · life (the White Lantern): bring cards back from your Crypt. Reborn. ──
  card('wlLastRites', 'Last Rites', 'superPower', 2, 2, '+1 Power\nDredge 2.', { colour: 'white', fx: [P(1)], dredge: 2, role: ['enabler'] }),
  card('wlMartyrsLight', 'Martyr\'s Light', 'superPower', 2, 1, '+1 Power\nResurrect 2.', { colour: 'white', fx: [P(1), RES(2)], role: ['payoff'] }),
  card('wlLifeSpark', 'Spark of Life', 'superPower', 2, 1, '+1 Power\nDredge 1.\nTithe 4 — Draw a card.', { colour: 'white', fx: [P(1), TITHE(4, [DRAW(1)])], dredge: 1, role: ['enabler', 'payoff'] }),
  card('wlWhiteLight', 'White Light', 'superPower', 3, 2, 'Resurrect 3.', { colour: 'white', fx: [RES(3)], role: ['payoff'] }),
  card('wlWhiteRing', 'White Lantern Ring', 'equipment', 3, 2, '+1 Power\nDredge 2.\nTithe 6 — +3 Power.', { colour: 'white', fx: [P(1), TITHE(6, [P(3)])], dredge: 2, role: ['enabler', 'payoff'] }),
  card('wlJasonTodd', 'Jason Todd', 'hero', 3, 2, '+1 Power\nResurrect 2.', { colour: 'white', fx: [P(1), RES(2)], role: ['payoff'] }, { blBack: 'wlBlJasonTodd' }),
  card('wlOsiris', 'Osiris', 'hero', 3, 1, '+2 Power\n' + DEF + 'draw a card.', { colour: 'white', fx: [P(2)], defend: [DRAW(1)] }, { defense: true }),
  card('wlSecondChance', 'Second Chance', 'superPower', 3, 1, 'You may destroy a card in your hand. If you do, Resurrect 4.', { colour: 'white', fx: [{ k: 'destroy', from: 'hand', n: 1, may: true, then: [RES(4)] }], role: ['enabler', 'payoff'] }),
  card('wlGrace', 'Entity\'s Grace', 'superPower', 4, 1, '+2 Power\n' + DEF + 'draw a card, then you may destroy a card in your hand.', { colour: 'white', fx: [P(2)], defend: [DRAW(1), MAYDESTROY], role: ['enabler'] }, { defense: true }),
  card('wlPossession', 'Ghostly Possession', 'superPower', 4, 1, "+2 Power\nResurrect 4 from a foe's Crypt.", { colour: 'white', fx: [P(2), { k: 'resurrect', n: 4, foe: true }], role: ['payoff'] }),
  card('wlSwampThing', 'Swamp Thing', 'hero', 4, 1, 'Resurrect 3.\nTithe 7 — +2 Power.', { colour: 'white', fx: [RES(3), TITHE(7, [P(2)])], role: ['payoff'] }),
  card('wlLifeEquation', 'The Life Equation', 'superPower', 4, 1, '+2 Power\nTithe 8 — Draw two cards.', { colour: 'white', fx: [P(2), TITHE(8, [DRAW(2)])], role: ['payoff'] }),
  card('wlRestoration', 'Restoration', 'superPower', 4, 1, 'Resurrect 4. Then Resurrect 4 again.', { colour: 'white', fx: [RES(4), RES(4)], role: ['payoff'] }),
  card('wlAquamanReborn', 'Aquaman', 'hero', 5, 1, '+1 Power\nResurrect 3. Then Resurrect 3 again.', { colour: 'white', fx: [P(1), RES(3), RES(3)], role: ['payoff'] }, { blBack: 'wlBlAquaman' }),
  card('wlMaxLord', 'Maxwell Lord', 'villain', 5, 1, '+2 Power\nAttack: Each foe puts a card from their hand on top of their deck.', { colour: 'white', fx: [P(2), TOPHAND] }, { attack: true }),
  card('wlBrightestDay', 'Brightest Day', 'superPower', 5, 1, '+2 Power\nResurrect 5.', { colour: 'white', fx: [P(2), RES(5)], role: ['payoff'] }),
  card('wlPurify', 'Purify', 'superPower', 5, 1, '+2 Power\nAttack: Each foe gains a Weakness.', { colour: 'white', fx: [P(2), WEAK] }, { attack: true }),
  card('wlLifeEntity', 'The Life Entity', 'location', 5, 1, STAYS + 'Ongoing: The first time you Resurrect a card each turn, draw a card.', { colour: 'white', on: [{ when: 'resurrect', ops: [DRAW(1)] }], role: ['payoff'] }),
  card('wlStarCity', 'Star City Forest', 'location', 5, 1, STAYS + 'Ongoing: At the start of your turn, you may Resurrect 2.', { colour: 'white', on: [{ when: 'turnStart', ops: [RES(2)] }], role: ['enabler'] }),
  card('wlWhiteBattery', 'White Power Battery', 'equipment', 5, 1, '+2 Power\n' + STAYS + 'Ongoing: Once each turn, you may discard a card to Resurrect 4.', { colour: 'white', fx: [P(2)], use: { cost: { k: 'discard' }, ops: [RES(4)], label: 'White Power Battery: discard a card, Resurrect 4' }, role: ['enabler'] }, { ongoing: true }),
  card('wlSupermanE2', 'Superman of Earth-2', 'hero', 6, 1, '+3 Power\nDraw a card.', { colour: 'white', fx: [P(3), DRAW(1)], role: ['payoff'] }, { blBack: 'wlBlSuperman' }),
  card('wlHalReborn', 'Hal Jordan Reborn', 'hero', 6, 1, '+2 Power\nResurrect 6. If it\'s a foe\'s card, it stays yours.', { colour: 'white', fx: [P(2), { k: 'resurrect', n: 6, keep: true }], role: ['payoff'] }),
  card('wlLightOfLife', 'Light of Life', 'equipment', 6, 1, '+2 Power, and +1 Power for every 2 cards in your Crypt (up to +4).', { colour: 'white', fx: [{ k: 'power', n: 2, per: { of: 'crypt' }, div: 2, max: 4 }], role: ['payoff'] }),
  card('wlResurrection', 'Resurrection', 'superPower', 6, 1, '+2 Power\n' + STAYS + 'Ongoing: The first time a card of yours is destroyed each turn, Resurrect 3.', { colour: 'white', fx: [P(2)], on: [{ when: 'destroyed', ops: [RES(3)] }], role: ['payoff'] }, { ongoing: true }),
  card('wlBookOfLife', 'Book of Life', 'equipment', 6, 1, 'Draw two cards.\nResurrect 3.', { colour: 'white', fx: [DRAW(2), RES(3)], role: ['payoff'] }),

  // ── Blue · hope (the Blue Lanterns): cards into your discard pile this turn. Mill. ──
  card('wlBlueRing', 'Blue Lantern Ring', 'equipment', 2, 2, 'Surveil 2.\nMill 3 — +2 Power.', { colour: 'blue', fx: [SURV(2), MILLIF(3, [P(2)])], role: ['enabler', 'payoff'] }),
  card('wlHopeFlare', 'Hope Flare', 'superPower', 2, 2, '+1 Power\nPut the top card of your deck into your discard pile.\nMill 3 — Draw a card.', { colour: 'blue', fx: [P(1), MILL(1), MILLIF(3, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlRisingHope', 'Rising Hope', 'superPower', 2, 1, 'Put the top two cards of your deck into your discard pile.\nMill 3 — +3 Power.', { colour: 'blue', fx: [MILL(2), MILLIF(3, [P(3)])], role: ['enabler', 'payoff'] }),
  card('wlTrickster', 'Trickster', 'villain', 3, 1, '+1 Power\nSurveil 2.\n' + DEF + 'draw a card and surveil 2.', { colour: 'blue', fx: [P(1), SURV(2)], defend: [DRAW(1), SURV(2)], role: ['enabler'] }, { defense: true }),
  card('wlElongatedMan', 'Elongated Man', 'hero', 3, 1, '+1 Power\nMill 2 — +2 Power.', { colour: 'blue', fx: [P(1), MILLIF(2, [P(2)])], role: ['payoff'] }, { blBack: 'wlBlElongatedMan' }),
  card('wlSaintWalker', 'Saint Walker', 'hero', 3, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.\nMill 4 — Draw a card.', { colour: 'blue', fx: [P(1), MILL(2), MILLIF(4, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlJade', 'Jade', 'hero', 3, 1, '+2 Power\nSurveil 1.', { colour: 'blue', fx: [P(2), SURV(1)], role: ['enabler'] }, { blBack: 'wlBlJade' }),
  card('wlShadowThief', 'Shadow Thief', 'villain', 3, 1, '+1 Power\nDraw a card.\nMill 3 — +2 Power.', { colour: 'blue', fx: [P(1), DRAW(1), MILLIF(3, [P(2)])], role: ['payoff'] }),
  card('wlMirrorMaster', 'Mirror Master', 'villain', 3, 1, '+1 Power\nEach foe puts the top two cards of their deck into their discard pile.\nMill 2 — +2 Power.', { colour: 'blue', fx: [P(1), { k: 'eachFoe', foe: [{ k: 'mill', n: 2 }] }, MILLIF(2, [P(2)])], role: ['payoff'] }),
  card('wlHopeLantern', 'Lantern of Hope', 'equipment', 3, 1, '+1 Power\nSurveil 1.\nMill 3 — Draw a card.', { colour: 'blue', fx: [P(1), SURV(1), MILLIF(3, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlForesight', 'Foresight', 'superPower', 4, 1, '+2 Power\n' + DEF + 'draw a card and surveil 2.', { colour: 'blue', fx: [P(2)], defend: [DRAW(1), SURV(2)] }, { defense: true }),
  card('wlPrecognition', 'Precognition', 'superPower', 3, 1, STAYS + 'Ongoing: Each time you surveil, +1 Power (up to +2 a turn).', { colour: 'blue', on: [{ when: 'surveil', ops: [P(1)], limit: 2 }], role: ['payoff'] }, { ongoing: true }),
  card('wlEbbingHope', 'Ebbing Hope', 'superPower', 3, 1, STAYS + 'Ongoing: At the start of your turn, surveil 1.', { colour: 'blue', on: [{ when: 'turnStart', ops: [SURV(1)] }], role: ['enabler'] }, { ongoing: true }),
  card('wlWarth', 'Brother Warth', 'hero', 4, 1, '+2 Power\nMill 4 — +3 more Power.', { colour: 'blue', fx: [P(2), MILLIF(4, [P(3)])], role: ['payoff'] }),
  card('wlSayd', 'Sayd', 'hero', 4, 1, 'Each player puts the top two cards of their deck into their discard pile.\nMill 3 — Draw two cards.', { colour: 'blue', fx: [MILL(2), { k: 'eachFoe', foe: [{ k: 'mill', n: 2 }] }, MILLIF(3, [DRAW(2)])], role: ['enabler', 'payoff'] }),
  card('wlWeatherWizard', 'Weather Wizard', 'villain', 4, 1, '+2 Power\nSurveil 2.', { colour: 'blue', fx: [P(2), SURV(2)], role: ['enabler'] }),
  card('wlWarthStaff', 'Warth\'s Staff', 'equipment', 4, 1, '+2 Power\nSurveil 1.\nAttack: Each foe puts a card from their hand on top of their deck.', { colour: 'blue', fx: [P(2), SURV(1), { k: 'attack', foe: [{ k: 'topdeckHand' }] }] }, { attack: true }),
  card('wlGanthet', 'Ganthet', 'hero', 5, 1, 'Surveil 3. +1 Power for each card you put into your discard pile this way.', { colour: 'blue', fx: [SURV(3), { k: 'power', per: { of: 'last' } }], role: ['enabler', 'payoff'] }),
  card('wlBlueFlash', 'The Flash, Blue Lantern', 'hero', 5, 1, '+2 Power\nPut the top three cards of your deck into your discard pile.', { colour: 'blue', fx: [P(2), MILL(3)], role: ['enabler'] }, { blBack: 'wlBlFlash' }),
  card('wlCaptainCold', 'Captain Cold', 'villain', 5, 1, '+2 Power\nAttack: Each foe puts the top two cards of their deck into their discard pile, then puts a card from their hand on top of their deck.', { colour: 'blue', fx: [P(2), { k: 'attack', foe: [{ k: 'mill', n: 2 }, { k: 'topdeckHand' }] }] }, { attack: true }),
  card('wlReverseFlash', 'Reverse-Flash', 'villain', 5, 1, '+2 Power\nSurveil 3.\nMill 5 — Draw two cards.', { colour: 'blue', fx: [P(2), SURV(3), MILLIF(5, [DRAW(2)])], role: ['enabler', 'payoff'] }),
  card('wlWellspring', 'Wellspring of Hope', 'superPower', 5, 1, '+1 Power, and +1 Power for each card that went from your deck or your hand into your discard pile this turn (up to +5).', { colour: 'blue', fx: [{ k: 'power', n: 1, per: { of: 'mill' }, max: 5 }], role: ['payoff'] }),
  card('wlOdym', 'Odym', 'location', 5, 1, STAYS + 'Ongoing: Once each turn, you may put the top two cards of your deck into your discard pile. If you do, draw a card.', { colour: 'blue', use: { cost: { k: 'none' }, ops: [MILL(2), DRAW(1)], label: 'Odym: put the top two cards of your deck into your discard pile, then draw a card' }, role: ['enabler'] }),
  card('wlBlueBattery', 'Blue Central Battery', 'equipment', 5, 1, '+2 Power\n' + STAYS + 'Ongoing: The first time 3 or more cards go from your deck to your discard pile in a turn, draw two cards.', { colour: 'blue', fx: [P(2)], on: [{ when: 'mill', min: 3, ops: [DRAW(2)] }], role: ['payoff'] }, { ongoing: true }),
  card('wlStarro', 'Starro', 'villain', 6, 1, '+2 Power\nSurveil 2.\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', { colour: 'blue', fx: [P(2), SURV(2), { k: 'attack', foe: [{ k: 'playTop' }] }] }, { attack: true }),
  card('wlAdara', 'Adara', 'superPower', 6, 1, '+3 Power\nMill 5 — +4 more Power.', { colour: 'blue', fx: [P(3), MILLIF(5, [P(4)])], role: ['payoff'] }),
  card('wlTomeOfOa', 'Tome of the Guardians', 'equipment', 6, 1, '+3 Power\nMill 4 — Draw two cards.', { colour: 'blue', fx: [P(3), MILLIF(4, [DRAW(2)])], role: ['payoff'] }),

  // ── Violet · love (the Star Sapphires): discard and mill in bulk. Delirium. ──
  card('wlSapphireRing', 'Star Sapphire Ring', 'equipment', 2, 2, 'You may discard a card. If you do, draw a card.\nDelirium 3 — +2 Power.', { colour: 'violet', fx: [{ k: 'discard', n: 1, may: true, then: [DRAW(1)] }, DELI(3, [P(2)])], role: ['enabler', 'payoff'] }),
  card('wlPriestess', 'Zamaron Priestess', 'hero', 2, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.', { colour: 'violet', fx: [P(1), MILL(2)], role: ['enabler'] }),
  card('wlHeartbreak', 'Heartbreak', 'superPower', 2, 1, 'Discard a card, then put the top card of your deck into your discard pile.\nDelirium 3 — +3 Power.', { colour: 'violet', fx: [{ k: 'discard', n: 1 }, MILL(1), DELI(3, [P(3)])], role: ['enabler', 'payoff'] }),
  card('wlSapphireGaze', 'Sapphire Gaze', 'superPower', 2, 1, 'Surveil 2.\n' + DEF + 'draw a card, then put the top two cards of your deck into your discard pile.\nDelirium 3 — +2 Power.', { colour: 'violet', fx: [SURV(2), DELI(3, [P(2)])], defend: [DRAW(1), MILL(2)], role: ['enabler', 'payoff'] }, { defense: true }),
  card('wlCarol', 'Carol Ferris', 'hero', 3, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.\nDelirium 3 — Draw a card.', { colour: 'violet', fx: [P(1), MILL(2), DELI(3, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlDove', 'Dove', 'hero', 3, 1, '+2 Power\nDelirium 3 — Draw a card.', { colour: 'violet', fx: [P(2), DELI(3, [DRAW(1)])], role: ['payoff'] }, { blBack: 'wlBlDove' }),
  card('wlFatalDevotion', 'Fatal Devotion', 'superPower', 3, 1, '+1 Power\nYou may discard a card. If you do, +2 Power.\nDelirium 3 — Draw a card.', { colour: 'violet', fx: [P(1), { k: 'discard', n: 1, may: true, then: [P(2)] }, DELI(3, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlJillian', 'Jillian Pearlman', 'hero', 3, 1, '+1 Power\nYou may discard up to two cards. +1 Power for each.', { colour: 'violet', fx: [P(1), { k: 'discard', n: 2, may: true, then: [{ k: 'power', per: { of: 'last' } }] }], role: ['enabler'] }),
  card('wlCocoon', 'Sapphire Cocoon', 'equipment', 3, 1, '+1 Power\nPut the top three cards of your deck into your discard pile.', { colour: 'violet', fx: [P(1), MILL(3)], role: ['enabler'] }),
  card('wlMemory', 'Sapphire Memory', 'superPower', 3, 1, '+1 Power\nYou may put a card from your discard pile into your hand. Then discard a card.', { colour: 'violet', fx: [P(1), { k: 'take', from: 'pile', n: 1, to: 'hand', may: true }, { k: 'discard', n: 1 }], role: ['enabler'] }),
  card('wlUnrequited', 'Unrequited', 'superPower', 3, 1, '+1 Power\nIf you\'ve discarded two or more cards from your hand this turn, draw two cards.', { colour: 'violet', fx: [P(1), TWO([DRAW(2)])], role: ['payoff'] }),
  card('wlVioletShield', 'Violet Shield', 'superPower', 3, 1, '+2 Power\n' + DEF + 'draw a card, then put the top two cards of your deck into your discard pile.', { colour: 'violet', fx: [P(2)], defend: [DRAW(1), MILL(2)] }, { defense: true }),
  card('wlHawkgirl', 'Hawkgirl', 'hero', 4, 1, '+2 Power\nDelirium 3 — Draw a card.', { colour: 'violet', fx: [P(2), DELI(3, [DRAW(1)])], role: ['payoff'] }, { blBack: 'wlBlHawkgirl' }),
  card('wlMiri', 'Miri Riam', 'hero', 4, 1, '+2 Power\nDelirium 3 — Put a card from your discard pile into your hand.', { colour: 'violet', fx: [P(2), DELI(3, [{ k: 'take', from: 'pile', n: 1, to: 'hand' }])], role: ['payoff'] }),
  card('wlDeborah', 'Deborah Camille Darnell', 'villain', 4, 1, 'Draw two cards, then discard two cards.\nDelirium 3 — +2 Power.', { colour: 'violet', fx: [DRAW(2), { k: 'discard', n: 2 }, DELI(3, [P(2)])], role: ['enabler', 'payoff'] }, { blBack: 'wlBlDeborah' }),
  card('wlEmbrace', 'Love\'s Embrace', 'superPower', 4, 1, '+2 Power\nDelirium 3 — +3 more Power.', { colour: 'violet', fx: [P(2), DELI(3, [P(3)])], role: ['payoff'] }),
  card('wlFatality', 'Fatality', 'villain', 4, 1, '+2 Power\nDelirium 3 — Attack: Each foe puts a card from their hand on top of their deck.', { colour: 'violet', fx: [P(2), DELI(3, [{ k: 'attack', foe: [{ k: 'topdeckHand' }] }])], role: ['payoff'] }, { attack: true }),
  card('wlJealousy', 'Jealousy', 'superPower', 4, 1, '+2 Power\nAttack: Each foe puts a card from their hand on top of their deck.', { colour: 'violet', fx: [P(2), TOPHAND] }, { attack: true }),
  card('wlAgapo', 'Queen Aga\'po', 'villain', 5, 1, 'You may discard up to three cards. Draw that many cards, and +1 Power for each card discarded.', { colour: 'violet', fx: [{ k: 'discard', n: 3, may: true, then: [{ k: 'draw', n: 0, per: { of: 'last' } }, { k: 'power', n: 0, per: { of: 'last' } }] }], role: ['enabler'] }),
  card('wlZamarons', 'The Zamarons', 'villain', 5, 1, '+1 Power for each card type in your discard pile and Crypt (up to +5).', { colour: 'violet', fx: [{ k: 'power', per: { of: 'pileCryptTypes' }, max: 5 }], role: ['payoff'] }),
  card('wlPredator', 'The Predator', 'villain', 5, 1, '+3 Power\nSurveil 2.\nDelirium 4 — Attack: Each foe gains a Weakness.', { colour: 'violet', fx: [P(3), SURV(2), DELI(4, [WEAK])], role: ['payoff'] }, { attack: true }),
  card('wlZamaron', 'Zamaron', 'location', 5, 1, STAYS + 'Ongoing: Once each turn: draw two cards, then discard two cards.', { colour: 'violet', use: { cost: { k: 'none' }, ops: [DRAW(2), { k: 'discard', n: 2 }], label: 'Zamaron: draw two cards, then discard two' }, role: ['enabler'] }),
  card('wlChamber', 'Crystal Chamber', 'location', 4, 1, STAYS + 'Ongoing: At the start of your turn, put the top two cards of your deck into your discard pile.', { colour: 'violet', on: [{ when: 'turnStart', ops: [MILL(2)] }], role: ['enabler'] }),
  card('wlVioletBattery', 'Violet Central Battery', 'equipment', 6, 1, '+2 Power\n' + STAYS + 'Ongoing: Your Delirium effects need one fewer card type.', { colour: 'violet', fx: [P(2)], deliriumLess: 1, role: ['payoff'] }, { ongoing: true }),
  card('wlLoveConquers', 'Love Conquers All', 'superPower', 6, 1, '+3 Power\nDelirium 4 — Draw two cards.', { colour: 'violet', fx: [P(3), DELI(4, [DRAW(2)])], role: ['payoff'] }),
  card('wlZamaronCrystal', 'The Heart of Zamaron', 'equipment', 6, 1, '+3 Power\nPut the top two cards of your deck into your discard pile.\nDelirium 4 — +2 more Power.', { colour: 'violet', fx: [P(3), MILL(2), DELI(4, [P(2)])], role: ['payoff'] }),
]

/** The Black Lantern sides, three a colour (#310): never in the main deck. A front destroyed flips to its Black Lantern
 *  side and goes into its owner's discard pile. The Black Lantern side destroyed goes into the Crypt with an Evolve
 *  counter (up to 5); Resurrect brings it back still Black Lantern, with its counters. Each side is stronger than its front
 *  once flipped (the user, 2026-11-14). */
const back = (id: string, front: string, name: string, colour: WlColour, cost: number, text: string, wl: Omit<WlInfo, 'colour'>, o: Opt = {}): DcCard =>
  ({ ...card(id, 'Black Lantern ' + name, 'villain', cost, 0, text, { colour, ...wl }, o), blFront: front })
const EVP = (n = 0): WlOp => ({ k: 'power', n, per: EV, max: 5 })
export const WL_BACKS: DcCard[] = [
  back('wlBlFirestorm', 'wlFirestorm', 'Firestorm', 'yellow', 4, '+2 Power, and +1 Power for each Evolve.\nMadness — Draw a card.', { fx: [EVP(2)], madness: [DRAW(1)] }),
  back('wlBlBlueBeetle', 'wlBlueBeetle', 'Blue Beetle', 'yellow', 3, '+2 Power\nDraw a card for each Evolve (up to 3), then discard a card.\nMadness — +2 Power.', { fx: [P(2), { k: 'draw', n: 0, per: EV, max: 3 }, { k: 'discard', n: 1 }], madness: [P(2)] }),
  back('wlBlAmonSur', 'wlAmonSur', 'Amon Sur', 'yellow', 3, '+2 Power, and +1 Power for each Evolve.\nMadness — Draw two cards.', { fx: [EVP(2)], madness: [DRAW(2)] }),
  back('wlBlMartianManhunter', 'wlMartianManhunter', 'Martian Manhunter', 'black', 5, '+3 Power, and +1 Power for each Evolve.\nDraw a card.' + U, { fx: [EVP(3), DRAW(1)], undying: true }),
  back('wlBlSuperboy', 'wlSuperboy', 'Superboy', 'black', 5, '+3 Power, and +1 Power for each Evolve.' + U, { fx: [EVP(3)], undying: true }),
  back('wlBlDeadman', 'wlDeadman', 'Deadman', 'black', 3, '+1 Power\nDraw a card for each Evolve (up to 3).' + U, { fx: [P(1), { k: 'draw', n: 0, per: EV, max: 3 }], undying: true }),
  back('wlBlHawk', 'wlHawk', 'Hawk', 'red', 4, '+2 Power, and +1 Power for each Evolve.\nAttack: Each foe gains a Weakness.', { fx: [EVP(2), WEAK] }, { attack: true }),
  back('wlBlIce', 'wlIce', 'Ice', 'red', 3, '+1 Power, and +1 Power for each Evolve.\nDevour 1 — +2 Power.', { fx: [EVP(1), DEV(1, [P(2)])] }),
  back('wlBlRatchet', 'wlRatchet', 'Ratchet', 'red', 5, '+2 Power, and +1 Power for each Evolve.\nDevour 3 — +3 Power.', { fx: [EVP(2), DEV(3, [P(3)])] }),
  back('wlBlSuperman', 'wlSupermanE2', 'Superman', 'white', 6, '+3 Power, and +1 Power for each Evolve.\nAttack: Each foe gains a Weakness.', { fx: [EVP(3), WEAK] }, { attack: true }),
  back('wlBlAquaman', 'wlAquamanReborn', 'Aquaman', 'white', 5, '+2 Power\nResurrect X, where X is 3 plus this card\'s Evolves.', { fx: [P(2), { k: 'resurrect', n: 3, evolve: true }] }),
  back('wlBlJasonTodd', 'wlJasonTodd', 'Jason Todd', 'white', 3, '+2 Power, and +1 Power for each Evolve.\nResurrect 2.', { fx: [EVP(2), RES(2)] }),
  back('wlBlElongatedMan', 'wlElongatedMan', 'Elongated Man', 'blue', 3, '+1 Power, and +1 Power for each Evolve.\nMill 2 — +2 Power and draw a card.', { fx: [EVP(1), MILLIF(2, [P(2), DRAW(1)])] }),
  back('wlBlJade', 'wlJade', 'Jade', 'blue', 3, '+3 Power\nPut the top card of your deck into your discard pile for each Evolve.', { fx: [P(3), { k: 'mill', n: 0, per: EV }] }),
  back('wlBlFlash', 'wlBlueFlash', 'Flash', 'blue', 5, '+3 Power\nMill 2 — +1 Power for each Evolve.', { fx: [P(3), MILLIF(2, [EVP()])] }),
  back('wlBlDove', 'wlDove', 'Dove', 'violet', 3, '+1 Power, and +1 Power for each Evolve.\nDelirium 3 — +2 Power.', { fx: [EVP(1), DELI(3, [P(2)])] }),
  back('wlBlHawkgirl', 'wlHawkgirl', 'Hawkgirl', 'violet', 4, '+2 Power\nDelirium 3 — Draw a card and +1 Power for each Evolve.', { fx: [P(2), DELI(3, [DRAW(1), EVP()])] }),
  back('wlBlDeborah', 'wlDeborah', 'Deborah Darnell', 'violet', 4, '+2 Power, and +1 Power for each Evolve.\nDelirium 4 — Draw two cards.', { fx: [EVP(2), DELI(4, [DRAW(2)])] }),
]

/** War of Light's Victory Points (the user, 2026-11-10, after Wes's idea: buy VP with spare Power rather than a card
 *  you don't want), in the Kicks' place: 3 Power each, as many as you like. Bought, it goes in front of you
 *  (`DcPlayer.wlVp`), never into your deck, and is worth 1 VP at the end. The Lantern Charge is gone. */
export const WL_VP: DcCard = { id: 'wlVp', name: 'Victory Point', type: 'none', cost: 3, vp: 1, copies: 60, text: '1 VP at the end of the game.\nIt goes in front of you, never into your deck.' }

/** What a Super-Villain taken as a weapon (into your deck) is worth; kept as a trophy it's worth its printed VP (the
 *  user, 2026-11-27: trophy or weapon). */
export const WL_WEAPON_VP = 1
/** What each Super-Villain beaten beyond whoever has beaten the fewest adds to the next one's price (the user,
 *  2026-11-27: the relative surcharge). */
export const WL_SV_SURCHARGE = 1

const sv = (id: string, name: string, cost: number, vp: number, text: string, fa: string, wl: WlInfo, o: { attack?: true } = {}): DcCard =>
  ({ id, name, type: 'villain', cost, vp, copies: 1, text: `${text}\nBeaten: a Trophy (${vp} VP) or a Weapon in your deck (${WL_WEAPON_VP}\u00a0VP).`, superVillain: true, firstAppearance: fa, ...(o.attack ? { attack: true as const } : {}), wl })

/** The Super-Villains: Nekron face up on top, seven of the other nine shuffled under him. */
export const WL_SUPER_VILLAINS: DcCard[] = [
  sv('wlSvNekron', 'Nekron', 12, 5, '+2 Power\nResurrect 5.\nWhile on top: any player may buy a card out of any Crypt for its cost, into their own discard pile. A foe whose Crypt it came from gets 1 VP.', '', { colour: 'black', fx: [P(2), RES(5)] }),
  sv('wlSvAgentOrange', 'Agent Orange', 13, 5, 'Gain any of the top cards of your foes\' discard piles.\nWhile on top: the Line-Up has 4 cards, not 5. Beat him and choose 2 of the cards under him to take; the rest go back to their owners\' discard piles.', 'He steals a random card from each player\'s hand and puts it under him.', { colour: 'orange', fx: [{ k: 'steal' }], fa: [{ k: 'hoardSteal' }] }),
  sv('wlSvButcher', 'The Butcher', 14, 6, '+3 Power\nYou may destroy a card in your hand. If you do, draw two cards.\nWhile on top: once a turn, destroy a card in your hand for +3 Power; he costs 1 more each time anyone does.', 'Each player discards two random cards.', { colour: 'red', fx: [P(3), { k: 'destroy', from: 'hand', n: 1, may: true, then: [DRAW(2)] }], fa: [{ k: 'discardRandom', n: 2 }] }),
  sv('wlSvRelic', 'Relic', 22, 6, '+3 Power\nYou may discard an Ongoing card or a Location in play.\nWhile on top: he costs 2 less for each colour you played this turn. The colours a player plays go dark for the next player: those cards give Power and plain text, but no colour keywords.', 'Each player with a commander in play gains a Weakness.', { colour: 'orange', fx: [P(3), { k: 'destroyInPlay' }], fa: [{ k: 'weaknessIfCommander' }] }),
  sv('wlSvAtrocitus', 'Atrocitus Unbound', 14, 6, '+3 Power\nDevour 4 — Draw two cards.\nWhile on top: playing a Weakness gives +2 Power and passes it to the player on your left.', 'Each player gains two Weaknesses.', { colour: 'red', fx: [P(3), DEV(4, [DRAW(2)])], fa: [{ k: 'weakness' }, { k: 'weakness' }] }),
  sv('wlSvParallax', 'Parallax', 15, 7, '+4 Power\nMadness — +4 Power.\nWhile on top: every 5th Power you make is taken from you as you make it and goes to the player who made the least Power on their last turn, paid at the start of their next turn.', 'Each player discards a random card, then puts the top two cards of their deck into their discard pile.', { colour: 'yellow', fx: [P(4)], madness: [P(4)], fa: [{ k: 'discardRandom', n: 1 }, { k: 'mill', n: 2 }] }),
  sv('wlSvKrona', 'Krona', 15, 7, '+3 Power\nResurrect 7.\nWhile on top: every card anyone plays ticks a shared clock. The 24th card resolves, then its player can play no more cards that turn, and the clock starts again. A turn with no card played resets it.', 'Each player destroys the card with the highest cost in their hand.', { colour: 'white', fx: [P(3), RES(7)], fa: [{ k: 'destroyHighest' }] }),
  sv('wlSvSuperboyPrime', 'Superboy-Prime', 15, 7, '+4 Power\nAttack: Each foe discards a random Ongoing card or Location they have in play.\nWhile on top: if you make more than 10 Power in a turn, destroy the most expensive card you bought or gained that turn (never a Victory Point or Super-Villain).', 'Each player discards a random Ongoing card or Location they have in play; a player with none discards a random card.', { colour: 'yellow', fx: [P(4), { k: 'attack', foe: [{ k: 'destroyRandomOngoing' }] }], fa: [{ k: 'destroyRandomOngoing' }] }, { attack: true }),
  sv('wlSvVolthoom', 'Volthoom', 16, 7, '+3 Power, and +1 Power for each card type in your discard pile (up to +4).\nWhile on top: each player uses the commander of the player on their left instead of their own.', 'For the rest of the game, calling a commander costs each player 2 more.', { colour: 'green', fx: [{ k: 'power', n: 3, per: { of: 'pileTypes' }, max: 4 }], fa: [{ k: 'taxUp' }] }),
  sv('wlSvAntiMonitor', 'The Anti-Monitor', 17, 8, '+4 Power\nYou may discard an Ongoing card or a Location in play.\nWhile on top: he has 11 health per player and costs that less the Power dealt to him (spend Power to strike him; it stays). When he falls, the other players tied for the most damage get 4 VP.', 'Each player gains a Weakness for each Ongoing card and Location they have in play.', { colour: 'violet', fx: [P(4), { k: 'destroyInPlay' }], fa: [{ k: 'weaknessPerOngoing' }] }),
]
/** How many Super-Villains a game uses: Nekron and seven of the rest. */
export const WL_SV_IN_GAME = 8

const cmd = (id: string, name: string, colour: WlColour, cost: number, text: string, wl: Omit<WlInfo, 'colour'>): DcCard =>
  card(id, name, 'hero', cost, 1, `Commander: call it into play for ${cost} Power (1 more each time it's been knocked out).\n${text}`, { colour, ...wl }, { ongoing: true, vp: 0 })

/** The commanders: each hero's card, waiting beside its player until called into play for its cost (+1 for each time
 *  it's been knocked out). In play it stays like an Ongoing card; nothing can destroy it (the user, 2026-11-23). */
export const WL_COMMANDERS: DcCard[] = [
  cmd('wlcPsychoPirate', 'Psycho-Pirate', 'yellow', 3, 'Ongoing: The first two times you discard a card from your hand each turn, +1 Power.', { on: [{ when: 'discard', ops: [P(1)], limit: 2 }], role: ['payoff'] }),
  cmd('wlcSinestro', 'Sinestro', 'yellow', 6, 'Ongoing: The first three times a card\'s Madness goes off during your turn, it happens twice.', { double: 'madness', role: ['payoff'] }),
  cmd('wlcHawkman', 'Hawkman', 'black', 3, 'Ongoing: The first time you play a card from your discard pile each turn, +2 Power.', { on: [{ when: 'pilePlay', ops: [P(2)] }], role: ['payoff'] }),
  cmd('wlcBlackHand', 'Black Hand', 'black', 6, 'Ongoing: You may play any number of cards with Undying from your discard pile each turn.', { undyingPlus: 'all', role: ['payoff'] }),
  cmd('wlcBlackRacer', 'The Black Racer', 'red', 4, 'Ongoing: The first time a card of yours is destroyed during each of your turns, draw a card.', { on: [{ when: 'destroyed', ops: [DRAW(1)] }], role: ['payoff'] }),
  cmd('wlcMera', 'Mera, Red Lantern', 'red', 6, 'Ongoing: Your Devour effects happen if the card cost 2 less than they say.', { devourLess: 2, role: ['payoff'] }),
  cmd('wlcChampion', 'The Entity\'s Champion', 'white', 5, 'Ongoing: Once each turn, you may Resurrect 3.', {
    use: { cost: { k: 'none' }, ops: [RES(3)], label: 'The Entity\'s Champion: Resurrect 3' }, role: ['enabler'] }),
  cmd('wlcKyle', 'Kyle Rayner', 'white', 6, 'Ongoing: Each time you Resurrect a card, +1 Power and draw a card (up to twice a turn).', { on: [{ when: 'resurrect', ops: [P(1), DRAW(1)], limit: 2 }], role: ['payoff'] }),
  cmd('wlcAtom', 'The Atom', 'blue', 3, 'Ongoing: The first card you play each turn also puts the top two cards of your deck into your discard pile.', { on: [{ when: 'firstPlay', ops: [MILL(2)] }], role: ['enabler'] }),
  cmd('wlcAquaman', 'Aquaman', 'blue', 6, 'Ongoing: Your Mill counts two more cards than went into your discard pile.', { millPlus: 2, role: ['payoff'] }),
  cmd('wlcStarSapphire', 'Star Sapphire', 'violet', 5, 'Ongoing: Once each turn: discard a card, then draw a card.', {
    use: { cost: { k: 'none' }, ops: [{ k: 'discard', n: 1 }, DRAW(1)], label: 'Star Sapphire: discard a card, then draw a card' }, role: ['enabler'] }),
  cmd('wlcWonderWoman', 'Wonder Woman, Star Sapphire', 'violet', 6, 'Ongoing: At the start of your turn, +1 Power for each card type in your discard pile (up to +3).', { on: [{ when: 'turnStart', ops: [{ k: 'power', per: { of: 'pileTypes' }, max: 3 }] }], role: ['payoff'] }),
]
const CMD_BY_ID = new Map<string, DcCard>([...WL_COMMANDERS, ...SR_BOONS].map(c => [c.id, c]))
/** A commander card (War of Light's) or a Boon (Saltroad's: data/dcSaltroadCards.ts), by id. */
export const wlCommander = (id: string): DcCard | undefined => CMD_BY_ID.get(id)

/** A hero's text, from its commander's card (wolPatch.ts rebuilds it when an overlay changes the commander). */
export const heroText = (c: DcCard): string => `Commander · call for ${c.cost} Power. ${c.text.split('\n').slice(1).join(' ').replace(/^Ongoing: /, 'In play: ')}`
const hero = (id: string, name: string, colour: WlColour, cmdId: string): WlHero => {
  const c = WL_COMMANDERS.find(x => x.id === cmdId)!
  return { id, name, text: heroText(c), wl: { colour, on: [] }, cmd: cmdId }
}

/** Twelve heroes, two for each main colour, each a commander; drafted (players + 1 on the rack) or dealt. */
export const WL_HEROES: WlHero[] = [
  hero('wlhPsychoPirate', 'Psycho-Pirate', 'yellow', 'wlcPsychoPirate'),
  hero('wlhSinestro', 'Sinestro', 'yellow', 'wlcSinestro'),
  hero('wlhHawkman', 'Hawkman', 'black', 'wlcHawkman'),
  hero('wlhBlackHand', 'Black Hand', 'black', 'wlcBlackHand'),
  hero('wlhMera', 'Mera, Red Lantern', 'red', 'wlcMera'),
  hero('wlhBlackRacer', 'The Black Racer', 'red', 'wlcBlackRacer'),
  hero('wlhDeadEarth', 'The Entity\'s Champion', 'white', 'wlcChampion'),
  hero('wlhKyle', 'Kyle Rayner', 'white', 'wlcKyle'),
  hero('wlhAtom', 'The Atom', 'blue', 'wlcAtom'),
  hero('wlhAquaman', 'Aquaman', 'blue', 'wlcAquaman'),
  hero('wlhStarSapphire', 'Star Sapphire', 'violet', 'wlcStarSapphire'),
  hero('wlhWonderWoman', 'Wonder Woman, Star Sapphire', 'violet', 'wlcWonderWoman'),
]

/** Every hero the engine can seat: War of Light's and Saltroad's Caravan Masters (ids never repeat). */
export const ALL_WL_HEROES: WlHero[] = [...WL_HEROES, ...SR_MASTERS]

// Saltroad's cards resolve here too (their ids all start sr), so every War of Light path runs them
const BY_ID = new Map<string, DcCard>([...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS, WL_VP, ...SR_ALL, ...WLB_VILLAINS].map(c => [c.id, c]))
export const wlCardOrNull = (id: string): DcCard | undefined => BY_ID.get(id)
export const wlInfo = (id: string): WlInfo | undefined => BY_ID.get(id)?.wl
export const WL_COLOURS: Record<WlColour, { name: string; corps: string; emotion: string }> = {
  yellow: { name: 'Yellow', corps: 'Sinestro Corps', emotion: 'fear' },
  black: { name: 'Black', corps: 'Black Lanterns', emotion: 'death' },
  red: { name: 'Red', corps: 'Red Lanterns', emotion: 'rage' },
  white: { name: 'White', corps: 'the White Lantern', emotion: 'life' },
  blue: { name: 'Blue', corps: 'Blue Lanterns', emotion: 'hope' },
  violet: { name: 'Violet', corps: 'Star Sapphires', emotion: 'love' },
  orange: { name: 'Orange', corps: 'Larfleeze', emotion: 'avarice' },
  indigo: { name: 'Indigo', corps: 'the Indigo Tribe', emotion: 'compassion' },
  green: { name: 'Green', corps: 'Green Lanterns', emotion: 'will' },
  wardens: { name: 'Wardens', corps: 'Wardens of the Stone Well', emotion: 'the well' },
  runners: { name: 'Dunerunners', corps: 'The Dunerunners', emotion: 'the road' },
  embers: { name: 'Embers', corps: 'The Ember Cult', emotion: 'the pyre' },
  ledgers: { name: 'Ledgers', corps: 'The Ledger Houses', emotion: 'the vault' },
}
