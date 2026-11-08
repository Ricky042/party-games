// War of Light: a DC set of its own, played instead of the base set's main deck (docs/games/dc-war-of-light.md). The
// Lantern Corps: six main colours, each with its keyword (Yellow Madness, Black Rise, Red Fallen, White Reborn, Blue
// Tide, Violet Delirium), some flowing together better than others; Orange, Indigo and Green as general colours; Surveil
// in every colour. Each player's hero is a commander, called into play for Power (WL_COMMANDERS). Every card's effect
// is data (`wl`), run by src/utils/dc/wol.ts; the text says the same. Ids start with `wl`. Starters and Weaknesses are
// the base set's; the Kick is War of Light's Lantern Charge.

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'

export type WlColour = 'yellow' | 'black' | 'red' | 'white' | 'blue' | 'violet' | 'orange' | 'indigo' | 'green'
/** What the turn remembers (counts this turn, on your own turn). */
export type WlMem = 'madness' | 'pilePlay' | 'destroyed' | 'reborn' | 'discHand' | 'milled' | 'rose'
export type WlCount =
  | { of: 'pileType'; type: DcCardType }
  /** card types in your discard pile, starters and Weaknesses too (Delirium's count) */
  | { of: 'pileTypes' }
  | { of: 'crypt' }
  | { of: 'mem'; key: WlMem }
  /** Tide's count: cards that went from your deck or your hand into your discard pile this turn */
  | { of: 'tide' }
  | { of: 'last' }
  | { of: 'lastCost' }
  | { of: 'playedTypes' }
  | { of: 'foes' }
export type WlCond =
  /** Tide N: N or more cards went from your deck or your hand into your discard pile this turn */
  | { tide: number }
  /** Delirium: four or more card types in your discard pile (starters and Weaknesses count) */
  | { delirium: true }
  | { mem: WlMem; min?: number }
  | { handEmpty: true }
  | { played: DcCardType; min?: number }
  | { playedTypes: number }
  | { cryptMin: number }
export type WlFoeOp =
  | { k: 'discardRandom'; n: number }
  | { k: 'mill'; n: number }
  | { k: 'weakness' }
  | { k: 'destroyOngoing' }
  | { k: 'bounceOngoing' }
  | { k: 'destroyTopIfCost' }
  | { k: 'stealDiscard' }
  | { k: 'topdeckStarter' }
  | { k: 'playTop' }
  | { k: 'destroyRandomHand' }
  | { k: 'destroyHighest' }
  | { k: 'destroyRandomOngoing' }
  | { k: 'weaknessPerOngoing' }
  /** every commander in play is knocked out (Relic) */
  | { k: 'knockOut' }
  /** calling a commander costs 2 more for the rest of the game (Volthoom) */
  | { k: 'taxUp' }
export type WlOp =
  | { k: 'power'; n?: number; per?: WlCount; max?: number }
  | { k: 'draw'; n: number; per?: WlCount }
  | { k: 'surveil'; n: number }
  | { k: 'mill'; n: number }
  | { k: 'discard'; n: number; may?: true; then?: WlOp[] }
  | { k: 'destroy'; from: 'hand' | 'pile' | 'both'; n: number; may?: true; exact?: true; then?: WlOp[] }
  | { k: 'take'; from: 'pile' | 'crypt'; n: number; to: 'hand' | 'top'; type?: DcCardType; may?: true; restoreBl?: true }
  /** `after`: destroyed, to the bottom of the deck, back where it was (a Crypt card borrowed), or into the discard pile;
   *  `newType`: one card of each type a turn (Black Hand) */
  | { k: 'play'; from: 'pile' | 'crypt' | 'anyCrypt'; n: number; costMax?: number; type?: DcCardType; after: 'destroy' | 'bottom' | 'return' | 'pile'; may?: true; newType?: true }
  /** `plusLast`: the cost limit is the last card destroyed's cost plus this (Mera) */
  | { k: 'gain'; costMax: number; type?: DcCardType; to?: 'hand'; plusLast?: number }
  | { k: 'attack'; foe: WlFoeOp[] }
  | { k: 'eachFoe'; foe: WlFoeOp[] }
  | { k: 'if'; c: WlCond; then: WlOp[]; else?: WlOp[] }
  | { k: 'toTop'; n: number }
  | { k: 'svDiscount'; n: number }
  | { k: 'destroyInPlay' }
  /** a Lantern Charge from its stack into your hand */
  | { k: 'kick' }
  /** destroy the card itself (a Defense once used: Red Lantern Oath) */
  | { k: 'destroySelf' }
/** When an Ongoing card's, a commander's or a pile card's passive goes off; `limit` times a turn (default 1), counted
 *  under `key` when triggers share a limit. `type` / `notType` check the card that set it off. */
export type WlWhen = 'turnStart' | 'discard' | 'destroyed' | 'reborn' | 'mill' | 'pilePlay' | 'madness' | 'firstPlay' | 'play' | 'typesPlayed3'
  | 'rise' | 'surveil' | 'playHero' | 'playVillain'
export interface WlTrigger { when: WlWhen; ops: WlOp[]; limit?: number; type?: DcCardType; notType?: DcCardType[]; min?: number; key?: string }
/** An Ongoing card's (or a commander's) ability, used from the screen. */
export interface WlUse {
  cost: { k: 'discard'; type?: DcCardType } | { k: 'destroyHand' } | { k: 'destroyPile'; n: number } | { k: 'self' } | { k: 'topFromHand' } | { k: 'none' }
  ops: WlOp[]
  /** any number of times on your turn (else once each turn) */
  any?: true
  label: string
}
export type WlVp = 'madness' | 'rise' | 'fallen' | 'reborn' | 'tide' | 'delirium' | 'locations' | 'types'
export interface WlInfo {
  colour: WlColour
  fx?: WlOp[]
  madness?: WlOp[]
  fallen?: WlOp[]
  reborn?: WlOp[]
  /** a Defense's effect once it's used to avoid an Attack */
  defend?: WlOp[]
  on?: WlTrigger[]
  /** while this card is in your discard pile */
  pile?: WlTrigger[]
  use?: WlUse
  rise?: true
  /** rises without a discard */
  riseFree?: true
  /** a Super-Villain's First Appearance, to every player */
  fa?: WlFoeOp[]
  /** end of the game: 1 VP for each card you own with this (up to 5) */
  vp?: WlVp
  /** a commander: this keyword goes off twice for its owner (Sinestro) */
  double?: 'madness'
  /** the role in its deck, for the workbook */
  role?: ('enabler' | 'payoff')[]
}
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
  ...(o.blBack ? { blBack: o.blBack } : {}), ...(wl.rise ? { rise: true as const } : {}), wl,
})
const STAYS = 'When you play this card, leave it in front of you for the rest of the game.\n'
const P = (n: number): WlOp => ({ k: 'power', n })
const DEF = 'Defense: You may discard this card to avoid an Attack. If you do, '
const VPL = (what: string) => `\nAt the end of the game, worth 1 VP for each ${what} you own (up to 5).`
const DRAW = (n: number): WlOp => ({ k: 'draw', n })
const MILL = (n: number): WlOp => ({ k: 'mill', n })
const SURV = (n: number): WlOp => ({ k: 'surveil', n })
const TIDE = (n: number, then: WlOp[]): WlOp => ({ k: 'if', c: { tide: n }, then })
const DELI = (then: WlOp[]): WlOp => ({ k: 'if', c: { delirium: true }, then })
const TWO = (then: WlOp[]): WlOp => ({ k: 'if', c: { mem: 'discHand', min: 2 }, then })
const FROM_CRYPT = (n = 1, to: 'hand' | 'top' = 'hand', may?: true): WlOp => ({ k: 'take', from: 'crypt', n, to, restoreBl: true, ...(may ? { may } : {}) })

