// Blackest Night: our own expansion for the base set (docs/games/dc-blackest-night.md), a graveyard set. 50 main-deck
// cards (46 different) shuffled into the base set's, 4 Super-Villains added to its stack, 4 heroes for the draft, and
// the Black Lantern backs of five Hero cards. Effects are code (src/utils/dc/bn.ts), keyed by id; every id starts with
// `bn` (the heroes excepted) so none repeats another set's. Rise is a flag on the card (`rise`); a double-sided card
// names its other side (`blBack` on the front, `blFront` on the back). The text says the same, with its reminder.

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'

type Keys = { defense?: true; attack?: true; rise?: true; blBack?: string }
const c = (id: string, name: string, type: DcCardType, cost: number, vp: number, copies: number, text: string, keys: Keys = {}): DcCard =>
  ({ id, name, type, cost, vp, copies, text, ...keys })
const sv = (id: string, name: string, cost: number, vp: number, text: string, firstAppearance: string, keys: Keys = {}): DcCard =>
  ({ id, name, type: 'villain', cost, vp, copies: 1, text, superVillain: true, firstAppearance, ...keys })

const RISE = 'Rise.'
const surveil = (n: number) => `Surveil ${n}.`
const STAYS = 'When you play this card, leave it in front of you for the rest of the game.'

