// DC Deck-Building Game: the base set as Blackest Night games play it (docs/games/dc-blackest-night.md, "The base set,
// revised"). Half the base set's 52 main-deck cards, and three Super-Villains' First Appearances, are rewritten so a
// card that fits your hero's lane beats the biggest card, and so the set meets the graveyard. Only in Blackest Night
// games: the base game, its tutorial and Justice League Dark play the cards as printed. The effects are in
// utils/dc/bnRevised.ts; this is what the cards say.
//
// "Already played … this turn" counts the cards played before this one resolves (this card isn't one of them).

import type { DcCard } from '../types/dc'

export interface BnRevision {
  /** the card's text in a Blackest Night game */
  text: string
  /** a Super-Villain's First Appearance, when that's what changed */
  firstAppearance?: string
  /** the card has Rise (Doomsday) */
  rise?: true
  /** the Power it always gives, for the +N tag on a played card (none when it depends) */
  power?: number
  /** it stays in front of you once played (#279: Utility Belt) */
  ongoing?: true
}

const KEEP = 'When you play this card, leave it in front of you for the rest of the game.\n'

export const BN_REVISED: Record<string, BnRevision> = {
  // ── Heroes ──
  catwoman: { text: '+2 Power\nIf you\'ve already played another Hero this turn, +1 more Power.' },
  blueBeetle: { text: '+3 Power\nIf you\'ve already played another Hero this turn, draw a card.\nDefense: You may reveal this card from your hand to avoid an Attack. (It stays in your hand.)' },
  jonnJonnz: { text: '+1 Power\nIf you\'ve already played two other Heroes this turn, play the top card of the Super-Villain stack, then return it to the top of the stack.\n(The First Appearance -- Attack does not happen.)' },
  fastestManAlive: { text: 'Draw two cards.\nIf you\'ve already played three other cards this turn, draw a card.' },
  // the speed lane (#273): cheap cards that replace themselves, for The Flash and Green Lantern
  kidFlash: { text: 'Draw a card.\nIf you\'ve already played two other cards this turn, +1 Power.' },
  mera: { text: 'If your discard pile is empty, +4 Power.\nThreshold — +3 Power.\nOtherwise, +2 Power.' },
  supergirl: { text: '+1 Power\nYou may put a Kick card from the Kick stack into your hand.', power: 1 },
  zatannaZatara: { text: '+2 Power\nYou may put up to two cards from your discard pile on top of your deck.', power: 2 },
  // ── Villains ──
  bane: { text: '+2 Power\nIf a card has been discarded from your hand this turn, +2 more Power.\nAttack: Each foe discards a random card.' },
  cheetah: { text: 'Gain a card with cost 3 or less, or a Villain with cost 5 or less, from the Line-Up.' },
  doomsday: { text: '+3 Power. Rise.\nHaunt — The first time a card of yours is destroyed each turn, +2 Power.', rise: true, power: 3 },
  gorillaGrodd: { text: '+2 Power, and +1 Power for each other Villain you\'ve already played this turn (up to +3).' },
  harleyQuinn: { text: '+1 Power. If you\'ve already played another Villain this turn, +2 more Power.\nAttack: Each foe puts a Punch or Vulnerability from his discard pile on top of his deck.\nMadness — Gain a Villain costing 4 or less from the Line-Up.' },
  poisonIvy: { text: '+1 Power. Surveil 1. If you control a Location, +2 more Power.\nAttack: Each foe discards the top card of his deck. If its cost is 1 or greater, that player gains a Weakness.' },
  solomonGrundy: { text: 'When you buy or gain this Villain, you may put him on top of your deck.\n+3 Power. Threshold — +2 more Power.\nRise.', rise: true },
  // ── Super Powers ──
  heatVision: { text: '+3 Power. If you\'ve already played two other different Super Powers this turn, +2 more Power.\nYou may destroy a card in your hand or discard pile.' },
  superStrength: { text: '+3 Power. If you\'ve already played another Super Power this turn, +3 more Power.' },
  superSpeed: { text: 'Draw a card.\n+1 Power\nDefense: You may discard this card to avoid an Attack. If you do, draw two cards.', power: 1 },
  xRayVision: { text: 'Surveil 2.\nIf you\'ve already played another Super Power this turn, you may play the top card of your deck.' },
  // ── Equipment ──
  batSignal: { text: '+2 Power\nPut a Hero from your discard pile into your hand.', power: 2 },
  capeAndCowl: { text: '+2 Power\nIf you\'ve already played another Equipment this turn, draw a card.\nDefense: You may discard this card to avoid an Attack. If you do, draw two cards.' },
  lassoOfTruth: { text: '+1 Power\nVillains in the Line-Up cost you 1 less this turn.\nDefense: You may discard this card to avoid an Attack. If you do, draw a card.', power: 1 },
  powerRing: { text: '+2 Power. If you\'ve already played two other cards with cost 1 or more and different names this turn, +2 more Power.' },
  // ── Locations: the first of their kind draws, the third makes Power ──
  arkhamAsylum: { text: KEEP + 'Ongoing: When you play your first Villain on each of your turns, draw a card. Each time a card\'s Madness goes off during your turn, +1 Power.' },
  batcave: { text: KEEP + 'Ongoing: When you play your first Equipment on each of your turns, draw a card. When you play your third, +2 Power.' },
  fortressOfSolitude: { text: KEEP + 'Ongoing: When you play your first Super Power on each of your turns, draw a card. When you play your third, +2 Power.' },
  titansTower: { text: KEEP + 'Ongoing: When you play your first card with cost 2 or 3 on each of your turns, draw a card. When you play your third, +2 Power.' },
  watchtower: { text: KEEP + 'Ongoing: When you play your first Hero on each of your turns, draw a card. When you play your third, +2 Power.' },
  // ── #279: the rest of the base set, each card in one of the set's decks ──
  scarecrow: { text: '+2 Power\nAttack: Each foe gains a Weakness.\nMadness — +2 Power, and each foe gains a Weakness.', power: 2 },
  riddler: { text: 'You may pay 3 Power. If you do, gain the top card of the main deck. Use this ability any number of times this turn.\nIf you choose not to, +1 Power instead.\nMadness — Gain the top card of the main deck.' },
  penguin: { text: 'Draw two cards, then discard two cards.\n+1 Power for each card with Madness you discarded this way.' },
  twoFace: { text: '+1 Power.\nIf you\'ve surveilled this turn, draw the top card of your deck.\nOtherwise, choose even or odd, then reveal the top card of your deck. If its cost matches your choice, draw it. If not, discard it. (0 is even.)' },
  clayface: { text: 'Play a card costing 5 or less from your discard pile. Then destroy it.' },
  lobo: { text: '+3 Power\nYou may destroy up to two cards in your hand and/or discard pile. +1 Power for each card you destroy this way.' },
  darkKnight: { text: '+2 Power\nGain an Equipment from the Line-Up. If you\'ve already played another Equipment this turn, put it into your hand.' },
  emeraldKnight: { text: 'Surveil 3. You may play one of the cards you put into your discard pile this way. Then destroy it.' },
  kingOfAtlantis: { text: 'You may destroy a card in your discard pile. If you do, +3 Power and draw a card.\nOtherwise, +1 Power.' },
  swampThing: { text: 'If you control a Location, +5 Power.\nOtherwise, +2 Power.\nRise.', rise: true },
  starro: { text: 'Surveil 3. You may play up to two of the non-Location cards you put into your discard pile this way.\nAttack: Each foe discards the top card of his deck.' },
  aquamansTrident: { text: '+2 Power\nYou may put any one card you buy or gain this turn on top of your deck.\nIf you\'ve already played another Equipment this turn, surveil 2.' },
  greenArrowsBow: { text: '+2 Power\nYou may discard a card. If you do, Super-Villains cost you 2 less to defeat this turn.', power: 2 },
  nthMetal: { text: '+1 Power\nLook at the top card of your deck. You may destroy it or discard it.' },
  bulletproof: { text: '+2 Power\nIf you\'ve already played another Super Power this turn, you may destroy a card in your discard pile.\nDefense: You may discard this card to avoid an Attack. If you do, draw a card and you may destroy a card in your discard pile.' },
  greenArrow: { text: '+2 Power\nIf you\'ve already played another Hero this turn, +1 more Power.\nAt the end of the game, if you have four or more other Heroes in your deck, this card is worth 5 VPs.' },
  utilityBelt: { text: KEEP + 'Ongoing: Once each turn, you may play an Equipment from your discard pile. Then put it on the bottom of your deck.\nAt the end of the game, if you have four or more other Equipment in your deck, this card is worth 5 VPs.', ongoing: true },
  // ── Super-Villains: their First Appearances ──
  darkseid: { text: 'You may destroy two cards in your hand. If you do, +5 Power. Otherwise +3 Power.', firstAppearance: 'Each player discards two random cards unless he reveals a Villain from his hand.' },
  sinestro: { text: 'Reveal the top card of the main deck. If it\'s a Hero, +3 Power and then destroy it.\nOtherwise, put it into your hand.', firstAppearance: 'Each player reveals his hand and discards a random card for each Hero he revealed this way.' },
  blackManta: { text: '+3 Power and draw a card.', firstAppearance: 'Each player discards the top card of his deck. If you discarded a card with cost 1 or more, destroy it.' },
}

