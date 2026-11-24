// The Ideas tab of the War of Light artifact: proposals, NOT in the game. Each item is worded as it would print.
// kind: 'keyword' (a rule, shown as a gloss), 'card', 'hero' (a commander), 'villain' (a Super-Villain).
// Written 2026-11-24 from the user's list; the user marks each Buff / Leave / Nerf / Adjust, or writes a note.

export const IDEAS_TITLE = 'Ideas'
export const IDEAS_LEDE = 'Proposals only, none of it is in the game. Cards are worded the way they would print. Mark each Buff (yes, build it), Leave (no), Nerf (too strong as written) or Adjust (right idea, change it), or write what you’d change.'

export const IDEAS = [
  {
    id: 'violet', title: 'Replacing Violet',
    blurb: 'Why Delirium is weak: it is a threshold, not a plan (four card types in your pile and Crypt is nearly always true late and never true early, so it is luck); Violet’s job, “discard and mill in bulk”, is already done by Blue and Black; and its payoffs are the same +2 Power or draw a card every colour has. A Violet that is about the Star Sapphires, love, and the Zamarons should have a job nobody else has. Four directions, each with its keyword and cards. They can be mixed (two keywords on the colour is fine: pick the pair you like).',
    groups: [
      {
        title: 'A · Bond (sequencing)', blurb: 'Rewards playing different kinds of card in one turn, so it asks for a planned hand, not a pile. Strong with a balanced deck, awkward with a mono-type deck.',
        items: [
          { kind: 'keyword', name: 'Bond', colour: 'violet', text: 'Bond — If you’ve played a card of a different type than this one this turn, this also happens.', why: 'Order matters: play the Hero first, then the Super Power. Types are Hero, Villain, Super Power, Equipment, Location. Starters and Weaknesses don’t count.' },
          { kind: 'card', name: 'Heartstrings', type: 'superPower', cost: 2, colour: 'violet', text: '+1 Power\nBond — Draw a card.', why: 'The cheap enabler, the same job Yellow Impulse does for Madness.' },
          { kind: 'card', name: 'Soulmate', type: 'hero', cost: 3, colour: 'violet', text: '+2 Power\nBond — +2 more Power.', why: 'A plain payoff: 4 Power for 3 when sequenced, which is on rate with Fear Gas.' },
          { kind: 'card', name: 'Entwined Fates', type: 'superPower', cost: 4, colour: 'violet', text: '+2 Power\nBond — Put a card from your discard pile on top of your deck.', why: 'Bond that gives card quality, not Power.' },
          { kind: 'card', name: 'The Lovers’ Pact', type: 'location', cost: 5, colour: 'violet', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: The first time each turn you play two cards of different types, draw a card.', why: 'The engine Location, like Qward for Yellow.' },
          { kind: 'card', name: 'Violet Central Battery', type: 'equipment', cost: 6, colour: 'violet', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: The first time each turn you play cards of three different types, +3 Power.', why: 'The battery as an idea (sequencing), not “while you have Delirium”.' },
        ],
      },
      {
        title: 'B · Gift (a social colour)  — my pick, with Bond', blurb: 'Love gives. Put a card of yours in a foe’s pile in return for something bigger. You choose what to give and who gets it, so it is a bluff and a table-politics colour, and the only colour that makes other players’ decks better on purpose. Starters cost 0, so “Gift 0” is free; the bigger the card you give, the bigger the reward.',
        items: [
          { kind: 'keyword', name: 'Gift N', colour: 'violet', text: 'Gift N — You may put a card from your hand into a foe’s discard pile (your choice of foe). If it cost N or more, this also happens.', why: 'Weaknesses cost 0, so you can never gift one for a Gift 1 payoff. A foe gets a starter or a real card from you.' },
          { kind: 'card', name: 'Token of Affection', type: 'superPower', cost: 2, colour: 'violet', text: '+1 Power\nGift 0 — Draw a card.', why: 'Gift a Punch you don’t need, draw a fresh card: a cycle that costs the table a Punch.' },
          { kind: 'card', name: 'Open Heart', type: 'hero', cost: 3, colour: 'violet', text: '+1 Power\nGift 2 — +3 Power.', why: 'Give a real card for +3: a trade the foe benefits from only if they can use it.' },
          { kind: 'card', name: 'Fatal Devotion', type: 'superPower', cost: 4, colour: 'violet', text: '+2 Power\nGift 3 — Draw two cards.', why: 'Keeps the name of a card already in the set; now it matters.' },
          { kind: 'card', name: 'Beloved', type: 'villain', cost: 5, colour: 'violet', text: '+2 Power\nGift 4 — Gain a card costing 4 or less from the Line-Up.', why: 'The big trade: a 4-or-more card goes to a foe, you get a Line-Up card for free.' },
          { kind: 'card', name: 'Wedding Gift', type: 'equipment', cost: 3, colour: 'violet', text: 'Gift 1 — Draw a card, and the foe gains a Weakness.', why: 'The villain version: a Gift that costs the foe more than it gives, so Gift can be an Attack in disguise.' },
        ],
      },
      {
        title: 'C · Captivate (control)', blurb: 'The Zamarons enthrall. Lock a Line-Up card so only you can buy it until your next turn: it denies a foe’s deck, or saves the card you need. No Attack, no Weakness, no pile.',
        items: [
          { kind: 'keyword', name: 'Captivate N', colour: 'violet', text: 'Captivate N — Choose a card in the Line-Up costing N or less. Until the start of your next turn, only you can buy it.', why: 'A foe can still buy the cards around it; the Line-Up moving on still removes it if it is one of the two oldest, so you can’t lock a card forever.' },
          { kind: 'card', name: 'Allure', type: 'superPower', cost: 2, colour: 'violet', text: '+1 Power\nCaptivate 4.', why: 'The cheap lock.' },
          { kind: 'card', name: 'Heart’s Pull', type: 'villain', cost: 3, colour: 'violet', text: '+2 Power\nCaptivate 5. If you buy that card this turn, put it on top of your deck.', why: 'Lock it and buy it the same turn: a topdeck, like Hawkgirl’s role.' },
          { kind: 'card', name: 'Obsession', type: 'location', cost: 5, colour: 'violet', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: At the start of your turn, Captivate 5.', why: 'The engine: a lock every round.' },
          { kind: 'card', name: 'Queen Aga’po', type: 'villain', cost: 5, colour: 'violet', text: '+2 Power\nCaptivate 6. Each foe’s first buy this turn costs 1 more.', why: 'A tax-and-lock card in place of the current “+1 for each Villain in your pile”.' },
        ],
      },
      {
        title: 'D · Mirror (copy)', blurb: 'The Star Sapphires turn emotion back. Do the effect of a card in a foe’s discard pile. The colour is only as good as the table, so it adapts to every game, and it counters the colour you’re up against.',
        items: [
          { kind: 'keyword', name: 'Mirror N', colour: 'violet', text: 'Mirror N — Choose a card costing N or less in a foe’s discard pile. Do its effect as if you played it. It stays in their pile. (Not Attacks, Ongoing cards or Locations.)', why: 'Starters count: a Punch is +1 Power. Excluding Attacks avoids hitting players with their own cards.' },
          { kind: 'card', name: 'Reflection', type: 'superPower', cost: 3, colour: 'violet', text: 'Mirror 3.', why: 'A pure copy at the card’s cost.' },
          { kind: 'card', name: 'Looking Glass', type: 'equipment', cost: 4, colour: 'violet', text: '+1 Power\nMirror 4.', why: 'Plain power attached, so it is never dead.' },
          { kind: 'card', name: 'Doppelgänger', type: 'hero', cost: 5, colour: 'violet', text: '+2 Power\nMirror 5. If the card was an Attack, +2 Power instead of the Attack.', why: 'Copying an Attack gives Power, not damage.' },
        ],
      },
    ],
  },
  {
    id: 'keywords', title: 'New keywords that suggest a playstyle',
    blurb: 'Each of these could go on one or two colours (suggested colour in each), so that a deck has an idea to pursue, as Madness and Devour do.',
    groups: [
      {
        title: 'Keywords', blurb: '',
        items: [
          { kind: 'keyword', name: 'Echo N', colour: 'yellow', text: 'Echo N — The next card you play this turn also gives up to N of the Power it gives.', why: 'The “play one big card well” deck: Echo then your best card. Yellow (fear echoes), or Violet if Mirror isn’t chosen.' },
          { kind: 'card', name: 'Resonance', type: 'superPower', cost: 3, colour: 'yellow', text: 'Echo 4.', why: 'A pure setup: worth it only with a big card to follow.' },
          { kind: 'card', name: 'Echo Chamber', type: 'location', cost: 5, colour: 'yellow', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: The first card you play each turn gives its Power twice (up to +6).', why: 'The engine version.' },

          { kind: 'keyword', name: 'Chain', colour: 'red', text: 'Chain — If the last card you played this turn had the same colour as this one, this also happens.', why: 'A mono-colour deck: rewards commitment where the others reward a splash. Colours as the Corps shows on the card (not starters).' },
          { kind: 'card', name: 'Rage Spiral', type: 'superPower', cost: 3, colour: 'red', text: '+1 Power\nChain — +3 Power.', why: 'The cheap Red chain.' },
          { kind: 'card', name: 'Fear Spiral', type: 'villain', cost: 4, colour: 'yellow', text: '+2 Power\nChain — Draw a card and +1 Power.', why: 'The same card in Yellow.' },

          { kind: 'keyword', name: 'Hoard', colour: 'orange', text: 'Hoard — Put a card from your hand face down in front of you. At the start of your turn, put every hoarded card into your hand, and gain +1 Power for each.', why: 'The slow-roll deck: skip a turn’s value to bank it. Larfleeze’s keyword (Orange), maybe as a seventh Corps for the Super-Villains only.' },
          { kind: 'card', name: 'Stash', type: 'superPower', cost: 2, colour: 'orange', text: 'Hoard.', why: 'A free cycle: the card comes back next turn with +1 Power.' },
          { kind: 'card', name: 'Treasure Room', type: 'location', cost: 5, colour: 'orange', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: You may Hoard up to three cards each turn.', why: 'The engine.' },

          { kind: 'keyword', name: 'Siphon', colour: 'blue', text: 'Siphon — Defense: when you use this card to avoid an Attack, +Power equal to the cost of the card that attacked you (up to +4).', why: 'The “wait and punish” deck: a Defense is a Power source, not just a shield. Blue (hope absorbs) or White.' },
          { kind: 'card', name: 'Mirror Ward', type: 'superPower', cost: 3, colour: 'blue', text: '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, draw a card. Siphon.', why: 'Every Defense in the set now draws; this one also pays you back.' },
          { kind: 'card', name: 'Reprisal', type: 'hero', cost: 4, colour: 'white', text: '+2 Power\nDefense: You may discard this card to avoid an Attack. If you do, draw a card and the attacker gains a Weakness.', why: 'A Defense that hits back: a deterrent in a four-player game.' },

          { kind: 'keyword', name: 'Mark', colour: 'red', text: 'Mark — Choose a foe. Until the start of your next turn, +1 Power at the start of your next turn for each card that foe buys or gains (up to +4).', why: 'The “hunter” deck: you gain from the foe’s good turn. Weak when a foe passes: that is the cost.' },
          { kind: 'card', name: 'Bounty', type: 'villain', cost: 3, colour: 'red', text: '+2 Power\nMark.', why: 'A plain card with a hook.' },
          { kind: 'card', name: 'Lobo’s Contract', type: 'superPower', cost: 5, colour: 'red', text: '+2 Power\nMark. Draw a card at the start of your next turn if the Marked foe bought a card.', why: 'The expensive Mark.' },

          { kind: 'keyword', name: 'Bargain', colour: 'black', text: 'Bargain — You may gain a Weakness. If you do, this also happens.', why: 'The “dirty deck” deck: a Weakness costs you a card slot but costs 0, which is a Devour fodder and a Tithe zero. Black, with Red’s Devour eating the Weaknesses it buys.' },
          { kind: 'card', name: 'Devil’s Deal', type: 'superPower', cost: 3, colour: 'black', text: 'Bargain — +4 Power.', why: 'Raw: 4 Power for 3 with a Weakness, if you want it.' },
          { kind: 'card', name: 'Blood Price', type: 'villain', cost: 4, colour: 'black', text: '+2 Power\nBargain — Draw two cards.', why: 'A card-draw Bargain.' },
          { kind: 'card', name: 'Pact Broker', type: 'hero', cost: 4, colour: 'red', text: '+2 Power\nBargain — Devour 0 — Draw a card.', why: 'Bargain into Devour: take a Weakness, eat it from your hand at once.' },
        ],
      },
    ],
  },
  {
    id: 'batteries', title: 'Central Batteries, as an idea instead of a keyword',
    blurb: 'Today most Batteries only pay if you already have the colour’s keyword (Madness going off, Delirium). Decks are about ideas (discarding, destroying, bringing back), so these are worded as the idea, with no keyword needed. Each is a rewrite of the current card; cost stays.',
    groups: [{
      title: 'The six, rewritten', blurb: '',
      items: [
        { kind: 'card', name: 'Yellow Central Battery', type: 'equipment', cost: 6, colour: 'yellow', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: The first time each turn you discard two or more cards from your hand, +3 Power.', why: 'Now: +1 per Madness (up to 3). Idea: discarding.' },
        { kind: 'card', name: 'Black Central Battery', type: 'equipment', cost: 6, colour: 'black', text: '+2 Power\nWhen you play this card, leave it in front of you for the rest of the game.\nOngoing: At the start of your turn, put the cheapest card in your discard pile into your hand.', why: 'Now: Undying for cards costing 3 or less. Idea: your pile is your hand.' },
        { kind: 'card', name: 'Red Central Battery', type: 'equipment', cost: 5, colour: 'red', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: Once each turn, you may destroy a card in your hand or discard pile. If you do, +2 Power and draw a card.', why: 'Now: draw on the first destroy. Idea: destroying, which a Weakness or a Punch can feed.' },
        { kind: 'card', name: 'White Central Battery', type: 'equipment', cost: 5, colour: 'white', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: Once each turn, when a card of yours would be destroyed, you may put it into your hand instead.', why: 'Now: White Power Battery (discard to Resurrect 4). Idea: nothing is lost. It turns Devour into free value if you pair it with Red.' },
        { kind: 'card', name: 'Blue Central Battery', type: 'equipment', cost: 5, colour: 'blue', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: At the start of your turn, look at the top three cards of your deck. Put one into your hand and the rest into your discard pile.', why: 'Now: draw two when three cards are milled. Idea: sight and speed.' },
        { kind: 'card', name: 'Violet Central Battery (Bond version)', type: 'equipment', cost: 6, colour: 'violet', text: 'When you play this card, leave it in front of you for the rest of the game.\nOngoing: The first time each turn you play cards of three different types, +3 Power.', why: 'If Violet is replaced by Bond (A above); the Gift version would be “Once each turn, when you Gift a card, draw a card”.' },
      ],
    }],
  },
  {
    id: 'villains', title: 'New Super-Villains and Heroes',
    blurb: 'Super-Villains: cost, VP in the cost line, a First Appearance that hits every player. Heroes are commanders: cost to call and what they do in play. Costs and First Appearances follow the current ten.',
    groups: [
      {
        title: 'Super-Villains', blurb: '',
        items: [
          { kind: 'villain', name: 'Larfleeze', cost: 10, colour: 'orange', text: '+3 Power\nHoard. +1 Power for each card you’ve Hoarded.', fa: 'Each player puts a card from their hand face down in front of them. They get it back at the start of their next turn.', why: 'Greed. The Orange Lantern is a seventh Corps for the Super-Villains only, like Agent Orange and Relic already are.' },
          { kind: 'villain', name: 'Ophidian', cost: 11, colour: 'yellow', text: '+4 Power\nMadness — Draw a card.', fa: 'Each player discards a card, then draws a card.', why: 'Fear’s origin: a Madness boss. The First Appearance is gentle, so it is not a double of Parallax.' },
          { kind: 'villain', name: 'Lobo', cost: 11, colour: 'red', text: '+3 Power\nMark. Devour 4 — +3 more Power.', fa: 'Each player Marks the player to their left.', why: 'A bounty hunter: rewards your Devour deck and the player who buys it.' },
          { kind: 'villain', name: 'Krona (rework)', cost: 11, colour: 'white', text: '+3 Power\nResurrect 7.', fa: 'Each player puts a card from their Crypt on the bottom of their deck. A player with none gains a Weakness.', why: 'His First Appearance now hits the Crypt, a gentler version of “destroy your best card”.' },
          { kind: 'villain', name: 'Mongul II', cost: 12, colour: 'violet', text: '+4 Power\nGift 3 — Gain a card costing 5 or less from the Line-Up.', fa: 'Each player puts a card from their hand into the discard pile of the player to their left.', why: 'The Gift boss, for if Violet goes to Gift. Skip if Violet is Bond.' },
        ],
      },
      {
        title: 'Heroes (commanders)', blurb: 'One simple and one engine a colour, as now. These are the replacements or additions to try.',
        items: [
          { kind: 'hero', name: 'Arisia Rrab', cost: 4, colour: 'violet', text: 'Once each turn: Gift 0 — Draw a card.', why: 'The simple Violet commander for the Gift direction; a Star Sapphire, so she fits whichever way Violet goes.' },
          { kind: 'hero', name: 'Kilowog', cost: 3, colour: 'red', text: 'The first time each turn you play a card of the same colour as the last, +2 Power.', why: 'The Chain commander: drill-sergeant discipline.' },
          { kind: 'hero', name: 'John Stewart', cost: 6, colour: 'white', text: 'Each time you use a Defense, draw a card and +1 Power.', why: 'An engine for the Siphon direction; the Marine who never lets a hit land.' },
          { kind: 'hero', name: 'Guy Gardner', cost: 4, colour: 'red', text: 'The first time each turn a foe buys a card, +1 Power.', why: 'The Mark commander without the keyword: the hothead who takes from every foe.' },
          { kind: 'hero', name: 'Tomar-Re', cost: 3, colour: 'blue', text: 'The first time each turn you look at your deck (Surveil), +1 Power.', why: 'A simple Surveil commander: Blue, Black and Yellow all surveil.' },
        ],
      },
    ],
  },
]
