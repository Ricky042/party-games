# The Lord of the Rings: Duel for Middle-earth

Repos Production, 2024 (Antoine Bauza and Bruno Cathala): 7 Wonders Duel's card layouts with a war for Middle-earth
on top. Two players, the Fellowship and Sauron. Base game only (not the Allies expansion, not the Grond and Shire
promo tiles). Beside Home's stack (since 2026-10-28, in Wingspan's place). Decisions: #186 to #192.

**State (2026-10-31):** the motion lab, every move of the other player told in the popup, a table that stands still and the second polish list are built (see "After round 3"). Before that (2026-10-28): round 2 built from design's handoff (`design_handoff_party_games/final_A/lotr/v2/`, local,
"route A"): every screen redrawn at 430 × 932, 390 × 844 and 375 × 667 with drawn art on every card, Landmark, the map
and each backdrop, and the motion M1–M46. Then the user's first playtest list (33 points): the fixes and the user's
own calls are built (see "After round 2"), the rest is a message for design (`docs/briefs/lotr-round3.md`, not yet
sent). Checked in a browser at all three sizes. Not yet played on two phones.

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
  - `art/`: `design.js` is design's scene kit, the 49 card scenes, the 7 Landmarks, the world backdrops, the map's
    terrain and the 18 Alliance token pictures (`art-v4/alliance-art.js`), **generated** by `node tools/lotr-art/build.mjs` from the handoff (design's scripts run against a local
    stand-in for `window`; don't hand-edit). `art/index.tsx` renders them (`CardScene`, `LandmarkScene`, `AllianceScene`, `World` with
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
- **The motion lab:** `/#/lotr-lab` (also Home › Development tools › Motion labs): the real screen on a local table with a panel
  (`MotionLabPanel.tsx`, shared with 7 Wonders Duel's). Pick a move of Priya's or a row situation (`LOTR_MOTION`) and ▶ Run
  plays it through the rules; or any set situation (lobby, each chapter, each of C1–C8, D1–D3, E1–E5), to play by hand.
  Watch from either seat, at half speed; the other seat answers its own choices, and can keep playing. All tested.
- **One situation, no panel:** `/#/lotr-lab?s=<id>` (and `&seat=opponent`) for browser checks. Add `&auto=1` to have the
  other seat play by itself, `&burst=N` to land N moves at once (catching up, M41).
- **The layouts** are 7 Wonders Duel's Age I, II and III structures (`src/components/duel/shapes.ts`, shared): the
  rulebook's chapter diagrams match them slot for slot, face-up rows included.

## Where the data came from

- **The cards:** the publisher's one-page card overview (`lotr_duel_-_overview_cards_age_1-3.pdf`, the user's
  download), read at 400 dpi. Cards have no printed names; `art` describes each picture.
- **The rules, the map, the Quest track, the Landmark and token effects:** the official rulebook and player aid
  (rprod.com, English, 2024).
- **Not checked against a physical copy**: the user doesn't own one.
- **Landmark costs and effects:** as printed on the tiles, six skills each, read from a BoardGameGeek overview (the
  user's upload, 2026-11-02) and the publisher's press-pack picture of the tiles, which agree on all seven (#226).
  The effects on the tiles match what was built.

## Looking around during a choice

Every choice sheet (C1–C8) has "Look around" on its top edge (#227; the user's call, not one of design's frames). The
sheet lowers but stays mounted (`LookAway` in `ChoicesV2.tsx`), so what's selected in it is kept. Every view, read and
sheet can be opened meanwhile, but nothing can be played. "Your choice" brings it back: beside the tabs, and in your
bar at 375 × 667, where the views have no tabs (their back arrow returns to the table first).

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
- **K:** Bree places a Fortress and 2 Units in Arnor and makes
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
- **Since changed by the user:** see "After round 2" below (the road, card faces, reads, taken slots).
- **Read from design's notes, not drawn:**
  - The danger strip (M34) shows when anyone is 1 Race, 1 Region or 2 Quest steps from winning, the other player's
    danger first, settling after the move's beats have played; through them the strip as it stood stays up (see "After round 3"). M33 puts D2's strip at a gap of 1: the M34 rule is the one built
    (asked). Strips for the cases not drawn (Frodo two steps from Mount Doom; your own Race) are worded like D1–D3.
  - The road: superseded by the user's 29-space road (see "After round 2").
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
- **Design's slips, built as intended:** at 430 the sixth or seventh lit brazier on the end screen covers the count
  beside it, in design's frames too (asked).

## After round 2: the user's playtest list (2026-10-28)

The user's own calls, built (design is told in `docs/briefs/lotr-round3.md`, "Already changed"):

- **The road is the whole track,** 29 spaces (`ROAD_N = 28`): the Nazgûl start on the first, Frodo and Sam halfway,
  Mount Doom at the end. Frodo and Sam carry the Nazgûl along, so the Nazgûl stand `gap` behind them. Each character's
  bonus spaces (3, 6, 9, 12 of its own steps) are the diamonds: Frodo and Sam's fixed at 17–26, the Nazgûl's moving with
  them. The counts under the road roll as the hop lands, and "n apart" keeps clear of "n to Mount Doom".
- **Card faces:** the picture runs to the card's edges (no cream frame); a red card's regions sit in its plate beside
  the units; the cream foot is the cost alone, laid out clear of the price badge. In R1 (`wh="fit"`) the cost marks
  grow to 40 px, the plate to 72, the chain circle to 54, and a card with no cost has no foot. The price badge shows
  on the other player's turn too, over a veil instead of the card fading (the chain circle, which overhangs the card, dims with it). In OP1 each token flips from its back (the undrawn slate token) to its side, the side showing only once the flip is edge-on. Design's sword chain mark was open at the
  tip; redrawn closed in the same strokes (`marks.ts`, asked).
- **Colours follow the side, not the viewer:** the Fellowship's token, units, flames, brazier marks, Regions, label rings,
  fortresses and counts are amber; Sauron's are ember, on both phones (`sideLit`, `flameCol`, `mapCol` in
  `Card.tsx`, `sidePattern` in `MapV2`). Design had yours amber and theirs ember. A blue fire for the Fellowship
  was tried and dropped the same day (`.bowl.b` and the end screen's recolouring are still there, unused). UI accents (your turn, prices, the road's
  gap line, danger) keep amber. Every flame is one size (design drew Sauron's smaller), and the lobby's two seats
  stand level (design raised the right one 4 px).
- **Taken slots** leave nothing in the layout (design drew a dashed outline). **Any face-up card** in the layout opens
  R1, read only while it's covered.
- **A read flies its card out of the row, leaving its space empty** (nothing slides: the user's call, #197, replacing
  the others closing up), and flies it back into the same space on close, R1's face crossfading into the table's (the
  table's face drawn exactly as the row draws it, tab included), coming to rest exactly on its slot (no 1.03 landing)
  and handing over when its flight's animations finish (not on a timer). The slot is measured where it rests,
  ignoring the 96 % press (#198). The chapter openings (M30) lift 40 px and fade out fully before they go.
- **Danger with the Eagle:** every Race still missing is named ("Ents or Dwarves") and its braziers ring. Frodo and
  Sam's strip reads "2 steps from Mount Doom" so it fits at 375.

Fixes (bugs, built without asking):

- The first frame of new events now shows the state before them (`useBeatsV2` sees them while rendering): before,
  one frame of the new state started animations that ran back, so the road token jumped forward and back, counts
  ticked early and front cards slid and back.
- The read's card, and C4's sheet, stay up until the beat's own piece replaces them (`handOff`), however long the
  table takes to answer; the read's card holds still once it's leaving.
- A first skill card flies to where the skills chip will open, not to the coins; a coin card's coins leave as the
  card arrives mid-screen, without a pause.
- Map labels: round 1's `.us` rule (a red triangle drawn with borders) hid every unit count and drew stray triangles.
  Units now land on the label's count, which rolls as each lands (design's M6); a fortress pops in the label where it
  stays; a moving unit leaves one count and joins the other. M36's wipe only plays when the Region's holder as this
  phone shows it changes (a fortress Priya builds where your units stand changed nothing, and wiped).
- When the front cards change rows the sky, road and structure glide with them (360 settle at 200) instead of jumping.
- Chapter I's opening follows OP1 with no fade (the table showed between them); the lobby's blank tokens no longer
  move the names down.

## Design handoff, round 3 (`final_A/lotr/v3/`): built in stages

Design's answers are in `v3/ROUND3.md`; its code (`ui3.js`, `frames-v3.js`, `motion/beats3.js`–`beats7.js`, later files
overriding earlier ones) is the source. One standing difference: design drew the Fellowship blue (`#6AA6EA`); the user
kept it amber (2026-10-28), so wherever v3 says blue the app uses amber.

**Stage 1, cards and layout:**

- **Reveals n** (item 2, M48): a dark tab centred on a front card's top edge counts the face-down cards taking it turns
  over (`revealsIfTaken`); none, no tab. Rows are 28 apart (from 16) so the tab clears the badge above. R1 has no tab.
  On a take the tab's card-back mark flies to each card it names and they turn at 540 (the reveal event is played
  inside the take's beat); the tabs left re-count at 840, popping in or shrinking out.
- **The layout at a glance** (item 4): a face-up mini shows its plate's mark in the strip left visible at its top
  (`Glyph`); each row keeps at least 13 px (11 at 375), the minis growing shorter and the stack reaching into the sky's
  foot to make room.
- **Discard burns** (M47, replaces M4): the card burns from the top down under an ember line with sparks; its coins
  rise out of the burn onto your coin from 260.
- **Her turn** (M57): each front card's veil fades in 30 apart, left to right, and lifts the same way.
- **A card with no cost** (item 11): no foot; with a badge its plate grows 11 px so the badge never covers the mark.
- **The sword chain mark** is design's v3 drawing (blade, guard, grip, pommel).

**Stages 2–4, the road, the map, the views and sheets** (`RoadV3.tsx`, `MapV2.tsx`, `BeatSheetV2.tsx`, `ViewsV2.tsx`):

- **The road** (item 9b, M58): only what is still ahead of the Nazgûl shows; the track behind them falls away and the
  rest stretches to the width, down to the last 14 spaces. Plain spaces are 2 px dots ahead of Frodo and Sam only; the
  gap line stands for the spaces between the two. Tokens are 28 px (26 at 375). In our rules Frodo and Sam carry the
  Nazgûl, so when they walk both tokens stride together (design drew only Frodo moving) and the Nazgûl's diamonds,
  which lie their remaining steps ahead of them, are carried too; once the Nazgûl land, M58 drops the track behind them.
- **The walk** (M52, replaces M9): stride by stride (170 ease-in-out and a 50 beat), the gap line growing with it, dots
  eaten, a reached diamond flashing; the counts roll once, on landing. One beat for the whole walk.
- **Bonus spaces** (item 10): a mark above each diamond in its side's colour (coin, unit, another turn, struck-out
  fortress), faded once taken; dropped at 375. Tapping the road (a 56 px band) opens RD1 (M54): the whole track and a
  table of the four rewards with "taken" or "in n" for each side. M53 (replaces M10): the reached mark lifts and flies to
  where it pays (a coin to your coin, a unit and a fortress to where their choice will rise, another turn to the bar).
- **The map** (item 7): the label is a flag in the holder's colour (dark outline for nobody), a 7 px band of that colour
  runs inside the Region's border, fills are stronger (the Fellowship's dots in amber). Units stand as pieces under the
  flag (3 a row, up to 6, then "+n"); each fortress is a keep on the flag's left ringed in its owner's colour. Labels
  are anchored at the flag and kept inside the map. The map tab has no dashed outlines, only the chosen Region's.
- **C1** (item 8, M56): the other Regions sink under a 62 % veil; the allowed ones get a dashed cream outline and an
  outcome chip (join yours, arrive, fight) that pops in, 80 apart; nothing is chosen until a tap (C1b, the button reads
  "Choose a Region"), unless only one Region is allowed. With any Region allowed, only the chosen one has a chip.
- **C2b**: a dotted trail with an origin dot and a target ring, no arrowhead.
- **The map beats** (beats7.js, "pieces", the user's pick): M6 the pieces shuffle and the new ones drop in with dust;
  M7 yours drop in at the edge, each pair marches to meet, leans and tips over, the survivors regroup; M50 = M8 one piece
  is picked up and carried along the trail, the dots lighting, then set down (and the face-off if hers stands there);
  M5 the tile slams down, tips back as the keep rises, the pieces hop out; M51 = M36 the new holder's colour washes out
  from where the last piece stands and the flag is lowered and the new one raised; a Region left empty fades its flag
  to neutral and flashes white. Removing a unit or fortress (not redrawn) shrinks it with a flash, as before. The
  beats play on overlays in the map's own box and hand over to the end state in the same commit.
- **LM1** (item 1, M55): the fourth tab is a full view of the face-up Landmarks as landscape cards (picture, name on a
  scrim, what it gives, its skills, a "For you" badge), the fortress surcharge said once at the top, and Built chips
  below (two a row; design drew one row). Tapping a card or a chip opens R2. Design drew the marks for six of the seven
  Landmarks' gifts; Barad-dûr's card from the discard is a card back with an arrow and the Grey Havens' token is a seal
  with the Eagle (built, asked).
- **VW1**: at 375 the views button opens a short list (the map with its count, Everything played, Landmarks with three
  tiny pictures and "from n coins"); Landmarks opens LM1 with a back arrow.
- **C4** (item 6, M49): each token is a tall panel, the top half the token's own picture (design's art-v4
  Alliance handoff, `final_A/lotr/art-v4/`, local: 18 Nightfall pictures, one per token, so two of one Race never
  match), the seal on its edge. The panels rise, the seals drop in, a light glints across the chosen seal, the pictures drift. **M13**:
  the other panel sinks, the kept seal lifts out of the sheet itself and flies to just after the last chip in the bar,
  the sheet lowers under it.
- **MN1** (12b): How to play stays, with a book mark, Leave set apart. **E1–E5** (12d): no "Won" pill.
- **CU1** (12c): while the app is in the background the beats wait; back in it, two or more of the other player's moves
  open the summary (one plays as PP1). A batch of two or more at once (a reconnect) does too.
- **12a**: the danger strip stays on M34's rule (as built).

## After round 3: the user's polish list (2026-10-31)

The user's own calls, built (none of it is in design's frames):

- **Every move of the other player opens the popup** (PP1), any colour, discards too, for its full 2.9 s: the card flies
  from its slot into the window (as a read's does, leaving its space empty) and, when the popup times out or is tapped,
  flies on from the window to where it goes (a discard burns where it stands in the window). This replaces M16's lift and
  M38's "only a move that did more than one thing". A new event doesn't cut the popup short (the other player picking a
  Region a second later), and the opening holds it. A red card's popup, its Region not chosen yet, says what's on offer.
- **The table stands still** (`tableGeom`): the sky, road and structure always stand as for two rows of three, on every
  turn. Four to six front cards take two rows; three or fewer float in one larger row in the middle of the same space
  (two and one larger still). A danger strip takes its band from the cards (they shrink), not from the frame, and the band
  stays reserved through a move's beats.
- **No 2 × 2 → 3 × 1 → 2 × 2** (`frontPlan`): once a take has played, the rows are laid out for the move's result, so a card
  it turns over has its place held. A take that reveals one card never reorders anything: that card always lands where
  the taken one was. Otherwise the others slide once, straight to their new places in left-to-right order. Rows change
  only when the result needs it (four cards, nothing revealed: three in one row).
- **Rings are always drawn one by one,** on cards and in the layout (design wrote "3" and a ring above two).
- **The layout's red strip** shows its Regions after "1⚑". On the smallest minis (375 × 667) there's no room for the flag too: the
  count and Regions stay.
- **Every chapter deals, the first too:** under chapter I's opening the layout waits unseen, it deals once the opening has
  gone, and the other player's first move waits for that (`firstDeal`).
- **A chapter deals face down:** every mini flies in showing its back, and the face-up ones turn over as they land (one
  animation for the flight and the turn, or the turn's hold stops the flight). A mini revealed mid-chapter shows its back
  until edge-on, too. The chapter beat lasts until the deal has played, and no event cuts it short: ending it sooner
  brought the whole new table up for a moment before its deal.
- **A card joining the row flies down from its mini** in the tree, on either phone, replacing M2's rise: after its turn if
  it was face down, straight away if it was face up already (those have no reveal event). The chapter's own deal keeps M31.
- **"Reveals n" goes with its card:** on a card that's moving, the tab changes as it sets off and slides with it. Only a card
  that stays still keeps M48's re-count at 840.
- **Changing tabs:** the new view fades in rising 16 px (320 ms), longer than design's M27 (180 ms after an 80 ms wait), which read as a blink on the phone (#211).
- **Closing a read of a covered card:** its place in the tree stands empty during the read. The whole card flies up, shrinking
  and crossfading into its mini, to rest clear above the minis over it (so it never slows down in front of them), falls until
  it touches their top edge, then slides in. It travels in a window (`tuckPath`) that closes to their top edge, rings and rounded corners included (`ringOf`), while it's clear above them, then stays still.
- **The enemy's bar** has its line along its top as well as its foot.
- **A long name gives way first** (`PlayerBar`): it shortens with "…" down to a minimum, and only then do the chips collapse.
- **The dot on a brazier both sides hold** is the other side's colour: amber on Sauron's phone, ember on the Fellowship's.
- **The other player's Alliance tokens** (#230): after the move's popup, C4 opens on this phone too, read-only ("Priya is choosing"; what they lean towards isn't shared, only the options). When they keep one, the sheet reads "Priya keeps Hobbits", the kept panel takes the ring and the others dim for PP1's 2.9 s (a kept token's own beat, `keepTell`; Continue moves on), then M13 plays from the sheet as it does on the chooser's phone. If they answered before the window could open, or you're on another tab, it shows the kept token when you're back on the table. Look around works here too; the way back reads "Their choice". This replaces M13's seals rising over the table on the other player's phone, which remain only as a fallback.
- **The danger strip stands still** from move to move, its number rolling: it wipes in only when a new danger appears (not
  on coming back from another tab), and its band and brazier rings stay too.

## The tutorial

Development tools › Tutorials, in two parts: `/#/tutorials/lotr`, chapter I with a rigged front row, four guided moves,
then the chapter to play on (#257); `/#/tutorials/lotr/2`, chapters II and III (chains, an Alliance, a Landmark, a purple
card, the danger strip, a win by all seven Regions, #262). The screen's parts for it: `onSettled` on `LotrGameScreen`,
`data-play` on R1's Play button, `data-build` on the Landmark read's Build, `data-view` on the 375 views list. Read
`docs/tutorials.md`.

## Open

- **Watching (decision 338):** `utils/spectate/boards/lotr.ts` and `screens/watch/LotrWatch.tsx` give a watcher the real table, read-only (face-down cards stay backs; see `docs/rooms.md`). Not yet tried against the live database.

- **Card art round 4:** art-v4 also holds six sample styles for brighter card art (`LOTR Art v4.html`); once the user
  picks one, design paints the whole deck in it.
- **Round 3, not yet seen on a phone:** M53 (a bonus paying) and CU1 (returning to the app) were not filmed.
- Play it on two phones: reconnecting mid-choice, the host leaving, a whole game.
- Home: its box lies beside the stack, where Wingspan Pocket's placeholder was (#192).
- Every card's id, the face-down ones included, is in the shared room state (as in 7 Wonders Duel), and so is the
  discard that Barad-dûr and the Wizards choose from "secretly".
