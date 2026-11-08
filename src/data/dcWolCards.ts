// War of Light: a DC set of its own, played instead of the base set's main deck (docs/games/dc-war-of-light.md). The
// Lantern Corps, three macro decks of two colours each: the pile deck (Yellow → Black), the Crypt deck (Red → White) and
// the Memory deck (Blue → Violet), with Orange, Indigo and Green as general colours. Every card's effect is data
// (`wl`), run by src/utils/dc/wol.ts; the text says the same. Ids start with `wl`. Starters, Kicks and Weaknesses are the
// base set's.

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'

export type WlColour = 'yellow' | 'black' | 'red' | 'white' | 'blue' | 'violet' | 'orange' | 'indigo' | 'green'
/** What the turn remembers (counts this turn, on your own turn). */
export type WlMem = 'madness' | 'pilePlay' | 'destroyed' | 'reborn' | 'discHand' | 'milled' | 'rose'
export type WlCount =
  | { of: 'pileType'; type: DcCardType }
  | { of: 'pileTypes' }
  | { of: 'crypt' }
  | { of: 'mem'; key: WlMem }
  | { of: 'last' }
  | { of: 'lastCost' }
  | { of: 'playedTypes' }
  | { of: 'lingerInPile' }
  | { of: 'foes' }
export type WlCond =
  | { tide: number }
  | { threshold: true }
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
export type WlOp =
  | { k: 'power'; n?: number; per?: WlCount; max?: number }
  | { k: 'draw'; n: number }
  | { k: 'surveil'; n: number }
  | { k: 'mill'; n: number }
  | { k: 'discard'; n: number; may?: true; then?: WlOp[] }
  | { k: 'destroy'; from: 'hand' | 'pile' | 'both'; n: number; may?: true; exact?: true; then?: WlOp[] }
  | { k: 'take'; from: 'pile' | 'crypt'; n: number; to: 'hand' | 'top'; type?: DcCardType; may?: true; restoreBl?: true }
  | { k: 'play'; from: 'pile' | 'crypt' | 'anyCrypt'; n: number; costMax?: number; type?: DcCardType; after: 'destroy' | 'bottom' | 'return'; may?: true }
  | { k: 'gain'; costMax: number; type?: DcCardType; to?: 'hand' }
  | { k: 'attack'; foe: WlFoeOp[] }
  | { k: 'eachFoe'; foe: WlFoeOp[] }
  | { k: 'if'; c: WlCond; then: WlOp[]; else?: WlOp[] }
  | { k: 'toTop'; n: number }
  | { k: 'svDiscount'; n: number }
  | { k: 'destroyInPlay' }
  | { k: 'kick' }
  /** destroy the card itself (a Defense once used: Red Lantern Oath) */
  | { k: 'destroySelf' }
/** When an Ongoing card's, a hero's or a pile card's passive goes off; `limit` times a turn (default 1). */
export type WlWhen = 'turnStart' | 'discard' | 'destroyed' | 'reborn' | 'mill' | 'pilePlay' | 'madness' | 'firstPlay' | 'play' | 'typesPlayed3'
  | 'rise' | 'surveil' | 'playHero' | 'playVillain'
export interface WlTrigger { when: WlWhen; ops: WlOp[]; limit?: number; type?: DcCardType; min?: number }
/** An Ongoing card's ability, used from the screen. */
export interface WlUse {
  cost: { k: 'discard'; type?: DcCardType } | { k: 'destroyHand' } | { k: 'destroyPile'; n: number } | { k: 'self' } | { k: 'topFromHand' } | { k: 'none' }
  ops: WlOp[]
  /** any number of times on your turn (else once each turn) */
  any?: true
  label: string
}
export type WlVp = 'madness' | 'rise' | 'fallen' | 'reborn' | 'tide' | 'linger' | 'locations' | 'types'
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
  linger?: true
  /** a Super-Villain's First Appearance, to every player */
  fa?: WlFoeOp[]
  /** end of the game: 1 VP for each card you own with this (up to 5) */
  vp?: WlVp
  /** the role in its deck, for the workbook */
  role?: ('enabler' | 'payoff')[]
}
export interface WlHero extends DcSuperHero { wl: { colour: WlColour; on: WlTrigger[] } }

type Opt = { attack?: true; defense?: true; ongoing?: true; blBack?: string; vp?: number | null }
const card = (id: string, name: string, type: DcCardType, cost: number, copies: number, text: string, wl: WlInfo, o: Opt = {}): DcCard => ({
  id, name, type, cost, vp: o.vp === undefined ? (cost >= 6 ? 2 : 1) : o.vp, copies, text,
  ...(o.attack ? { attack: true as const } : {}), ...(o.defense ? { defense: true as const } : {}), ...(o.ongoing ? { ongoing: true as const } : {}),
  ...(o.blBack ? { blBack: o.blBack } : {}), ...(wl.rise ? { rise: true as const } : {}), wl,
})
const STAYS = 'When you play this card, leave it in front of you for the rest of the game.\n'
const P = (n: number): WlOp => ({ k: 'power', n })
const DEF = 'Defense: You may discard this card to avoid an Attack. If you do, '
const VPL = (what: string) => `\nAt the end of the game, worth 1 VP for each ${what} you own (up to 5).`