/** The 50-card main deck: 46 cards, with their copies. */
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
  // Come back from it
  c('bnGentlemanGhost', 'Gentleman Ghost', 'villain', 2, 1, 1, '+2 Power\n' + RISE + ' Gentleman Ghost needs no discard to rise.', { rise: true }),
  c('bnUndyingWill', 'Undying Will', 'superPower', 2, 1, 1, 'Draw a card.\n' + RISE, { rise: true }),
  c('bnBlackLanternRing', 'Black Lantern Ring', 'equipment', 2, 1, 2, '+1 Power\nPut the top card of your deck into your discard pile.\n' + RISE, { rise: true }),
  c('bnJade', 'Jade', 'hero', 3, 1, 1, '+1 Power\n' + surveil(1) + '\n' + RISE, { rise: true }),
  c('bnJasonTodd', 'Jason Todd', 'hero', 3, 1, 1, '+1 Power\nPut a card from your discard pile into your hand.'),
  c('bnKidEternity', 'Kid Eternity', 'hero', 3, 1, 1, 'Play a Hero from any player\'s Crypt. Then return it to that Crypt.'),
  c('bnVandalSavage', 'Vandal Savage', 'villain', 4, 1, 2, '+2 Power\nPut the top two cards of your deck into your discard pile.\n' + RISE, { rise: true }),
  c('bnRestlessSpirit', 'Restless Spirit', 'superPower', 4, 1, 1, 'Play a card costing 4 or less from your discard pile. Then put it on the bottom of your deck.'),
  c('bnSuperboy', 'Superboy', 'hero', 5, 1, 1, '+2 Power\n' + surveil(2) + '\n' + RISE, { rise: true }),
  c('bnPhantomStranger', 'Phantom Stranger', 'hero', 5, 1, 1, 'You may play a card costing 4 or less from your discard pile. Then destroy it.\nDraw a card.'),
  c('bnLarfleeze', 'Larfleeze', 'villain', 5, 1, 1, '+1 Power\nPut up to two cards from your discard pile into your hand.'),
  c('bnBookOfTheBlack', 'Book of the Black', 'equipment', 5, 1, 1, 'Play a non-Location card from any player\'s Crypt. Then return it to that Crypt.'),
  c('bnLazarusPit', 'The Lazarus Pit', 'location', 5, 1, 1, STAYS + '\nOngoing: The first time you play a card from your discard pile during each of your turns, +2 Power.'),
  // Benefit from it
  c('bnArsenal', 'Arsenal', 'hero', 3, 1, 1, '+1 Power\nThreshold — Put a card from your discard pile into your hand.'),
  c('bnSaintWalker', 'Saint Walker', 'hero', 3, 1, 1, '+1 Power\n' + surveil(1) + '\nThreshold — Draw a card.'),
  c('bnHectorHammond', 'Hector Hammond', 'villain', 4, 1, 1, '+2 Power\nThreshold — Attack: Each foe discards a random card.', { attack: true }),
  c('bnLifeDrain', 'Life Drain', 'superPower', 4, 1, 1, '+1 Power\nThreshold — +3 more Power.'),
  c('bnBlueLanternRing', 'Blue Lantern Ring', 'equipment', 4, 1, 1, '+2 Power\nThreshold — Draw a card.'),
  c('bnResurrection', 'Resurrection', 'superPower', 5, 1, 1, '+2 Power\nYou may play a card with Rise from your Crypt. Then return it to your Crypt.'),
  c('bnLyssaDrak', 'Lyssa Drak', 'villain', 6, 2, 1, '+3 Power\nThreshold — Draw two cards.'),
  c('bnNecromancy', 'Necromancy', 'superPower', 6, 2, 1, '+2 Power\nThreshold — Play up to two cards costing 3 or less from your discard pile. Then destroy them.'),
  c('bnSpectre', 'The Spectre', 'hero', 7, 2, 1, '+3 Power\nThreshold — +2 more Power, and you may destroy a card in your hand.'),
  c('bnScytheOfNekron', 'Scythe of Nekron', 'equipment', 7, 2, 1, '+2 Power, and +1 Power for each card in your Crypt (up to +4).'),
  c('bnSector666', 'Sector 666', 'location', 6, 1, 1, STAYS + '\nOngoing: Your Threshold needs only 5 cards in your discard pile.'),
  // Want to be there
  c('bnBlackMask', 'Black Mask', 'villain', 2, 1, 1, '+1 Power\nWhen you discard this from your hand, +2 Power.'),
  c('bnSpectralChill', 'Spectral Chill', 'superPower', 2, 1, 1, '+1 Power\nWhen you discard this from your hand, draw a card.'),
  c('bnCountVertigo', 'Count Vertigo', 'villain', 3, 1, 1, '+2 Power\nWhen you discard this from your hand, each foe discards a random card.'),
  c('bnGraveChill', 'Grave Chill', 'superPower', 3, 1, 1, '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, surveil 2.', { defense: true }),
  c('bnWhiteLanternRing', 'White Lantern Ring', 'equipment', 3, 1, 1, '+1 Power\nDefense: You may discard this card to avoid an Attack. If you do, put a card from your discard pile into your hand.', { defense: true }),
  c('bnBlackPowerBattery', 'Black Power Battery', 'equipment', 3, 1, 2, '+1 Power\nYou may destroy a card in your hand or discard pile. If you do, draw a card.'),
  c('bnDove', 'Dove', 'hero', 3, 1, 1, '+2 Power', { blBack: 'bnBlDove' }),
  c('bnElongatedMan', 'Elongated Man', 'hero', 3, 1, 1, '+1 Power\n' + surveil(1), { blBack: 'bnBlElongatedMan' }),
  c('bnHawk', 'Hawk', 'hero', 4, 1, 1, '+2 Power\nYou may destroy a card in your hand.', { blBack: 'bnBlHawk' }),
  c('bnFirestorm', 'Firestorm', 'hero', 4, 1, 1, '+1 Power\nPut the top two cards of your deck into your discard pile.', { blBack: 'bnBlFirestorm' }),
  c('bnMartianManhunter', 'Martian Manhunter', 'hero', 5, 1, 1, '+2 Power and draw a card.\n' + RISE, { rise: true, blBack: 'bnBlMartianManhunter' }),
  c('bnCoastCity', 'Coast City', 'location', 5, 1, 1, STAYS + '\nOngoing: The first time you surveil during each of your turns, draw a card.'),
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
]

/** Two more heroes for a Blackest Night game that plays the base set revised (#272), for the lanes no base hero had:
 *  Heroes (Batman's ability, for Heroes) and Attacks. Not in a PRINTED game. */
export const BN_REVISED_HEROES: DcSuperHero[] = [
  { id: 'bnNightwing', name: 'Nightwing', text: '+1 Power for each Hero you play during your turn.' },
  { id: 'bnBlackCanary', name: 'Black Canary', text: '+2 Power for each card with an Attack you play during your turn.\nThe first time you do each turn, draw a card.' },
]

const BY_ID = new Map<string, DcCard>([...BN_MAIN_DECK, ...BN_BACKS, ...BN_SUPER_VILLAINS].map(card => [card.id, card]))

export const bnCardOrNull = (id: string): DcCard | undefined => BY_ID.get(id)
