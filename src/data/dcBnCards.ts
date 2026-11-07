// Blackest Night: our own expansion for the base set (docs/games/dc-blackest-night.md), a graveyard set built around its
// decks (#279): its main deck shuffled into the base set's, 4 Super-Villains added to its stack, 7 heroes for the draft,
// and the Black Lantern backs of five Hero cards. Effects are code (src/utils/dc/bn.ts), keyed by id; every id starts with
// `bn` (the heroes excepted) so none repeats another set's. Rise is a flag on the card (`rise`); a card that stays in
// play is a Location or has `ongoing`; a double-sided card names its other side (`blBack` on the front, `blFront` on the
// back). Madness, Haunt and the Ongoing abilities are in the text, and the engine knows each card by id.

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'

type Keys = { defense?: true; attack?: true; rise?: true; blBack?: string; ongoing?: true }
const c = (id: string, name: string, type: DcCardType, cost: number, vp: number, copies: number, text: string, keys: Keys = {}): DcCard =>
  ({ id, name, type, cost, vp, copies, text, ...keys })
const sv = (id: string, name: string, cost: number, vp: number, text: string, firstAppearance: string, keys: Keys = {}): DcCard =>
  ({ id, name, type: 'villain', cost, vp, copies: 1, text, superVillain: true, firstAppearance, ...keys })

const RISE = 'Rise.'
const surveil = (n: number) => `Surveil ${n}.`
const STAYS = 'When you play this card, leave it in front of you for the rest of the game.'
/** An Ongoing card of any type (#279): it stays in front of you, like a Location. */
const ON: Keys = { ongoing: true }

