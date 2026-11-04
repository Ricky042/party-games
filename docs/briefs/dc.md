# Brief for Claude Design: the DC Deck-Building Game, its own world

How to use this: start a new design session with the "Party Games" design system selected. Paste
`docs/design-context.md`, then **Message 1** below. When the questions are answered, send **Message 2**. Stop there
until a direction is chosen; the later stages are at the end.

The card list in Message 1 is a sample, enough to draw with. The full list comes from the BoardGameGeek set list and
is checked against the user's box before the build; it doesn't change the design.
Stage 6: each new drawing as an SVG on its own (the six type marks, the power the VP marks the home emblem and its small version, the card back. svg only no screens
)
---

## Message 1: the brief

I'm designing a new game for the app described above: the **DC Comics Deck-Building Game** (Cryptozoic, the base
set). Like 7 Wonders Duel and Harmonies, it is to have **its own world**: its own materials, colours, type and
motion. The house look (the lamplit table, Bodoni, the single lamp colour) does **not** have to be followed inside
the game. Treat the design context as a description of the app this lives in, and of the rules that still apply
(listed under "What must stay"). Its Home box and Create room keep the app's look, with lamp hue **40**.

**No licensed artwork.** Don't draw DC's characters, logos or trade dress, or imitate a particular artist. The world
can be comic books in general (halftone dots, panels, ink, speech balloons, four-colour printing, a newsstand, a
long box), but every card face is typographic and graphic, not a character portrait.

**The game, so you know what the theme is.** Each player is a super hero with a small deck of weak cards. On your
turn you play your whole hand of five, add up the **Power** it gives, and spend that Power on better cards from a
shared row, the **Line-Up**, or on the Super-Villain at the top of its stack. Bought cards go to your discard pile;
when your deck runs out the discard pile is shuffled into a new one, so your deck gets stronger as you go. Cards
attack the other players (making them discard, or giving them Weaknesses), and they may block with a Defense card,
out of turn, on their own phone. The game ends when the Super-Villains run out; the most Victory Points in your deck
wins. It's quick, noisy and swingy: people groan at each other's attacks and cheer a villain falling. Two to five
players, about 45 minutes.

**What each player has.**

- **A hero** (one of seven, dealt at random): Aquaman, Batman, Cyborg, The Flash, Green Lantern, Superman, Wonder
  Woman. Each has an ability that works every turn, for example a bonus the first time you play a certain kind of
  card. Shown as a name and a short line of text, not a portrait.
- **A deck** (face down, a count), **a hand** (normally five cards, sometimes more), **a discard pile** (its top
  card face up, and a count), and **cards played this turn**.
- **Locations** they've played, which stay in front of them for the rest of the game (zero to a few).

**What's shared.**

- **The Line-Up:** five face-up cards to buy. It is refilled only at the end of a turn, so gaps stay empty until then.
- **Three stacks beside it:** **Kicks** (always buyable; cost 3, +2 Power, 1 VP; 16 of them), **Super-Villains** (the
  top one face up and buyable; 8 in a game, cost 8 to 12), and **Weaknesses** (never bought, only given by attacks;
  −1 VP; 20 of them).
- **The main deck** (face down, a count) that refills the Line-Up.

**A card.** Every card has: a **name**; a **type**, which the rules care about: Hero, Villain, Super Power,
Equipment, Location, or Starter; a **cost**; **Victory Points**; and **text**, usually short (+2 Power, draw a card,
destroy a card in your hand, an Attack, a Defense). Each type needs its own colour **and** its own mark, since types
are told apart constantly ("+1 Power for each Villain you play"). Some sample cards to draw with:

- **Starters:** Punch (Starter, cost 0, +1 Power), Vulnerability (Starter, cost 0, does nothing).
- **Kick** (Super Power, cost 3, 1 VP, +2 Power). **Weakness** (no type, −1 VP).
- **Super Strength** (Super Power, cost 7, +5 Power).
- **Kid Flash** (Hero), **Robin** (Hero), **X-Ray Vision** (Super Power), **The Riddler** (Villain),
  **The Watchtower** (Location: the first time you play a Hero each turn, draw a card).
- **Super-Villains:** Ra's al Ghul (always first), and seven of: Anti-Monitor, Atrocitus, Black Manta, Brainiac,
  Captain Cold, Darkseid, Deathstroke, The Joker, Lex Luthor, Parallax, Sinestro. When one is revealed, its **First
  Appearance** attack hits every player at once.