/** Four of the base set's heroes, revised the same way: The Flash and Green Lantern, the two left behind (#273),
 *  Cyborg, nerfed (#276), and Aquaman, who now partly helps the Surveil deck (#279). Their effects are in utils/dc/base.ts (drew, play). "You go first." stays: it holds when heroes are dealt. */
export const BN_REVISED_HERO_TEXT: Record<string, string> = {
  flash: 'You go first.\n+1 Power for each card you play during your turn that tells you to draw.\nThe first time a card tells you to draw one or more cards during each of your turns, draw an additional card.',
  // #276: the card only when both lanes are played (the draw came almost every turn)
  cyborg: 'If you play one or more Super Powers during your turn, +1 Power.\nIf you play one or more Super Powers and one or more Equipment during your turn, draw a card.',
  aquaman: 'You may put any cards with cost 5 or less you buy or gain during your turn on top of your deck.\nThe first time you surveil each turn, +2 Power.',
  greenLantern: 'If you play three or more cards with different names and cost 1 or more during your turn, +3 Power, and +1 more Power for each such card beyond the third.',
}

/** What each patch to the revised set changed, by hero or card id: the changes lab's card list (/#/bn-set?patch=N). */
export const BN_PATCHES: Record<number, string[]> = {
  273: ['flash', 'greenLantern', 'kidFlash', 'superSpeed'],
  276: ['cyborg', 'bnGentlemanGhost', 'bnResurrection', 'bnHawkman', 'bnBlackRacer'],
  279: ['harleyQuinn', 'scarecrow', 'riddler', 'penguin', 'twoFace', 'clayface', 'lobo', 'doomsday', 'darkKnight', 'emeraldKnight', 'kingOfAtlantis',
    'swampThing', 'bane', 'poisonIvy', 'solomonGrundy', 'starro', 'xRayVision', 'aquamansTrident', 'greenArrowsBow', 'nthMetal', 'bulletproof',
    'greenArrow', 'arkhamAsylum', 'utilityBelt', 'aquaman', 'bnBlackMask', 'bnSpectralChill', 'bnCountVertigo', 'bnGentlemanGhost', 'bnUndyingWill',
    'bnBlackLanternRing', 'bnJade', 'bnVandalSavage', 'bnSuperboy', 'bnLazarusPit', 'bnCoastCity'],
}

/** Whether a game plays the base set revised: Blackest Night is in, and the host didn't pick PRINTED (#270). */
export const revisedIn = (st: { bn?: true; bnPrinted?: true } | null | undefined): boolean => !!st?.bn && !st.bnPrinted

/** The revision of a base card, or undefined (an expansion's card, or one played as printed). */
export const revisionOf = (id: string): BnRevision | undefined => BN_REVISED[id]

/** A card as a Blackest Night game has it: the revised text and First Appearance, Rise. */
export function revisedCard(c: DcCard): DcCard {
  const r = BN_REVISED[c.id]
  if (!r) return c
  return { ...c, text: r.text, ...(r.firstAppearance ? { firstAppearance: r.firstAppearance } : {}), ...(r.rise ? { rise: true as const } : {}) }
}

// The screens draw one game at a time: they say whether it's a Blackest Night game (DcGameScreen, DcEndScreen, the
// labs), and the faces (components/dc/view.ts) read the revised text while it is. The engine never reads this: its
// rules check the game's own `bn`.
let shown = false
export const setRevisedView = (on: boolean) => { shown = on }
export const revisedView = () => shown
