# Brief for Claude Design: The Lord of the Rings: Duel for Middle-earth, its own world

How to use this: start a new design session with the "Party Games" design system selected. Paste
`docs/design-context.md`, then **Message 1** below. When the questions are answered, send **Message 2**. Stop there
until a direction is chosen; the later stages are at the end.

Everything named here is real: the cards are in `src/data/lotrCards.ts` (from the publisher's card sheet), the rules
in `docs/games/lotr.md`, and the engine that runs them is built and tested. Nothing drawn should need redoing when
the screens are wired up.

---

## Message 1: the brief

I'm designing a new game for the app described above: **The Lord of the Rings: Duel for Middle-earth** (Repos
Production, 2024). Like 7 Wonders Duel and Harmonies, it is to have **its own world**: its own materials, colours,
type and motion. The house look does **not** have to be followed inside the game. Treat the design context as a
description of the app this lives in, and of the rules that still apply ("What must stay"). Its Home box (on More
games) and Create room keep the app's look; propose its lamp hue (we suggest **355**, an ember red, which sits 20°
from What On Earth and Skull; another free hue is welcome).

**It is 7 Wonders Duel's sibling.** The design system's **7 Wonders Duel** group shows how we drew that game: the
cards laid out in overlapping rows, taken from the front, lifted to read. Duel for Middle-earth uses **exactly the
same three layouts** (chapter 1 a pyramid opening downward, 2 the reverse, 3 the tall narrow one). Learn from that
group, reuse its ideas where they suit, but give this game its own place.

