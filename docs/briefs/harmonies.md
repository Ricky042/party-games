# Brief for Claude Design: Harmonies, its own world

How to use this: start a new design session with the "Party Games" design system selected. Paste
`docs/design-context.md`, then **Message 1** below. When the questions are answered, send **Message 2**. Stop there
until a direction is chosen; the later stages are at the end.

---

## Message 1: the brief

I'm redesigning **Harmonies** inside the app described above. Unlike most of the app, Harmonies is to have **its own
world**: its own setting, materials, colours, type and motion. The house look (the lamplit table, Bodoni, the
single lamp colour) does **not** have to be followed here. Treat the design context as a description of the app this
lives in, and of the rules that still apply (listed under "What must stay").

**What's wrong today.** The lobby is an open game box on a plain table. It works, but it's plain and says nothing
about the game. The game screen is a correct, functional layout (a strip of players, the dishes, a row of cards, your
board, your cards, a button tray) in the house style. I want both to feel like a place: thematic, particular to this
game, something you'd recognise from across the room.

**The game, so you know what the theme is.** Harmonies is a calm, tactile game about building a landscape and
making homes for animals. Each player has their own board of hexagons. On your turn you take three painted wooden
tokens from a shared dish and stack them on your board to make terrain, then you may take an animal card and, when
the terrain matches the card's pattern, place the animal's cube on it. It is quiet and thoughtful, not competitive
in feel: people admire each other's boards. One to four players; any seat can be a bot; it is often played alone.

**The pieces (real content, use these).**

- **Six tokens**, each a colour and a printed mark, so colour is never the only signal:
  water (blue `#58A4E2`, two waves), mountain (grey `#B3BAC2`, two peaks), trunk (brown `#A6713F`, end-grain rings),
  foliage (green `#62BC63`, a leaf), field (ochre `#E0AE45`, an ear of wheat), building (brick `#E66C52`, a house).
  **These six colours and their marks are fixed: do not change them.** Choose each direction's palette so the
  tokens sit well on it and stay easy to tell apart.
- **Stacks** are up to three tokens high: a tree is foliage on one or two trunks, a mountain is up to three greys, a
  building is a brick token on top of a trunk, mountain or building.
- **Your board:** side A is 23 hexagons in columns of 5-4-5-4-5; side B is 25 in columns of 4-3-4-3-4-3-4.
- **Shared between players:** five dishes of three tokens each, and a row of five animal cards.
- **Animal cards:** a small pattern of two to four stacks, the space the cube goes on, and a ladder of points
  (for example 4, 9, 15). 32 animals, such as the bat, the stork, the hedgehog, the frog, the ladybird, the hare.
  You hold up to four at a time. Each card carries up to four cubes.
- **Nature's Spirits** (an optional setting): ten spirit cards, such as the owl, the butterfly, the tortoise, the
  black cat, the mountain goat, the lion, the beaver, the deer, the great egret, the dragonfly.
- **Scoring categories** (shown at the end, and on request during play): trees, mountains, fields, buildings, water,
  animals, and the spirit.

**The screens that exist** (all will eventually be redone; only two are in scope now):

1. **Lobby:** the room code, up to four seats (players, bots at three levels, empty), settings (board side A or B,
   Nature's Spirits on or off, running scores shown or hidden), Start (or "Play alone" with one seat), Leave.
2. **Game, your turn:** who's playing and whose turn it is, the five dishes, the five animal cards, your board, the
   cards you hold, and the tokens in your hand waiting to be placed, with Undo and End turn.
3. Game, waiting for another player. 4. Another player's board, looked at. 5. A card, read in full.
6. Choosing a spirit. 7. The end: the tally by category and the winner.

**What must stay** (whatever the world looks like):

- Portrait phone, 375 × 812; it must also work at 375 × 667. No page scrolling. Clear of the notch (about 47 px)
  and the home indicator (about 34 px).
- The lobby shows the room code large enough to read aloud, every seat and who is away, and one obvious way to start.
- On the game screen your own board is the largest thing, and every hexagon can be tapped accurately with a thumb.
  All five dishes and all five cards are reachable without leaving the screen (they may fold away while you place).
- You can always tell which seat is yours and whose turn it is, at a glance, by more than colour.
- Text meets ordinary contrast; nothing important is said by colour alone.
- Motion will be CSS only, played once on an event, with a reduced-motion version. (Not needed yet.)
- The working parts in the design system (room code, player token, buttons, sheets) may be used where they suit the
  world and restyled or replaced where they don't. Say which you replaced.

**Out of scope for now:** the other five screens, motion, written specs, component code, tablet or landscape
layouts, the app's Home screen, and any other game.

**Before drawing anything, list the questions you need answered, and wait for my answers.**

---

## Message 2: directions (send after the questions are settled)

Show me **three directions** for Harmonies as a world. For each one, two rough frames at 375 × 812:

1. the **lobby**, with two players seated, one bot and one empty seat, room code K7Q M2X;
2. the **game screen on your turn**, mid-game: a part-built side A board with a few trees, a mountain, a river and a
   field, three tokens in hand, two cards held.

Make the three genuinely different places, not three colourings of one layout. As starting points, to take or
leave: a naturalist's field journal (paper, ink, pressed leaves, specimens pinned to a page); a table in a woodland
clearing (moss, bark, stones, the dishes as real wooden bowls); a living diorama (the board as a small landscape
you look down into, with light and weather). A direction of your own is welcome in place of any of these.

Rough means the idea and the layout, not finish. For each direction give: a name, two sentences on the world, its
palette and type in one line, and what it does differently on the game screen. No other screens, no states, no
motion, no code, no written spec. **Then stop** and wait for me to choose.

---

## Later stages (don't send yet)

- **Stage 3, the screens:** the chosen direction drawn for all seven screens, real content, 375 × 812, plus a
  375 × 667 frame for any screen that gets tight. No code, no spec.
- **Stage 4, the spec:** one page for a developer: new colours, type and sizes; each screen's layout as measurements;
  each state in a sentence; the decisions made.
- **Stage 5, motion:** what moves, on what event, how long, which easing, and its reduced-motion version.
- **Stage 6, artwork:** each new drawing as SVG on its own (scene pieces, token marks if changed, animal glyphs).
  SVG only, no screens.

What comes back to the repo after each stage: exported frames, the spec page, and SVG files, in
`design_handoff_party_games/final_A/harmonies3/`. Claude Code builds from those.