/** The main deck. */
export const WL_MAIN_DECK: DcCard[] = [
  // ── Yellow · fear (the Sinestro Corps): discard from your hand. Madness. ──
  card('wlAmonSur', 'Amon Sur', 'villain', 3, 1, '+2 Power\nMadness — +1 Power and surveil 2.', { colour: 'yellow', fx: [P(2)], madness: [P(1), { k: 'surveil', n: 2 }], role: ['payoff'] }),
  card('wlYellowImpulse', 'Yellow Impulse', 'superPower', 2, 1, '+1 Power\nMadness — Put a Kick from the Kick stack into your hand.', { colour: 'yellow', fx: [P(1)], madness: [{ k: 'kick' }], role: ['payoff'] }),
  card('wlKaruSil', 'Karu-Sil', 'villain', 4, 1, '+1 Power\nDiscard a card, then draw two cards.', { colour: 'yellow', fx: [P(1), { k: 'discard', n: 1 }, { k: 'draw', n: 2 }], role: ['enabler'] }),
  card('wlFirestorm', 'Firestorm', 'hero', 4, 1, '+1 Power\nMadness — Draw a card and +1 Power.', { colour: 'yellow', fx: [P(1)], madness: [{ k: 'draw', n: 1 }, P(1)], role: ['payoff'] }, { blBack: 'wlBlFirestorm' }),
  card('wlFearGas', 'Fear Gas', 'superPower', 2, 2, '+1 Power\nMadness — +3 Power.', { colour: 'yellow', fx: [P(1)], madness: [P(3)], role: ['payoff'] }),
  card('wlDespotellis', 'Despotellis', 'villain', 2, 2, '+1 Power\nMadness — +2 Power and draw a card.', { colour: 'yellow', fx: [P(1)], madness: [P(2), { k: 'draw', n: 1 }], role: ['payoff'] }),
  card('wlKryb', 'Kryb', 'villain', 2, 1, 'Draw a card, then discard a card.', { colour: 'yellow', fx: [{ k: 'draw', n: 1 }, { k: 'discard', n: 1 }], role: ['enabler'] }),
  card('wlScarecrow', 'Scarecrow', 'villain', 3, 2, 'Draw two cards, then discard two cards.', { colour: 'yellow', fx: [{ k: 'draw', n: 2 }, { k: 'discard', n: 2 }], role: ['enabler'] }),
  card('wlYellowRing', 'Yellow Lantern Ring', 'equipment', 3, 2, '+1 Power\nYou may discard a card. If you do, draw a card.', { colour: 'yellow', fx: [P(1), { k: 'discard', n: 1, may: true, then: [{ k: 'draw', n: 1 }] }], role: ['enabler'] }),
  card('wlSoranik', 'Soranik Natu', 'hero', 3, 2, 'Draw a card.\nIf you\'ve discarded a card from your hand this turn, +2 Power.', { colour: 'yellow', fx: [{ k: 'draw', n: 1 }, { k: 'if', c: { mem: 'discHand' }, then: [P(2)] }], role: ['payoff'] }),
  card('wlWhisper', 'Parallax\'s Whisper', 'superPower', 3, 1, '+1 Power\nMadness — Draw two cards.', { colour: 'yellow', fx: [P(1)], madness: [{ k: 'draw', n: 2 }], role: ['payoff'] }),
  card('wlFearShield', 'Fear Shield', 'superPower', 3, 1, '+2 Power\n' + DEF + 'draw a card.', { colour: 'yellow', fx: [P(2)], defend: [{ k: 'draw', n: 1 }] }, { defense: true }),
  card('wlArkillo', 'Arkillo', 'villain', 4, 1, '+2 Power\nAttack: Each foe discards a random card.\nMadness — Each foe discards a random card.', { colour: 'yellow', fx: [P(2), { k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }], madness: [{ k: 'eachFoe', foe: [{ k: 'discardRandom', n: 1 }] }], role: ['payoff'] }, { attack: true }),
  card('wlLyssa', 'Lyssa Drak', 'villain', 5, 1, '+2 Power, and +1 Power for each card you\'ve discarded from your hand this turn (up to +4).', { colour: 'yellow', fx: [{ k: 'power', n: 2, per: { of: 'mem', key: 'discHand' }, max: 4 }], role: ['payoff'] }),
  card('wlBookOfParallax', 'Book of Parallax', 'equipment', 5, 1, STAYS + 'Ongoing: Discard a card: +1 Power. You may do this any number of times on your turn.', { colour: 'yellow', use: { cost: { k: 'discard' }, ops: [P(1)], any: true, label: 'Book of Parallax: discard a card, +1 Power' }, role: ['enabler'] }, { ongoing: true }),
  card('wlQward', 'Qward', 'location', 5, 1, STAYS + 'Ongoing: The first time you discard a card from your hand each turn, draw a card.', { colour: 'yellow', on: [{ when: 'discard', ops: [{ k: 'draw', n: 1 }] }], role: ['enabler'] }),
  card('wlYellowBattery', 'Yellow Central Battery', 'equipment', 6, 1, STAYS + 'Ongoing: Each time a card\'s Madness goes off during your turn, +1 Power (up to +3 a turn).', { colour: 'yellow', on: [{ when: 'madness', ops: [P(1)], limit: 3 }], role: ['payoff'] }, { ongoing: true }),
  card('wlMongul', 'Mongul', 'villain', 6, 1, '+3 Power\nAttack: Each foe discards a random card.\nIf you have no cards in hand, +2 more Power.', { colour: 'yellow', fx: [P(3), { k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }, { k: 'if', c: { handEmpty: true }, then: [P(2)] }], role: ['payoff'] }, { attack: true }),
  card('wlFearIncarnate', 'Fear Incarnate', 'villain', 6, 1, '+3 Power' + VPL('card with Madness'), { colour: 'yellow', fx: [P(3)], vp: 'madness', role: ['payoff'] }, { vp: null }),

  // ── Black · death (the Black Lanterns): play from your discard pile. Rise. ──
  card('wlScar', 'Scar', 'villain', 4, 1, '+2 Power\nMadness — Play a card costing 3 or less from your discard pile. Then destroy it.', { colour: 'black', fx: [P(2)], madness: [{ k: 'play', from: 'pile', n: 1, costMax: 3, after: 'destroy', may: true }], role: ['payoff'] }),
  card('wlMartianManhunter', 'Martian Manhunter', 'hero', 5, 1, '+2 Power and draw a card.\nRise.', { colour: 'black', fx: [P(2), { k: 'draw', n: 1 }], rise: true, role: ['payoff'] }, { blBack: 'wlBlMartianManhunter' }),
  card('wlBlackRing', 'Black Lantern Ring', 'equipment', 2, 2, '+1 Power\nPut the top card of your deck into your discard pile.\nRise.', { colour: 'black', fx: [P(1), { k: 'mill', n: 1 }], rise: true, role: ['enabler', 'payoff'] }),
  card('wlGentlemanGhost', 'Gentleman Ghost', 'villain', 2, 1, '+2 Power\nRise. Gentleman Ghost needs no discard to rise.', { colour: 'black', fx: [P(2)], rise: true, riseFree: true, role: ['payoff'] }),
  card('wlUndyingWill', 'Undying Will', 'superPower', 2, 2, 'Draw a card.\nRise.', { colour: 'black', fx: [{ k: 'draw', n: 1 }], rise: true, role: ['payoff'] }),
  card('wlDarkSummons', 'Dark Summons', 'superPower', 3, 1, '+1 Power\nMadness — Put a card from your discard pile into your hand.', { colour: 'black', fx: [P(1)], madness: [{ k: 'take', from: 'pile', n: 1, to: 'hand' }], role: ['payoff'] }),
  card('wlTalia', 'Talia al Ghul', 'villain', 3, 2, '+1 Power\nIf you\'ve played a card from your discard pile this turn, +3 more Power.', { colour: 'black', fx: [P(1), { k: 'if', c: { mem: 'pilePlay' }, then: [P(3)] }], role: ['payoff'] }),
  card('wlResurrectionMan', 'Resurrection Man', 'hero', 3, 2, 'Draw two cards, then discard a card.', { colour: 'black', fx: [{ k: 'draw', n: 2 }, { k: 'discard', n: 1 }], role: ['enabler'] }),
  card('wlGraveChill', 'Grave Chill', 'superPower', 3, 1, '+2 Power\n' + DEF + 'surveil 2.', { colour: 'black', fx: [P(2)], defend: [{ k: 'surveil', n: 2 }] }, { defense: true }),
  card('wlWilliamHand', 'William Hand', 'villain', 4, 1, '+2 Power\nYou may play a card costing 3 or less from your discard pile. Then destroy it.', { colour: 'black', fx: [P(2), { k: 'play', from: 'pile', n: 1, costMax: 3, after: 'destroy', may: true }], role: ['payoff'] }),
  card('wlBlackCorps', 'Black Lantern Corps', 'villain', 4, 1, '+1 Power\nAttack: Each foe discards a random card. You may put one of the discarded cards into your discard pile.', { colour: 'black', fx: [P(1), { k: 'attack', foe: [{ k: 'stealDiscard' }] }], role: ['enabler'] }, { attack: true }),
  card('wlBlackSwarm', 'Black Lantern Swarm', 'villain', 5, 1, '+2 Power\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', { colour: 'black', fx: [P(2), { k: 'attack', foe: [{ k: 'playTop' }] }], role: ['payoff'] }, { attack: true }),
  card('wlSuperboy', 'Superboy', 'hero', 5, 1, '+2 Power\nSurveil 2.\nRise.', { colour: 'black', fx: [P(2), { k: 'surveil', n: 2 }], rise: true, role: ['payoff'] }),
  card('wlPhantomStranger', 'Phantom Stranger', 'hero', 5, 1, 'You may play a card costing 4 or less from your discard pile. Then destroy it.\nDraw a card.', { colour: 'black', fx: [{ k: 'play', from: 'pile', n: 1, costMax: 4, after: 'destroy', may: true }, { k: 'draw', n: 1 }], role: ['payoff'] }),
  card('wlLazarusPit', 'The Lazarus Pit', 'location', 5, 1, STAYS + 'Ongoing: The first time you play a card from your discard pile during each of your turns, +2 Power.', { colour: 'black', on: [{ when: 'pilePlay', ops: [P(2)] }], role: ['payoff'] }),
  card('wlNecromancy', 'Necromancy', 'superPower', 5, 1, 'Play up to two cards costing 3 or less from your discard pile. Then destroy them.', { colour: 'black', fx: [{ k: 'play', from: 'pile', n: 2, costMax: 3, after: 'destroy', may: true }], role: ['payoff'] }),
  card('wlScythe', 'Scythe of Nekron', 'equipment', 5, 1, STAYS + 'Ongoing: Once each turn, you may play a card costing 2 or less from your discard pile. Then put it on the bottom of your deck.', { colour: 'black', use: { cost: { k: 'none' }, ops: [{ k: 'play', from: 'pile', n: 1, costMax: 2, after: 'bottom' }], label: 'Scythe of Nekron: play a card costing 2 or less from your pile' }, role: ['payoff'] }, { ongoing: true }),
  card('wlBlackBattery', 'Black Central Battery', 'equipment', 6, 1, STAYS + 'Ongoing: Cards in your discard pile costing 3 or less have Rise.', { colour: 'black', role: ['enabler'] }, { ongoing: true }),
  card('wlBookOfTheBlack', 'Book of the Black', 'equipment', 6, 1, '+2 Power' + VPL('card with Rise'), { colour: 'black', fx: [P(2)], vp: 'rise', role: ['payoff'] }, { vp: null }),

  // ── Red · rage (the Red Lanterns): destroy for value. Fallen. ──
  card('wlRazer', 'Razer', 'hero', 3, 1, '+2 Power\nFallen — Each foe discards a random card.', { colour: 'red', fx: [P(2)], fallen: [{ k: 'eachFoe', foe: [{ k: 'discardRandom', n: 1 }] }], role: ['payoff'] }),
  card('wlVice', 'Vice', 'villain', 4, 1, '+2 Power\nFallen — Put a card from your discard pile into your hand.', { colour: 'red', fx: [P(2)], fallen: [{ k: 'take', from: 'pile', n: 1, to: 'hand' }], role: ['payoff'] }),
  card('wlBloodRage', 'Blood Rage', 'superPower', 2, 2, '+1 Power\nYou may destroy a card in your hand. If you do, +2 more Power.', { colour: 'red', fx: [P(1), { k: 'destroy', from: 'hand', n: 1, may: true, then: [P(2)] }], role: ['enabler', 'payoff'] }),
  card('wlDexStarr', 'Dex-Starr', 'villain', 2, 2, '+1 Power\nFallen — +3 Power.', { colour: 'red', fx: [P(1)], fallen: [P(3)], role: ['payoff'] }),
  card('wlGravedigger', 'Gravedigger', 'hero', 2, 2, '+1 Power\nIf a card of yours was destroyed this turn, +3 more Power.', { colour: 'red', fx: [P(1), { k: 'if', c: { mem: 'destroyed' }, then: [P(3)] }], role: ['payoff'] }),
  card('wlBleez', 'Bleez', 'villain', 3, 1, '+2 Power\nFallen — Draw two cards.', { colour: 'red', fx: [P(2)], fallen: [{ k: 'draw', n: 2 }], role: ['payoff'] }),
  card('wlSkallox', 'Skallox', 'villain', 3, 1, '+2 Power\nFallen — +2 Power and draw a card.', { colour: 'red', fx: [P(2)], fallen: [P(2), { k: 'draw', n: 1 }], role: ['payoff'] }),
  card('wlRedRing', 'Red Lantern Ring', 'equipment', 3, 2, '+1 Power\nYou may destroy a card in your hand or discard pile. If you do, draw a card.', { colour: 'red', fx: [P(1), { k: 'destroy', from: 'both', n: 1, may: true, then: [{ k: 'draw', n: 1 }] }], role: ['enabler'] }),
  card('wlRedOath', 'Red Lantern Oath', 'superPower', 3, 1, '+2 Power\n' + DEF + 'destroy it.\nFallen — Draw a card.', { colour: 'red', fx: [P(2)], defend: [{ k: 'destroySelf' }], fallen: [{ k: 'draw', n: 1 }] }, { defense: true }),
  card('wlHawk', 'Hawk', 'hero', 4, 1, '+2 Power\nYou may destroy a card in your hand.', { colour: 'red', fx: [P(2), { k: 'destroy', from: 'hand', n: 1, may: true }], role: ['enabler', 'payoff'] }, { blBack: 'wlBlHawk' }),
  card('wlGuyRed', 'Guy Gardner, Red Lantern', 'hero', 4, 1, '+2 Power\nIf a card of yours was destroyed this turn, +2 more Power and draw a card.', { colour: 'red', fx: [P(2), { k: 'if', c: { mem: 'destroyed' }, then: [P(2), { k: 'draw', n: 1 }] }], role: ['payoff'] }),
  card('wlBloodAltar', 'Blood Altar', 'villain', 4, 1, STAYS + 'Ongoing: Destroy a card in your hand: +Power equal to its cost (up to +4). Once each turn.', { colour: 'red', use: { cost: { k: 'destroyHand' }, ops: [{ k: 'power', per: { of: 'lastCost' }, max: 4 }], label: 'Blood Altar: destroy a card in your hand, +Power equal to its cost' }, role: ['enabler'] }, { ongoing: true }),
  card('wlZox', 'Zilius Zox', 'villain', 4, 1, '+2 Power\nAttack: Each foe discards the top card of their deck. If its cost is 1 or more, it\'s destroyed.', { colour: 'red', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyTopIfCost' }] }] }, { attack: true }),
  card('wlYsmault', 'Ysmault', 'location', 5, 1, STAYS + 'Ongoing: Each time a card of yours is destroyed during your turn, +1 Power (up to +3 a turn).', { colour: 'red', on: [{ when: 'destroyed', ops: [P(1)], limit: 3 }], role: ['payoff'] }),
  card('wlRedBattery', 'Red Central Battery', 'equipment', 5, 1, STAYS + 'Ongoing: The first time a card of yours is destroyed during each of your turns, draw a card.', { colour: 'red', on: [{ when: 'destroyed', ops: [{ k: 'draw', n: 1 }] }], role: ['payoff'] }, { ongoing: true }),
  card('wlAtrocitus', 'Atrocitus', 'villain', 6, 1, '+3 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.', { colour: 'red', fx: [P(3), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }] }, { attack: true }),
  card('wlRageEternal', 'Rage Eternal', 'superPower', 6, 1, '+3 Power' + VPL('card with Fallen'), { colour: 'red', fx: [P(3)], vp: 'fallen', role: ['payoff'] }, { vp: null }),

  // ── White · life (the White Lantern): bring cards back from your Crypt. Reborn. ──
  card('wlLastRites', 'Last Rites', 'superPower', 2, 2, '+1 Power\nYou may destroy a card in your hand.\nReborn — +2 Power.', { colour: 'white', fx: [P(1), { k: 'destroy', from: 'hand', n: 1, may: true }], reborn: [P(2)], role: ['enabler', 'payoff'] }),
  card('wlMartyrsLight', 'Martyr\'s Light', 'superPower', 2, 1, '+1 Power\nFallen — Put a card from your Crypt into your hand.', { colour: 'white', fx: [P(1)], fallen: [{ k: 'take', from: 'crypt', n: 1, to: 'hand', restoreBl: true }], role: ['payoff', 'enabler'] }),
  card('wlWhiteLight', 'White Light', 'superPower', 3, 2, '+1 Power\nPut a card from your Crypt into your hand.', { colour: 'white', fx: [P(1), { k: 'take', from: 'crypt', n: 1, to: 'hand', restoreBl: true }], role: ['enabler'] }),
  card('wlWhiteRing', 'White Lantern Ring', 'equipment', 3, 2, '+1 Power\nYou may put a card from your Crypt on top of your deck.', { colour: 'white', fx: [P(1), { k: 'take', from: 'crypt', n: 1, to: 'top', may: true, restoreBl: true }], role: ['enabler'] }),
  card('wlJasonTodd', 'Jason Todd', 'hero', 3, 2, '+2 Power\nReborn — Draw two cards.', { colour: 'white', fx: [P(2)], reborn: [{ k: 'draw', n: 2 }], role: ['payoff'] }),
  card('wlGrace', 'Entity\'s Grace', 'superPower', 3, 1, '+2 Power\n' + DEF + 'put a card from your Crypt into your hand.', { colour: 'white', fx: [P(2)], defend: [{ k: 'take', from: 'crypt', n: 1, to: 'hand', restoreBl: true }] }, { defense: true }),
  card('wlPossession', 'Ghostly Possession', 'superPower', 4, 1, '+2 Power\nAttack: Each foe puts a Punch or Vulnerability from their discard pile on top of their deck.', { colour: 'white', fx: [P(2), { k: 'attack', foe: [{ k: 'topdeckStarter' }] }] }, { attack: true }),
  card('wlSwampThing', 'Swamp Thing', 'hero', 4, 1, '+2 Power\nReborn — Put a card from your Crypt into your hand.', { colour: 'white', fx: [P(2)], reborn: [{ k: 'take', from: 'crypt', n: 1, to: 'hand', restoreBl: true }], role: ['payoff', 'enabler'] }),
  card('wlRestoration', 'Restoration', 'superPower', 4, 1, 'Put up to two cards from your Crypt into your hand. A Black Lantern card comes back as its Hero side.', { colour: 'white', fx: [{ k: 'take', from: 'crypt', n: 2, to: 'hand', may: true, restoreBl: true }], role: ['enabler'] }),
  card('wlAquamanReborn', 'Aquaman Reborn', 'hero', 5, 1, '+3 Power\nReborn — +2 Power and draw a card.', { colour: 'white', fx: [P(3)], reborn: [P(2), { k: 'draw', n: 1 }], role: ['payoff'] }),
  card('wlPurify', 'Purify', 'superPower', 5, 1, '+2 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nThen you may put a card from your Crypt into your hand.', { colour: 'white', fx: [P(2), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }, { k: 'take', from: 'crypt', n: 1, to: 'hand', may: true, restoreBl: true }] }, { attack: true }),
  card('wlLifeEntity', 'The Life Entity', 'location', 5, 1, STAYS + 'Ongoing: The first time a card returns from your Crypt each turn, draw a card.', { colour: 'white', on: [{ when: 'reborn', ops: [{ k: 'draw', n: 1 }] }], role: ['payoff'] }),
  card('wlWhiteBattery', 'White Power Battery', 'equipment', 5, 1, STAYS + 'Ongoing: Discard a card: Put a card from your Crypt into your hand. Once each turn.', { colour: 'white', use: { cost: { k: 'discard' }, ops: [{ k: 'take', from: 'crypt', n: 1, to: 'hand', restoreBl: true }], label: 'White Power Battery: discard a card, a card from your Crypt into your hand' }, role: ['enabler'] }, { ongoing: true }),
  card('wlSupermanE2', 'Superman of Earth-2', 'hero', 6, 1, '+3 Power\nDraw a card.', { colour: 'white', fx: [P(3), { k: 'draw', n: 1 }], role: ['payoff'] }, { blBack: 'wlBlSuperman' }),
  card('wlHalReborn', 'Hal Jordan Reborn', 'hero', 6, 1, '+3 Power\nReborn — +3 Power and draw a card.', { colour: 'white', fx: [P(3)], reborn: [P(3), { k: 'draw', n: 1 }], role: ['payoff'] }),
  card('wlResurrection', 'Resurrection', 'superPower', 6, 1, STAYS + 'Ongoing: Each time a card returns from your Crypt during your turn, +1 Power (up to +3 a turn).', { colour: 'white', on: [{ when: 'reborn', ops: [P(1)], limit: 3 }], role: ['payoff'] }, { ongoing: true }),
  card('wlBookOfLife', 'Book of Life', 'equipment', 6, 1, '+2 Power' + VPL('card with Reborn'), { colour: 'white', fx: [P(2)], vp: 'reborn', role: ['payoff'] }, { vp: null }),

  // ── Blue · hope (the Blue Lanterns): fill the pile from your deck. Surveil, Tide. ──
  card('wlElongatedMan', 'Elongated Man', 'hero', 3, 1, '+1 Power\nSurveil 1.', { colour: 'blue', fx: [P(1), { k: 'surveil', n: 1 }], role: ['enabler'] }, { blBack: 'wlBlElongatedMan' }),
  card('wlBlueRing', 'Blue Lantern Ring', 'equipment', 2, 2, 'Surveil 2.\nTide 2 — +2 Power.', { colour: 'blue', fx: [{ k: 'surveil', n: 2 }, { k: 'if', c: { tide: 2 }, then: [P(2)] }], role: ['enabler', 'payoff'] }),
  card('wlHopeFlare', 'Hope Flare', 'superPower', 2, 2, '+1 Power\nPut the top card of your deck into your discard pile.\nTide 2 — Draw a card.', { colour: 'blue', fx: [P(1), { k: 'mill', n: 1 }, { k: 'if', c: { tide: 2 }, then: [{ k: 'draw', n: 1 }] }], role: ['enabler', 'payoff'] }),
  card('wlSaintWalker', 'Saint Walker', 'hero', 3, 2, '+1 Power\nPut the top two cards of your deck into your discard pile.\nTide 3 — Draw a card.', { colour: 'blue', fx: [P(1), { k: 'mill', n: 2 }, { k: 'if', c: { tide: 3 }, then: [{ k: 'draw', n: 1 }] }], role: ['enabler', 'payoff'] }),
  card('wlBoomerang', 'Captain Boomerang', 'villain', 3, 1, '+2 Power\nSurveil 1.', { colour: 'blue', fx: [P(2), { k: 'surveil', n: 1 }], role: ['enabler'] }),
  card('wlShadowThief', 'Shadow Thief', 'villain', 3, 1, 'Draw a card, then put the top two cards of your deck into your discard pile.', { colour: 'blue', fx: [{ k: 'draw', n: 1 }, { k: 'mill', n: 2 }], role: ['enabler'] }),
  card('wlForesight', 'Foresight', 'superPower', 3, 1, '+2 Power\n' + DEF + 'surveil 2.', { colour: 'blue', fx: [P(2)], defend: [{ k: 'surveil', n: 2 }] }, { defense: true }),
  card('wlPrecognition', 'Precognition', 'superPower', 3, 1, STAYS + 'Ongoing: Put a card from your hand on top of your deck: Surveil 2. Once each turn.', { colour: 'blue', use: { cost: { k: 'topFromHand' }, ops: [{ k: 'surveil', n: 2 }], label: 'Precognition: a card on top of your deck, surveil 2' }, role: ['enabler'] }, { ongoing: true }),
  card('wlWarth', 'Brother Warth', 'hero', 4, 1, '+2 Power\nTide 3 — +3 more Power.', { colour: 'blue', fx: [P(2), { k: 'if', c: { tide: 3 }, then: [P(3)] }], role: ['payoff'] }),
  card('wlWarthStaff', 'Warth\'s Staff', 'equipment', 4, 1, '+2 Power\nAttack: A foe puts an Ongoing card or a Location they have in play on top of their deck (you choose).', { colour: 'blue', fx: [P(2), { k: 'attack', foe: [{ k: 'bounceOngoing' }] }] }, { attack: true }),
  card('wlGanthet', 'Ganthet', 'hero', 5, 1, 'Surveil 3. +1 Power for each card you put into your discard pile this way.', { colour: 'blue', fx: [{ k: 'surveil', n: 3 }, { k: 'power', per: { of: 'last' } }], role: ['enabler', 'payoff'] }),
  card('wlReverseFlash', 'Reverse-Flash', 'villain', 5, 1, '+2 Power\nSurveil 3.\nTide 4 — Draw two cards.', { colour: 'blue', fx: [P(2), { k: 'surveil', n: 3 }, { k: 'if', c: { tide: 4 }, then: [{ k: 'draw', n: 2 }] }], role: ['enabler', 'payoff'] }),
  card('wlOdym', 'Odym', 'location', 5, 1, STAYS + 'Ongoing: At the start of your turn, surveil 2.', { colour: 'blue', on: [{ when: 'turnStart', ops: [{ k: 'surveil', n: 2 }] }], role: ['enabler'] }),
  card('wlBlueBattery', 'Blue Central Battery', 'equipment', 5, 1, STAYS + 'Ongoing: The first time 3 or more cards go from your deck to your discard pile in a turn, draw two cards.', { colour: 'blue', on: [{ when: 'mill', min: 3, ops: [{ k: 'draw', n: 2 }] }], role: ['payoff'] }, { ongoing: true }),
  card('wlStarro', 'Starro', 'villain', 6, 1, 'Surveil 2.\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', { colour: 'blue', fx: [{ k: 'surveil', n: 2 }, { k: 'attack', foe: [{ k: 'playTop' }] }] }, { attack: true }),
  card('wlTomeOfOa', 'Tome of the Guardians', 'equipment', 6, 1, '+2 Power\nSurveil 2.' + VPL('card with Tide'), { colour: 'blue', fx: [P(2), { k: 'surveil', n: 2 }], vp: 'tide', role: ['payoff'] }, { vp: null }),

  // ── Violet · love (the Star Sapphires): hold on to your pile. Threshold, Linger. ──
  card('wlDove', 'Dove', 'hero', 3, 1, '+2 Power\nLinger.', { colour: 'violet', fx: [P(2)], linger: true, role: ['enabler'] }, { blBack: 'wlBlDove' }),
  card('wlFatalDevotion', 'Fatal Devotion', 'superPower', 3, 1, '+2 Power\nFallen — Put the top two cards of your deck into your discard pile.', { colour: 'violet', fx: [P(2)], fallen: [{ k: 'mill', n: 2 }], role: ['enabler'] }),
  card('wlSapphireRing', 'Star Sapphire Ring', 'equipment', 2, 2, '+1 Power\nThreshold — +2 more Power.\nLinger.', { colour: 'violet', fx: [P(1), { k: 'if', c: { threshold: true }, then: [P(2)] }], linger: true, role: ['enabler', 'payoff'] }),
  card('wlCarol', 'Carol Ferris', 'hero', 3, 2, '+1 Power\nThreshold — Draw a card.\nLinger.', { colour: 'violet', fx: [P(1), { k: 'if', c: { threshold: true }, then: [{ k: 'draw', n: 1 }] }], linger: true, role: ['enabler', 'payoff'] }),
  card('wlPriestess', 'Zamaron Priestess', 'hero', 2, 2, '+1 Power\nPut the top card of your deck into your discard pile.\nLinger.', { colour: 'violet', fx: [P(1), { k: 'mill', n: 1 }], linger: true, role: ['enabler'] }),
  card('wlMiri', 'Miri Riam', 'hero', 4, 1, '+2 Power\nThreshold — Put a card from your discard pile into your hand.', { colour: 'violet', fx: [P(2), { k: 'if', c: { threshold: true }, then: [{ k: 'take', from: 'pile', n: 1, to: 'hand' }] }], role: ['payoff'] }),
  card('wlMemory', 'Sapphire Memory', 'superPower', 3, 1, '+1 Power for each Hero in your discard pile (up to +4).', { colour: 'violet', fx: [{ k: 'power', per: { of: 'pileType', type: 'hero' }, max: 4 }], role: ['payoff'] }),
  card('wlVioletShield', 'Violet Shield', 'superPower', 3, 1, '+2 Power\n' + DEF + 'draw a card.\nLinger.', { colour: 'violet', fx: [P(2)], defend: [{ k: 'draw', n: 1 }], linger: true }, { defense: true }),
  card('wlCrystal', 'Sapphire Crystal', 'equipment', 3, 1, '+1 Power\nWhile this is in your discard pile, the first card you play each turn gives +1 Power.\nLinger.', { colour: 'violet', fx: [P(1)], pile: [{ when: 'firstPlay', ops: [P(1)] }], linger: true, role: ['enabler', 'payoff'] }),
  card('wlEmbrace', 'Love\'s Embrace', 'superPower', 4, 1, '+1 Power\nThreshold — +3 more Power.', { colour: 'violet', fx: [P(1), { k: 'if', c: { threshold: true }, then: [P(3)] }], role: ['payoff'] }),
  card('wlFatality', 'Fatality', 'villain', 4, 1, '+2 Power\nThreshold — Attack: Each foe discards a random card.', { colour: 'violet', fx: [P(2), { k: 'if', c: { threshold: true }, then: [{ k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }] }], role: ['payoff'] }, { attack: true }),
  card('wlAgapo', 'Queen Aga\'po', 'villain', 5, 1, '+1 Power, and +1 Power for each Villain in your discard pile (up to +4).', { colour: 'violet', fx: [{ k: 'power', n: 1, per: { of: 'pileType', type: 'villain' }, max: 4 }], role: ['payoff'] }),
  card('wlPredator', 'The Predator', 'villain', 5, 1, '+3 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nThreshold — Draw a card.', { colour: 'violet', fx: [P(3), { k: 'attack', foe: [{ k: 'destroyOngoing' }] }, { k: 'if', c: { threshold: true }, then: [{ k: 'draw', n: 1 }] }] }, { attack: true }),
  card('wlZamaron', 'Zamaron', 'location', 5, 1, STAYS + 'Ongoing: Your cards costing 1 or 2 have Linger.', { colour: 'violet', role: ['enabler'] }),
  card('wlVioletBattery', 'Violet Central Battery', 'equipment', 6, 1, STAYS + 'Ongoing: While Threshold is on, the first card you play each turn gives +2 Power.', { colour: 'violet', on: [{ when: 'firstPlay', ops: [{ k: 'if', c: { threshold: true }, then: [P(2)] }] }], role: ['payoff'] }, { ongoing: true }),
  card('wlZamaronCrystal', 'The Heart of Zamaron', 'equipment', 6, 1, '+3 Power\nThreshold — +2 more Power.' + VPL('card with Linger'), { colour: 'violet', fx: [P(3), { k: 'if', c: { threshold: true }, then: [P(2)] }], vp: 'linger', role: ['payoff'] }, { vp: null }),

  // ── Orange · avarice, Indigo · compassion, Green · will: general cards, and small typal benefits ──
  card('wlBlueBeetle', 'Blue Beetle', 'hero', 3, 1, '+1 Power\nSuper-Villains cost you 1 less to defeat this turn.\nDraw a card.', { colour: 'orange', fx: [P(1), { k: 'svDiscount', n: 1 }, { k: 'draw', n: 1 }] }, { blBack: 'wlBlBlueBeetle' }),
  card('wlIce', 'Ice', 'hero', 2, 1, '+1 Power\nYou may play a card costing 2 or less from any player\'s Crypt. Then return it.', { colour: 'indigo', fx: [P(1), { k: 'play', from: 'anyCrypt', n: 1, costMax: 2, after: 'return', may: true }] }, { blBack: 'wlBlIce' }),
  card('wlJade', 'Jade', 'hero', 3, 1, '+1 Power\nIf you\'ve already played a Villain this turn, +2 more Power.', { colour: 'green', fx: [P(1), { k: 'if', c: { played: 'villain' }, then: [P(2)] }] }, { blBack: 'wlBlJade' }),
  card('wlGlomulus', 'Glomulus', 'villain', 2, 2, '+1 Power\nAttack: Each foe discards a random card. You may put one of the discarded cards into your discard pile.', { colour: 'orange', fx: [P(1), { k: 'attack', foe: [{ k: 'stealDiscard' }] }] }, { attack: true }),
  card('wlOrangeRing', 'Orange Lantern Ring', 'equipment', 3, 2, '+2 Power\nSuper-Villains cost you 1 less to defeat this turn.', { colour: 'orange', fx: [P(2), { k: 'svDiscount', n: 1 }] }),
  card('wlLarfleeze', 'Larfleeze', 'villain', 5, 1, '+1 Power\nGain a card costing 4 or less from the Line-Up.', { colour: 'orange', fx: [P(1), { k: 'gain', costMax: 4 }] }),
  card('wlHoard', 'Larfleeze\'s Hoard', 'location', 6, 1, STAYS + 'Ongoing: Super-Villains cost you 1 less to defeat.' + VPL('Location'), { colour: 'orange', on: [{ when: 'turnStart', ops: [{ k: 'svDiscount', n: 1 }] }], vp: 'locations' }, { vp: null }),
  card('wlMunk', 'Munk', 'hero', 3, 2, 'Draw a card.\nYou may play a card costing 3 or less from any player\'s Crypt. Then return it.', { colour: 'indigo', fx: [{ k: 'draw', n: 1 }, { k: 'play', from: 'anyCrypt', n: 1, costMax: 3, after: 'return', may: true }] }),
  card('wlIndigo1', 'Indigo-1', 'hero', 4, 1, 'Play a non-Location card from any player\'s Crypt. Then return it.', { colour: 'indigo', fx: [{ k: 'play', from: 'anyCrypt', n: 1, after: 'return', may: true }] }),
  card('wlIndigoStaff', 'Indigo Tribe Staff', 'equipment', 3, 1, 'Surveil 1.\nYou may put a card from your discard pile into your hand.', { colour: 'indigo', fx: [{ k: 'surveil', n: 1 }, { k: 'take', from: 'pile', n: 1, to: 'hand', may: true }] }),
  card('wlGreenRing', 'Green Lantern Ring', 'equipment', 2, 2, '+1 Power\nIf you\'ve already played two other card types this turn, +2 more Power.', { colour: 'green', fx: [P(1), { k: 'if', c: { playedTypes: 3 }, then: [P(2)] }] }),
  card('wlKilowog', 'Kilowog', 'hero', 4, 1, '+2 Power\nIf you\'ve already played a Villain this turn, draw a card.', { colour: 'green', fx: [P(2), { k: 'if', c: { played: 'villain' }, then: [{ k: 'draw', n: 1 }] }] }),
  card('wlTomarRe', 'Tomar-Re', 'hero', 3, 2, '+1 Power\nIf you\'ve already played another Hero this turn, +2 more Power.', { colour: 'green', fx: [P(1), { k: 'if', c: { played: 'hero' }, then: [P(2)] }] }),
  card('wlSodamYat', 'Sodam Yat', 'hero', 5, 1, '+2 Power, and +1 Power for each card type you\'ve played this turn (up to +4).', { colour: 'green', fx: [{ k: 'power', n: 2, per: { of: 'playedTypes' }, max: 4 }] }),
  card('wlOa', 'Oa', 'location', 5, 1, STAYS + 'Ongoing: When you play your third card type each turn, draw a card.', { colour: 'green', on: [{ when: 'typesPlayed3', ops: [{ k: 'draw', n: 1 }] }] }),
  card('wlSpectre', 'The Spectre', 'hero', 7, 1, '+3 Power\nDestroy an Ongoing card or a Location in play.', { colour: 'green', fx: [P(3), { k: 'destroyInPlay' }] }),
  card('wlPowerBattery', 'Power Battery', 'equipment', 2, 2, '+1 Power\nPut a Kick from the Kick stack into your hand.', { colour: 'green', fx: [P(1), { k: 'kick' }] }),
]

