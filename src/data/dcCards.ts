// DC Comics Deck-Building Game, base set: every card, as printed. Generated from the BoardGameGeek
// "DC Deck-Building Game - Full Set List" (v2.1, Base sheet). Effects are code, in the rules, keyed by id. The promo
// Martian Manhunter is left out.

import type { DcCard, DcCardType, DcSuperHero } from '../types/dc'
import { JLD_CHARACTERS, jldCardOrNull } from './dcJldCards'
import { BN_HEROES, BN_REVISED_HEROES, bnCardOrNull } from './dcBnCards'
import { revisedIn } from './dcBnRevised'
import { ALL_WL_HEROES, WL_HEROES, wlCardOrNull } from './dcWolCards'
import { SR_MASTERS } from './dcSaltroadCards'

const c = (id: string, name: string, type: DcCardType, cost: number, vp: number | null, copies: number, text: string,
  flags: { defense?: true; attack?: true } = {}): DcCard => ({ id, name, type, cost, vp, copies, text, ...flags })
const sv = (id: string, name: string, cost: number, vp: number, text: string, firstAppearance?: string): DcCard =>
  ({ id, name, type: 'villain', cost, vp, copies: 1, text, superVillain: true, ...(firstAppearance ? { firstAppearance } : {}) })
const h = (id: string, name: string, text: string): DcSuperHero => ({ id, name, text })

