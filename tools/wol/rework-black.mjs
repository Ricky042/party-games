// The Black rework (the user, 2026-11-08: "rework all black cards, I want to see the vision"): a proposal shown in the
// artifact's Rework tab, not in the game. Each card: what it does now is read from the set; this is what it would do.
// The aims, in order:
//   1. A floor: every card does something worth its cost on its own (Power or a card), so nothing is dead.
//   2. Self-enabling: the deck fills its own pile, so Rise and "play from your pile" have something to play.
//   3. Reward, not requirement: synergy adds a bonus on top of the floor.
//   4. One job each: the near-duplicate "play from your pile" cards get different jobs.
//   5. No VP cards.
//   6. Played from the pile by a card's own effect, it goes to the bottom of your deck (not destroyed): you keep it.
export const REWORK_PRINCIPLES = [
  ['A floor', 'Every card does something worth its cost on its own (Power or a card). Nothing in your hand is dead.'],
  ['Self-enabling', 'Black fills its own discard pile, so Rise and “play from your pile” always have something to play.'],
  ['Reward, not requirement', 'Synergy adds a bonus on top of the floor. Big turns are still there; they’re just not the only way to play.'],
  ['One job each', 'The five near-identical “play a card from your pile” cards get different jobs.'],
  ['No VP cards', 'Book of the Black becomes a big-turn card.'],
  ['You keep your cards', 'A card played from your pile by another card’s effect goes to the bottom of your deck, not into the Crypt, so a good turn doesn’t cost you the card. Rise itself is unchanged (it still goes to the Crypt, feeding Red and White).'],
]