/** The Black Lantern sides of nine Heroes, one in each colour: never in a deck, only a front flipped when it's destroyed. White brings
 *  one back from the Crypt as its Hero side. */
export const WL_BACKS: DcCard[] = [
  { ...card('wlBlIce', 'Black Lantern Ice', 'villain', 2, 0, '+2 Power\nSurveil 1.', { colour: 'black', fx: [P(2), { k: 'surveil', n: 1 }] }), blFront: 'wlIce' },
  { ...card('wlBlBlueBeetle', 'Black Lantern Blue Beetle', 'villain', 3, 0, '+2 Power\nYou may destroy a card in your hand. If you do, draw a card.', { colour: 'black', fx: [P(2), { k: 'destroy', from: 'hand', n: 1, may: true, then: [{ k: 'draw', n: 1 }] }] }), blFront: 'wlBlueBeetle' },
  { ...card('wlBlDove', 'Black Lantern Dove', 'villain', 3, 0, '+2 Power\nPut a card from your discard pile into your hand.', { colour: 'black', fx: [P(2), { k: 'take', from: 'pile', n: 1, to: 'hand' }] }), blFront: 'wlDove' },
  { ...card('wlBlElongatedMan', 'Black Lantern Elongated Man', 'villain', 3, 0, '+2 Power\nThreshold — Draw a card.', { colour: 'black', fx: [P(2), { k: 'if', c: { threshold: true }, then: [{ k: 'draw', n: 1 }] }] }), blFront: 'wlElongatedMan' },
  { ...card('wlBlHawk', 'Black Lantern Hawk', 'villain', 4, 0, '+3 Power\nAttack: Each foe gains a Weakness.', { colour: 'black', fx: [P(3), { k: 'attack', foe: [{ k: 'weakness' }] }] }, { attack: true }), blFront: 'wlHawk' },
  { ...card('wlBlFirestorm', 'Black Lantern Firestorm', 'villain', 4, 0, '+2 Power\nYou may destroy a card in your hand or discard pile.', { colour: 'black', fx: [P(2), { k: 'destroy', from: 'both', n: 1, may: true }] }), blFront: 'wlFirestorm' },
  { ...card('wlBlSuperman', 'Black Lantern Superman', 'villain', 6, 0, '+4 Power\nAttack: Each foe destroys a random card in their hand.', { colour: 'black', fx: [P(4), { k: 'attack', foe: [{ k: 'destroyRandomHand' }] }] }, { attack: true }), blFront: 'wlSupermanE2' },
  { ...card('wlBlJade', 'Black Lantern Jade', 'villain', 3, 0, '+2 Power\nPut a card from your Crypt into your hand.', { colour: 'black', fx: [P(2), { k: 'take', from: 'crypt', n: 1, to: 'hand', restoreBl: true }] }), blFront: 'wlJade' },
  { ...card('wlBlMartianManhunter', 'Black Lantern Martian Manhunter', 'villain', 5, 0, '+3 Power\nAttack: Each foe discards a random card.', { colour: 'black', fx: [P(3), { k: 'attack', foe: [{ k: 'discardRandom', n: 1 }] }] }, { attack: true }), blFront: 'wlMartianManhunter' },
]