/** The main deck (#279), built around the set's decks (docs/games/dc-blackest-night.md, "The target"). */
export const BN_MAIN_DECK: DcCard[] = [
  // Fill the graveyard
  c('bnSoulSight', 'Soul Sight', 'superPower', 2, 1, 1, '+1 Power\n' + surveil(2)),
  c('bnCaptainBoomerang', 'Captain Boomerang', 'villain', 3, 1, 1, '+2 Power\n' + surveil(1)),
  c('bnShadowThief', 'Shadow Thief', 'villain', 3, 1, 1, 'Draw a card, then surveil 1.'),
  c('bnResurrectionMan', 'Resurrection Man', 'hero', 3, 1, 2, 'Draw two cards, then discard a card.'),
  c('bnIndigoStaff', 'Indigo Staff', 'equipment', 3, 1, 1, surveil(2) + '\nYou may put a card from your discard pile on top of your deck.'),
  c('bnNecroticSurge', 'Necrotic Surge', 'superPower', 3, 1, 1, '+1 Power\nPut the top three cards of your deck into your discard pile. Put one of them into your hand.'),
  c('bnBlackLanternCorps', 'Black Lantern Corps', 'villain', 4, 1, 1, '+1 Power\nAttack: Each foe discards a card. You may put one of the discarded cards into your discard pile.', { attack: true }),
  c('bnIndigo1', 'Indigo-1', 'hero', 4, 1, 1, 'Surveil 2. Then draw two cards.'),
  c('bnReverseFlash', 'Reverse-Flash', 'villain', 5, 1, 1, '+2 Power\n' + surveil(3)),
  c('bnGanthet', 'Ganthet', 'hero', 5, 1, 1, 'Surveil 3. +1 Power for each card you put into your discard pile this way.'),
  c('bnJericho', 'Jericho', 'hero', 2, 1, 2, '+1 Power\nIf you\'ve already played another Hero this turn, +1 more Power.\nDraw a card, then discard a card.'),
  c('bnPrecognition', 'Precognition', 'superPower', 3, 1, 2, STAYS + '\nOngoing: Put a card from your hand on top of your deck: Surveil 2. Once each turn.', ON),
  c('bnTomarRe', 'Tomar-Re', 'hero', 4, 1, 1, STAYS + '\nOngoing: Cards you put into your discard pile by surveilling count as discarded from your hand.', ON),
  c('bnBlackMarket', 'Black Market', 'location', 4, 1, 1, STAYS + '\nOngoing: Draw two cards, then discard two cards. Once each turn.'),
  c('bnClockTower', 'Clock Tower', 'location', 5, 1, 1, STAYS + '\nOngoing: At the start of your turn, surveil 2.'),
  c('bnKillerCroc', 'Killer Croc', 'villain', 5, 1, 1, STAYS + '\nOngoing: At the start of your turn, discard a random card from your hand, then draw two cards.', ON),
  // Come back from it
  c('bnGentlemanGhost', 'Gentleman Ghost', 'villain', 2, 1, 1, '+2 Power\n' + RISE + ' Gentleman Ghost needs no discard to rise.\nHaunt — The first time you play a card from your discard pile each turn, +1 Power.', { rise: true }),
  c('bnUndyingWill', 'Undying Will', 'superPower', 2, 1, 1, 'Draw a card.\n' + RISE + '\nHaunt — The first time you rise a card each turn, draw a card.', { rise: true }),
  c('bnBlackLanternRing', 'Black Lantern Ring', 'equipment', 2, 1, 2, '+1 Power\nPut the top card of your deck into your discard pile.\n' + RISE + '\nHaunt — At the start of your turn, put the top card of your deck into your discard pile.', { rise: true }),
  c('bnBlEmblem', 'Black Lantern Emblem', 'equipment', 2, 1, 2, '+1 Power\nIf you\'ve already played another Equipment this turn, +1 more Power.\nWhile this is in your discard pile, the first card you rise each turn gives +2 Power.'),
  c('bnJade', 'Jade', 'hero', 3, 1, 1, '+1 Power\n' + surveil(1) + '\n' + RISE + '\nHaunt — The first time you surveil each turn, surveil 1 more.', { rise: true }),
  c('bnJasonTodd', 'Jason Todd', 'hero', 3, 1, 1, '+1 Power\nPut a card from your discard pile into your hand.'),
  c('bnKidEternity', 'Kid Eternity', 'hero', 3, 1, 1, 'Play a Hero from any player\'s Crypt. Then return it to that Crypt.'),
  c('bnUnburied', 'The Unburied', 'hero', 3, 1, 2, '+1 Power\nIf you\'ve already played another Hero this turn, +1 more Power.\nWhile this is in your discard pile: Discard a card: put this into your hand, then surveil 2. Once each turn.'),
  c('bnTalia', 'Talia al Ghul', 'villain', 3, 1, 2, '+1 Power\nIf you\'ve played a card from your discard pile this turn, +3 more Power.'),
  c('bnMadLove', 'Mad Love', 'superPower', 3, 1, 2, STAYS + '\nOngoing: Discard a card: Put a card of a different type from your discard pile into your hand. Once each turn.', ON),
  c('bnVandalSavage', 'Vandal Savage', 'villain', 4, 1, 2, '+2 Power\nPut the top two cards of your deck into your discard pile.\n' + RISE + '\nHaunt — The first Villain you play each turn, +1 Power.', { rise: true }),
  c('bnRestlessSpirit', 'Restless Spirit', 'superPower', 4, 1, 1, 'Play a card costing 4 or less from your discard pile. Then put it on the bottom of your deck.'),
  c('bnSuperboy', 'Superboy', 'hero', 5, 1, 1, '+2 Power\n' + surveil(2) + '\n' + RISE + '\nHaunt — The first Hero you play each turn, +1 Power.', { rise: true }),
  c('bnPhantomStranger', 'Phantom Stranger', 'hero', 5, 1, 1, 'You may play a card costing 4 or less from your discard pile. Then destroy it.\nDraw a card.'),
  c('bnLarfleeze', 'Larfleeze', 'villain', 5, 1, 1, '+1 Power\nPut up to two cards from your discard pile into your hand.'),
  c('bnBookOfTheBlack', 'Book of the Black', 'equipment', 5, 1, 1, 'Play a non-Location card from any player\'s Crypt. Then return it to that Crypt.'),
  c('bnLazarusPit', 'The Lazarus Pit', 'location', 5, 1, 2, STAYS + '\nOngoing: The first time you play a card from your discard pile during each of your turns, +2 Power.'),
  c('bnCentralBattery', 'Central Power Battery', 'equipment', 6, 2, 1, STAYS + '\nOngoing: Cards in your discard pile costing 3 or less have Rise.', ON),
  c('bnRisingDead', 'The Rising Dead', 'superPower', 6, 2, 1, STAYS + '\nOngoing: Destroy this card: This turn, your cards rise without a discard.', ON),
  // Benefit from it
  c('bnArsenal', 'Arsenal', 'hero', 3, 1, 1, '+1 Power\nThreshold — Put a card from your discard pile into your hand.'),
  c('bnSaintWalker', 'Saint Walker', 'hero', 3, 1, 1, '+1 Power\n' + surveil(1) + '\nThreshold — Draw a card.'),
  c('bnKyleRayner', 'Kyle Rayner', 'hero', 3, 1, 2, '+1 Power\nIf you\'ve surveilled this turn, +2 more Power and draw a card.'),
  c('bnHectorHammond', 'Hector Hammond', 'villain', 4, 1, 1, '+2 Power\nThreshold — Attack: Each foe discards a random card.', { attack: true }),
  c('bnLifeDrain', 'Life Drain', 'superPower', 4, 1, 1, '+1 Power\nThreshold — +3 more Power.'),
  c('bnBlueLanternRing', 'Blue Lantern Ring', 'equipment', 4, 1, 1, '+2 Power\nThreshold — Draw a card.'),
  c('bnHush', 'Hush', 'villain', 4, 1, 2, '+1 Power for each card discarded from your hand or the top of your deck this turn (up to +4).'),
  c('bnBrotherBlood', 'Brother Blood', 'villain', 4, 1, 2, '+1 Power, and +1 Power for each card type among the cards in your discard pile (up to +5).'),
  c('bnArkhamFiles', 'Arkham Files', 'equipment', 4, 1, 1, STAYS + '\nOngoing: The first time each turn you discard a card from your hand: a Hero, +1 Power; a Villain, +2 Power; a Super Power, draw a card; an Equipment, surveil 2.', ON),
  c('bnResurrection', 'Resurrection', 'superPower', 5, 1, 1, '+2 Power\nYou may play a card with Rise from your Crypt. Then return it to your Crypt.'),
  c('bnLyssaDrak', 'Lyssa Drak', 'villain', 6, 2, 1, '+3 Power\nThreshold — Draw two cards.'),
  c('bnNecromancy', 'Necromancy', 'superPower', 6, 2, 1, '+2 Power\nThreshold — Play up to two cards costing 3 or less from your discard pile. Then destroy them.'),
  c('bnSpectre', 'The Spectre', 'hero', 7, 2, 1, '+3 Power\nThreshold — +2 more Power, and you may destroy a card in your hand.'),
  c('bnScytheOfNekron', 'Scythe of Nekron', 'equipment', 7, 2, 1, '+2 Power, and +1 Power for each card in your Crypt (up to +4).'),
  c('bnSector666', 'Sector 666', 'location', 6, 1, 1, STAYS + '\nOngoing: Your Threshold needs only 5 cards in your discard pile.'),
  // Want to be there
  c('bnBlackMask', 'Black Mask', 'villain', 2, 1, 2, '+1 Power\nMadness — +3 Power.'),
  c('bnSpectralChill', 'Spectral Chill', 'superPower', 2, 1, 2, '+1 Power\nMadness — Draw two cards.'),
  c('bnLostSoul', 'Lost Soul', 'villain', 2, 1, 2, '+1 Power\nIf you\'ve already played another Villain this turn, +1 more Power.\nHaunt — The first time you destroy a card each turn, +1 Power.'),
  c('bnGravedigger', 'Gravedigger', 'hero', 2, 1, 2, '+1 Power\nIf a card of yours was destroyed this turn, +3 more Power.'),
  c('bnCountVertigo', 'Count Vertigo', 'villain', 3, 1, 1, '+2 Power\nMadness — Each foe discards a random card.'),
  c('bnMadHatter', 'Mad Hatter', 'villain', 3, 1, 2, '+1 Power\nIf you\'ve already played another Villain this turn, +1 more Power.\nMadness — Play the top card of your deck.'),
  c('bnZsasz', 'Victor Zsasz', 'villain', 3, 1, 1, STAYS + '\nOngoing: Discard a card: +1 Power. You may do this any number of times on your turn.', ON),
  c('bnKobra', 'Kobra', 'villain', 3, 1, 1, STAYS + '\nOngoing: Destroy two cards in your discard pile: +2 Power. Once each turn.', ON),
  c('bnGraveChill', 'Grave Chill', 'superPower', 3, 1, 1, '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, surveil 2.', { defense: true }),
  c('bnWhiteLanternRing', 'White Lantern Ring', 'equipment', 3, 1, 1, '+1 Power\nDefense: You may discard this card to avoid an Attack. If you do, put a card from your discard pile into your hand.', { defense: true }),
  c('bnBlackPowerBattery', 'Black Power Battery', 'equipment', 3, 1, 2, '+1 Power\nIf you\'ve already played another Equipment this turn, +1 more Power.\nYou may destroy a card in your hand or discard pile. If you do, draw a card.'),
  c('bnDove', 'Dove', 'hero', 3, 1, 1, '+2 Power', { blBack: 'bnBlDove' }),
  c('bnElongatedMan', 'Elongated Man', 'hero', 3, 1, 1, '+1 Power\n' + surveil(1), { blBack: 'bnBlElongatedMan' }),
  c('bnHawk', 'Hawk', 'hero', 4, 1, 1, '+2 Power\nYou may destroy a card in your hand.', { blBack: 'bnBlHawk' }),
  c('bnFirestorm', 'Firestorm', 'hero', 4, 1, 1, '+1 Power\nPut the top two cards of your deck into your discard pile.', { blBack: 'bnBlFirestorm' }),
  c('bnEclipso', 'Eclipso', 'villain', 4, 1, 1, STAYS + '\nOngoing: Destroy a card in your hand: +2 Power. Once each turn.', ON),
  c('bnMartianManhunter', 'Martian Manhunter', 'hero', 5, 1, 1, '+2 Power and draw a card.\n' + RISE, { rise: true, blBack: 'bnBlMartianManhunter' }),
  c('bnCoastCity', 'Coast City', 'location', 5, 1, 2, STAYS + '\nOngoing: The first time you surveil during each of your turns, draw a card.'),
  c('bnRyut', 'Ryut', 'location', 5, 1, 1, STAYS + '\nOngoing: At the start of your turn, +1 Power for every three cards in your Crypt.'),
  c('bnBlackLanternBattery', 'Black Lantern Battery', 'equipment', 5, 1, 1, STAYS + '\nOngoing: Destroy this card: Destroy up to three cards in your hand and/or discard pile, then draw that many cards.', ON),
  // Typal: payoffs for the four card-type decks, each with a hook into the graveyard
  c('bnSolarAbsorption', 'Solar Absorption', 'superPower', 5, 1, 1, STAYS + '\nOngoing: Your Kicks give +3 Power instead of +2.', ON),
  c('bnSteel', 'Steel', 'hero', 5, 1, 1, STAYS + '\nOngoing: When you play your third Hero each turn, put a Hero from your discard pile into your hand.', ON),
  c('bnMountJustice', 'Mount Justice', 'location', 5, 1, 1, STAYS + '\nOngoing: Discard a Hero: draw a card. Once each turn.'),
  c('bnIcebergLounge', 'Iceberg Lounge', 'location', 5, 1, 1, STAYS + '\nOngoing: Discard a Villain: gain a Villain costing 4 or less from the Line-Up. Once each turn.'),
]

