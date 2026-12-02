# Tutorials (Learn to play)

A short guided game on a game's real screens, on a local table against a scripted opponent. Nothing is written to
Firebase. Decisions: #257, #261, #262, #545.

**State (2026-11-05):** Duel for Middle-earth's and the DC Deck-Building Game's are built in full, two parts each:
the basics, then the rest of the game to its end (#262). **2026-12-03 (#545):** every tutorial runs in one host
(`TutorialHost`) from a registry, and DC has a third part, Blackest Night. Every other game shows "Not built yet". Next is Clocktower's shared flow (role reveal, night, day,
nominations and votes, the end), with Trouble Brewing as the example.

Not the Helper: the first-game tips and What's new in a real room are in `docs/helper.md`.

## Where it is

- **Home › Development tools › Tutorials** (for now, the page's first item, shown to everyone), which opens `/#/tutorials`: every game, the built ones first, each with
  part listed under it with where it was left ("Left at step 6 of 21", "Done") and Start it over. It's a dev page
  (`LabPage`), not a designed screen. A Home or lobby entry point waits for design.
- **Middle-earth:** `/#/tutorials/lotr` (part one, `lotr.ts`) and `/#/tutorials/lotr/2` (part two, `lotr2.ts`).
- **DC:** `/#/tutorials/dc` (part one, `dc.ts`) and `/#/tutorials/dc/2` (part two, `dc2.ts`); each part does the base
  set, then Justice League Dark on a table of its own. `/#/tutorials/dc/3` (part three, `dcBn.ts`) is Blackest Night.
  Each part keeps its own progress (`game`: `lotr`, `lotr2`, `dc`, `dc2`, `dc3`, `duel`, `harmonies`).
- **7 Wonders Duel:** `/#/tutorials/duel` (`duel.ts`). **Harmonies:** `/#/tutorials/harmonies` (`harmonies.ts`).

## How it works

- **One host (#545):** `registry.ts` lists every game's tutorial: its parts (each a `TutorialDef`), its `rules`
  (`TutorialRules`: the scripted opponent `bot`, `freeBot` after the end, `myMove`, `normalize`, `ended`, the watch
  hint, and `tidy`, the screen's own settle write) and a lazy `kit` (`kits/<game>.tsx`, a `TutorialKit`: `fakeGame`,
  the `Table` the screen sits in, the game's `Panel`, the `ring` colour). `TutorialRoute.tsx` reads `#/tutorials/<id>[/<n>]`
  and runs the part in `TutorialHost.tsx`; an unknown game or part goes back to the list. `Tutorials.tsx` builds its
  list from the registry and opens the route itself, so a new game needs no route in `main.tsx` (its two old lines for
  `lotr` and `dc` now point at `TutorialRoute` too). A new game is: the script, its rules, a kit, a registry entry.
- **Scripts can't rot:** every move step of a new script has a `play` (the move a player following the guide makes,
  through the rules), and `registry.test.ts` plays each registered part through `replay.ts`: every move, the screen's
  tidy-up, the opponent's watch steps, each new table, the state through JSON as Firebase would. A broken step fails
  naming itself. Middle-earth's and DC's first two parts still have their own tests (`OWN_TESTS`).
- `src/tutorial/types.ts`: a tutorial is a `TutorialDef` (a start state and steps). Each step is one of:
  - `next`: read, then Next.
  - `move`: you make the move asked for; only the aim can be tapped, or anything when there's no aim (a choice sheet is up).
  - `watch`: the other player's scripted move; the guide shows before it, then steps aside while it plays.
  - `end`: Play on, Start again, or Done.
- A step's `aim` lists selectors in order; the first one on screen is drawn, with its own words and hint (the card,
  then the read's Play button once it's open). `accept` turns away any other move, and `done` says when the move is made.
  `until`: a move on the screen alone (opening a view), done once that selector is on screen. `table`: the step starts
  on a new table of its own (the next part, another set), the screen remounted. `place`: where the panel rests when
  it points at nothing (Middle-earth's win: at the top, clear of the end screen's words).
- The guide scrolls a single target into view when it's off the side of a row (Justice League Dark's hand scrolls
  sideways), and a step's aims run from the button that finishes the move back to the way there (Build ← the Landmark ←
  its tab ← the 375 views list; PLAY IT ← the card ← "← Hand" from the rack; PLAY ALL ← the last card, since PLAY ALL
  only shows from two cards up). An aim that's on screen nowhere leaves every tap turned away, so each step needs a way in.
