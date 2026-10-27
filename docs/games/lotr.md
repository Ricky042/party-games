# The Lord of the Rings: Duel for Middle-earth

Repos Production, 2024 (Antoine Bauza and Bruno Cathala): 7 Wonders Duel's card layouts with a war for Middle-earth
on top. Two players, the Fellowship and Sauron. Base game only (not the Allies expansion, not the Grond and Shire
promo tiles). On More games only. Decisions: #186, #187, #188, #189, #190.

**State (2026-10-28):** round 2 built from design's handoff (`design_handoff_party_games/final_A/lotr/v2/`, local,
"route A"): every screen redrawn at 430 × 932, 390 × 844 and 375 × 667 with drawn art on every card, Landmark, the map
and each backdrop, and the motion M1–M46. Checked in a browser at all three sizes, beside design's frames. Not yet
played on two phones. Questions for design are under "Open".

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
- **Screens:** `LotrLobbyScreen` (L1, L1w) and `LotrGameScreen` (everything else). Every screen is laid out in the
  phone's own px from design's formulas (`frame.ts`: `useFrame()` gives width, height, safe areas, `c` for 375 × 667,
  `big` for 430). Parts in `src/components/lotr/`:
  - `art/`: `design.js` is design's scene kit, the 49 card scenes, the 7 Landmarks, the world backdrops and the map's
    terrain, **generated** by `node tools/lotr-art/build.mjs` from the handoff (design's scripts run against a local
    stand-in for `window`; don't hand-edit). `art/index.tsx` renders them (`CardScene`, `LandmarkScene`, `World` with
    its ambient life, M43–M44).
  - `Card` (a card's face, a Landmark tile, a seal, the count pair), `TableV2` (the geometry, sky, braziers, road,
    both bars, the layout, front cards in rows, tabs, the danger strip), `MapV2`, `ChoicesV2` (C1–C8), `ReadsV2` (R1,
    the menu MN1), `ViewsV2` (M1, P1, R2, R3), `OpeningsV2` (L1's parts, OP1, CH1–CH3), `EndV2` (E1–E5), `PopupsV2`
    (PP1, CU1), `Sheet` (the sheet, head, rows, the read sheet), `icons`.
  - Motion: `motion.ts` (design's easings, `an()` on the Web Animations API, reduced motion, catch-up speed), `Roll`
    (rolling numbers, M40), `BeatsV2` (the queue), `BeatSheetV2` (the map beats). Still from round 1: `Parts`, `marks.ts`,
    `view` (the words), `Reads` (token formulas, the Landmarks sheet, How to play), `SheetHead`.
  - Styles: `src/design/lotr-v2.css` (round 2, under `.lotr .v2`), with `lotr.css` and `lotr-table.css` still serving
    round 1's Landmarks sheet, How to play and the views list.
- **The lab:** `/#/lotr-lab` lists the set situations (`lotrLabScenarios.ts`, each a seeded game played to its moment
  through the rules, tested): lobby, each chapter, Priya's turn, each of C1–C8, D1–D3 (danger), each of E1–E5. Add
  `&auto=1` to have the other seat play by itself, `&burst=N` to land N moves at once (catching up, M41).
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

## Design handoff, round 1: answers still standing

Round 1's spec numbers its decisions by section (A to K). These answers still hold; the rest is superseded by round 2.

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

## Design handoff, round 2 (`final_A/lotr/v2/`, route A): built, and what was read or added

Round 2 has no numbered spec: design's frame code (`v2/ui.js`, `frames-*.js`) gives every measurement, `v2/SCREENS.md`
and `v2/MOTION.md` the notes, `motion/beats.js` and `beats2.js` every beat's table. Built from those, every frame at
430 × 932, 390 × 844 and 375 × 667, and M1–M46 (M32 and M35 were folded by design into M30 and M34).

- **Built as drawn:** L1, L1w, OP1, CH1–CH3, T1 and the row rule (up to 3 in one row; 4 to 6 in two, larger half on
  top), PP1, O1, D1–D3, C1–C8, C2b, M1, P1, R1–R3, MN1, CU1, E1–E5; the art on every card, Landmark, backdrop and the
  map (generated from design's scripts, so exact); every beat at its durations, delays and easings, with design's order
  when several arrive together, and reduced motion as a 120 ms fade with ambient life stopped.
- **Kept from round 1 (no v2 frame for them):** the Landmarks tab's sheet (round 1's), How to play in the menu (MN1
  has only Back and Leave), the views list behind the 375 × 667 views button, and R1's row saying how many face-down
  cards taking the card turns over (the brief's "what must stay"; v2 shows it nowhere).
- **Read from design's notes, not drawn:**
  - The danger strip (M34) shows when anyone is 1 Race, 1 Region or 2 Quest steps from winning, the other player's
    danger first, after the move's beats have played. M33 puts D2's strip at a gap of 1: the M34 rule is the one built
    (asked). Strips for the cases not drawn (Frodo two steps from Mount Doom; your own Race) are worded like D1–D3.
  - The road: design's 15-point road can't show the Nazgûl more than 14 behind Frodo and Sam (at the start they are
    14 behind Frodo, who stands on its first space); they wait on the first space with the true "n apart" (asked).
  - PP1 (M38) shows when the other player's move did more than one thing (a Race or Skill card's own symbol counts as
    one) or anything on the map: after her card's flight (M16), or before a Landmark (no card to fly). 2.9 s, 1.2 s while
    watching; a tap closes it. Its words use the player's name, not "She".
  - CU1 (M41) shows when 3 or more of the other player's moves arrive at once; Watch replays at 2.5×, more than 12
    events gives the summary only. In our rules a player rarely makes 3 moves while you're away (asked).
  - M13: the kept token lands at the end of the bar's chips, so the bars now show Alliance tokens as 26 px seals.
  - M15 on the other player's phone: an ember sweep on their bar and "Again: Priya's turn" under it.
  - M11's glow blooms and fades back out (design's demo left it at 40 %, which no frame shows).
- **Added for the build:** a crowded bar collapses until it fits (chains, then choice cards, then all but one token,
  to "+n"): design's round 6 only collapsed chains below 430, and no text may be clipped. A read holds the beat queue
  (MAP_BEATS.md); if you play from a read while the other player's beats are still waiting, they jump to their end
  state first.
- **Design's slips, built as intended:** a taken slot in the layout uses `.mi.gone` (dashed); design's frame code
  writes the class `t-gone`, so its frames show solid outlines. At 430 the sixth or seventh lit brazier on the end
  screen covers the count beside it, in design's frames too (asked).

## Open

- **Questions for design (round 2), not yet sent:** the road before the Nazgûl reach it; the danger threshold (M33's
  gap of 1 or M34's 2 steps); a frame for the Landmarks tab; How to play in MN1; where the face-down count goes; CU1
  in a game where moves alternate; the end screen's count covered at 430; the 375 × 667 views list. The message is in `docs/briefs/lotr-round2.md`,
  "Round 2 questions".
- Play it on two phones: reconnecting mid-choice, the host leaving, a whole game.
- Home: its box is on More games (`moreOnly`).
- Every card's id, the face-down ones included, is in the shared room state (as in 7 Wonders Duel), and so is the
  discard that Barad-dûr and the Wizards choose from "secretly".