/** The main deck: 200 cards, the six main colours about 30 each, the general colours 23. */
export const WL_MAIN_DECK: DcCard[] = [
  // ── Yellow · fear (the Sinestro Corps): discard from your hand. Madness. ──
  card('wlAmonSur', 'Amon Sur', 'villain', 3, 1, '+2 Power\nMadness — +1 Power and surveil 2.', { colour: 'yellow', fx: [P(2)], madness: [P(1), SURV(2)], role: ['payoff'] }),
  card('wlYellowImpulse', 'Yellow Impulse', 'superPower', 2, 1, '+1 Power\nMadness — Put a Lantern Charge from its stack into your hand.', { colour: 'yellow', fx: [P(1)], madness: [{ k: 'kick' }], role: ['payoff'] }),
  card('wlKaruSil', 'Karu-Sil', 'villain', 4, 1, '+1 Power\nDiscard a card, then draw two cards.', { colour: 'yellow', fx: [P(1), { k: 'discard', n: 1 }, DRAW(2)], role: ['enabler'] }),
  card('wlFirestorm', 'Firestorm', 'hero', 4, 1, '+1 Power\nMadness — Draw a card and +1 Power.', { colour: 'yellow', fx: [P(1)], madness: [DRAW(1), P(1)], role: ['payoff'] }, { blBack: 'wlBlFirestorm' }),
  card('wlFearGas', 'Fear Gas', 'superPower', 2, 2, '+1 Power\nMadness — +3 Power.', { colour: 'yellow', fx: [P(1)], madness: [P(3)], role: ['payoff'] }),
  card('wlDespotellis', 'Despotellis', 'villain', 2, 2, '+1 Power\nMadness — +2 Power and draw a card.', { colour: 'yellow', fx: [P(1)], madness: [P(2), DRAW(1)], role: ['payoff'] }),
  card('wlKryb', 'Kryb', 'villain', 2, 1, 'Draw a card, then discard a card.', { colour: 'yellow', fx: [DRAW(1), { k: 'discard', n: 1 }], role: ['enabler'] }),
  card('wlRomatRu', 'Romat-Ru', 'villain', 2, 1, 'Surveil 1.\nMadness — +2 Power.', { colour: 'yellow', fx: [SURV(1)], madness: [P(2)], role: ['payoff'] }),
  card('wlFearLantern', 'Fear Lantern', 'equipment', 2, 1, '+1 Power\nTide 2 — +2 more Power.', { colour: 'yellow', fx: [P(1), TIDE(2, [P(2)])], role: ['payoff'] }),
  card('wlScarecrow', 'Scarecrow', 'villain', 3, 2, 'Draw two cards, then discard two cards.', { colour: 'yellow', fx: [DRAW(2), { k: 'discard', n: 2 }], role: ['enabler'] }),
  card('wlYellowRing', 'Yellow Lantern Ring', 'equipment', 3, 2, '+1 Power\nYou may discard a card. If you do, draw a card.', { colour: 'yellow', fx: [P(1), { k: 'discard', n: 1, may: true, then: [DRAW(1)] }], role: ['enabler'] }),
  card('wlSoranik', 'Soranik Natu', 'hero', 3, 2, 'Draw a card.\nIf you\'ve discarded a card from your hand this turn, +2 Power.', { colour: 'yellow', fx: [DRAW(1), { k: 'if', c: { mem: 'discHand' }, then: [P(2)] }], role: ['payoff'] }),
  card('wlSlushh', 'Slushh', 'villain', 3, 1, '+1 Power\nYou may discard up to two cards. Draw a card for each.', { colour: 'yellow', fx: [P(1), { k: 'discard', n: 2, may: true, then: [{ k: 'draw', n: 0, per: { of: 'last' } }] }], role: ['enabler'] }),
  card('wlWhisper', 'Parallax\'s Whisper', 'superPower', 3, 1, '+1 Power\nMadness — Draw two cards.', { colour: 'yellow', fx: [P(1)], madness: [DRAW(2)], role: ['payoff'] }),
  card('wlFearShield', 'Fear Shield', 'superPower', 3, 1, '+2 Power\n' + DEF + 'draw a card.', { colour: 'yellow', fx: [P(2)], defend: [DRAW(1)] }, { defense: true }),
  card('wlArkillo', 'Arkillo', 'villain', 4, 1, '+2 Power\nAttack: Each foe discards a random card.\nMadness — Each foe discards a random card.', { colour: 'yellow', fx: [P(2), { k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }], madness: [{ k: 'eachFoe', foe: [{ k: 'discardRandom', n: 1 }] }], role: ['payoff'] }, { attack: true }),
  card('wlTerrorWave', 'Terror Wave', 'superPower', 4, 1, '+1 Power\nDiscard a card. Each foe discards a random card.', { colour: 'yellow', fx: [P(1), { k: 'discard', n: 1 }, { k: 'eachFoe', foe: [{ k: 'discardRandom', n: 1 }] }], role: ['enabler'] }),
  card('wlLyssa', 'Lyssa Drak', 'villain', 5, 1, '+2 Power, and +1 Power for each card you\'ve discarded from your hand this turn (up to +4).', { colour: 'yellow', fx: [{ k: 'power', n: 2, per: { of: 'mem', key: 'discHand' }, max: 4 }], role: ['payoff'] }),
  card('wlBedovian', 'Bedovian', 'villain', 5, 1, '+2 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nIf you\'ve discarded two or more cards from your hand this turn, draw a card.', { colour: 'yellow', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }, TWO([DRAW(1)])], role: ['payoff'] }, { attack: true }),
  card('wlBookOfParallax', 'Book of Parallax', 'equipment', 5, 1, STAYS + 'Ongoing: Discard a card: +1 Power. You may do this any number of times on your turn.', { colour: 'yellow', use: { cost: { k: 'discard' }, ops: [P(1)], any: true, label: 'Book of Parallax: discard a card, +1 Power' }, role: ['enabler'] }, { ongoing: true }),
  card('wlQward', 'Qward', 'location', 5, 1, STAYS + 'Ongoing: The first time you discard a card from your hand each turn, draw a card.', { colour: 'yellow', on: [{ when: 'discard', ops: [DRAW(1)] }], role: ['enabler'] }),
  card('wlYellowBattery', 'Yellow Central Battery', 'equipment', 6, 1, STAYS + 'Ongoing: Each time a card\'s Madness goes off during your turn, +1 Power (up to +3 a turn).', { colour: 'yellow', on: [{ when: 'madness', ops: [P(1)], limit: 3 }], role: ['payoff'] }, { ongoing: true }),
  card('wlMongul', 'Mongul', 'villain', 6, 1, '+3 Power\nAttack: Each foe discards a random card.\nIf you have no cards in hand, +2 more Power.', { colour: 'yellow', fx: [P(3), { k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }, { k: 'if', c: { handEmpty: true }, then: [P(2)] }], role: ['payoff'] }, { attack: true }),
  card('wlMaash', 'Maash', 'villain', 6, 1, '+3 Power\nIf you\'ve discarded two or more cards from your hand this turn, +3 more Power.', { colour: 'yellow', fx: [P(3), TWO([P(3)])], role: ['payoff'] }),
  card('wlFearIncarnate', 'Fear Incarnate', 'villain', 6, 1, '+3 Power' + VPL('card with Madness'), { colour: 'yellow', fx: [P(3)], vp: 'madness', role: ['payoff'] }, { vp: null }),

  // ── Black · death (the Black Lanterns): play from your discard pile. Rise. ──
  card('wlBlackRing', 'Black Lantern Ring', 'equipment', 2, 2, '+1 Power\nPut the top card of your deck into your discard pile.\nRise.', { colour: 'black', fx: [P(1), MILL(1)], rise: true, role: ['enabler', 'payoff'] }),
  card('wlGentlemanGhost', 'Gentleman Ghost', 'villain', 2, 1, '+2 Power\nRise. Gentleman Ghost needs no discard to rise.', { colour: 'black', fx: [P(2)], rise: true, riseFree: true, role: ['payoff'] }),
  card('wlUndyingWill', 'Undying Will', 'superPower', 2, 2, 'Draw a card.\nRise.', { colour: 'black', fx: [DRAW(1)], rise: true, role: ['payoff'] }),
  card('wlDarkSummons', 'Dark Summons', 'superPower', 3, 1, '+1 Power\nMadness — Put a card from your discard pile into your hand.', { colour: 'black', fx: [P(1)], madness: [{ k: 'take', from: 'pile', n: 1, to: 'hand' }], role: ['payoff'] }),
  card('wlDeadman', 'Deadman', 'hero', 3, 1, 'Surveil 2.\nRise.', { colour: 'black', fx: [SURV(2)], rise: true, role: ['enabler', 'payoff'] }),
  card('wlTalia', 'Talia al Ghul', 'villain', 3, 2, '+1 Power\nIf you\'ve played a card from your discard pile this turn, +3 more Power.', { colour: 'black', fx: [P(1), { k: 'if', c: { mem: 'pilePlay' }, then: [P(3)] }], role: ['payoff'] }),
  card('wlResurrectionMan', 'Resurrection Man', 'hero', 3, 2, 'Draw two cards, then discard a card.', { colour: 'black', fx: [DRAW(2), { k: 'discard', n: 1 }], role: ['enabler'] }),
  card('wlGraveChill', 'Grave Chill', 'superPower', 3, 1, '+2 Power\n' + DEF + 'surveil 2.', { colour: 'black', fx: [P(2)], defend: [SURV(2)] }, { defense: true }),
  card('wlScar', 'Scar', 'villain', 4, 1, '+2 Power\nMadness — Play a card costing 3 or less from your discard pile. Then destroy it.', { colour: 'black', fx: [P(2)], madness: [{ k: 'play', from: 'pile', n: 1, costMax: 3, after: 'destroy', may: true }], role: ['payoff'] }),
  card('wlGrundy', 'Solomon Grundy', 'villain', 4, 1, '+2 Power\nPut the top two cards of your deck into your discard pile.\nRise.', { colour: 'black', fx: [P(2), MILL(2)], rise: true, role: ['enabler', 'payoff'] }),
  card('wlDeathsEmbrace', 'Death\'s Embrace', 'superPower', 4, 1, '+2 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nRise.', { colour: 'black', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }], rise: true }, { attack: true }),
  card('wlKidEternity', 'Kid Eternity', 'hero', 4, 1, '+1 Power\nYou may play a card costing 3 or less from your discard pile. Then put it on the bottom of your deck.', { colour: 'black', fx: [P(1), { k: 'play', from: 'pile', n: 1, costMax: 3, after: 'bottom', may: true }], role: ['payoff'] }),
  card('wlWilliamHand', 'William Hand', 'villain', 4, 1, '+2 Power\nYou may play a card costing 3 or less from your discard pile. Then destroy it.', { colour: 'black', fx: [P(2), { k: 'play', from: 'pile', n: 1, costMax: 3, after: 'destroy', may: true }], role: ['payoff'] }),
  card('wlBlackCorps', 'Black Lantern Corps', 'villain', 4, 1, '+1 Power\nAttack: Each foe discards a random card. You may put one of the discarded cards into your discard pile.', { colour: 'black', fx: [P(1), { k: 'attack', foe: [{ k: 'stealDiscard' }] }], role: ['enabler'] }, { attack: true }),
  card('wlMartianManhunter', 'Martian Manhunter', 'hero', 5, 1, '+2 Power and draw a card.\nRise.', { colour: 'black', fx: [P(2), DRAW(1)], rise: true, role: ['payoff'] }, { blBack: 'wlBlMartianManhunter' }),
  card('wlBlackSwarm', 'Black Lantern Swarm', 'villain', 5, 1, '+2 Power\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', { colour: 'black', fx: [P(2), { k: 'attack', foe: [{ k: 'playTop' }] }], role: ['payoff'] }, { attack: true }),
  card('wlSuperboy', 'Superboy', 'hero', 5, 1, '+2 Power\nSurveil 2.\nRise.', { colour: 'black', fx: [P(2), SURV(2)], rise: true, role: ['payoff'] }),
  card('wlPhantomStranger', 'Phantom Stranger', 'hero', 5, 1, 'You may play a card costing 4 or less from your discard pile. Then destroy it.\nDraw a card.', { colour: 'black', fx: [{ k: 'play', from: 'pile', n: 1, costMax: 4, after: 'destroy', may: true }, DRAW(1)], role: ['payoff'] }),
  card('wlLazarusPit', 'The Lazarus Pit', 'location', 5, 1, STAYS + 'Ongoing: The first time you play a card from your discard pile during each of your turns, +2 Power.', { colour: 'black', on: [{ when: 'pilePlay', ops: [P(2)] }], role: ['payoff'] }),
  card('wlRyut', 'Ryut', 'location', 5, 1, STAYS + 'Ongoing: The first time you rise a card each turn, draw a card.', { colour: 'black', on: [{ when: 'rise', ops: [DRAW(1)] }], role: ['payoff'] }),
  card('wlNecromancy', 'Necromancy', 'superPower', 5, 1, 'Play up to two cards costing 3 or less from your discard pile. Then destroy them.', { colour: 'black', fx: [{ k: 'play', from: 'pile', n: 2, costMax: 3, after: 'destroy', may: true }], role: ['payoff'] }),
  card('wlScythe', 'Scythe of Nekron', 'equipment', 5, 1, STAYS + 'Ongoing: Once each turn, you may play a card costing 2 or less from your discard pile. Then put it on the bottom of your deck.', { colour: 'black', use: { cost: { k: 'none' }, ops: [{ k: 'play', from: 'pile', n: 1, costMax: 2, after: 'bottom' }], label: 'Scythe of Nekron: play a card costing 2 or less from your pile' }, role: ['payoff'] }, { ongoing: true }),
  card('wlBlackBattery', 'Black Central Battery', 'equipment', 6, 1, STAYS + 'Ongoing: Cards in your discard pile costing 3 or less have Rise.', { colour: 'black', role: ['enabler'] }, { ongoing: true }),
  card('wlBlackestNight', 'The Blackest Night', 'superPower', 6, 1, '+3 Power\nYou may play a card from your discard pile. Then destroy it.', { colour: 'black', fx: [P(3), { k: 'play', from: 'pile', n: 1, after: 'destroy', may: true }], role: ['payoff'] }),
  card('wlBookOfTheBlack', 'Book of the Black', 'equipment', 6, 1, '+2 Power' + VPL('card with Rise'), { colour: 'black', fx: [P(2)], vp: 'rise', role: ['payoff'] }, { vp: null }),

  // ── Red · rage (the Red Lanterns): destroy for value. Fallen. ──
  card('wlBloodRage', 'Blood Rage', 'superPower', 2, 2, '+1 Power\nYou may destroy a card in your hand. If you do, +2 more Power.', { colour: 'red', fx: [P(1), { k: 'destroy', from: 'hand', n: 1, may: true, then: [P(2)] }], role: ['enabler', 'payoff'] }),
  card('wlDexStarr', 'Dex-Starr', 'villain', 2, 2, '+1 Power\nFallen — +3 Power.', { colour: 'red', fx: [P(1)], fallen: [P(3)], role: ['payoff'] }),
  card('wlGravedigger', 'Gravedigger', 'hero', 2, 2, '+1 Power\nIf a card of yours was destroyed this turn, +3 more Power.', { colour: 'red', fx: [P(1), { k: 'if', c: { mem: 'destroyed' }, then: [P(3)] }], role: ['payoff'] }),
  card('wlVeon', 'Veon', 'villain', 2, 1, '+1 Power\nSurveil 1.\nFallen — +2 Power.', { colour: 'red', fx: [P(1), SURV(1)], fallen: [P(2)], role: ['payoff'] }),
  card('wlRagePlasma', 'Rage Plasma', 'superPower', 2, 1, 'Destroy a card in your hand or discard pile. +2 Power.', { colour: 'red', fx: [{ k: 'destroy', from: 'both', n: 1 }, P(2)], role: ['enabler'] }),
  card('wlRazer', 'Razer', 'hero', 3, 1, '+2 Power\nFallen — Each foe discards a random card.', { colour: 'red', fx: [P(2)], fallen: [{ k: 'eachFoe', foe: [{ k: 'discardRandom', n: 1 }] }], role: ['payoff'] }),
  card('wlBleez', 'Bleez', 'villain', 3, 1, '+2 Power\nFallen — Draw two cards.', { colour: 'red', fx: [P(2)], fallen: [DRAW(2)], role: ['payoff'] }),
  card('wlSkallox', 'Skallox', 'villain', 3, 1, '+2 Power\nFallen — +2 Power and draw a card.', { colour: 'red', fx: [P(2)], fallen: [P(2), DRAW(1)], role: ['payoff'] }),
  card('wlLaira', 'Laira', 'hero', 3, 1, '+1 Power\nSurveil 2. You may destroy a card in your discard pile.', { colour: 'red', fx: [P(1), SURV(2), { k: 'destroy', from: 'pile', n: 1, may: true }], role: ['enabler'] }),
  card('wlVice', 'Vice', 'villain', 4, 1, '+2 Power\nFallen — Put a card from your discard pile into your hand.', { colour: 'red', fx: [P(2)], fallen: [{ k: 'take', from: 'pile', n: 1, to: 'hand' }], role: ['payoff'] }),
  card('wlBloodPact', 'Blood Pact', 'superPower', 3, 1, 'Destroy a card in your hand. Draw two cards.', { colour: 'red', fx: [{ k: 'destroy', from: 'hand', n: 1 }, DRAW(2)], role: ['enabler'] }),
  card('wlRedRing', 'Red Lantern Ring', 'equipment', 3, 2, '+1 Power\nYou may destroy a card in your hand or discard pile. If you do, draw a card.', { colour: 'red', fx: [P(1), { k: 'destroy', from: 'both', n: 1, may: true, then: [DRAW(1)] }], role: ['enabler'] }),
  card('wlRedOath', 'Red Lantern Oath', 'superPower', 3, 1, '+2 Power\n' + DEF + 'destroy it.\nFallen — Draw a card.', { colour: 'red', fx: [P(2)], defend: [{ k: 'destroySelf' }], fallen: [DRAW(1)] }, { defense: true }),
  card('wlHawk', 'Hawk', 'hero', 4, 1, '+2 Power\nYou may destroy a card in your hand.', { colour: 'red', fx: [P(2), { k: 'destroy', from: 'hand', n: 1, may: true }], role: ['enabler', 'payoff'] }, { blBack: 'wlBlHawk' }),
  card('wlRankorr', 'Rankorr', 'hero', 4, 1, '+2 Power\nYou may destroy a card in your hand.\nFallen — +3 Power.', { colour: 'red', fx: [P(2), { k: 'destroy', from: 'hand', n: 1, may: true }], fallen: [P(3)], role: ['enabler', 'payoff'] }),
  card('wlGuyRed', 'Guy Gardner, Red Lantern', 'hero', 4, 1, '+2 Power\nIf a card of yours was destroyed this turn, +2 more Power and draw a card.', { colour: 'red', fx: [P(2), { k: 'if', c: { mem: 'destroyed' }, then: [P(2), DRAW(1)] }], role: ['payoff'] }),
  card('wlBloodAltar', 'Blood Altar', 'villain', 4, 1, STAYS + 'Ongoing: Destroy a card in your hand: +Power equal to its cost (up to +4). Once each turn.', { colour: 'red', use: { cost: { k: 'destroyHand' }, ops: [{ k: 'power', per: { of: 'lastCost' }, max: 4 }], label: 'Blood Altar: destroy a card in your hand, +Power equal to its cost' }, role: ['enabler'] }, { ongoing: true }),
  card('wlZox', 'Zilius Zox', 'villain', 4, 1, '+2 Power\nAttack: Each foe discards the top card of their deck. If its cost is 1 or more, it\'s destroyed.', { colour: 'red', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyTopIfCost' }] }] }, { attack: true }),
  card('wlRageLantern', 'Lantern of Rage', 'equipment', 4, 1, '+1 Power\nPut the top two cards of your deck into your discard pile. You may destroy a card in your discard pile.', { colour: 'red', fx: [P(1), MILL(2), { k: 'destroy', from: 'pile', n: 1, may: true }], role: ['enabler'] }),
  card('wlRatchet', 'Ratchet', 'villain', 5, 1, '+3 Power\nFallen — Put a card from your Crypt into your hand.', { colour: 'red', fx: [P(3)], fallen: [FROM_CRYPT()], role: ['payoff'] }),
  card('wlAtrocitusFury', 'Atrocitus\'s Fury', 'superPower', 5, 1, '+2 Power\nYou may destroy up to two cards in your hand. +1 Power for each.', { colour: 'red', fx: [P(2), { k: 'destroy', from: 'hand', n: 2, may: true, then: [{ k: 'power', per: { of: 'last' } }] }], role: ['enabler', 'payoff'] }),
  card('wlYsmault', 'Ysmault', 'location', 5, 1, STAYS + 'Ongoing: Each time a card of yours is destroyed during your turn, +1 Power (up to +3 a turn).', { colour: 'red', on: [{ when: 'destroyed', ops: [P(1)], limit: 3 }], role: ['payoff'] }),
  card('wlRedBattery', 'Red Central Battery', 'equipment', 5, 1, STAYS + 'Ongoing: The first time a card of yours is destroyed during each of your turns, draw a card.', { colour: 'red', on: [{ when: 'destroyed', ops: [DRAW(1)] }], role: ['payoff'] }, { ongoing: true }),
  card('wlAtrocitus', 'Atrocitus', 'villain', 6, 1, '+3 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.', { colour: 'red', fx: [P(3), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }] }, { attack: true }),
  card('wlWrath', 'Wrath of the Red', 'superPower', 6, 1, '+3 Power\nFallen — +3 Power and draw two cards.', { colour: 'red', fx: [P(3)], fallen: [P(3), DRAW(2)], role: ['payoff'] }),
  card('wlRageEternal', 'Rage Eternal', 'superPower', 6, 1, '+3 Power' + VPL('card with Fallen'), { colour: 'red', fx: [P(3)], vp: 'fallen', role: ['payoff'] }, { vp: null }),

  // ── White · life (the White Lantern): bring cards back from your Crypt. Reborn. ──
  card('wlLastRites', 'Last Rites', 'superPower', 2, 2, '+1 Power\nYou may destroy a card in your hand.\nReborn — +2 Power.', { colour: 'white', fx: [P(1), { k: 'destroy', from: 'hand', n: 1, may: true }], reborn: [P(2)], role: ['enabler', 'payoff'] }),
  card('wlMartyrsLight', 'Martyr\'s Light', 'superPower', 2, 1, '+1 Power\nFallen — Put a card from your Crypt into your hand.', { colour: 'white', fx: [P(1)], fallen: [FROM_CRYPT()], role: ['payoff', 'enabler'] }),
  card('wlLifeSpark', 'Spark of Life', 'superPower', 2, 1, '+1 Power\nPut the top card of your deck into your discard pile.\nReborn — Draw a card.', { colour: 'white', fx: [P(1), MILL(1)], reborn: [DRAW(1)], role: ['payoff'] }),
  card('wlWhiteLight', 'White Light', 'superPower', 3, 2, '+1 Power\nPut a card from your Crypt into your hand.', { colour: 'white', fx: [P(1), FROM_CRYPT()], role: ['enabler'] }),
  card('wlWhiteRing', 'White Lantern Ring', 'equipment', 3, 2, '+1 Power\nYou may put a card from your Crypt on top of your deck.', { colour: 'white', fx: [P(1), FROM_CRYPT(1, 'top', true)], role: ['enabler'] }),
  card('wlJasonTodd', 'Jason Todd', 'hero', 3, 2, '+2 Power\nReborn — Draw two cards.', { colour: 'white', fx: [P(2)], reborn: [DRAW(2)], role: ['payoff'] }),
  card('wlOsiris', 'Osiris', 'hero', 3, 1, '+1 Power\nSurveil 1. You may put a card from your Crypt on top of your deck.', { colour: 'white', fx: [P(1), SURV(1), FROM_CRYPT(1, 'top', true)], role: ['enabler'] }),
  card('wlSecondChance', 'Second Chance', 'superPower', 3, 1, '+1 Power\nDestroy a card in your hand. Then put a card from your Crypt into your hand.', { colour: 'white', fx: [P(1), { k: 'destroy', from: 'hand', n: 1 }, FROM_CRYPT()], role: ['enabler'] }),
  card('wlGrace', 'Entity\'s Grace', 'superPower', 3, 1, '+2 Power\n' + DEF + 'put a card from your Crypt into your hand.', { colour: 'white', fx: [P(2)], defend: [FROM_CRYPT()] }, { defense: true }),
  card('wlPossession', 'Ghostly Possession', 'superPower', 4, 1, '+2 Power\nAttack: Each foe puts a Punch or Vulnerability from their discard pile on top of their deck.', { colour: 'white', fx: [P(2), { k: 'attack', foe: [{ k: 'topdeckStarter' }] }] }, { attack: true }),
  card('wlSwampThing', 'Swamp Thing', 'hero', 4, 1, '+2 Power\nReborn — Put a card from your Crypt into your hand.', { colour: 'white', fx: [P(2)], reborn: [FROM_CRYPT()], role: ['payoff', 'enabler'] }),
  card('wlHawkgirl', 'Hawkgirl', 'hero', 4, 1, '+2 Power\nReborn — +2 Power and surveil 2.', { colour: 'white', fx: [P(2)], reborn: [P(2), SURV(2)], role: ['payoff'] }),
  card('wlRestoration', 'Restoration', 'superPower', 4, 1, 'Put up to two cards from your Crypt into your hand. A Black Lantern card comes back as its Hero side.', { colour: 'white', fx: [FROM_CRYPT(2, 'hand', true)], role: ['enabler'] }),
  card('wlAquamanReborn', 'Aquaman Reborn', 'hero', 5, 1, '+3 Power\nReborn — +2 Power and draw a card.', { colour: 'white', fx: [P(3)], reborn: [P(2), DRAW(1)], role: ['payoff'] }),
  card('wlMaxLord', 'Maxwell Lord', 'villain', 5, 1, '+2 Power\nReborn — Each foe discards a random card.', { colour: 'white', fx: [P(2)], reborn: [{ k: 'eachFoe', foe: [{ k: 'discardRandom', n: 1 }] }], role: ['payoff'] }),
  card('wlBrightestDay', 'Brightest Day', 'superPower', 5, 1, 'Put up to three cards from your Crypt on top of your deck.', { colour: 'white', fx: [FROM_CRYPT(3, 'top', true)], role: ['enabler'] }),
  card('wlPurify', 'Purify', 'superPower', 5, 1, '+2 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nThen you may put a card from your Crypt into your hand.', { colour: 'white', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }, FROM_CRYPT(1, 'hand', true)] }, { attack: true }),
  card('wlLifeEntity', 'The Life Entity', 'location', 5, 1, STAYS + 'Ongoing: The first time a card returns from your Crypt each turn, draw a card.', { colour: 'white', on: [{ when: 'reborn', ops: [DRAW(1)] }], role: ['payoff'] }),
  card('wlStarCity', 'Star City Forest', 'location', 5, 1, STAYS + 'Ongoing: At the start of your turn, you may put a card from your Crypt on top of your deck.', { colour: 'white', on: [{ when: 'turnStart', ops: [FROM_CRYPT(1, 'top', true)] }], role: ['enabler'] }),
  card('wlWhiteBattery', 'White Power Battery', 'equipment', 5, 1, STAYS + 'Ongoing: Discard a card: Put a card from your Crypt into your hand. Once each turn.', { colour: 'white', use: { cost: { k: 'discard' }, ops: [FROM_CRYPT()], label: 'White Power Battery: discard a card, a card from your Crypt into your hand' }, role: ['enabler'] }, { ongoing: true }),
  card('wlSupermanE2', 'Superman of Earth-2', 'hero', 6, 1, '+3 Power\nDraw a card.', { colour: 'white', fx: [P(3), DRAW(1)], role: ['payoff'] }, { blBack: 'wlBlSuperman' }),
  card('wlHalReborn', 'Hal Jordan Reborn', 'hero', 6, 1, '+3 Power\nReborn — +3 Power and draw a card.', { colour: 'white', fx: [P(3)], reborn: [P(3), DRAW(1)], role: ['payoff'] }),
  card('wlLightOfLife', 'Light of Life', 'equipment', 6, 1, '+2 Power, and +1 Power for each card in your Crypt (up to +4).', { colour: 'white', fx: [{ k: 'power', n: 2, per: { of: 'crypt' }, max: 4 }], role: ['payoff'] }),
  card('wlResurrection', 'Resurrection', 'superPower', 6, 1, STAYS + 'Ongoing: Each time a card returns from your Crypt during your turn, +1 Power (up to +3 a turn).', { colour: 'white', on: [{ when: 'reborn', ops: [P(1)], limit: 3 }], role: ['payoff'] }, { ongoing: true }),
  card('wlBookOfLife', 'Book of Life', 'equipment', 6, 1, '+2 Power' + VPL('card with Reborn'), { colour: 'white', fx: [P(2)], vp: 'reborn', role: ['payoff'] }, { vp: null }),

  // ── Blue · hope (the Blue Lanterns): cards into your discard pile this turn. Tide. ──
  card('wlBlueRing', 'Blue Lantern Ring', 'equipment', 2, 2, 'Surveil 2.\nTide 3 — +2 Power.', { colour: 'blue', fx: [SURV(2), TIDE(3, [P(2)])], role: ['enabler', 'payoff'] }),
  card('wlHopeFlare', 'Hope Flare', 'superPower', 2, 2, '+1 Power\nPut the top card of your deck into your discard pile.\nTide 3 — Draw a card.', { colour: 'blue', fx: [P(1), MILL(1), TIDE(3, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlRisingHope', 'Rising Hope', 'superPower', 2, 1, 'Put the top two cards of your deck into your discard pile.\nTide 3 — +3 Power.', { colour: 'blue', fx: [MILL(2), TIDE(3, [P(3)])], role: ['enabler', 'payoff'] }),
  card('wlTrickster', 'Trickster', 'villain', 2, 1, '+1 Power\nSurveil 2.', { colour: 'blue', fx: [P(1), SURV(2)], role: ['enabler'] }),
  card('wlElongatedMan', 'Elongated Man', 'hero', 3, 1, '+1 Power\nSurveil 1.', { colour: 'blue', fx: [P(1), SURV(1)], role: ['enabler'] }, { blBack: 'wlBlElongatedMan' }),
  card('wlSaintWalker', 'Saint Walker', 'hero', 3, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.\nTide 4 — Draw a card.', { colour: 'blue', fx: [P(1), MILL(2), TIDE(4, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlBoomerang', 'Captain Boomerang', 'villain', 3, 1, '+2 Power\nSurveil 1.', { colour: 'blue', fx: [P(2), SURV(1)], role: ['enabler'] }),
  card('wlShadowThief', 'Shadow Thief', 'villain', 3, 1, 'Draw a card, then put the top two cards of your deck into your discard pile.', { colour: 'blue', fx: [DRAW(1), MILL(2)], role: ['enabler'] }),
  card('wlMirrorMaster', 'Mirror Master', 'villain', 3, 1, '+1 Power\nEach foe puts the top two cards of their deck into their discard pile.\nTide 2 — +2 Power.', { colour: 'blue', fx: [P(1), { k: 'eachFoe', foe: [{ k: 'mill', n: 2 }] }, TIDE(2, [P(2)])], role: ['payoff'] }),
  card('wlHopeLantern', 'Lantern of Hope', 'equipment', 3, 1, '+1 Power\nSurveil 1.\nTide 3 — Draw a card.', { colour: 'blue', fx: [P(1), SURV(1), TIDE(3, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlForesight', 'Foresight', 'superPower', 3, 1, '+2 Power\n' + DEF + 'surveil 2.', { colour: 'blue', fx: [P(2)], defend: [SURV(2)] }, { defense: true }),
  card('wlPrecognition', 'Precognition', 'superPower', 3, 1, STAYS + 'Ongoing: Put a card from your hand on top of your deck: Surveil 2. Once each turn.', { colour: 'blue', use: { cost: { k: 'topFromHand' }, ops: [SURV(2)], label: 'Precognition: a card on top of your deck, surveil 2' }, role: ['enabler'] }, { ongoing: true }),
  card('wlEbbingHope', 'Ebbing Hope', 'superPower', 3, 1, STAYS + 'Ongoing: At the start of your turn, put the top card of your deck into your discard pile.', { colour: 'blue', on: [{ when: 'turnStart', ops: [MILL(1)] }], role: ['enabler'] }, { ongoing: true }),
  card('wlWarth', 'Brother Warth', 'hero', 4, 1, '+2 Power\nTide 4 — +3 more Power.', { colour: 'blue', fx: [P(2), TIDE(4, [P(3)])], role: ['payoff'] }),
  card('wlSayd', 'Sayd', 'hero', 4, 1, '+1 Power\nEach player puts the top two cards of their deck into their discard pile.\nTide 3 — Draw two cards.', { colour: 'blue', fx: [P(1), MILL(2), { k: 'eachFoe', foe: [{ k: 'mill', n: 2 }] }, TIDE(3, [DRAW(2)])], role: ['enabler', 'payoff'] }),
  card('wlWeatherWizard', 'Weather Wizard', 'villain', 4, 1, '+2 Power\nSurveil 2.\nTide 3 — +2 more Power.', { colour: 'blue', fx: [P(2), SURV(2), TIDE(3, [P(2)])], role: ['enabler', 'payoff'] }),
  card('wlWarthStaff', 'Warth\'s Staff', 'equipment', 4, 1, '+2 Power\nAttack: A foe puts an Ongoing card or a Location they have in play on top of their deck (you choose).', { colour: 'blue', fx: [P(2), { k: 'attack', foe: [{ k: 'bounceOngoing' }] }] }, { attack: true }),
  card('wlGanthet', 'Ganthet', 'hero', 5, 1, 'Surveil 3. +1 Power for each card you put into your discard pile this way.', { colour: 'blue', fx: [SURV(3), { k: 'power', per: { of: 'last' } }], role: ['enabler', 'payoff'] }),
  card('wlBlueFlash', 'The Flash, Blue Lantern', 'hero', 5, 1, '+2 Power\nPut the top three cards of your deck into your discard pile.\nTide 4 — Draw a card.', { colour: 'blue', fx: [P(2), MILL(3), TIDE(4, [DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlCaptainCold', 'Captain Cold', 'villain', 5, 1, '+2 Power\nAttack: Each foe puts the top two cards of their deck into their discard pile, then discards a random card.', { colour: 'blue', fx: [P(2), { k: 'attack', foe: [{ k: 'mill', n: 2 }, { k: 'discardRandom', n: 1 }] }] }, { attack: true }),
  card('wlReverseFlash', 'Reverse-Flash', 'villain', 5, 1, '+2 Power\nSurveil 3.\nTide 5 — Draw two cards.', { colour: 'blue', fx: [P(2), SURV(3), TIDE(5, [DRAW(2)])], role: ['enabler', 'payoff'] }),
  card('wlWellspring', 'Wellspring of Hope', 'superPower', 5, 1, '+1 Power, and +1 Power for each card that went from your deck or your hand into your discard pile this turn (up to +5).', { colour: 'blue', fx: [{ k: 'power', n: 1, per: { of: 'tide' }, max: 5 }], role: ['payoff'] }),
  card('wlOdym', 'Odym', 'location', 5, 1, STAYS + 'Ongoing: At the start of your turn, surveil 2.', { colour: 'blue', on: [{ when: 'turnStart', ops: [SURV(2)] }], role: ['enabler'] }),
  card('wlBlueBattery', 'Blue Central Battery', 'equipment', 5, 1, STAYS + 'Ongoing: The first time 3 or more cards go from your deck to your discard pile in a turn, draw two cards.', { colour: 'blue', on: [{ when: 'mill', min: 3, ops: [DRAW(2)] }], role: ['payoff'] }, { ongoing: true }),
  card('wlStarro', 'Starro', 'villain', 6, 1, 'Surveil 2.\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', { colour: 'blue', fx: [SURV(2), { k: 'attack', foe: [{ k: 'playTop' }] }] }, { attack: true }),
  card('wlAdara', 'Adara', 'superPower', 6, 1, '+3 Power\nTide 5 — +4 more Power.', { colour: 'blue', fx: [P(3), TIDE(5, [P(4)])], role: ['payoff'] }),
  card('wlTomeOfOa', 'Tome of the Guardians', 'equipment', 6, 1, '+2 Power\nSurveil 2.' + VPL('card with Tide'), { colour: 'blue', fx: [P(2), SURV(2)], vp: 'tide', role: ['payoff'] }, { vp: null }),

  // ── Violet · love (the Star Sapphires): discard and mill in bulk. Delirium. ──
  card('wlSapphireRing', 'Star Sapphire Ring', 'equipment', 2, 2, '+1 Power\nYou may discard a card. If you do, draw a card.\nDelirium — +2 more Power.', { colour: 'violet', fx: [P(1), { k: 'discard', n: 1, may: true, then: [DRAW(1)] }, DELI([P(2)])], role: ['enabler', 'payoff'] }),
  card('wlPriestess', 'Zamaron Priestess', 'hero', 2, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.', { colour: 'violet', fx: [P(1), MILL(2)], role: ['enabler'] }),
  card('wlHeartbreak', 'Heartbreak', 'superPower', 2, 1, 'Discard a card, then put the top card of your deck into your discard pile.\nDelirium — +3 Power.', { colour: 'violet', fx: [{ k: 'discard', n: 1 }, MILL(1), DELI([P(3)])], role: ['enabler', 'payoff'] }),
  card('wlSapphireGaze', 'Sapphire Gaze', 'superPower', 2, 1, 'Surveil 2.\nDelirium — +2 Power.', { colour: 'violet', fx: [SURV(2), DELI([P(2)])], role: ['enabler', 'payoff'] }),
  card('wlCarol', 'Carol Ferris', 'hero', 3, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.\nDelirium — Draw a card.', { colour: 'violet', fx: [P(1), MILL(2), DELI([DRAW(1)])], role: ['enabler', 'payoff'] }),
  card('wlDove', 'Dove', 'hero', 3, 1, '+2 Power\nDelirium — Draw a card.', { colour: 'violet', fx: [P(2), DELI([DRAW(1)])], role: ['payoff'] }, { blBack: 'wlBlDove' }),
  card('wlFatalDevotion', 'Fatal Devotion', 'superPower', 3, 1, '+2 Power\nFallen — Put the top two cards of your deck into your discard pile.', { colour: 'violet', fx: [P(2)], fallen: [MILL(2)], role: ['enabler'] }),
  card('wlJillian', 'Jillian Pearlman', 'hero', 3, 1, '+1 Power\nYou may discard up to two cards. +1 Power for each.', { colour: 'violet', fx: [P(1), { k: 'discard', n: 2, may: true, then: [{ k: 'power', per: { of: 'last' } }] }], role: ['enabler'] }),
  card('wlCocoon', 'Sapphire Cocoon', 'equipment', 3, 1, '+1 Power\nPut the top three cards of your deck into your discard pile.', { colour: 'violet', fx: [P(1), MILL(3)], role: ['enabler'] }),
  card('wlMemory', 'Sapphire Memory', 'superPower', 3, 1, '+1 Power for each Hero in your discard pile (up to +4).', { colour: 'violet', fx: [{ k: 'power', per: { of: 'pileType', type: 'hero' }, max: 4 }], role: ['payoff'] }),
  card('wlUnrequited', 'Unrequited', 'superPower', 3, 1, '+1 Power\nIf you\'ve discarded two or more cards from your hand this turn, draw two cards.', { colour: 'violet', fx: [P(1), TWO([DRAW(2)])], role: ['payoff'] }),
  card('wlVioletShield', 'Violet Shield', 'superPower', 3, 1, '+2 Power\n' + DEF + 'put the top two cards of your deck into your discard pile.', { colour: 'violet', fx: [P(2)], defend: [MILL(2)] }, { defense: true }),
  card('wlCrystal', 'Sapphire Crystal', 'equipment', 3, 1, '+1 Power\nWhile this is in your discard pile, the first card you play each turn gives +1 Power.', { colour: 'violet', fx: [P(1)], pile: [{ when: 'firstPlay', ops: [P(1)] }], role: ['enabler', 'payoff'] }),
  card('wlMiri', 'Miri Riam', 'hero', 4, 1, '+2 Power\nDelirium — Put a card from your discard pile into your hand.', { colour: 'violet', fx: [P(2), DELI([{ k: 'take', from: 'pile', n: 1, to: 'hand' }])], role: ['payoff'] }),
  card('wlDeborah', 'Deborah Camille Darnell', 'villain', 4, 1, 'Discard two cards, then draw two cards.\nDelirium — +2 Power.', { colour: 'violet', fx: [{ k: 'discard', n: 2 }, DRAW(2), DELI([P(2)])], role: ['enabler', 'payoff'] }),
  card('wlEmbrace', 'Love\'s Embrace', 'superPower', 4, 1, '+1 Power\nDelirium — +3 more Power.', { colour: 'violet', fx: [P(1), DELI([P(3)])], role: ['payoff'] }),
  card('wlFatality', 'Fatality', 'villain', 4, 1, '+2 Power\nDelirium — Attack: Each foe discards a random card.', { colour: 'violet', fx: [P(2), DELI([{ k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }])], role: ['payoff'] }, { attack: true }),
  card('wlJealousy', 'Jealousy', 'superPower', 4, 1, '+2 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nDelirium — +2 more Power.', { colour: 'violet', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }, DELI([P(2)])], role: ['payoff'] }, { attack: true }),
  card('wlAgapo', 'Queen Aga\'po', 'villain', 5, 1, '+1 Power, and +1 Power for each Villain in your discard pile (up to +4).', { colour: 'violet', fx: [{ k: 'power', n: 1, per: { of: 'pileType', type: 'villain' }, max: 4 }], role: ['payoff'] }),
  card('wlZamarons', 'The Zamarons', 'villain', 5, 1, '+1 Power for each card type in your discard pile (up to +5).', { colour: 'violet', fx: [{ k: 'power', per: { of: 'pileTypes' }, max: 5 }], role: ['payoff'] }),
  card('wlPredator', 'The Predator', 'villain', 5, 1, '+3 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nDelirium — Draw a card.', { colour: 'violet', fx: [P(3), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }, DELI([DRAW(1)])] }, { attack: true }),
  card('wlZamaron', 'Zamaron', 'location', 5, 1, STAYS + 'Ongoing: Once each turn: discard two cards, then draw two cards.', { colour: 'violet', use: { cost: { k: 'none' }, ops: [{ k: 'discard', n: 2 }, DRAW(2)], label: 'Zamaron: discard two cards, then draw two' }, role: ['enabler'] }),
  card('wlChamber', 'Crystal Chamber', 'location', 5, 1, STAYS + 'Ongoing: At the start of your turn, put the top two cards of your deck into your discard pile.', { colour: 'violet', on: [{ when: 'turnStart', ops: [MILL(2)] }], role: ['enabler'] }),
  card('wlVioletBattery', 'Violet Central Battery', 'equipment', 6, 1, STAYS + 'Ongoing: While you have Delirium, the first card you play each turn gives +2 Power.', { colour: 'violet', on: [{ when: 'firstPlay', ops: [DELI([P(2)])] }], role: ['payoff'] }, { ongoing: true }),
  card('wlLoveConquers', 'Love Conquers All', 'superPower', 6, 1, '+3 Power\nDelirium — Draw two cards.', { colour: 'violet', fx: [P(3), DELI([DRAW(2)])], role: ['payoff'] }),
  card('wlZamaronCrystal', 'The Heart of Zamaron', 'equipment', 6, 1, '+3 Power\nDelirium — +2 more Power.' + VPL('card with Delirium'), { colour: 'violet', fx: [P(3), DELI([P(2)])], vp: 'delirium', role: ['payoff'] }, { vp: null }),

  // ── Orange · avarice, Indigo · compassion, Green · will: general cards, and small typal benefits ──
  card('wlBlueBeetle', 'Blue Beetle', 'hero', 3, 1, '+1 Power\nSuper-Villains cost you 1 less to defeat this turn.\nDraw a card.', { colour: 'orange', fx: [P(1), { k: 'svDiscount', n: 1 }, DRAW(1)] }, { blBack: 'wlBlBlueBeetle' }),
  card('wlIce', 'Ice', 'hero', 2, 1, '+1 Power\nYou may play a card costing 2 or less from any player\'s Crypt. Then return it.', { colour: 'indigo', fx: [P(1), { k: 'play', from: 'anyCrypt', n: 1, costMax: 2, after: 'return', may: true }] }, { blBack: 'wlBlIce' }),
  card('wlJade', 'Jade', 'hero', 3, 1, '+1 Power\nIf you\'ve already played a Villain this turn, +2 more Power.', { colour: 'green', fx: [P(1), { k: 'if', c: { played: 'villain' }, then: [P(2)] }] }, { blBack: 'wlBlJade' }),
  card('wlGlomulus', 'Glomulus', 'villain', 2, 2, '+1 Power\nAttack: Each foe discards a random card. You may put one of the discarded cards into your discard pile.', { colour: 'orange', fx: [P(1), { k: 'attack', foe: [{ k: 'stealDiscard' }] }] }, { attack: true }),
  card('wlOrangeRing', 'Orange Lantern Ring', 'equipment', 3, 2, '+2 Power\nSuper-Villains cost you 1 less to defeat this turn.', { colour: 'orange', fx: [P(2), { k: 'svDiscount', n: 1 }] }),
  card('wlLarfleeze', 'Larfleeze', 'villain', 5, 1, '+1 Power\nGain a card costing 4 or less from the Line-Up.', { colour: 'orange', fx: [P(1), { k: 'gain', costMax: 4 }] }),
  card('wlHoard', 'Larfleeze\'s Hoard', 'location', 6, 1, STAYS + 'Ongoing: Super-Villains cost you 1 less to defeat.' + VPL('Location'), { colour: 'orange', on: [{ when: 'turnStart', ops: [{ k: 'svDiscount', n: 1 }] }], vp: 'locations' }, { vp: null }),
  card('wlMunk', 'Munk', 'hero', 3, 2, 'Draw a card.\nYou may play a card costing 3 or less from any player\'s Crypt. Then return it.', { colour: 'indigo', fx: [DRAW(1), { k: 'play', from: 'anyCrypt', n: 1, costMax: 3, after: 'return', may: true }] }),
  card('wlIndigo1', 'Indigo-1', 'hero', 4, 1, 'Play a non-Location card from any player\'s Crypt. Then return it.', { colour: 'indigo', fx: [{ k: 'play', from: 'anyCrypt', n: 1, after: 'return', may: true }] }),
  card('wlIndigoStaff', 'Indigo Tribe Staff', 'equipment', 3, 1, 'Surveil 1.\nYou may put a card from your discard pile into your hand.', { colour: 'indigo', fx: [SURV(1), { k: 'take', from: 'pile', n: 1, to: 'hand', may: true }] }),
  card('wlGreenRing', 'Green Lantern Ring', 'equipment', 2, 2, '+1 Power\nIf you\'ve already played two other card types this turn, +2 more Power.', { colour: 'green', fx: [P(1), { k: 'if', c: { playedTypes: 3 }, then: [P(2)] }] }),
  card('wlKilowog', 'Kilowog', 'hero', 4, 1, '+2 Power\nIf you\'ve already played a Villain this turn, draw a card.', { colour: 'green', fx: [P(2), { k: 'if', c: { played: 'villain' }, then: [DRAW(1)] }] }),
  card('wlTomarRe', 'Tomar-Re', 'hero', 3, 2, '+1 Power\nIf you\'ve already played another Hero this turn, +2 more Power.', { colour: 'green', fx: [P(1), { k: 'if', c: { played: 'hero' }, then: [P(2)] }] }),
  card('wlSodamYat', 'Sodam Yat', 'hero', 5, 1, '+2 Power, and +1 Power for each card type you\'ve played this turn (up to +4).', { colour: 'green', fx: [{ k: 'power', n: 2, per: { of: 'playedTypes' }, max: 4 }] }),
  card('wlOa', 'Oa', 'location', 5, 1, STAYS + 'Ongoing: When you play your third card type each turn, draw a card.', { colour: 'green', on: [{ when: 'typesPlayed3', ops: [DRAW(1)] }] }),
  card('wlSpectre', 'The Spectre', 'hero', 7, 1, '+3 Power\nDestroy an Ongoing card or a Location in play.', { colour: 'green', fx: [P(3), { k: 'destroyInPlay' }] }),
  card('wlPowerBattery', 'Power Battery', 'equipment', 2, 2, '+1 Power\nPut a Lantern Charge from its stack into your hand.', { colour: 'green', fx: [P(1), { k: 'kick' }] }),
]

/** The Black Lantern sides of nine Heroes, one in each colour: never in a deck, only a front flipped when it's destroyed.
 *  White brings one back from the Crypt as its Hero side. */
export const WL_BACKS: DcCard[] = [
  { ...card('wlBlIce', 'Black Lantern Ice', 'villain', 2, 0, '+2 Power\nSurveil 1.', { colour: 'black', fx: [P(2), SURV(1)] }), blFront: 'wlIce' },
  { ...card('wlBlBlueBeetle', 'Black Lantern Blue Beetle', 'villain', 3, 0, '+2 Power\nYou may destroy a card in your hand. If you do, draw a card.', { colour: 'black', fx: [P(2), { k: 'destroy', from: 'hand', n: 1, may: true, then: [DRAW(1)] }] }), blFront: 'wlBlueBeetle' },
  { ...card('wlBlDove', 'Black Lantern Dove', 'villain', 3, 0, '+2 Power\nPut a card from your discard pile into your hand.', { colour: 'black', fx: [P(2), { k: 'take', from: 'pile', n: 1, to: 'hand' }] }), blFront: 'wlDove' },
  { ...card('wlBlElongatedMan', 'Black Lantern Elongated Man', 'villain', 3, 0, '+2 Power\nDelirium — Draw a card.', { colour: 'black', fx: [P(2), DELI([DRAW(1)])] }), blFront: 'wlElongatedMan' },
  { ...card('wlBlHawk', 'Black Lantern Hawk', 'villain', 4, 0, '+3 Power\nAttack: Each foe gains a Weakness.', { colour: 'black', fx: [P(3), { k: 'attack', foe: [{ k: 'weakness' }] }] }, { attack: true }), blFront: 'wlHawk' },
  { ...card('wlBlFirestorm', 'Black Lantern Firestorm', 'villain', 4, 0, '+2 Power\nYou may destroy a card in your hand or discard pile.', { colour: 'black', fx: [P(2), { k: 'destroy', from: 'both', n: 1, may: true }] }), blFront: 'wlFirestorm' },
  { ...card('wlBlSuperman', 'Black Lantern Superman', 'villain', 6, 0, '+4 Power\nAttack: Each foe destroys a random card in their hand.', { colour: 'black', fx: [P(4), { k: 'attack', foe: [{ k: 'destroyRandomHand' }] }] }, { attack: true }), blFront: 'wlSupermanE2' },
  { ...card('wlBlJade', 'Black Lantern Jade', 'villain', 3, 0, '+2 Power\nPut a card from your Crypt into your hand.', { colour: 'black', fx: [P(2), FROM_CRYPT()] }), blFront: 'wlJade' },
  { ...card('wlBlMartianManhunter', 'Black Lantern Martian Manhunter', 'villain', 5, 0, '+3 Power\nAttack: Each foe discards a random card.', { colour: 'black', fx: [P(3), { k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }] }, { attack: true }), blFront: 'wlMartianManhunter' },
]

/** War of Light's Kick: sixteen, bought for 3 like a Kick, in the Kick's place. */
export const WL_CHARGE: DcCard = card('wlCharge', 'Lantern Charge', 'superPower', 3, 16, '+2 Power\nSurveil 1.', { colour: 'green', fx: [P(2), SURV(1)] })

const sv = (id: string, name: string, cost: number, vp: number, text: string, fa: string, wl: WlInfo, o: { attack?: true } = {}): DcCard =>
  ({ id, name, type: 'villain', cost, vp, copies: 1, text, superVillain: true, firstAppearance: fa, ...(o.attack ? { attack: true as const } : {}), ...(wl.rise ? { rise: true as const } : {}), wl })

/** The Super-Villains: Nekron face up on top, seven of the other nine shuffled under him. */
export const WL_SUPER_VILLAINS: DcCard[] = [
  sv('wlSvNekron', 'Nekron', 8, 4, '+2 Power\nYou may play a non-Location card from any player\'s Crypt. Then return it.', '', { colour: 'black', fx: [P(2), { k: 'play', from: 'anyCrypt', n: 1, after: 'return', may: true }] }),
  sv('wlSvAgentOrange', 'Agent Orange', 9, 4, 'Gain up to two cards costing 5 or less from the Line-Up.', 'Each player gains a Weakness.', { colour: 'orange', fx: [{ k: 'gain', costMax: 5 }, { k: 'gain', costMax: 5 }], fa: [{ k: 'weakness' }] }),
  sv('wlSvButcher', 'The Butcher', 10, 5, '+3 Power\nYou may destroy a card in your hand. If you do, draw two cards.', 'Each player discards two random cards.', { colour: 'red', fx: [P(3), { k: 'destroy', from: 'hand', n: 1, may: true, then: [DRAW(2)] }], fa: [{ k: 'discardRandom', n: 2 }] }),
  sv('wlSvRelic', 'Relic', 10, 5, '+3 Power\nDestroy an Ongoing card or a Location in play.', 'Every commander in play is knocked out.', { colour: 'orange', fx: [P(3), { k: 'destroyInPlay' }], fa: [{ k: 'knockOut' }] }),
  sv('wlSvAtrocitus', 'Atrocitus Unbound', 10, 5, '+3 Power\nYou may destroy up to two cards in your hand or discard pile. +1 Power for each.', 'Each player destroys a random card in their hand.', { colour: 'red', fx: [P(3), { k: 'destroy', from: 'both', n: 2, may: true, then: [{ k: 'power', per: { of: 'last' } }] }], fa: [{ k: 'destroyRandomHand' }] }),
  sv('wlSvParallax', 'Parallax', 11, 6, '+4 Power\nMadness — +4 Power.', 'Each player discards a random card, then puts the top two cards of their deck into their discard pile.', { colour: 'yellow', fx: [P(4)], madness: [P(4)], fa: [{ k: 'discardRandom', n: 1 }, { k: 'mill', n: 2 }] }),
  sv('wlSvKrona', 'Krona', 11, 6, '+3 Power\nPut a card from your Crypt into your hand.\nReborn — +4 Power.', 'Each player destroys the card with the highest cost in their hand.', { colour: 'white', fx: [P(3), FROM_CRYPT()], reborn: [P(4)], fa: [{ k: 'destroyHighest' }] }),
  sv('wlSvSuperboyPrime', 'Superboy-Prime', 11, 6, '+4 Power\nAttack: Each foe destroys a random Ongoing card or Location they have in play.', 'Each player destroys a random Ongoing card or Location they have in play; a player with none discards a random card.', { colour: 'yellow', fx: [P(4), { k: 'attack', foe: [{ k: 'destroyRandomOngoing' }] }], fa: [{ k: 'destroyRandomOngoing' }] }, { attack: true }),
  sv('wlSvVolthoom', 'Volthoom', 12, 6, '+3 Power, and +1 Power for each card type in your discard pile (up to +4).', 'For the rest of the game, calling a commander costs each player 2 more.', { colour: 'green', fx: [{ k: 'power', n: 3, per: { of: 'pileTypes' }, max: 4 }], fa: [{ k: 'taxUp' }] }),
  sv('wlSvAntiMonitor', 'The Anti-Monitor', 13, 7, '+4 Power\nDestroy an Ongoing card or a Location in play.', 'Each player gains a Weakness for each Ongoing card and Location they have in play.', { colour: 'violet', fx: [P(4), { k: 'destroyInPlay' }], fa: [{ k: 'weaknessPerOngoing' }] }),
]
/** How many Super-Villains a game uses: Nekron and seven of the rest. */
export const WL_SV_IN_GAME = 8

const cmd = (id: string, name: string, colour: WlColour, cost: number, text: string, wl: Omit<WlInfo, 'colour'>): DcCard =>
  card(id, name, 'hero', cost, 1, `Commander: call it into play for ${cost} Power (2 more each time it's been knocked out).\n${text}`, { colour, ...wl }, { ongoing: true, vp: 0 })

/** The commanders: each hero's card, waiting beside its player until called into play for its cost (+2 for each time
 *  it's been knocked out). In play it stays like an Ongoing card, and an Attack that destroys one knocks it out. */
export const WL_COMMANDERS: DcCard[] = [
  cmd('wlcPsychoPirate', 'Psycho-Pirate', 'yellow', 3, 'Ongoing: Each time you discard a card from your hand during your turn: a Hero gives +2 Power, a Villain draws a card, any other card gives +1 Power. Up to three times a turn.', {
    on: [
      { when: 'discard', type: 'hero', ops: [P(2)], limit: 3, key: 'pp' },
      { when: 'discard', type: 'villain', ops: [DRAW(1)], limit: 3, key: 'pp' },
      { when: 'discard', notType: ['hero', 'villain'], ops: [P(1)], limit: 3, key: 'pp' },
    ], role: ['enabler', 'payoff'] }),
  cmd('wlcSinestro', 'Sinestro', 'yellow', 6, 'Ongoing: Each time a card\'s Madness goes off during your turn, it happens twice.', { double: 'madness', role: ['payoff'] }),
  cmd('wlcHawkman', 'Hawkman', 'black', 4, 'Ongoing: Once each turn, you may rise a card without discarding.', { role: ['enabler'] }),
  cmd('wlcBlackHand', 'Black Hand', 'black', 7, 'Ongoing: Each turn, you may play one card of each type from your discard pile. Then destroy them.', {
    use: { cost: { k: 'none' }, ops: [{ k: 'play', from: 'pile', n: 1, after: 'destroy', newType: true }], any: true, label: 'Black Hand: play a card of a new type from your pile' }, role: ['payoff'] }),
  cmd('wlcMera', 'Mera, Red Lantern', 'red', 5, 'Ongoing: Once each turn: destroy a card in your hand, then gain a card from the Line-Up costing up to 2 more than it.', {
    use: { cost: { k: 'destroyHand' }, ops: [{ k: 'gain', costMax: 0, plusLast: 2 }], label: 'Mera: destroy a card in your hand, gain one costing up to 2 more' }, role: ['enabler', 'payoff'] }),
  cmd('wlcBlackRacer', 'The Black Racer', 'red', 6, 'Ongoing: Each time a card of yours is destroyed during your turn, draw a card (up to three a turn).', { on: [{ when: 'destroyed', ops: [DRAW(1)], limit: 3 }], role: ['payoff'] }),
  cmd('wlcChampion', 'The Entity\'s Champion', 'white', 4, 'Ongoing: Once each turn: destroy a card in your hand, then put a card from your Crypt into your hand.', {
    use: { cost: { k: 'destroyHand' }, ops: [FROM_CRYPT()], label: 'The Entity\'s Champion: destroy a card in your hand, one back from your Crypt' }, role: ['enabler'] }),
  cmd('wlcKyle', 'Kyle Rayner', 'white', 6, 'Ongoing: Once each turn, you may play a card from your Crypt. Afterwards it goes into your discard pile.', {
    use: { cost: { k: 'none' }, ops: [{ k: 'play', from: 'crypt', n: 1, after: 'pile' }], label: 'Kyle Rayner: play a card from your Crypt' }, role: ['enabler', 'payoff'] }),
  cmd('wlcAtom', 'The Atom', 'blue', 3, 'Ongoing: The first card you play each turn also puts the top two cards of your deck into your discard pile.', { on: [{ when: 'firstPlay', ops: [MILL(2)] }], role: ['enabler'] }),
  cmd('wlcAquaman', 'Aquaman', 'blue', 6, 'Ongoing: Once each turn: put the top two cards of your deck into your discard pile; then each foe discards the top card of their deck, and you may play one of those.', {
    use: { cost: { k: 'none' }, ops: [MILL(2), { k: 'eachFoe', foe: [{ k: 'playTop' }] }], label: 'Aquaman: mill two, then play from a foe\'s deck' }, role: ['enabler', 'payoff'] }),
  cmd('wlcStarSapphire', 'Star Sapphire', 'violet', 4, 'Ongoing: Once each turn: draw two cards, then discard three cards.', {
    use: { cost: { k: 'none' }, ops: [DRAW(2), { k: 'discard', n: 3 }], label: 'Star Sapphire: draw two, then discard three' }, role: ['enabler'] }),
  cmd('wlcWonderWoman', 'Wonder Woman, Star Sapphire', 'violet', 6, 'Ongoing: At the start of your turn, +1 Power for each card type in your discard pile.', { on: [{ when: 'turnStart', ops: [{ k: 'power', per: { of: 'pileTypes' } }] }], role: ['payoff'] }),
]
export const wlCommander = (id: string): DcCard | undefined => WL_COMMANDERS.find(c => c.id === id)

const hero = (id: string, name: string, colour: WlColour, cmdId: string): WlHero => {
  const c = WL_COMMANDERS.find(x => x.id === cmdId)!
  return { id, name, text: `Commander · call for ${c.cost} Power. ${c.text.split('\n').slice(1).join(' ').replace(/^Ongoing: /, 'In play: ')}`, wl: { colour, on: [] }, cmd: cmdId }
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

const BY_ID = new Map<string, DcCard>([...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS, WL_CHARGE].map(c => [c.id, c]))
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
}
