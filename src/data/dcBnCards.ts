// Blackest Night: our own expansion for the base set (docs/games/dc-blackest-night.md), about discarding and destroying.
// 46 main-deck cards shuffled into the base set's, 3 Super-Villains added to its stack, 2 heroes. Effects are code
// (src/utils/dc/bn.ts), keyed by id; every id starts with `bn` (the heroes excepted) so none repeats another set's.
// The keywords are flags on the card (madness, cycling, flashback); the text says the same, with its reminder.

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'

type Keys = { defense?: true; attack?: true; madness?: true; cycling?: number; flashback?: number }
const c = (id: string, name: string, type: DcCardType, cost: number, vp: number, copies: number, text: string, keys: Keys = {}): DcCard =>
  ({ id, name, type, cost, vp, copies, text, ...keys })
const sv = (id: string, name: string, cost: number, vp: number, text: string, firstAppearance: string): DcCard =>
  ({ id, name, type: 'villain', cost, vp, copies: 1, text, superVillain: true, firstAppearance })

const MADNESS = 'Madness (Discarded from your hand on your turn: play it. On a foe\'s turn: back to your hand.)'
const cycling = (n: number) => `Cycling ${n} (Pay ${n} Power, discard this: draw a card.)`
const flashback = (n: number) => `Flashback ${n} (Pay ${n} Power: play this from your discard pile, then destroy it.)`
const STAYS = 'When you play this card, leave it in front of you for the rest of the game.'

/** The 46-card main deck: 24 cards, with their copies. */
export const BN_MAIN_DECK: DcCard[] = [
  // Heroes
  c('bnTheAtom', 'The Atom', 'hero', 3, 1, 3, 'Draw two cards, then discard a card.'),
  c('bnBlackCanary', 'Black Canary', 'hero', 3, 1, 3, '+2 Power\n' + cycling(1), { cycling: 1 }),
  c('bnNightwing', 'Nightwing', 'hero', 4, 1, 2, '+1 Power\nDiscard up to two cards, then draw that many cards.'),
  c('bnDoctorMidNite', 'Doctor Mid-Nite', 'hero', 4, 1, 2, '+2 Power\nMorbid — If you destroyed a card this turn, draw a card.'),
  c('bnRedTornado', 'Red Tornado', 'hero', 5, 1, 1, 'Draw two cards.\n' + flashback(3), { flashback: 3 }),
  c('bnMetamorpho', 'Metamorpho', 'hero', 6, 2, 1, 'You may destroy a card in your hand. If you do, +3 Power and draw a card.\nOtherwise, +1 Power.'),
  // Villains
  c('bnMadHatter', 'The Mad Hatter', 'villain', 2, 1, 3, '+2 Power\n' + MADNESS, { madness: true }),
  c('bnFirefly', 'Firefly', 'villain', 3, 1, 3, '+1 Power\nYou may destroy a card in your hand or discard pile.'),
  c('bnVentriloquist', 'The Ventriloquist', 'villain', 3, 1, 2, '+1 Power\nAttack: Each foe chooses and discards a card.\n' + MADNESS, { attack: true, madness: true }),
  c('bnGentlemanGhost', 'Gentleman Ghost', 'villain', 4, 1, 2, '+2 Power\n' + flashback(1), { flashback: 1 }),
  c('bnKillerCroc', 'Killer Croc', 'villain', 4, 1, 2, '+2 Power\nIf you played this card by Madness, +2 more Power.\n' + MADNESS, { madness: true }),
  c('bnPsychoPirate', 'Psycho-Pirate', 'villain', 5, 1, 2, '+2 Power, and +1 Power for each card you\'ve discarded from your hand this turn.'),
  c('bnCyborgSuperman', 'Cyborg Superman', 'villain', 7, 2, 1, '+2 Power\nYou may destroy up to two cards in your hand. Draw a card for each card destroyed this way.'),
  // Super Powers
  c('bnBerserk', 'Berserk', 'superPower', 3, 1, 2, '+2 Power\nIf you played this card by Madness, draw a card.\n' + MADNESS, { madness: true }),
  c('bnTransmutation', 'Transmutation', 'superPower', 4, 1, 2, 'You may destroy a card in your hand. If you do, draw two cards.\nOtherwise, +2 Power.'),
  c('bnRegeneration', 'Regeneration', 'superPower', 5, 1, 2, '+2 Power\nMorbid — If you destroyed a card this turn, put a card from your discard pile into your hand.'),
  c('bnMeltdown', 'Meltdown', 'superPower', 7, 2, 1, 'Discard your hand. +2 Power for each card discarded this way.'),
  // Equipment
  c('bnBatarang', 'Batarang', 'equipment', 2, 1, 2, '+1 Power\n' + cycling(1), { cycling: 1 }),
  c('bnSizeChangingBelt', 'Size-Changing Belt', 'equipment', 2, 1, 2, 'You may discard a card. If you do, +2 Power.\nOtherwise, +1 Power.'),
  c('bnBlackLanternRing', 'Black Lantern Ring', 'equipment', 3, 1, 3, 'Draw a card.\n' + flashback(1), { flashback: 1 }),
  c('bnSmokePellets', 'Smoke Pellets', 'equipment', 3, 1, 2, '+1 Power\nDefense: You may discard this card to avoid an Attack. If you do, draw a card.\n' + flashback(1), { defense: true, flashback: 1 }),
  c('bnNthMetalMace', 'Nth Metal Mace', 'equipment', 5, 1, 1, '+2 Power\nYou may destroy a card in your hand or discard pile. If you do, draw a card.'),
  // Locations
  c('bnLazarusPit', 'The Lazarus Pit', 'location', 5, 1, 1, STAYS + '\nOngoing: The first time you destroy a card on each of your turns, draw a card.'),
  c('bnBelleReve', 'Belle Reve', 'location', 5, 1, 1, STAYS + '\nOngoing: The first time you discard a card from your hand on each of your turns, draw a card.'),
]

/** Added to the base set's eleven under Ra's al Ghul; all three are in every Blackest Night game. */
export const BN_SUPER_VILLAINS: DcCard[] = [
  sv('bnBlackHand', 'Black Hand', 9, 5, '+2 Power\nYou may destroy up to two cards in your hand and/or discard pile.\nMorbid — If you destroyed a card this turn, +3 Power.',
    'Each player destroys a card with cost 1 or more in their hand or discard pile.'),
  sv('bnMongul', 'Mongul', 10, 5, '+1 Power\nDiscard any number of cards. +2 Power for each card discarded this way.',
    'Each player discards two cards.'),
  sv('bnNekron', 'Nekron', 12, 6, 'Choose up to two non-Location cards in the destroyed pile. Play them, then return them to the destroyed pile.',
    'Each player reveals their hand and destroys the card with the highest cost in it.'),
]

export const BN_HEROES: DcSuperHero[] = [
  { id: 'firestorm', name: 'Firestorm', text: '+1 Power for each card with cost 1 or more you discard from your hand during your turn.' },
  { id: 'hawkman', name: 'Hawkman', text: '+1 Power for each card you destroy during your turn.' },
]

const BY_ID = new Map<string, DcCard>([...BN_MAIN_DECK, ...BN_SUPER_VILLAINS].map(card => [card.id, card]))

export const bnCardOrNull = (id: string): DcCard | undefined => BY_ID.get(id)