/** The 114-card main deck: 52 cards, with their copies. */
export const MAIN_DECK: DcCard[] = [
  c('blueBeetle', 'Blue Beetle', 'hero', 6, 2, 1, '+3 Power\nDefense: You may reveal this card from your hand to avoid an Attack. (It stays in your hand.)', { defense: true }),
  c('catwoman', 'Catwoman', 'hero', 2, 1, 3, '+2 Power'),
  c('darkKnight', 'Dark Knight', 'hero', 5, 1, 1, '+2 Power\nGain all Equipment in the Line-Up. Then, if you play or have played Catwoman this turn, you may put a card you bought or gained this turn into your hand.'),
  c('emeraldKnight', 'Emerald Knight', 'hero', 5, 1, 1, 'Remove an Equipment, Hero, or Super Power from the Line-Up. Play it, then return it to the Line-Up at the end of your turn.'),
  c('fastestManAlive', 'The Fastest Man Alive', 'hero', 5, 1, 1, 'Draw two cards.'),
  c('greenArrow', 'Green Arrow', 'hero', 5, null, 3, '+2 Power\nAt the end of the game, if you have four or more other Heroes in your deck, this card is worth 5 VPs.'),
  c('highTechHero', 'High-Tech Hero', 'hero', 3, 1, 3, 'If you play or have played a Super Power or Equipment this turn, +3 Power.\nOtherwise, +1 Power.'),
  c('jonnJonnz', 'J\'onn J\'onnz', 'hero', 6, 2, 1, 'Play the top card of the Super-Villain stack, then return it to the top of the stack.\n(The First Appearance -- Attack does not happen.)'),
  c('kidFlash', 'Kid Flash', 'hero', 2, 1, 4, 'Draw a card.'),
  c('kingOfAtlantis', 'King of Atlantis', 'hero', 5, 1, 1, 'You may destroy a card in your discard pile. If you do, +3 Power.\nOtherwise, +1 Power.'),
  c('manOfSteel', 'Man of Steel', 'hero', 8, 3, 1, '+3 Power\nPut all Super Powers from your discard pile into your hand.'),
  c('mera', 'Mera', 'hero', 3, 1, 2, 'If your discard pile is empty, +4 Power.\nOtherwise, +2 Power.'),
  c('princessDianaOfThemyscira', 'Princess Diana of Themyscira', 'hero', 7, 2, 1, 'Gain all Villains with cost 7 or less in the Line-Up.'),
  c('robin', 'Robin', 'hero', 3, 1, 3, '+1 Power\nPut an Equipment from your discard pile into your hand.'),
  c('supergirl', 'Supergirl', 'hero', 4, 1, 2, 'You may put a Kick card from the Kick stack into your hand.'),
  c('swampThing', 'Swamp Thing', 'hero', 4, 1, 2, 'If you control a Location, +5 Power.\nOtherwise, +2 Power.'),
  c('zatannaZatara', 'Zatanna Zatara', 'hero', 4, 1, 2, '+1 Power\nYou may put up to two cards from your discard pile on the bottom of your deck.'),
  c('bane', 'Bane', 'villain', 4, 1, 2, '+2 Power\nAttack: Each foe chooses and discards a card.', { attack: true }),
  c('bizarro', 'Bizarro', 'villain', 7, null, 1, '+3 Power\nAt the end of the game, this card is worth 2 VPs for each Weakness in your deck.'),
  c('cheetah', 'Cheetah', 'villain', 2, 1, 2, 'Gain any card with cost 4 or less from the Line-Up.'),
  c('clayface', 'Clayface', 'villain', 4, 1, 2, 'Choose a card you played this turn. Play it again this turn.\n(Effects and Power generated the first time you played it remain.)'),
  c('doomsday', 'Doomsday', 'villain', 6, 2, 2, '+4 Power'),
  c('gorillaGrodd', 'Gorilla Grodd', 'villain', 5, 2, 2, '+3 Power'),
  c('harleyQuinn', 'Harley Quinn', 'villain', 2, 1, 2, '+1 Power\nAttack: Each foe puts a Punch or Vulnerability from his discard pile on top of his deck.', { attack: true }),
  c('lobo', 'Lobo', 'villain', 7, 1, 1, '+3 Power\nYou may destroy up to two cards in your hand and/or discard pile.'),
  c('penguin', 'The Penguin', 'villain', 3, 1, 2, 'Draw two cards, then choose and discard two cards from your hand.'),
  c('poisonIvy', 'Poison Ivy', 'villain', 3, 1, 2, '+1 Power\nAttack: Each foe discards the top card of his deck. If its cost is 1 or greater, that player gains a Weakness.', { attack: true }),
  c('riddler', 'The Riddler', 'villain', 3, 1, 2, 'You may pay 3 Power. If you do, gain the top card of the main deck. Use this ability any number of times this turn.\nIf you choose not to, +1 Power instead.'),
  c('scarecrow', 'Scarecrow', 'villain', 5, 1, 2, '+2 Power\nAttack: Each foe gains a Weakness.', { attack: true }),
  c('solomonGrundy', 'Solomon Grundy', 'villain', 6, 2, 2, 'When you buy or gain this Villain, you may put him on top of your deck.\n+3 Power.'),
  c('starro', 'Starro', 'villain', 7, 2, 1, 'Attack: Each foe discards the top card of his deck. You may play each non-Location discarded this way this turn.', { attack: true }),
  c('suicideSquad', 'Suicide Squad', 'villain', 4, null, 6, '+2 Power\nIf you already played two other Suicide Squad cards this turn, each foe discards his hand.\nAt the end of the game, this card is worth 1 VP for each Suicide Squad in your deck.'),
  c('twoFace', 'Two-Face', 'villain', 2, 1, 2, '+1 Power.\nChoose even or odd, then reveal the top card of your deck. If its cost matches your choice, draw it. If not, discard it. (0 is even.)'),
  c('bulletproof', 'Bulletproof', 'superPower', 4, 1, 3, '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, draw a card and you may destroy a card in your discard pile.', { defense: true }),
  c('heatVision', 'Heat Vision', 'superPower', 6, 2, 3, '+3 Power\nYou may destroy a card in your hand or discard pile.'),
  c('superSpeed', 'Super Speed', 'superPower', 3, 1, 4, 'Draw a card\nDefense: You may discard this card to avoid an Attack. If you do, draw two cards.', { defense: true }),
  c('superStrength', 'Super Strength', 'superPower', 7, 2, 3, '+5 Power'),
  c('xRayVision', 'X-Ray Vision', 'superPower', 3, 1, 3, 'Each foe reveals the top card of his deck. You may play one of the non-Location cards revealed this way this turn, then return it to the top of its owner\'s deck.'),
  c('aquamansTrident', 'Aquaman\'s Trident', 'equipment', 3, 1, 3, '+2 Power\nYou may put any one card you buy or gain this turn on top of your deck.'),
  c('batmobile', 'Batmobile', 'equipment', 2, 1, 3, 'If this is the first card you play this turn, discard your hand and draw five cards.\nOtherwise, +1 Power.'),
  c('batSignal', 'The Bat-Signal', 'equipment', 5, 1, 3, '+1 Power\nPut a Hero from your discard pile into your hand.'),
  c('capeAndCowl', 'The Cape and Cowl', 'equipment', 4, 1, 3, '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, draw two cards.', { defense: true }),
  c('greenArrowsBow', 'Green Arrow\'s Bow', 'equipment', 4, 1, 3, '+2 Power\nSuper-Villains cost you 2 less to defeat this turn.'),
  c('lassoOfTruth', 'Lasso of Truth', 'equipment', 2, 1, 3, '+1 Power\nDefense: You may discard this card to avoid an Attack. If you do, draw a card.', { defense: true }),
  c('nthMetal', 'Nth Metal', 'equipment', 3, 1, 4, '+1 Power\nLook at the top card of your deck. You may destroy it.'),
  c('powerRing', 'Power Ring', 'equipment', 3, 1, 3, 'Reveal the top card of your deck.\nIf its cost is 1 or greater, +3 Power.\nOtherwise, +2 Power.'),
  c('utilityBelt', 'Utility Belt', 'equipment', 5, null, 3, '+2 Power\nAt the end of the game, if you have four or more other Equipment in your deck, this card is worth 5 VPs.'),
  c('arkhamAsylum', 'Arkham Asylum', 'location', 5, 1, 1, 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: When you play your first Villain on each of your turns, draw a card.'),
  c('batcave', 'The Batcave', 'location', 5, 1, 1, 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: When you play your first Equipment on each of your turns, draw a card.'),
  c('fortressOfSolitude', 'Fortress of Solitude', 'location', 5, 1, 1, 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: When you play your first Super Power on each of your turns, draw a card.'),
  c('titansTower', 'Titans Tower', 'location', 5, 1, 1, 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: When you play your first card with cost 2 or 3 on each of your turns, draw a card.'),
  c('watchtower', 'The Watchtower', 'location', 5, 1, 1, 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: When you play your first Hero on each of your turns, draw a card.'),
]

/** Ra's al Ghul always starts on top; seven of the other eleven are used. */
export const SUPER_VILLAINS: DcCard[] = [
  sv('rasAlGhul', 'Ra\'s al Ghul', 8, 4, '+3 Power\nAt the end of your turn, put this card on the bottom of its owner\'s deck before drawing a new hand.\n(This card starts the game on top of the Super-Villain stack.)'),
  sv('antiMonitor', 'The Anti-Monitor', 12, 6, '+2 Power\nDestroy any number of cards in the Line-Up, then replace them.', 'Each player reveals his hand, chooses a card with cost 1 or greater from it, and adds that card to the Line-Up.'),
  sv('atrocitus', 'Atrocitus', 10, 5, '+2 Power\nDestroy up to two cards in your discard pile.', 'Each player puts a random card from his hand under his Super Hero. When this Villain is defeated, put each of those cards on top of its owner\'s deck.'),
  sv('blackManta', 'Black Manta', 8, 4, '+3 Power and draw a card.', 'Each player discards the top card of his deck. If you discarded a card with cost 1 or more, choose one: Destroy it; or discard your hand.'),
  sv('brainiac', 'Brainiac', 11, 6, 'Each foe reveals a random card from his hand. Play each revealed non-Location.', 'Each player chooses two cards from his hand and puts them on the table face down. Shuffle all of the chosen cards face down, then deal two back to each player at random.'),
  sv('captainCold', 'Captain Cold', 9, 5, '+2 Power, and an additional +1 Power for each foe with a Hero in his discard pile.', 'Each player flips his Super Hero face down until this Villain is defeated.'),
  sv('darkseid', 'Darkseid', 11, 6, 'You may destroy two cards in your hand. If you do, +5 Power. Otherwise +3 Power.', 'Each player discards two cards unless he reveals a Villain from his hand.'),
  sv('deathstroke', 'Deathstroke', 9, 5, 'You may gain a Hero or Villain from the Line-Up. If you choose not to, +3 Power.', 'Each player reveals his hand and destroys a Hero, Super Power, or Equipment in his hand or discard pile.'),
  sv('joker', 'The Joker', 10, 5, '+2 Power and each foe chooses, He discards a random card; or you draw a card.', 'Each player puts a card from his hand into the discard pile of the player on his left. If the card you received has a cost of 1 or greater, put a Weakness on top of your deck.'),
  sv('lexLuthor', 'Lex Luthor', 10, 5, 'Draw three cards.', 'Each player gains a Weakness for each Villain in the Line-Up.'),
  sv('parallax', 'Parallax', 12, 6, 'Double your Power this turn.', 'Each player reveals his hand and discards all cards with cost 2 or less.'),
  sv('sinestro', 'Sinestro', 10, 5, 'Reveal the top card of the main deck. If it\'s a Hero, +3 Power and then destroy it.\nOtherwise, put it into your hand.', 'Each player reveals his hand and discards a card for each Hero he revealed this way.'),
]

export const SUPER_HEROES: DcSuperHero[] = [
  h('flash', 'The Flash', 'You go first.\nThe first time a card tells you to draw one or more cards during each of your turns, draw an additional card.'),
  h('superman', 'Superman', '+1 Power for each different Super Power you play during your turn.'),
  h('batman', 'Batman', '+1 Power for each Equipment you play during your turn.'),
  h('wonderWoman', 'Wonder Woman', 'For each Villain you buy or gain during your turn, draw an extra card at the end of your turn.'),
  h('greenLantern', 'Green Lantern', 'If you play three or more cards with different names and cost 1 or more during your turn, +3 Power.'),
  h('aquaman', 'Aquaman', 'You may put any cards with cost 5 or less you buy or gain during your turn on top of your deck.'),
  h('cyborg', 'Cyborg', 'If you play one or more Super Powers during your turn, +1 Power.\nIf you play one or more Equipment during your turn, draw a card.'),
]

export const PUNCH = c('punch', 'Punch', 'starter', 0, 0, 36, '+1 Power')
export const VULNERABILITY = c('vulnerability', 'Vulnerability', 'starter', 0, 0, 16, '')
export const KICK = c('kick', 'Kick', 'superPower', 3, 1, 16, '+2 Power')
export const WEAKNESS = c('weakness', 'Weakness', 'weakness', 0, -1, 20, 'Weakness cards reduce your score at the end of the game.')

const BY_ID = new Map<string, DcCard>([...MAIN_DECK, ...SUPER_VILLAINS, PUNCH, VULNERABILITY, KICK, WEAKNESS].map(card => [card.id, card]))

/** Any card of any set, by id: Justice League Dark's ids never repeat the base set's (dcJldCards.ts), Blackest
 *  Night's all start with bn (dcBnCards.ts) and War of Light's with wl (dcWolCards.ts). */
export function dcCard(id: string): DcCard {
  // a War of Light id is asked for on its own first (the sims look a card up millions of times); no other set's id
  // starts 'wl'
  const card = (id.startsWith('wl') || id.startsWith('sr') ? wlCardOrNull(id) : undefined)
    ?? BY_ID.get(id) ?? jldCardOrNull(id) ?? bnCardOrNull(id) ?? wlCardOrNull(id)
  if (!card) throw new Error('Unknown DC card: ' + id)
  return card
}

/** A base-set or Blackest Night hero, or a Justice League Dark character, by id. */
export function dcHero(id: string): DcSuperHero {
  const hero = [...SUPER_HEROES, ...BN_HEROES, ...BN_REVISED_HEROES, ...ALL_WL_HEROES].find(x => x.id === id) ?? JLD_CHARACTERS.find(x => x.id === id)
  if (!hero) throw new Error('Unknown DC hero: ' + id)
  return hero
}

/** The heroes a base-set game deals or drafts from: the base set's seven; Blackest Night's four with the expansion;
 *  Nightwing and Black Canary too when it plays the base set revised (#272). War of Light, its own twelve. */
export const heroesIn = (st: { bn?: true; bnPrinted?: true; wol?: true; wlPool?: 'saltroad' }): DcSuperHero[] => st.wol ? (st.wlPool === 'saltroad' ? SR_MASTERS : WL_HEROES) :
  [...SUPER_HEROES, ...(st.bn ? BN_HEROES : []), ...(revisedIn(st) ? BN_REVISED_HEROES : [])]