const sv = (id: string, name: string, cost: number, vp: number, text: string, fa: string, wl: WlInfo): DcCard =>
  ({ id, name, type: 'villain', cost, vp, copies: 1, text, superVillain: true, firstAppearance: fa, ...(wl.rise ? { rise: true as const } : {}), wl })

/** The Super-Villain stack: Black Hand on top, the other seven shuffled under him. */
export const WL_SUPER_VILLAINS: DcCard[] = [
  sv('wlSvBlackHand', 'Black Hand', 8, 4, '+2 Power\nYou may play a card from your discard pile. Then destroy it.', '', { colour: 'black', fx: [P(2), { k: 'play', from: 'pile', n: 1, after: 'destroy', may: true }] }),
  sv('wlSvAgentOrange', 'Agent Orange', 9, 4, 'Gain up to two cards costing 5 or less from the Line-Up.', 'Each player gains a Weakness.', { colour: 'orange', fx: [{ k: 'gain', costMax: 5 }, { k: 'gain', costMax: 5 }], fa: [{ k: 'weakness' }] }),
  sv('wlSvSinestro', 'Sinestro', 10, 5, '+3 Power, and +1 Power for each card you\'ve discarded from your hand this turn (up to +3).', 'Each player discards two random cards.', { colour: 'yellow', fx: [{ k: 'power', n: 3, per: { of: 'mem', key: 'discHand' }, max: 3 }], fa: [{ k: 'discardRandom', n: 2 }] }),
  sv('wlSvAtrocitus', 'Atrocitus Unbound', 10, 5, '+3 Power\nYou may destroy up to two cards in your hand or discard pile. +1 Power for each.', 'Each player destroys a random card in their hand.', { colour: 'red', fx: [P(3), { k: 'destroy', from: 'both', n: 2, may: true, then: [{ k: 'power', per: { of: 'last' } }] }], fa: [{ k: 'destroyRandomHand' }] }),
  sv('wlSvParallax', 'Parallax', 11, 6, '+4 Power\nMadness — +4 Power.', 'Each player discards a random card, then puts the top two cards of their deck into their discard pile.', { colour: 'yellow', fx: [P(4)], madness: [P(4)], fa: [{ k: 'discardRandom', n: 1 }, { k: 'mill', n: 2 }] }),
  sv('wlSvKrona', 'Krona', 11, 6, '+3 Power\nPut a card from your Crypt into your hand.\nReborn — +4 Power.', 'Each player destroys the card with the highest cost in their hand.', { colour: 'white', fx: [P(3), { k: 'take', from: 'crypt', n: 1, to: 'hand', restoreBl: true }], reborn: [P(4)], fa: [{ k: 'destroyHighest' }] }),
  sv('wlSvNekron', 'Nekron', 12, 6, 'Play up to two non-Location cards from any players\' Crypts. Then return them.', 'Each player destroys a random Ongoing card or Location they have in play; a player with none discards a random card.', { colour: 'black', fx: [{ k: 'play', from: 'anyCrypt', n: 2, after: 'return', may: true }], fa: [{ k: 'destroyRandomOngoing' }] }),
  sv('wlSvAntiMonitor', 'The Anti-Monitor', 13, 7, '+4 Power\nDestroy an Ongoing card or a Location in play.', 'Each player gains a Weakness for each Ongoing card and Location they have in play.', { colour: 'violet', fx: [P(4), { k: 'destroyInPlay' }], fa: [{ k: 'weaknessPerOngoing' }] }),
]