**No borrowed artwork.** Don't reproduce the published game's paintings (Vincent Dutrait's), its card frames, its
icons or its logo, and don't use the films' look or any actor's likeness. Middle-earth's places and peoples may be
drawn, in a style of your own. A card must read with no picture at all.

**The game, so you know what the theme is.** One player is the **Fellowship**, the other **Sauron**. Over three
**chapters**, each a layout of 20 cards (some face up, some face down), they take turns. On your turn you take a
card that nothing covers and either **play** it (pay its cost, get its effect) or **discard** it for coins (1, 2 or 3
by chapter); or you take one of three face-up **Landmark** tiles. There are **three ways to win at once**, and the
tension is watching all three:

1. **The Quest of the Ring:** Frodo and Sam walk towards Mount Doom; the Nazgûl hunt them along the same track.
   Blue cards move your own character. The Fellowship wins on reaching Mount Doom; Sauron, by catching them.
2. **The Support of the Races:** six different Race symbols on your Green cards (Elves, Ents, Hobbits, Humans,
   Dwarves, Wizards, and an Eagle token that counts as one).
3. **Conquering Middle-earth:** being present (a unit or a fortress) in all seven regions.

If none happens by the end of chapter 3, whoever holds the most regions wins. A game is 30 minutes, two players.

**The parts.**

- **Five Skills**, each a mark of its own: **Ruse, Strength, Courage, Knowledge, Leadership.** Grey cards give them
  every turn; costs ask for them; each one you lack costs 1 coin.
- **Six card colours:** grey (skills), yellow (coins), blue (Quest steps: 1, 2 or 3 rings), green (a Race), red
  (units: 1, 2 or 3, placed in one of two regions shown as banners), purple, chapter 3 only (maneuvers: move a unit,
  the opponent loses a coin, remove an enemy unit; three per card).
- **A card shows:** its effect at the top; its cost under it (coins and skill marks, up to five); a **chaining
  symbol** top right (a later card asking for the same symbol is free); on some, a chaining symbol beside the cost
  (the one that makes it free). 17 chaining symbols, each needing a mark: horse, tankard, fish, horseshoe, cooking
  pot, anvil, harp, bow, helmet, sword, treasure chest, campfire, scroll, acorn, map, orc helm, axe.
- **The map:** seven regions, **Lindon, Arnor, Rhovanion, Enedwaith, Rohan, Gondor, Mordor**, each with a banner
  (a ship, a winged crown, a leaf, a swirl, a horse, the white tree, the eye), connected: Lindon–Arnor,
  Arnor–Rhovanion, Arnor–Enedwaith, Enedwaith–Rhovanion, Enedwaith–Rohan, Enedwaith–Gondor, Rohan–Rhovanion,
  Rohan–Gondor, Rohan–Mordor, Gondor–Mordor. Each player has 15 units and 7 fortresses. Units entering a region
  with enemy units fight them off one for one.
- **The Quest track:** 29 spaces. The Nazgûl start at one end, Frodo and Sam halfway, Mount Doom at the far end;
  each character has a bonus every third step (a coin, a unit, another turn, remove an enemy fortress).
- **Seven Landmarks**, one per region: Barad-dûr, Bree, Erebor, the Grey Havens, Helm's Deep, Isengard, Minas
  Tirith. Each costs skills plus a coin per fortress you already have, places a fortress, and does something
  (Helm's Deep: 3 units in Rohan; Erebor: 5 coins and a movement; Barad-dûr: play any card from the discard free).
- **18 Alliance tokens**, three per Race. A second card of one Race offers two of its tokens; once a game, three
  different Races offer one each. Real ones: "When you play a Yellow card, take another turn" (Elves); "When you
  play a Red card, place 1 more Unit" (Humans); "The Eagle: counts as a Race symbol" (Hobbits); "Three times,
  choose: remove an enemy Unit, your opponent loses a Coin, or make a movement" (Ents).

**Real cards, to draw with:**

- Chapter 1, grey: **Ruse** (free). Yellow: **2 coins** (free). Blue: **1 ring**, costs Strength, chaining symbol
  horse. Green: **Hobbits**, costs Leadership, chaining symbol cooking pot. Red: **1 unit in Gondor or Rohan**, costs
  Ruse, chaining symbol bow.
- Chapter 2, grey: **Ruse / Strength / Courage** (one of them each turn), costs 1 coin + Leadership + Knowledge.
  Blue: **2 rings**, costs Strength, Courage, Courage, chaining symbol campfire. Green: **Humans**, costs Courage,
  Courage, Knowledge, free with the horseshoe. Red: **2 units in Gondor or Mordor**, costs Ruse ×3, free with the bow.
- Chapter 3, yellow: **5 coins**, costs Ruse, Ruse, Courage, free with the chest. Blue: **3 rings**, costs 3 coins.
  Green: **Wizards**, costs Ruse, Ruse, Leadership, Leadership, free with the map. Red: **3 units in Rhovanion or
  Gondor**, costs Ruse ×3, Leadership ×2. Purple: **remove an enemy unit, then 2 movements**, costs Strength ×3,
  Knowledge.

**The screens** (all in scope eventually; two now):

1. **Lobby:** the room code; two seats; who plays the Fellowship and who Sauron (random, or the host picks); Start.
2. **Your turn:** the chapter's layout; your play area (your cards by colour, your skills and coins at a glance,
   your tokens and landmarks); the three ways to win, both players' progress readable (the Quest track, Race
   symbols out of six, regions held out of seven); the three face-up Landmarks; what each available card costs you
   now, and which face-down cards it would turn over.
3. **A choice mid-move:** a region for units, a movement (from, to), an enemy unit or fortress to remove, an
   Alliance token (two or three shown), a Race for the Grey Havens, an opponent's grey card for Isengard, a card from
   the discard for Barad-dûr or the Wizards, the Ents' three actions.
4. **The opponent's turn:** what they took and did, as it happens, on all three tracks.
5. **The map, large,** and **everything played**, both sides (what we call See all in 7 Wonders Duel: make it
   genuinely useful, it was weak there).
6. **A card, a Landmark or a token read in full.**
7. **The end:** which of the four wins it was, and the state of the three tracks.

**What must stay** (whatever the world looks like):

- Portrait phone, 375 × 812; it must also work at 375 × 667. No page scrolling. Clear of the notch (about 47 px)
  and the home indicator (about 34 px).
