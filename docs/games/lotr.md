# The Lord of the Rings: Duel for Middle-earth

Repos Production, 2024 (Antoine Bauza and Bruno Cathala): 7 Wonders Duel's card layouts with a war for Middle-earth
on top. Two players, the Fellowship and Sauron. Base game only (not the Allies expansion, not the Grond and Shire
promo tiles). On More games only. Decisions: #186, #187.

**State (2026-10-27):** built in full from design's handoff ("Nightfall ridge", `design_handoff_party_games/final_A/lotr/`,
local): every screen and beat, checked in a browser at 375 × 812 and 375 × 667. Not yet played on two phones.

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
- **Screens:** `LotrLobbyScreen` (L1) and `LotrGameScreen` (everything else: the table, the choices, the tabs, the reads,
  the end). Parts in `src/components/lotr/`: `Parts` (marks, token, brazier), `Table` (sky, structure, front cards, tab
  bar), `Road`, `MapView`, `Choices` (C1–C8), `Reads` (R1–R3, Landmarks, P1, M1, menu, rules), `End` (E1–E5), `view`
  (the words), `marks.ts` (design's SVGs, generated). Styles: `src/design/lotr.css`, `lotr-table.css` (with the motion).
- **The lab:** `/#/lotr-lab` lists the set situations (`lotrLabScenarios.ts`, each a seeded game played to its moment
  through the rules, tested): lobby, each chapter, Priya's turn, each of C1–C8, each of E1–E5.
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

## Design handoff: answers to the spec

Design's spec numbers its decisions by section (A to K). Each is built as drawn unless answered here.

- **A2, the lamp:** hue 355 exactly as given (the user's call, 2026-10-27), though in our formulas it reads rose rather than
  ember. The emblem and card back are design's own drawings (`src/components/lotr/marks.ts`, generated from the
  SVGs); the card back is drawn whole by `PrintedCardBack`, a new kind of back.
- **C, the question on 10 and 11 px region names:** banner glyphs only on front cards (the user's call); names stay in
  the reads, the tray and the map.
- **K:** the Landmark costs are ours except Barad-dûr's (see above); Bree places a Fortress and 2 Units in Arnor and makes
  2 movements, Minas Tirith a Fortress and 1 Unit in Gondor and 2 Quest steps; all 18 token texts are in
  `lotrCards.ts`; the Quest bonuses are steps 3, 6, 9, 12 from each character's start (the Nazgûl's at spaces 3 to
  12, Frodo and Sam's at 17 to 26), not every third space from the track's start.
- **L1, added:** a 44 px close button top left (close the room, or leave it): the frame had no way out. At 375 × 667
  (not drawn) the Sides block moves down into the gap above the button. A guest sees the switch read-only and
  "Waiting for Sam to light the beacons" instead of the button; before sides are drawn the tokens are blank.
- **E, front cards with 5 or 6 available:** one row, 64 wide, or as wide as fits (52 at six: 64 × 6 plus gaps is
  414, over the screen). The user first asked for two rows; two full rows don't fit at 812, so one row (their call).
- **G, the tray at 667 (T1s):** the chip row drops and the tab bar folds into one button that opens the views.
- **Added, not in the frames:** a menu ("···" on the opponent line: How to play, leave or close the room); "Skip" on a
  movement (the rules let a movement be skipped); Priya's banner and ghost road stay 1.86 s, as M16 says.
- **H, motion, in full:** the engine records what each move did (`state.events`: the card taken, cards turned over,
  coins, Quest steps and bonuses, units, fights, movements, removals, fortresses, Alliance tokens, beacons lit and put
  out, a new chapter). Each phone plays the events it hasn't seen, one beat after another, with design's durations,
  easings and delays (`components/lotr/Beats.tsx`); the table shows the state as it was until each beat moves it on,
  and a reload replays nothing. M5–M8 play in design's beat sheet (`MAP_BEATS.md`, frames B1–B4,
  `components/lotr/BeatSheet.tsx`): the choice sheet's geometry without buttons, staying open after your own map choice
  and rising for every other map event (Priya's with her red edge); chains in one opening; 500 / 900 ms hold; tap to
  skip; on the map tab they play in place; reads and other tabs hold the queue. Priya's moves play the same beats on Sam's phone under M16's banner. M17–M21 play on
  the end screen, which waits for the last move's beats. Under reduced motion every beat is a 120 ms fade.
- **The lab** has `&auto=1`: the other seat plays legal moves by itself, to watch its beats from one phone.
- **Checking:** `/#/lotr-lab` shows each real screen in a set situation (`src/screens/lotrLabScenarios.ts`), to
  shoot beside design's frames (`?frame=ID` on its screens page).

## Open

- Play it on two phones: reconnecting mid-choice, the host leaving, a whole game.
- Home: its box is on More games (`moreOnly`).
- Every card's id, the face-down ones included, is in the shared room state (as in 7 Wonders Duel), and so is the
  discard that Barad-dûr and the Wizards choose from "secretly".