// role: floor (fine alone), both (enables and pays off), payoff (rewards the plan, still fine alone), engine (stays)
export const REWORK_BLACK = [
  { id: 'wlBlackRing', cost: 2, text: '+1 Power\nPut the top two cards of your deck into your discard pile.\nRise.', role: 'both', why: 'Mills two, not one: it fills the pile for itself and for every other Rise card.' },
  { id: 'wlGentlemanGhost', cost: 2, text: '+2 Power\nRise. Gentleman Ghost needs no discard to rise.', role: 'payoff', why: 'Unchanged: already fine alone, and the easiest Rise.' },
  { id: 'wlUndyingWill', cost: 2, text: '+1 Power\nDraw a card.\nRise.', role: 'floor', why: '+1 Power, so playing it from your hand is never a blank.' },
  { id: 'wlDarkSummons', cost: 3, text: '+2 Power\nYou may put a card from your discard pile into your hand.', role: 'floor', why: 'No longer needs Madness (Yellow’s word): it simply gets your best card back.' },
  { id: 'wlDeadman', cost: 3, text: '+1 Power\nSurveil 2.\nRise.', role: 'both', why: '+1 Power floor; surveil still fills the pile.' },
  { id: 'wlTalia', cost: 3, text: '+2 Power\nIf you’ve played a card from your discard pile this turn, +2 more Power.', role: 'payoff', why: 'Floor 1 → 2, bonus 3 → 2: good on any turn, better on a Black one.' },
  { id: 'wlResurrectionMan', cost: 3, text: 'Draw two cards, then discard a card.\nIf you discarded a card with Rise, +2 Power.', role: 'both', why: 'The discard sets up Rise, and pays you when it does.' },
  { id: 'wlGraveChill', cost: 3, text: '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, surveil 2.', role: 'floor', why: 'Unchanged.' },
  { id: 'wlScar', cost: 4, text: '+3 Power\nPut the top two cards of your deck into your discard pile.', role: 'both', why: 'No Madness, no condition: big Power and a fuller pile.' },
  { id: 'wlGrundy', cost: 4, text: '+2 Power\nPut the top two cards of your deck into your discard pile.\nRise.', role: 'both', why: 'Unchanged: the model Black card (fills, pays, comes back).' },
  { id: 'wlDeathsEmbrace', cost: 4, text: '+2 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.\nRise.', role: 'floor', why: 'Unchanged.' },
  { id: 'wlKidEternity', cost: 4, text: '+2 Power\nYou may play a card costing 3 or less from your discard pile. Then put it on the bottom of your deck.', role: 'payoff', why: 'Floor 1 → 2. The one “replay a cheap card” card.' },
  { id: 'wlWilliamHand', cost: 4, text: '+2 Power, and +1 Power for each card with Rise in your discard pile (up to +3).', role: 'payoff', why: 'A new job: counts your pile instead of being a second Kid Eternity.' },
  { id: 'wlBlackCorps', cost: 4, text: '+2 Power\nAttack: Each foe discards a random card. You may put one of the discarded cards into your discard pile.', role: 'both', why: 'Floor 1 → 2.' },
  { id: 'wlMartianManhunter', cost: 5, text: '+3 Power and draw a card.\nRise.', role: 'floor', why: '+1 Power: a 5-cost should hit like one.' },
  { id: 'wlBlackSwarm', cost: 5, text: '+2 Power\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', role: 'payoff', why: 'Unchanged.' },
  { id: 'wlSuperboy', cost: 5, text: '+3 Power\nSurveil 2.\nRise.', role: 'both', why: '+1 Power.' },
  { id: 'wlPhantomStranger', cost: 5, text: '+1 Power\nDraw a card.\nYou may play a card costing 4 or less from your discard pile. Then put it on the bottom of your deck.', role: 'payoff', why: 'Power floor added; the card you replay is kept, not destroyed.' },
  { id: 'wlLazarusPit', cost: 5, text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: The first time you play a card from your discard pile during each of your turns, +2 Power and draw a card.', role: 'engine', why: 'Adds a card: one Location that clearly is the Black engine.' },
  { id: 'wlRyut', cost: 5, text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: At the start of your turn, put the top card of your deck into your discard pile. If it has Rise, draw a card.', role: 'engine', why: 'A new job: the enabler Location, so the pile fills itself every turn.' },
  { id: 'wlNecromancy', cost: 5, text: '+1 Power\nPlay up to two cards costing 3 or less from your discard pile. Then put them on the bottom of your deck.', role: 'payoff', why: 'The big-turn card; a floor, and you keep the cards.' },
  { id: 'wlScythe', cost: 5, text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: Once each turn, you may play a card costing 3 or less from your discard pile. Then put it on the bottom of your deck.', role: 'engine', why: '2 → 3 cost limit, so it plays most of the deck.' },
  { id: 'wlBlackBattery', cost: 6, text: '+2 Power\nWhen you play this card, leave it in front of you for the rest of the game.\nOngoing: Cards in your discard pile costing 4 or less have Rise.', role: 'engine', why: '+2 Power the turn you play it; 3 → 4 cost limit.' },
  { id: 'wlBlackestNight', cost: 6, text: '+4 Power\nYou may play a card from your discard pile. Then put it on the bottom of your deck.', role: 'payoff', why: '+1 Power, and you keep the card.' },
  { id: 'wlBookOfTheBlack', cost: 6, text: '+3 Power\nPut the top three cards of your deck into your discard pile. You may play one of them.', role: 'both', why: 'No VP: a big-turn card that fills the pile and plays from it at once.' },
]

export const REWORK_BLACK_COMMANDERS = [
  { id: 'wlhHawkman', cost: 4, kind: 'simple', text: 'Ongoing: Once each turn, put the top card of your deck into your discard pile, then +1 Power.', why: 'The simple one: a guaranteed enabler every turn, nothing to plan.' },
  { id: 'wlhBlackHand', cost: 7, kind: 'engine', text: 'Ongoing: Each turn, you may play one card of each type from your discard pile. Then put them on the bottom of your deck.', why: 'The engine one: the big-turn commander, and the cards are kept.' },
]
