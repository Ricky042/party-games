# The Lord of the Rings: Duel for Middle-earth

Repos Production, 2024 (Antoine Bauza and Bruno Cathala): 7 Wonders Duel's card layouts with a war for Middle-earth
on top. Two players, the Fellowship and Sauron. Base game only (not the Allies expansion, not the Grond and Shire
promo tiles). On More games only. Decisions: #186.

**State (2026-10-27):** the card data, the rules engine and the room are built and tested; no screens yet. Next is
the design round (`docs/briefs/lotr.md`), then the screens per `docs/adding-a-game.md` steps 3 to 5.

## Where things are

- **State:** `LotrState` in `src/types/lotr.ts`, `gameType: 'lotr'`; in `useGame` as `lotrGameState`
  (`createLotrGame`, `createLotrSoloGame`). Two seats exactly (`LOTR_PLAYERS`).
- **Data:** `src/data/lotrCards.ts`: 69 Chapter cards (23 a chapter), 7 Landmark tiles, 18 Alliance tokens, the 7
  regions and their connections, the Quest track's bonuses. Tests check the counts, that every chaining symbol given
  is asked for by exactly one later card, and that the map is connected.
- **Engine:** `src/utils/lotrLogic.ts`, pure; each move returns the next state or null.
  - Setup: `startLotr` (the host's side is the lobby's `hostSide`, random by default).
  - Moves: `playCard`, `discardCard`, `takeLandmark`, and `choose` for whatever the move left to decide.
  - For the screens: `cardPrice`, `landmarkPrice`, `discardValue`, `isAvailable`, `revealsIfTaken`, `waitingFor`,
    `stepRegions`, `regionsHeld`, `distinctRaces`. Saving: `lotrPatch(prev, next)`; `normalizeLotr`.
  - Tests: `lotrLogic.test.ts`, including 60 random games played to their end.
- **The layouts** are 7 Wonders Duel's Age I, II and III structures (`src/components/duel/shapes.ts`, shared): the
  rulebook's chapter diagrams match them slot for slot, face-up rows included.

## Where the data came from

- **The cards:** the publisher's one-page card overview (`lotr_duel_-_overview_cards_age_1-3.pdf`, the user's
  download), read at 400 dpi. Cards have no printed names; `art` describes each picture.
- **The rules, the map, the Quest track, the Landmark and token effects:** the official rulebook and player aid
  (rprod.com, English, 2024).
- **Not checked against a physical copy**: the user doesn't own one.
- **Landmark costs are mostly ours.** Only Barad-dûr's is printed anywhere public (rulebook p. 4: three Courage, two
  Leadership, a Knowledge). The other six are estimates of the same size (`costConfirmed: false`). Replace them if a
  copy turns up.

## Rules as built

- **Setup:** Fellowship 3 coins and 2 units in Arnor; Sauron 2 coins and 2 units in Mordor. Three Landmarks face up.
  Each chapter deals 20 cards in its layout (even rows face up) and puts the other 3 face down in the discard. Sauron
  moves first.
- **A turn:** take an available card (nothing covering it) and play it or discard it (coins equal to the chapter:
  1, 2, 3), or take a face-up Landmark. A card left uncovered turns face up.
- **Paying:** a card's coins, plus 1 coin per skill symbol you lack. Grey cards give skills each turn (a slash card,
  one of its skills). A card whose chaining symbol you already have is free. A Landmark costs its skills plus 1 coin
  per Fortress of yours already on the board.
- **Effects:** yellow coins; blue moves your character on the Quest; green is a Race; red places its units in one of
  its two regions; purple (chapter 3) moves units, takes a coin from the opponent, or removes an enemy unit; a
  Landmark places a Fortress in its region, plus its own effect.
- **Units and conflict:** units arriving where the enemy has units remove one of each until one side has none there.
  Fortresses don't fight and don't block. A movement goes to a connected region. 15 units and 7 Fortresses each.
- **The Quest of the Ring:** each character has 14 steps to the end (Frodo and Sam to Mount Doom; the Nazgûl to
  Frodo and Sam, who carry them along, so the gap only shrinks). Both have bonuses at steps 3 (a coin), 6 (a unit
  anywhere), 9 (another turn) and 12 (remove an enemy Fortress).
- **Alliances:** a second card of a Race offers that Race's top two tokens (keep one, the other goes back on top);
  the first time you hold three different Races, once a game, the top token of each of the three.
- **Winning at once:** the Quest's end; six different Race symbols on your Green cards (the Hobbits' Eagle token
  counts as one); present (a unit or a Fortress) in all seven regions. Checked after every step, the mover first.
  Otherwise, after chapter 3, the most regions held wins; level, a shared win.

## Our readings of the rules

- **The Quest track:** read from the rulebook's picture: the Nazgûl's start, bonuses three apart, Frodo and Sam's
  start at the 14th space, the same four bonuses after it, Mount Doom 14 on. One space near the track's joint is
  hidden in the picture; the three-apart pattern decides it.
- **The order of a move's effects:** the card's own effect, then its token boosts, then any alliance. A Quest bonus
  happens at once, before what was still to come.
- **Optional or not:** a movement may be skipped; everything else is done if it can be. Something impossible (no
  enemy unit to remove, no unit left to place) is skipped.
- **The Wizards' "2 units in 1 region, or 1 in 2 regions"** is built as placing 1 unit anywhere, twice: the same
  thing.
- **Coins** have no limit (the box has 30).

## Open

- No screens yet: the design round comes first (`docs/briefs/lotr.md`).
- Home: its box goes on More games (`moreOnly`); its lamp hue, emblem and card back come from design.
- Every card's id, the face-down ones included, is in the shared room state (as in 7 Wonders Duel), and so is the
  discard that Barad-dûr and the Wizards choose from "secretly".
