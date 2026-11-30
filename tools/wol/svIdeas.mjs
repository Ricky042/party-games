// The Super-Villain pass, talked through 2026-11-30 (not built). Shown on the artifact's Ideas tab (build.mjs).
// Three tiers after Nekron, Relic at 16, Nekron's Crypt market moved to a new villain with a price, each "while on
// top" rule tuned, new villains and commanders. kind and fields as in ideas.mjs.
export const SV_IDEAS_TITLE = 'Super-Villain pass (ideas)'
export const SV_IDEAS_LEDE = 'From our talk on 2026-11-30. None of it is in the game. Nekron opens, then three tiers that get harder, so the last Super-Villains stop falling fast. Each card shows what it would print; the note under it says what changes and why. Mark each Buff (build it), Leave (no), Nerf (too strong) or Adjust, or write a note.'

export const SV_IDEAS = [
  {
    id: 'sv-tiers', title: 'The stack: Nekron, then three tiers',
    blurb: 'Today Nekron (8) sits on top and seven of the other nine are shuffled under him, so the last two can easily be a 9 and a 10 arriving when every deck is at its strongest. Tiered, the stack climbs like the acts of a run.',
    groups: [{
      title: 'Rules', blurb: '',
      items: [
        { kind: 'keyword', name: 'Tiered stack', colour: 'orange', text: 'Setup: Nekron on top. Under him, three from Tier 1 (cost 9–11), then three from Tier 2 (12–14), then one Closer (15–18) at the bottom. Each tier is shuffled on its own. Eight a game, as now.', why: 'Same number of Super-Villains, but each is harder than the last. The Closer is the finale everyone plays toward.' },
        { kind: 'keyword', name: 'Relic is wild', colour: 'orange', text: 'Relic (printed 16) is shuffled into Tier 2. His discount (2 less per colour played this turn) is what brings him into range.', why: 'Your call: he breaks the tier rule on purpose. 3 colours gets him at 10, 4 at 8; a focused deck pays 14 or more.' },
        { kind: 'keyword', name: 'Next up', colour: 'orange', text: 'The Super-Villain under the top one shows its tier and its First Appearance (not its name).', why: 'The Slay the Spire “intent”: you can brace for the hit before it lands. Optional, and cheap to show on the rack.' },
      ],
    }],
  },
  {
    id: 'sv-balance', title: 'Every Super-Villain, tuned',
    blurb: 'My read of each “while on top” rule, from how it plays, not from a sim. Costs move to fit the tiers.',
    groups: [
      {
        title: 'Opener', blurb: 'Nekron stays first, but his Crypt market goes to Deathstorm (below) with a price: early the Crypts are empty, so the rule did nothing; later it was too strong for free.',
        items: [
          { kind: 'villain', name: 'Nekron (opener)', cost: 8, colour: 'black', text: '+2 Power\nResurrect 5.\nWhile on top: once a turn, you may destroy a starter card from your discard pile.', fa: '', why: 'A basic rule every starter deck wants: thin a Punch or a Vulnerability for free. It fills the Crypts for the Resurrect, Tithe and Devour cards that come later. Discard pile only, so it never costs you a card this turn.' },
        ],
      },
      {
        title: 'Tier 1 (9–11)', blurb: '',
        items: [
          { kind: 'villain', name: 'Agent Orange (T1)', cost: 9, colour: 'orange', text: 'Gain any of the top cards of your foes’ discard piles.\nWhile on top: cards swept from the Line-Up are hoarded; he costs 1 more for every 2 hoarded. Beat him and take 2 of them; the rest go to the bottom of the main deck.', fa: 'Each player gains a Weakness.', why: 'Leave. A good start to the tier: the longer he sits, the better the prize.' },
          { kind: 'villain', name: 'The Butcher (T1)', cost: 10, colour: 'red', text: '+3 Power\nYou may destroy a card in your hand. If you do, draw two cards.\nWhile on top: once a turn, destroy a card in your hand for +2 Power; he costs 1 more each time anyone does.', fa: 'Each player discards two random cards.', why: '+3 → +2. Thinning a starter AND gaining Power is a double reward; at +3 everyone takes it every turn. His cost still climbs.' },
          { kind: 'villain', name: 'Atrocitus Unbound (T1)', cost: 10, colour: 'red', text: '+3 Power\nDevour 4 — Draw two cards.\nWhile on top: playing a Weakness gives +2 Power and passes it to the player on your left.', fa: 'Each player gains a Weakness.', why: 'First Appearance changed: destroying a random card from an early hand can take your only good buy. Handing out Weaknesses instead feeds his own rule, so he arrives with something to pass around.' },
          { kind: 'villain', name: 'Parallax (T1)', cost: 11, colour: 'yellow', text: '+4 Power\nMadness — +4 Power.\nWhile on top: the player who made the most Power last turn, alone, is possessed: the Power of the first card they play goes to the player on their right, paid at the start of that player’s next turn.', fa: 'Each player discards a random card, then puts the top two cards of their deck into their discard pile.', why: 'Leave. A clean brake on the leader, at the top of Tier 1.' },
        ],
      },
      {
        title: 'Tier 2 (12–14)', blurb: '',
        items: [
          { kind: 'villain', name: 'Krona (T2)', cost: 12, colour: 'white', text: '+3 Power\nResurrect 7.\nWhile on top: every card anyone plays ticks a shared clock. The 24th card resolves, then its player can play no more cards that turn, and the clock starts again. A turn with no card played resets it.', fa: 'Each player destroys the card with the highest cost in their hand.', why: '11 → 12. The clock (24, decision 489) stays. Mid-game decks are big enough for it to bite.' },
          { kind: 'villain', name: 'Superboy-Prime (T2)', cost: 13, colour: 'yellow', text: '+4 Power\nAttack: Each foe discards a random Ongoing card or Location they have in play.\nWhile on top: if you make more than 12 Power in a turn, destroy the most expensive card you bought or gained that turn (never a Victory Point or Super-Villain).', fa: 'Each player discards a random Ongoing card or Location they have in play; a player with none discards a random card.', why: '11 → 13, and his line 10 → 12 so it tracks Tier 2 decks. To beat him you must cross it: buy him and nothing big, a nice puzzle.' },
          { kind: 'villain', name: 'Relic (wild, T2)', cost: 16, colour: 'orange', text: '+3 Power\nYou may discard an Ongoing card or a Location in play.\nWhile on top: he costs 2 less for each colour you played this turn. The colours a player plays go dark for the next player: those cards give Power and plain text, but no colour keywords.', fa: 'Each player with a commander in play gains a Weakness.', why: '10 → 16, your call. Watch one thing: at 16 he sits on top longer, so “colours go dark” lasts longer. If it drags, only the colour you played most goes dark.' },
        ],
      },
      {
        title: 'Closers (15–18)', blurb: 'One per game, at the bottom.',
        items: [
          { kind: 'villain', name: 'The Anti-Monitor (closer)', cost: 16, colour: 'violet', text: '+4 Power\nYou may discard an Ongoing card or a Location in play.\nWhile on top: he has 10 health per player and costs that less the Power dealt to him (spend Power to strike him; it stays). No player can deal him more than 15 in a turn. When he falls, the other players tied for the most damage get 4 VP.', fa: 'Each player gains a Weakness for each Ongoing card and Location they have in play.', why: 'Health scales with the table (30 at 3, 50 at 5), and a cap per turn means no single huge turn ends the game: the whole table grinds him down, like the Heart in Slay the Spire.' },
          { kind: 'villain', name: 'Volthoom, the First Lantern (closer)', cost: 15, colour: 'green', text: '+4 Power, and +1 Power for each card type in your discard pile (up to +4).\nWhile on top: each player uses the commander of the player on their left instead of their own.', fa: 'For the rest of the game, calling a commander costs each player 1 more.', why: '12 → 15 as a closer: everyone fighting with a rival’s commander is a great finale. First Appearance +2 → +1, since it is permanent.' },
        ],
      },
    ],
  },
  {
    id: 'sv-new', title: 'New Super-Villains',
    blurb: 'Rules borrowed from Slay the Spire bosses: one that splits, one that punishes what you build, and Nekron’s Crypt market with a price on it.',
    groups: [{
      title: 'Super-Villains', blurb: '',
      items: [
        { kind: 'villain', name: 'The Manhunters', cost: 9, colour: 'orange', text: '+3 Power\nWhile on top: each turn, the first card a player destroys goes to the bottom of the main deck instead of their Crypt.\nBeaten: a Manhunter Drone (cost 6, 2 VP, +2 Power) goes on top of the Super-Villain stack.', fa: 'Each player discards a random card.', why: 'Tier 1. The Slime Boss: beat him and he splits, so the stack has one extra, smaller fight. The Drone has no rule of its own.' },
        { kind: 'villain', name: 'Lyssa Drak', cost: 12, colour: 'yellow', text: '+3 Power\nDraw a card for each Ongoing card and Location you have in play (up to 2).\nWhile on top: she costs 1 more for each Ongoing card and Location in play, at the whole table.', fa: 'Each player puts a card from their hand on top of their deck.', why: 'Tier 2. The Awakened One: she grows on what you build. Players tear their engines down, or race her before the table builds more.' },
        { kind: 'villain', name: 'Deathstorm', cost: 13, colour: 'black', text: '+3 Power\nResurrect 5.\nWhile on top: once a turn, you may buy a card costing 5 or less out of any Crypt for its cost +2, into your discard pile. A foe whose Crypt it came from gets 1 VP.', fa: 'Each player destroys the top card of their discard pile.', why: 'Tier 2. Nekron’s Crypt market, at a point when the Crypts are full but decks are still growing, with a price: once a turn, 5 or less, +2. His First Appearance fills the Crypts as he arrives.' },
      ],
    }],
  },
  {
    id: 'sv-heroes', title: 'New commanders that play against the villains',
    blurb: 'Commanders whose rule is about the Super-Villains, so the new stack has heroes built for it.',
    groups: [{
      title: 'Commanders', blurb: '',
      items: [
        { kind: 'hero', name: 'Hal Jordan', cost: 5, colour: 'yellow', text: 'Ongoing: The top Super-Villain costs you 1 less for each Super-Villain you have beaten fewer than the leader (up to 2).', why: 'The mirror of the leader surcharge: a hunter who catches up, never one who runs away.' },
        { kind: 'hero', name: 'Saint Walker', cost: 4, colour: 'blue', text: 'Ongoing: When a First Appearance hits you, draw a card first.', why: 'Hope: you see the hit coming (Next up) and brace for it.' },
        { kind: 'hero', name: 'Firestorm', cost: 4, colour: 'white', text: 'Ongoing: When you beat a Super-Villain, Resurrect 4.', why: 'A reward for the hit itself, not the points. Pairs with Trophy or Weapon.' },
      ],
    }],
  },
]
