// The Super-Villain pass, talked through 2026-11-30 (not built). Shown on the artifact's Ideas tab (build.mjs).
// Round 3: every Super-Villain +4 cost and +1 VP, Relic 22, the Anti-Monitor 11 health per player, Parallax shares
// 20% of your Power, Atrocitus two Weaknesses, Agent Orange steals from hands and shrinks the Line-Up to 4, Nekron's
// six basic cards, the Manhunters cut, and the keyword notes (Undying, Resurrect, draw, targeted attacks).
// kind and fields as in ideas.mjs.
export const SV_IDEAS_TITLE = 'Super-Villain pass (ideas)'
export const SV_IDEAS_LEDE = 'From our talk on 2026-11-30, round 3. None of it is in the game. Nekron opens, then three tiers that get harder, so the last Super-Villains stop falling fast. Every Super-Villain is 4 dearer and worth 1 VP more than before. Each card shows what it would print; the note under it says what changes and why. Mark each Buff (build it), Leave (no), Nerf (too strong) or Adjust, or write a note.'

export const SV_IDEAS = [
  {
    id: 'sv-tiers', title: 'The stack: Nekron, then three tiers',
    blurb: 'Today Nekron (8) sits on top and seven of the other nine are shuffled under him, so the last two can easily be a 9 and a 10 arriving when every deck is at its strongest. Tiered, the stack climbs like the acts of a run.',
    groups: [{
      title: 'Rules', blurb: '',
      items: [
        { kind: 'keyword', name: 'Tiered stack', colour: 'orange', text: 'Setup: Nekron (12) on top. Under him, three from Tier 1 (cost 13–15), then three from Tier 2 (16–18), then one Closer (19 and up) at the bottom. Each tier is shuffled on its own. Eight a game, as now.', why: 'Same number of Super-Villains, but each is harder than the last. The Closer is the finale everyone plays toward.' },
        { kind: 'keyword', name: '+4 cost, +1 VP', colour: 'orange', text: 'Every Super-Villain costs 4 more than in round 2 and its Trophy is worth 1 VP more.', why: 'Your call: they were falling too fast. The extra point keeps them worth the bigger price over a pile of cards.' },
        { kind: 'keyword', name: 'Relic is wild', colour: 'orange', text: 'Relic (printed 22) is shuffled into Tier 2. His discount (2 less per colour played this turn) is what brings him into range.', why: 'Your call: 22. All six colours gets him at 10, five at 12, four at 14; a focused deck pays 18 or more, so you have to build for him.' },
        { kind: 'keyword', name: 'Next up', colour: 'orange', text: 'The Super-Villain under the top one shows its tier and its First Appearance (not its name).', why: 'The Slay the Spire “intent”: you can brace for the hit before it lands. Optional, and cheap to show on the rack.' },
      ],
    }],
  },
  {
    id: 'sv-balance', title: 'Every Super-Villain, tuned',
    blurb: 'My read of each “while on top” rule, from how it plays, not from a sim. Costs are round 2 +4.',
    groups: [
      {
        title: 'Opener', blurb: 'Nekron stays first. His Crypt market went to Deathstorm; now he sells basic cards, one per colour.',
        items: [
          { kind: 'villain', name: 'Nekron (opener)', cost: 12, colour: 'black', text: '+2 Power\nResurrect 5.\nWhile on top: once a turn, you may pay 3 Power to gain one of the six basic cards below into your discard pile.', fa: '', why: 'Your idea: a small, simple card per colour that teaches its keyword. 3 Power is also the price of 1 VP, so it is “a point now, or a better deck”. When he falls, the offer is gone.' },
        ],
      },
      {
        title: 'Nekron’s basic cards (4 of each)', blurb: 'Cost 3, only while Nekron is on top.',
        items: [
          { kind: 'hero', name: 'Fearling', cost: 3, colour: 'yellow', text: '+1 Power\nYou may discard a card.\nMadness — +2 Power.', why: 'Feeds itself: the discard sets off the Madness.' },
          { kind: 'hero', name: 'Restless Dead', cost: 3, colour: 'black', text: '+1 Power\nUndying.', why: 'The plainest Undying card.' },
          { kind: 'hero', name: 'Rage Spark', cost: 3, colour: 'red', text: '+1 Power\nDevour 0 — +1 Power.', why: 'Eats a starter for a point of Power.' },
          { kind: 'hero', name: 'Glimmer of Life', cost: 3, colour: 'white', text: '+1 Power\nResurrect 2.', why: 'Brings back a cheap card.' },
          { kind: 'hero', name: 'Spark of Hope', cost: 3, colour: 'blue', text: 'Surveil 1.\nMill 2 — +2 Power.', why: 'Sets up the next draw.' },
          { kind: 'hero', name: 'Spark of Love', cost: 3, colour: 'violet', text: '+1 Power\n(Violet keyword, once Violet is reworked.)', why: 'Waits for the Violet rework.' },
        ],
      },
      {
        title: 'Tier 1 (13–15)', blurb: '',
        items: [
          { kind: 'villain', name: 'Agent Orange (T1)', cost: 13, colour: 'orange', text: 'Gain any of the top cards of your foes’ discard piles.\nWhile on top: the Line-Up has 4 cards instead of 5.\nBeaten: take any 2 of the cards under him; the rest go back to their owners’ discard piles.', fa: 'He steals a random card from each player’s hand and puts it under him, face up.', why: 'Your call: he steals from you as he arrives, and squeezes the Line-Up while he is out. Beat him to get your stuff back (or someone else’s).' },
          { kind: 'villain', name: 'The Butcher (T1)', cost: 14, colour: 'red', text: '+3 Power\nYou may destroy a card in your hand. If you do, draw two cards.\nWhile on top: once a turn, destroy a card in your hand for +2 Power; he costs 1 more each time anyone does.', fa: 'Each player discards a random card.', why: 'First Appearance two discards → one: two was brutal.' },
          { kind: 'villain', name: 'Atrocitus Unbound (T1)', cost: 14, colour: 'red', text: '+3 Power\nDevour 4 — Draw two cards.\nWhile on top: playing a Weakness gives +2 Power and passes it to the player on your left.', fa: 'Each player gains two Weaknesses.', why: 'Your call: two Weaknesses, so his rule has plenty to pass around.' },
          { kind: 'villain', name: 'Parallax (T1)', cost: 15, colour: 'yellow', text: '+4 Power\nMadness — +4 Power.\nWhile on top: at the end of your turn, 20% of the Power you made (rounded down) goes to the player who made the least Power last round, paid at the start of their next turn.', fa: 'Each player discards a random card, then puts the top two cards of their deck into their discard pile.', why: 'Your call: no more possession of the first card, which was easy to dodge. Every turn pays a fifth to whoever is furthest behind, so big turns feed the back of the table.' },
        ],
      },
      {
        title: 'Tier 2 (16–18)', blurb: '',
        items: [
          { kind: 'villain', name: 'Krona (T2)', cost: 16, colour: 'white', text: '+3 Power\nResurrect 7.\nWhile on top: every card anyone plays ticks a shared clock. The 24th card resolves, then its player can play no more cards that turn, and the clock starts again.', fa: 'Each player destroys the card with the highest cost in their hand.', why: 'The “no card played resets it” clause is gone: nobody ever skipped a turn.' },
          { kind: 'villain', name: 'Lyssa Drak (T2)', cost: 16, colour: 'yellow', text: '+3 Power\nDraw a card for each Ongoing card and Location you have in play (up to 2).\nWhile on top: she costs 1 more for each Ongoing card and Location in play, at the whole table.', fa: 'Each player returns an Ongoing card or Location they have in play to their hand; a player with none discards a card.', why: 'Her old First Appearance (a card from hand on top of your deck) did nothing to good hands. This one always hits, and hits builders hardest.' },
          { kind: 'villain', name: 'Superboy-Prime (T2)', cost: 17, colour: 'yellow', text: '+4 Power\nAttack: Each foe discards a random Ongoing card or Location they have in play.\nWhile on top: at the end of each turn, the most expensive card in the Line-Up is destroyed.', fa: 'Each player discards a random Ongoing card or Location they have in play; a player with none discards a random card.', why: 'The old “more than 12 Power” line was never played around. Now he eats the best card each turn: buy it now or lose it.' },
          { kind: 'villain', name: 'Deathstorm (T2)', cost: 17, colour: 'black', text: '+3 Power\nResurrect 5.\nWhile on top: once a turn, you may buy any card out of any Crypt for its cost +2, into your discard pile. A foe whose Crypt it came from gets 1 VP.', fa: 'Each player destroys the top card of their discard pile.', why: 'Your call: any cost, +2. Nekron’s old Crypt market, when the Crypts are full.' },
          { kind: 'villain', name: 'Volthoom, the First Lantern (T2)', cost: 17, colour: 'green', text: '+4 Power, and +1 Power for each card type in your discard pile (up to +4).\nWhile on top: each player uses the commander of the player on their left instead of their own.', fa: 'Every player’s commander is knocked out: it goes back beside its owner, and calling it again costs 1 more.', why: 'Moved from Closer to Tier 2 so he lands while commanders still matter; the old tax was too mild. The Closers now need a second Super-Villain.' },
          { kind: 'villain', name: 'Relic (wild, T2)', cost: 22, colour: 'orange', text: '+3 Power\nYou may discard an Ongoing card or a Location in play.\nWhile on top: he costs 2 less for each colour you played this turn. The colours a player plays go dark for the next player: those cards give Power and plain text, but no colour keywords.', fa: 'Each player with a commander in play gains a Weakness.', why: 'Your call: 22, so the discount is the only way in. Watch one thing: he sits on top longer, so “colours go dark” lasts longer. If it drags, only the colour you played most goes dark.' },
        ],
      },
      {
        title: 'Closer (19 and up)', blurb: 'One per game, at the bottom. Needs a second one now that Volthoom moved up.',
        items: [
          { kind: 'villain', name: 'The Anti-Monitor (closer)', cost: 20, colour: 'violet', text: '+4 Power\nYou may discard an Ongoing card or a Location in play.\nWhile on top: he has 11 health per player and costs that less the Power dealt to him (spend Power to strike him; it stays). No player can deal him more than 15 in a turn. When he falls, the other players tied for the most damage get 4 VP.', fa: 'Each player gains a Weakness for each Ongoing card and Location they have in play.', why: 'Your call: 11 health per player (33 at 3, 55 at 5). The cap per turn means no single huge turn ends the game: the whole table grinds him down, like the Heart in Slay the Spire.' },
        ],
      },
    ],
  },
  {
    id: 'sv-keywords', title: 'Keyword and card notes',
    blurb: 'Your notes on the set’s rules, with how each could print.',
    groups: [{
      title: 'Rules', blurb: '',
      items: [
        { kind: 'keyword', name: 'Undying costs a card', colour: 'black', text: 'To play an Undying card from your discard pile, also discard a card from your hand.', why: 'No longer a free extra card. The discard feeds Madness and Mill, and Black Hand (any number of Undying) limits itself.' },
        { kind: 'keyword', name: 'Resurrect: Borrow or Keep', colour: 'white', text: 'Resurrecting from your own Crypt, choose: Borrow (to your hand now, back to the Crypt at the end of the turn) or Keep (to your discard pile for good, not playable this turn).', why: 'Tempo now or value later.' },
        { kind: 'keyword', name: 'Draw behind keywords', colour: 'blue', text: 'Plain “draw a card” stays only behind a keyword (Madness — draw a card; Mill 3 — draw a card). Most general cards trade their draw for +1 Power; a few named engine cards keep it.', why: 'Chained draw is the strongest thing in the set. Count the cards that draw before touching them.' },
        { kind: 'keyword', name: 'Targeted attacks', colour: 'red', text: 'A handful of attacks pick one foe and hit harder (they gain two Weaknesses, or discard their best card); “each foe” attacks stay weaker.', why: 'Politics at 4–5 players, the same as now in 1v1. Only a few cards, so nobody gets ganged up on all game.' },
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
