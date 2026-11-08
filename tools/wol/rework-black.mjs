// The Black rework, second take (the user, 2026-11-08: the first only tuned numbers and "still feels the same"; they
// chose "your pile is your hand"). A proposal shown in the artifact's Rework tab, not in the game.
// Black gets one rule, printed on its cards as a keyword: Undying. It replaces Rise.
export const REWORK_TITLE = 'Your pile is your hand'
export const REWORK_LEDE = 'Black stops being a combo of mill, then pay a discard to Rise, then hope for a payoff. It gets one rule instead: Undying. Once each turn you may play one Undying card from your discard pile as if it were in your hand. Every Black card you’ve played is an option again next turn, so there’s a real choice each turn (hand or pile) and nothing to set up.'
export const REWORK_PRINCIPLES = [
  ['Undying', 'Black’s keyword, printed on the card: “Once each turn, you may play one card with Undying from your discard pile, as if it were in your hand.” One a turn in all, not one per card.'],
  ['It plays exactly as from your hand', 'Its Power, its draws, everything. It goes on the table with your other played cards.'],
  ['It comes back again and again', 'At the end of your turn it goes into your discard pile with everything else you played, so next turn you can play it again. Nothing is destroyed and nothing costs a discard. Your best Black card is never gone.'],
  ['The pile fills itself', 'Every card you play lands in your pile at the end of the turn anyway. Milling (Grundy, Undying Will, Ryut) only gets cards there sooner, for more choice.'],
  ['A few cards break the limit', 'Kid Eternity and Scythe of Nekron let you play a second one; Necromancy and Black Hand let you play them all. That’s where the big turns are.'],
  ['When your deck runs out', 'Your pile is shuffled into your deck as usual, Undying cards too. Shuffles are now a cost for Black, which is a nice tension.'],
  ['Why it’s simpler', 'One word to learn. No combo pieces: any Black card makes the deck better. Rise (and its discard) is gone from Black; Red and White keep the Crypt.'],
]

// role: floor (fine alone), both (enables and pays off), payoff (rewards the plan, still fine alone), engine (stays)
const U = '\nUndying.'
export const REWORK_BLACK = [
  { id: 'wlBlackRing', cost: 2, text: '+2 Power' + U, role: 'floor', why: 'The simplest Undying card: +2 Power, every turn if you like.' },
  { id: 'wlGentlemanGhost', cost: 2, text: '+1 Power\nDraw a card.' + U, role: 'floor', why: 'A cantrip you can replay from the pile.' },
  { id: 'wlUndyingWill', cost: 2, text: '+1 Power\nPut the top two cards of your deck into your discard pile.' + U, role: 'both', why: 'The cheap filler: more in the pile, more to choose from.' },
  { id: 'wlDarkSummons', cost: 3, text: '+2 Power\nYou may put a card from your discard pile into your hand.', role: 'floor', why: 'Gets back a non-Black card too.' },
  { id: 'wlDeadman', cost: 3, text: '+1 Power\nSurveil 2.' + U, role: 'both', why: 'Choose what goes in the pile, then play from it.' },
  { id: 'wlTalia', cost: 3, text: '+2 Power\nIf you’ve played a card from your discard pile this turn, +2 more Power.', role: 'payoff', why: 'The plain payoff: you will have, most Black turns.' },
  { id: 'wlResurrectionMan', cost: 3, text: 'Draw two cards, then discard a card.' + U, role: 'both', why: 'Discard a Black card and play it from the pile right away.' },
  { id: 'wlGraveChill', cost: 3, text: '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, surveil 2.' + U, role: 'floor', why: 'Discarding it to block isn’t a loss: it’s back next turn.' },
  { id: 'wlScar', cost: 4, text: '+3 Power' + U, role: 'floor', why: 'Plain and strong: the card you’ll replay most.' },
  { id: 'wlGrundy', cost: 4, text: '+2 Power\nPut the top two cards of your deck into your discard pile.' + U, role: 'both', why: 'Fills the pile and comes back to do it again.' },
  { id: 'wlDeathsEmbrace', cost: 4, text: '+3 Power\nAttack: Destroy an Ongoing card or a Location a foe has in play.', role: 'floor', why: 'No Undying: an Attack every turn would be too much.' },
  { id: 'wlKidEternity', cost: 4, text: '+2 Power\nThis turn, you may play a second card with Undying from your discard pile.', role: 'payoff', why: 'Breaks the once-a-turn limit for one turn.' },
  { id: 'wlWilliamHand', cost: 4, text: '+2 Power, and +1 Power for each card with Undying in your discard pile (up to +3).', role: 'payoff', why: 'Counts the dead: no setup, just a full pile.' },
  { id: 'wlBlackCorps', cost: 4, text: '+2 Power\nAttack: Each foe discards a random card.', role: 'floor', why: 'A plain Attack, no Undying.' },
  { id: 'wlMartianManhunter', cost: 5, text: '+3 Power and draw a card.' + U, role: 'floor', why: 'A big card you can have every turn.' },
  { id: 'wlBlackSwarm', cost: 5, text: '+2 Power\nAttack: Each foe discards the top card of their deck. You may play one of the cards discarded this way.', role: 'payoff', why: 'Unchanged: the dead of others, too.' },
  { id: 'wlSuperboy', cost: 5, text: '+3 Power\nSurveil 2.' + U, role: 'both', why: 'Power and pile control, every turn.' },
  { id: 'wlPhantomStranger', cost: 5, text: 'Draw two cards.' + U, role: 'floor', why: 'Card draw you can replay.' },
  { id: 'wlLazarusPit', cost: 5, text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: Each time you play a card from your discard pile, +1 Power.', role: 'engine', why: 'The payoff Location: every replay pays.' },
  { id: 'wlRyut', cost: 5, text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: At the start of your turn, put the top two cards of your deck into your discard pile.', role: 'engine', why: 'The filler Location: more choice every turn.' },
  { id: 'wlNecromancy', cost: 5, text: '+1 Power\nThis turn, you may play every card with Undying from your discard pile (no limit).', role: 'payoff', why: 'The big turn: the whole graveyard rises.' },
  { id: 'wlScythe', cost: 5, text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: Each turn, you may play a second card with Undying from your discard pile.', role: 'engine', why: 'Kid Eternity, every turn.' },
  { id: 'wlBlackBattery', cost: 6, text: '+2 Power\nWhen you play this card, leave it in front of you for the rest of the game.\nOngoing: Every card in your discard pile costing 3 or less has Undying.', role: 'engine', why: 'Your other colours’ cheap cards join the dead.' },
  { id: 'wlBlackestNight', cost: 6, text: '+4 Power' + U, role: 'floor', why: 'The top end: +4 Power every turn if you keep replaying it.' },
  { id: 'wlBookOfTheBlack', cost: 6, text: '+3 Power\nPut the top three cards of your deck into your discard pile. You may play one card from your discard pile.', role: 'both', why: 'No VP: fill the pile and play from it at once (on top of Undying’s one).' },
]

export const REWORK_BLACK_COMMANDERS = [
  { id: 'wlhHawkman', cost: 4, kind: 'simple', text: 'Ongoing: The first time you play a card from your discard pile each turn, +2 Power.', why: 'The simple one: just play Black and get paid.' },
  { id: 'wlhBlackHand', cost: 7, kind: 'engine', text: 'Ongoing: You may play any number of cards with Undying from your discard pile each turn.', why: 'The engine one: no limit, every turn. The big-turn commander.' },
]