/** The Black Lantern sides: never in a deck on their own, only a front flipped (when it's destroyed). */
export const BN_BACKS: DcCard[] = [
  { ...c('bnBlDove', 'Black Lantern Dove', 'villain', 3, 1, 0, '+2 Power\nPut a card from your discard pile into your hand.'), blFront: 'bnDove' },
  { ...c('bnBlElongatedMan', 'Black Lantern Elongated Man', 'villain', 3, 1, 0, '+2 Power\nThreshold — Draw a card.'), blFront: 'bnElongatedMan' },
  { ...c('bnBlHawk', 'Black Lantern Hawk', 'villain', 4, 1, 0, '+3 Power\nAttack: Each foe gains a Weakness.', { attack: true }), blFront: 'bnHawk' },
  { ...c('bnBlFirestorm', 'Black Lantern Firestorm', 'villain', 4, 1, 0, '+2 Power\nYou may destroy a card in your hand or discard pile.'), blFront: 'bnFirestorm' },
  { ...c('bnBlMartianManhunter', 'Black Lantern Martian Manhunter', 'villain', 5, 1, 0, '+3 Power\nAttack: Each foe discards a random card.', { attack: true }), blFront: 'bnMartianManhunter' },
]

/** Under Ra's al Ghul with three of the base set's; all four are in every Blackest Night game. */
export const BN_SUPER_VILLAINS: DcCard[] = [
  sv('bnBlackHand', 'Black Hand', 9, 5, '+2 Power\nYou may play a card from your discard pile. Then destroy it.',
    'Each player puts the top three cards of their deck into their discard pile.'),
  sv('bnScar', 'Scar', 10, 5, 'Surveil 4. +1 Power for each card you put into your discard pile this way.\nThreshold — +2 more Power.',
    'Each player destroys a card in their hand.'),
  sv('bnBlMaxLord', 'Black Lantern Max Lord', 11, 6, '+4 Power\n' + RISE,
    'Each player discards two random cards.', { rise: true }),
  sv('bnNekron', 'Nekron', 12, 6, 'Play up to two non-Location cards from any players\' Crypts. Then return them.',
    'Each player destroys the card with the highest cost in their hand.'),
]