- The lobby shows the room code large enough to read aloud, both seats, and one obvious way to start.
- On your turn the whole layout is visible at once, every available card's cost to you readable, and how many
  face-down cards taking it would reveal. All three win conditions are glanceable for both players without
  leaving the screen.
- You can always tell which side is yours and whose turn it is, at a glance, by more than colour.
- Text meets ordinary contrast; nothing important is said by colour alone (the six card colours, the five skills
  and the two sides included).
- Motion will be CSS only, played once on an event, with a reduced-motion version. It will be built in full, not
  simplified.
- The working parts in the design system (room code, player token, buttons, sheets) may be used where they suit the
  world and restyled or replaced where they don't. Say which you replaced.

**Out of scope for now:** screens 3 to 7, motion, written specs, component code, tablet or landscape layouts, the
app's Home screen, the Allies expansion, the Grond and Shire promo tiles, bots, and any other game.

**Before drawing anything, list the questions you need answered, and wait for my answers.**

---

## Message 2: directions (send after the questions are settled)

Show me **three directions** for the game as a world. For each one, two rough frames at 375 × 812:

1. the **lobby**, two players seated (Sam, the host, as the Fellowship; Priya as Sauron), room code K7Q M2X;
2. **your turn**, mid chapter 2, as the Fellowship. You: 6 coins; grey cards giving Ruse, Courage, Courage,
   Strength, and Leadership / Knowledge; Green cards Hobbits and Humans; Quest 5 steps; units in Arnor (2) and
   Rohan (1), a fortress in Gondor (Minas Tirith). Sauron: 4 coins; Green cards Dwarves; Quest 3 steps; units in
   Mordor (3) and Enedwaith (1). Landmarks face up: Helm's Deep, Erebor, Bree. The layout half taken, with the real
   chapter 2 cards above among those available.

Make the three genuinely different places, not three colourings of one layout. As starting points, to take or
leave: a war-table in a besieged hall (a map under candlelight, carved counters, cards as orders); a red book of
the Westmarch (the tale being written as you play, margins and illuminations); a ranger's field kit (a folded map,
a leather roll of cards, a burned-in compass). A direction of your own is welcome in place of any of these.

Rough means the idea and the layout, not finish. For each direction give: a name, two sentences on the world, its
palette and type in one line, and how the turn screen shows the three ways to win. No other screens, no states, no
motion, no code, no written spec. **Then stop** and wait for me to choose.

---

## Later stages (don't send yet)

- **Stage 3, the screens:** the chosen direction drawn for all seven screens, real content, 375 × 812, plus a
  375 × 667 frame for any screen that gets tight. No code, no spec.
- **Stage 4, the spec:** one page for a developer: new colours, type and sizes; each screen's layout as measurements;
  each state in a sentence; the decisions made. **Number every item**, so the build can answer each one: built as
  drawn, or a question back. Nothing is simplified silently.
- **Stage 5, motion, in full:** what moves, on what event, how long, which easing, and its reduced-motion version.
  At least: a card taken from the layout and the cards under it turning over; a card played into your area by
  colour; a discard and its coins; a Landmark placed and its fortress landing on the map; units arriving and a
  conflict; a movement; each Quest step and a bonus collected; the Nazgûl closing in; an alliance's tokens revealed
  and one kept; a chapter ending and the next dealt; each of the four ways the game ends.
- **Stage 6, artwork:** each new drawing as SVG on its own (the five skills, the six Races and the Eagle, the 17
  chaining symbols, the seven banners, ring, coin, unit, fortress, the maneuver marks, the Home emblem and its small
  version, the card back). SVG only, no screens.

What comes back to the repo after each stage: exported frames, the spec page, and SVG files, in
`design_handoff_party_games/final_A/lotr/`. Claude Code builds from those, checks each frame against the build in a
browser at 375 × 812 and 375 × 667, and answers every numbered spec item.
