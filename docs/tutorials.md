# Tutorials (Learn to play)

A short guided game on a game's real screens, on a local table against a scripted opponent. Nothing is written to
Firebase. Decisions: #257.

**State (2026-11-05):** Duel for Middle-earth's is built. Every other game shows "Not built yet". Next is Clocktower's
shared flow (role reveal, night, day, nominations and votes, the end), with Trouble Brewing as the example.

## Where it is

- **Home › Development tools › Tutorials** (for now), which opens `/#/tutorials`: every game, the built ones first, each with
  where it was left ("Left at step 6 of 21", "Done") and Start it over. It's a dev page (`LabPage`), not a designed
  screen. A Home or lobby entry point waits for design.
- **`/#/tutorials/lotr`**: Duel for Middle-earth's.

## How it works

- `src/tutorial/types.ts`: a tutorial is a `TutorialDef` (a start state and steps). Each step is one of:
  - `next`: read, then Next.
  - `move`: you make the move asked for; only the aim can be tapped, or anything when there's no aim (a choice sheet is up).
  - `watch`: the other player's scripted move; the guide shows before it, then steps aside while it plays.
  - `end`: Play on, Start again, or Done.
- A step's `aim` lists selectors in order; the first one on screen is drawn, with its own words and hint (the card,
  then the read's Play button once it's open). `accept` turns away any other move, and `done` says when the move is made.
- `useTutorial.ts`: the engine. The game screen reports when it has **settled** (no beats, opening, deal or sheet lowering:
  `onSettled` on `LotrGameScreen`), and a change of the table counts as unsettled until its beats start, so the guide
  never shows over a move about to play. Back works only between `next` steps (nothing to undo). Progress (the step
  and the table at its start) is kept in `localStorage` (`pg-tutorial-<game>`, `progress.ts`); any failure just starts over.
- `Guide.tsx`: the veil with a cut-out and a ring round the aim (measured five times a second, since things move under
  it), the tap guard (all taps, or all but the cut-out), and the panel on the other half of the screen from the aim. The
  panel is the game's own: Middle-earth's is `components/lotr/GuidePanel.tsx` (the popup's dark card, Caslon heading,
  amber Next; a slim one-line version over a choice sheet; it shakes once when a tap is turned away).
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

## Rules left

- A tutorial's moves go through the real rules engine, and a test plays its whole script: a rules change that breaks a step fails a test.
- The guide never shows while the table is playing something.
- Its look is the game's own; the Middle-earth guide was built without a design round at the user's ask (2026-11-05),
  so a design pass may replace it.