export const BN_HEROES: DcSuperHero[] = [
  { id: 'bnAtom', name: 'The Atom', text: '+1 Power for each card you put into your discard pile by surveilling during your turn.' },
  { id: 'bnHawkman', name: 'Hawkman', text: '+1 Power for each card you play from your discard pile during your turn.\nThe first time you do each turn, draw a card.' },
  { id: 'bnStarSapphire', name: 'Star Sapphire', text: 'The first time you play a card during each of your turns while your discard pile has 7 or more cards, +2 Power.' },
  { id: 'bnBlackRacer', name: 'The Black Racer', text: '+1 Power for each card you own that is destroyed during your turn.\nThe first time one is each turn, draw a card.' },
  // #279: the Discard deck's two heroes, and one for Rise and Destroy
  { id: 'bnCreeper', name: 'The Creeper', text: '+1 Power for each card you discard from your hand during your turn.\nThe first time you do each turn, draw a card.' },
  { id: 'bnPsychoPirate', name: 'Psycho-Pirate', text: 'Each time a card\'s Madness goes off during your turn, +1 Power.' },
  { id: 'bnNightshade', name: 'Nightshade', text: 'The first time you play a card from your discard pile each turn, +2 Power.\nThe first time a card of yours is destroyed each turn, +1 Power.' },
]

/** Two more heroes for a Blackest Night game that plays the base set revised (#272), for the lanes no base hero had:
 *  Heroes (Batman's ability, for Heroes) and Attacks. Not in a PRINTED game. */
export const BN_REVISED_HEROES: DcSuperHero[] = [
  { id: 'bnNightwing', name: 'Nightwing', text: '+1 Power for each Hero you play during your turn.' },
  { id: 'bnBlackCanary', name: 'Black Canary', text: '+2 Power for each card with an Attack you play during your turn.\nThe first time you do each turn, draw a card.' },
]

const BY_ID = new Map<string, DcCard>([...BN_MAIN_DECK, ...BN_BACKS, ...BN_SUPER_VILLAINS].map(card => [card.id, card]))

export const bnCardOrNull = (id: string): DcCard | undefined => BY_ID.get(id)