const hero = (id: string, name: string, colour: WlColour, text: string, on: WlTrigger[]): WlHero => ({ id, name, text, wl: { colour, on } })

/** Twelve heroes, two for each main colour; drafted (players + 1 on the rack) or dealt. */
export const WL_HEROES: WlHero[] = [
  hero('wlhSinestro', 'Sinestro', 'yellow', '+1 Power for each card you discard from your hand during your turn (up to +4).', [{ when: 'discard', ops: [P(1)], limit: 4 }]),
  hero('wlhPsychoPirate', 'Psycho-Pirate', 'yellow', 'Each time a card\'s Madness goes off during your turn, +1 Power. The first time, draw a card.', [{ when: 'madness', ops: [P(1)], limit: 9 }, { when: 'madness', ops: [{ k: 'draw', n: 1 }] }]),
  hero('wlhBlackHand', 'Black Hand', 'black', '+1 Power for each card you play from your discard pile during your turn.', [{ when: 'pilePlay', ops: [P(1)], limit: 9 }]),
  hero('wlhHawkman', 'Hawkman', 'black', 'The first time you play a card from your discard pile each turn, draw a card. The first time you rise a card each turn, +2 Power.', [{ when: 'pilePlay', ops: [{ k: 'draw', n: 1 }] }, { when: 'rise', ops: [P(2)] }]),
  hero('wlhBlackRacer', 'The Black Racer', 'red', '+1 Power for each card you own that is destroyed during your turn. The first time, draw a card.', [{ when: 'destroyed', ops: [P(1)], limit: 9 }, { when: 'destroyed', ops: [{ k: 'draw', n: 1 }] }]),
  hero('wlhMera', 'Mera, Red Lantern', 'red', 'The first time a card of yours is destroyed each turn, +3 Power.', [{ when: 'destroyed', ops: [P(3)] }]),
  hero('wlhKyle', 'Kyle Rayner', 'white', 'Each time a card returns from your Crypt during your turn, +1 Power. The first time, draw a card.', [{ when: 'reborn', ops: [P(1)], limit: 9 }, { when: 'reborn', ops: [{ k: 'draw', n: 1 }] }]),
  hero('wlhDeadEarth', 'The Entity\'s Champion', 'white', 'At the start of your turn, you may put a card from your Crypt on top of your deck.', [{ when: 'turnStart', ops: [{ k: 'take', from: 'crypt', n: 1, to: 'top', may: true, restoreBl: true }] }]),
  hero('wlhAtom', 'The Atom', 'blue', '+1 Power for each card that goes from your deck into your discard pile during your turn (up to +4).', [{ when: 'mill', ops: [P(1)], limit: 4 }]),
  hero('wlhAquaman', 'Aquaman', 'blue', 'The first time you surveil each turn, +2 Power.', [{ when: 'surveil', ops: [P(2)] }]),
  hero('wlhStarSapphire', 'Star Sapphire', 'violet', 'While Threshold is on, the first card you play each turn gives +2 Power.', [{ when: 'firstPlay', ops: [{ k: 'if', c: { threshold: true }, then: [P(2)] }] }]),
  hero('wlhWonderWoman', 'Wonder Woman, Star Sapphire', 'violet', 'At the start of your turn, +1 Power for each card with Linger in your discard pile (up to +3).', [{ when: 'turnStart', ops: [{ k: 'power', per: { of: 'lingerInPile' }, max: 3 }] }]),
]

const BY_ID = new Map<string, DcCard>([...WL_MAIN_DECK, ...WL_BACKS, ...WL_SUPER_VILLAINS].map(c => [c.id, c]))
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