**The screens** (all in scope eventually; only two now):

1. **Lobby:** the room code, two to five seats and who is away, Start, Leave.
2. **Your turn:** your hero, your hand, what you've played and the Power it made, the Line-Up and the three stacks,
   your deck and discard counts, your Locations, and End turn. You play cards one by one, then buy, in any order.
3. **Someone else's turn:** what they're playing and buying, as it happens, and the shared row.
4. **An attack on you:** "Batman's player played X: discard a card, or play a Defense." Your Defense cards, or Take
   it. This arrives out of turn and must be impossible to miss.
5. **A choice a card asks for:** pick cards from your hand, your discard pile or the Line-Up (to destroy, to keep,
   to give), with a count ("choose up to 2").
6. **A card read in full**, and a player's deck, discard pile or played cards, looked at.
7. **A Super-Villain revealed:** its First Appearance, seen by everyone at the same moment.
8. **The end:** each player's VP, Super-Villains defeated, Weaknesses, and the winner.

**What must stay** (whatever the world looks like):

- Portrait phone, 375 × 812; it must also work at 375 × 667. No page scrolling. Clear of the notch (about 47 px)
  and the home indicator (about 34 px).
- The lobby shows the room code large enough to read aloud, every seat and who is away, and one obvious way to start.
- On your turn your hand is the easiest thing to reach, with every card's name, type and cost readable without
  opening it. The hand can be six or seven cards. The whole Line-Up, the three stacks and your Power total are
  visible without leaving the screen.
- You can always tell which seat is yours and whose turn it is, at a glance, by more than colour.
- Text meets ordinary contrast; nothing important is said by colour alone.
- Motion will be CSS only, played once on an event, with a reduced-motion version. (Not needed yet.)
- The working parts in the design system (room code, player token, buttons, sheets) may be used where they suit the
  world and restyled or replaced where they don't. Say which you replaced.

**Out of scope for now:** screens 3 to 8, motion, written specs, component code, tablet or landscape layouts, the
app's Home screen, bots, expansions and variants, and any other game.

**Before drawing anything, list the questions you need answered, and wait for my answers.**

---

## Message 2: directions (send after the questions are settled)

Show me **three directions** for the game as a world. For each one, two rough frames at 375 × 812:

1. the **lobby**, with three players seated, one empty seat, room code K7Q M2X;
2. **your turn**, mid-game: you are The Flash; you've played a Punch, a Kick and Super Strength (8 Power); three
   cards left in hand (a Punch, a Vulnerability, Kid Flash); the Line-Up has The Riddler, X-Ray Vision, Robin,
   The Watchtower and one empty slot; the Super-Villain on top is Black Manta (cost 11); deck 9, discard 14; one
   Location in play.

Make the three genuinely different places, not three colourings of one layout. As starting points, to take or
leave: a comic book page (panels, gutters, captions, the turn read like a page); a newsstand or long box (cards as
bagged-and-boarded comics, the Line-Up as a rack); a printing press (four-colour plates, halftone, registration
marks, misprint). A direction of your own is welcome in place of any of these.

Rough means the idea and the layout, not finish. For each direction give: a name, two sentences on the world, its
palette and type in one line, and what it does differently on the turn screen. No other screens, no states, no
motion, no code, no written spec. **Then stop** and wait for me to choose.

---

## Later stages (don't send yet)

- **Stage 3, the screens:** the chosen direction drawn for all eight screens, real content, 375 × 812, plus a
  375 × 667 frame for any screen that gets tight. No code, no spec.
- **Stage 4, the spec:** one page for a developer: new colours, type and sizes; each screen's layout as measurements;
  each state in a sentence; the decisions made.
- **Stage 5, motion:** what moves, on what event, how long, which easing, and its reduced-motion version. At least:
  a card played, a card bought, the Line-Up refilling, an attack landing, a Super-Villain revealed and defeated.
- **Stage 6, artwork:** each new drawing as SVG on its own (the six type marks, the Power and VP marks, the Home
  emblem and its small version, the card back). SVG only, no screens.

What comes back to the repo after each stage: exported frames, the spec page, and SVG files, in
`design_handoff_party_games/final_A/dc/`. Claude Code builds from those.