- What a tutorial says about its screen: `passes` (a write that's the screen tidying up, kept at any step: DC's
  settle of an answered question, written once and never again, so turning it away stuck the table) and `hold` (things of
  the screen's own that the player taps away: while one is up the guide waits and every tap goes through).
- `useTutorial.ts`: the engine. The game screen reports when it has **settled** (Middle-earth: no beats, opening, deal or
  sheet lowering; DC: no beat; `onSettled` on each screen), and a change of the table counts as unsettled until its beats
  start, so the guide never shows over a move about to play. Each write is judged against the step as it is **now**
  (refs, not the render's closure): DC's Play All keeps sending with an earlier render's handler, and its late write once
  moved the tutorial back a step. Back works only between `next` steps on one table (nothing to undo). Progress (the step
  and the table at its start) is kept in `localStorage` (`pg-tutorial-<game>`, `progress.ts`); any failure just starts over.
- `Guide.tsx`: the veil with a cut-out and a ring round the aim (measured five times a second, since things move under
  it), the tap guard (all taps, or all but the cut-out), and the panel on the other half of the screen from the aim. The
  panel is the game's own: Middle-earth's is `components/lotr/GuidePanel.tsx` (the popup's dark card, Caslon heading,
  amber Next; a slim one-line version over a choice sheet; it shakes once when a tap is turned away). DC's is
  `components/dc/GuidePanel.tsx` (a Newsstand paper card with an ink edge and hard shadow, Bangers, gold NEXT; dark with
  a mystic edge in Justice League Dark; it wobbles when a tap is turned away).
- The screen runs on the lab's pattern: a fake `game` whose `updateRoomPaths` rebuilds the next table (`applyPaths`)
  and offers it to the tutorial.

## Duel for Middle-earth (`src/tutorial/lotr.ts`)

- **The table:** chapter I dealt from seed 1, then the front row swapped to (left to right): Priya's red and yellow,
  then yours in the order played: the red sword (free, Lindon or Arnor), Leadership (grey), the Hobbits (needs
  Leadership), the blue Sméagol card (needs Strength: 1 coin). You're the Fellowship and the host; your name is the
  one Home remembers. Priya is Sauron and moves first.
- **Priya:** her two planned cards while they're there, then the first card she can afford that isn't one of yours,
  else a discard; her choices are seeded. After the tutorial (Play on) she plays the lab's random moves.
- **21 steps:** the three ways to win (Races, Regions, the Quest, each pointed at in the sky), Priya's first move,
  the front row, four moves of yours with Priya's between, then fights, Alliances (explained only: chapter I has one
  card per Race, so a second can't come), the road's bonuses, coins and discarding, Landmarks, the danger strip.
- **Tests** (`lotr.test.ts`): the rigged deal, the whole script played through the rules (each move legal, affordable
  and accepted), Priya never taking one of your cards, a wrong card turned away.

## The DC Deck-Building Game (`src/tutorial/dc.ts`)

One tutorial, two tables (#261): the base set teaches the game, then Justice League Dark only what it changes.

- **The base set:** you're Cyborg, Priya is Batman, two seats from seed 4242. Your hand is three Punches, a Kick and a
  Vulnerability; the five under it put Lasso of Truth in your next hand. Priya holds Bane. The Line-Up: Super Speed,
  Catwoman, Robin, Supergirl, Batmobile.
- **Its steps:** the goal; your hero; your hand; play the Kick (6 Power with Cyborg's +1); Play All; Power; to the
  rack; the Line-Up; buy Super Speed; buy a Kick; Super-Villains; END TURN; Priya's turn, whose Bane attacks you and
  you block with the Lasso; she buys; your deck comes round (the discard shuffled in); your second hand; your call (buy
  what you like, END TURN); how the game ends.
- **Justice League Dark:** a night table of its own (`table: dcJldStart`), Doctor Fate against Zatanna; your hand a
  Mystic Ritual, two Punches, Sealed Defense and a Vulnerability. Characters; Mystic Ritual and Surge; a Punch; Sealed
  Defense, Transformed into Defend for 3 Power (the takeover is tapped away before the guide goes on); the score pile,
  and Doctor Fate's draw for the Seal; Weaknesses at −2 and Nemeses (explained only); the end.
- **Priya** (`dcPriya`): plays her hand, buys the dearest card she can afford, ends her turn; answers her own questions
  plainly, and settles her attack once you've answered (in a room her phone does that). After Play on she carries on.
- **The hooks it added:** `data-dc` on PLAY ALL (`playAll`), both END TURNs (`endTurn`), the cover's PLAY IT or BUY
  (`action`) and the recap (`recap`); `onSettled` on `DcGameScreen`.
- **Tests** (`dc.test.ts`): both parts played through the rules, each move accepted; 6 Power; the defend prompt with the
  Lasso in hand; Super Speed back in the deck; the Surge past five; Sealed Defense in the score pile, Defend and
  Doctor Fate's card in hand; a wrong card turned away; Priya waiting while you have a question.
- **Left as it is:** no Play All in the Justice League Dark part. Doctor Fate's draw puts a Punch in hand mid-Play All,
  and Play All keeps trying to play it on the next reading step, so the panel was nudged without end.

## Middle-earth, part two (`src/tutorial/lotr2.ts`)

Two tables reached through the rules (seeded play from part one's start until the chapter is dealt, then your turn),
then rigged: the two open cards swapped in, each player's cards, coins, Quest, tokens, units and Fortresses set.

- **Chapter II:** the red axe, free by the sword you played in chapter I (two units, Mordor or Rohan: in Mordor they
  fight Priya's two); the second Hobbits card, free by the pot, and the Alliance tokens it brings (keep one); Minas Tirith
  built from the Landmarks view (its unit goes to Gondor by itself, the only choice); Fortresses.
- **Chapter III:** you're in six Regions, Rhovanion is Priya's, and the danger strip says so; a purple card (remove a unit,
  take two coins); Priya's turn; the red dragon card into Rhovanion, the seventh Region: you win at once (E4).
- **Tests** (`lotr2.test.ts`): both open cards free by their chains; six Regions with the strip up; both chapters played
  through the rules to a win by all seven Regions.

## DC, part two (`src/tutorial/dc2.ts`)

- **The base set, later:** Superman (+1 for each different Super Power). The Watchtower (a Location: your first Hero
  each turn draws), Catwoman, Heat Vision destroying the Vulnerability, Super Strength, Ra's al Ghul defeated. At the end
  of the turn Lex Luthor turns over; his First Appearance gives every player a Weakness for each Villain in the
  Line-Up (the guide waits behind the takeover until you tap OK, then explains). Priya's turn; Lex defeated, the last
  Super-Villain: END TURN ends the game, the final count plays (the guide waits for it), then the end screen.
- **Justice League Dark, later:** Doctor Fate. Myrra (Ongoing: +1 Power for each Seal), Soul Siphon (Surge, then
  Seal a card from the Line-Up; Doctor Fate draws Khalid Nassour), Shazam! Reverting into Billy Batson (from the score
  pile into your discard pile), a Weakness sent back by discarding the two Vulnerabilities, the rest played, Hecate
  defeated and her Reward Sealing the top two cards of the main deck.
- **Tests** (`dc2.test.ts`): the Watchtower in front of you, the Vulnerability gone, enough Power for each villain, Lex's
  Weakness, the game ended, Shazam! Sealed and Billy back, the Weakness returned, Hecate and her Reward in the score pile.

## DC, part three: Blackest Night (`src/tutorial/dcBn.ts`)

- One turn as Hawkman on the base set with Blackest Night added: the discard gauge (four in the pile, Threshold at
  seven), Ganthet surveilling three into the pile (+3, the pile to seven), Threshold on, Lyssa Drak drawing two, Martian
  Manhunter Rising from the pile for the Vulnerability (Hawkman +1 and a card) and coming back as his Black Lantern
  side, Black Power Battery destroying the pile's Vulnerability into the Crypt, the rest played (the Black Lantern's
  attack on Priya), END TURN, Priya's turn.
- **Tests** (`dcBn.test.ts`, on the replayer): the pile at seven and Threshold on, Lyssa's two cards, the Black Lantern
  in hand, the Vulnerability in the Crypt, your turn back.

## 7 Wonders Duel (`src/tutorial/duel.ts`)

- Age I against Priya. The Wonder draft is played for you (Piraeus among yours) and the front row is rigged: Lumber Yard,
  Tavern, Theater, Altar, Guard Tower, Scriptorium. You take Lumber Yard (goods), the Tavern (4 coins), the Guard Tower
  (then the war tab), the Scriptorium (then the science tab), look at your Wonders (the cities tab), build Piraeus with
  a card tucked under it (buying the goods you lack at 2 each), and its Play again gives you a turn to sell a card.
  Priya leaves your four cards alone: she builds what she can afford, else sells.
- **Hooks:** `data-duel` on the lifted card's Take, Build wonder and Discard buttons, each Wonder in the picker
  (`wonder:<id>`), the picker's Build button (`confirm`, aimed only once enabled) and the two plates (`plate:me`,
  `plate:them`); the front row's `data-front` and the tabs' `data-tab` were already there. `DuelGameScreen` reports
  `onSettled` (idle, no Age change, nothing being watched, no war hold).
- **Panel** (`components/duel/nile/GuidePanel.tsx`, Claude's design): a plum glass plate with a gold line, a Georgia
  heading, the amber Next and a gradient progress line; the ring is the same amber.
- **Tests** (`duel.test.ts`): the rigged row; the free cards and the Scriptorium at 2; Priya leaves yours; the pawn
  moves; Piraeus costs 6 coins and plays again; the sale is worth 3.

## Harmonies (`src/tutorial/harmonies.ts`)

- Two turns against Priya, side A. Turn one: a dish of water and two fields, laid as the Flamingo's habitat in the
  middle of the board; the Flamingo taken from the row and its animal put on the water. Turn two: a trunk with foliage
  on it (a tree) and a mountain. The dishes are rigged and turn two's three tokens are moved to the top of the bag (taken
  from further down, so the counts stay true); Priya takes a dish other than the one you need, then plays as the bot.
- **Hooks:** `data-hm` on the dishes (`dish:i`), the row's cards (`card:<id>`), held cards (`held:<id>`), hand tokens
  (`token:i`), board spaces (`space:i`, with `data-mark` carrying the screen's legal/animal marks), End turn, Take this
  card and Place its animal. When the token a step needs isn't the chosen one, the token is aimed first and the space
  only once it is chosen (`:has()` on its `aria-pressed`); the water is aimed for the animal only while it is lit.
  `HarmoniesGameScreen` reports `onSettled`, and its own bot stands down in a tutorial.
- **Panel** (`components/harmonies/GuidePanel.tsx`): the design system's raised plate in the Harmonies lamp, the Bodoni
  heading, PrimaryButton and SecondaryButton; the ring is the lamp's accent.
- **Tests** (`harmonies.test.ts`): the habitat fits the board, the Flamingo can move in after turn one, the tree and the
  mountain.

## Plan: one host for every game (#96, Fable plan, 2026-11-12)

Step (1) built (#545): the host, kits, registry and replayer above; step (2)'s Blackest Night built; 7 Wonders Duel and
Harmonies built (#547, Claude's panels, the user's ruling of 2026-11-13). Next: War of Light, then Skull and Clocktower
Trouble Brewing.

- **New:** `src/tutorial/TutorialHost.tsx`, taking a `TutorialKit` (`parts`, `normalize`, `bot`, `freeBot`, `myMove`, `fakeGame`, `Screen`, `Panel`, `ring`, `theme`), and `src/tutorial/registry.ts` (gameId to a lazy kit and its parts; routes `#/tutorials/<id>/<n>`). Additions to `types.ts`: `seat?` and `clock?: 'frozen'`.
- **Scripts cannot rot:** a shared replayer `src/tutorial/replay.ts` plays each script through the real rules functions in a Vitest test per game, plus a generic `registry.test.ts`.
- **Order:** (1) refactor to `TutorialHost` with LOTR and DC ported, tests unchanged; (2) Blackest Night, then War of Light; (3) the Rework, Origins; (4) scripts and replay tests for every other game as pure data, ahead of any UI. After design briefs (the panel look per family: lamp games, Clocktower, Duel, Harmonies; the entry point and list; hidden-role and multi-seat presentation): Duel, Harmonies, Skull, Clocktower Trouble Brewing (then Bad Moon Rising, Prey), then Spyfall, Fake Artist, What On Earth, Two Rooms. Effort: most are M; Clocktower TB is L; Spyfall, Two Rooms and Skull are S.
- **Open questions, with defaults:** send the three design briefs while the engine, DC family, scripts and tests are built; talk-only games get a short guided round; Clocktower plays one fixed seat (a Townsfolk with a night action) and evil's view is explained in `next` steps.

## Rules left

- A tutorial's moves go through the real rules engine, and a test plays its whole script: a rules change that breaks a step fails a test.
- The guide never shows while the table is playing something.
- Its look is the game's own; the Middle-earth and DC guides were built without a design round at the user's ask
  (2026-11-05), so a design pass may replace them.
- A screen's own writes either pass (`passes`) or wait (`hold`); never turn away a write the screen won't send again.
