# Tend (IV Studio, flip-and-write)

On the More games shelf (`moreOnly`, hue 170). Not wired into a room yet: only the printed data and the rules engine
exist. Source photos and the rulebook are in `A:\claude-work\tend\` (not in the repo). The user owns the real game.

## What is built

- **Printed content** (`src/data/tend/`, schema `src/types/tendData.ts`): items and the commissary (`items.ts`), task
  cards (`tasksA.ts`, `tasksB.ts`), objectives, neighbor cards, the five fishing grids, and the two sheets
  (`sheets.ts`): the 107-square farm grid and what is printed on it, the dice faces, the chop/mine/neighbor tracks,
  every cost area (trellis, animals, upgrades, bridge, energy bars, nine special projects, nine badges), the cargo
  manifest (8 rows x **12** columns, three stalls of four) and its row tasks and stall values.
- **Engine** (`src/utils/tend/`), all pure, state in and state out, state type `src/types/tend.ts` (`TendSheet`,
  strings and maps only so Firebase keeps it):
  `tendShapes` (polyomino placement), `tendAreas` (crossing out cost boxes, lines, unlock counts),
  `tendFarm` (till, fences, trellis, plant, water, growth, animals), `tendSheet` (fresh sheet, tracks, neighbor gifts,
  energy bars, actions per task, selling and placing goods, row tasks, stall/badge/neighbor scoring, the metrics a task
  card asks about), `tendConditions` (reads a card's printed condition text, AND/OR included, against those metrics).

## Rules as built

- No storage: a gained good is spent at once (cross a slot, sell for coins, place in the manifest, gift a neighbor).
  A slot takes a good by item id; `wild` (Buyback) fills any item slot of a badge, never a coin slot.
- A cost line gives its reward once when fully crossed; `exclusive` areas (Lures) allow one line only.
- Dice faces: a face with a white symbol gives the die's good when a tick reaches it (growth phase or watering).
  Crops end in X (die returns), animals in a reset to 1. Crops: S 2x2, M 3x3, L 4x4, berries 2x2 on a trellis.
- A fence is a marked square; an animal block is fenced when its open surroundings never reach the farm edge, walking
  square to square (so fences meeting at corners still close it).
- Stalls: each box is 1 point except boxes of the stall's family, worth its printed value (this copy: farm 0, farm 2,
  fish 0). Neighbor: 3 per crossed box the neighbor's matching track lacks. Badge: two completed lines; the Seasoned
  Explorer doubles one.

## Unconfirmed (compare with the physical sheets)

- Icon ids are guesses; family, coins and shape on the commissary row are authoritative. Mapping used for goods:
  egg = `tiny-orange-sprout`, yarn = `purple-flower`, milk = `white-bucket`, berries = `blue-bird`, fruit =
  `pink-lotus`, pumpkin = `orange-nest`, copper = `orange-rock`, iron = `purple-crystal`, red/purple blueprint =
  `red-card`/`purple-card`.
- Badge line contents and medal kinds (read from a steep photo), upgrade costs where a bracket joins the rows (read
  as "all boxes"), which dice faces give goods, the printed fences on the fresh farm sheet (seven, from the photo;
  the rulebook drawing shows more), and whether stall values vary between print runs.
- "Projects completed" counts special projects plus badge lines; "animals owned" counts animals bought.

## Objectives and scratch-off cards

- `tendObjectives.ts`: one scorer per objective card (`objectiveScore(id, sheet)`). The sheet keeps `goods` (item id and squares of every placed good, `placedGoods()`) for the size, stall-spanning and empty-area cards.
- `tendScratch.ts`: `generateScratchCard(seed)` (7x7 woods and mines, a route to the bottom), `canReveal`, `reveal` (reward, level up, extra actions, geode, unlocks Lake/Grotto at the bottom row). Cost: 1 action in rows 1-3, 2 in rows 4-7.
- Unconfirmed readings: a "type of good" is a family; an "edge" is a square on the manifest rim; "neighbor request completed" is a crossed neighbor-track box; a "medal" is a completed badge line; empty areas join side to side; where the scratch halves split (rows 3/4), the reward mix per half, what a mushroom gives (nothing yet), and the geode roll.

## Round loop

`tendRound.ts`: `TendGame` (shared: round, face-up cards, decks, objectives), `newTendGame(rand, advanced)`, `nextRound` (round 2-12 setup: 3 task-deck cards + the top of each season deck; `scoreSeason` set at rounds 6, 10 and after 12), `drawNeighborPair`, `validTaskChoice`, `finalScores` (seats in table order; 2 players are each other's both neighbors; solo scores 3 per neighbor box). Per-player state to store at room wiring: `doneRound`, season points for each scoring.

## The room

`tendLogic.ts` (state type in `src/types/tend.ts`): each phone writes only its own `players/<id>/*`; the host writes `table`. Moves: `startTend` (deals the table, a scratch-off seed and a two-card neighbor hand each), `chooseTasks`, `setSheet` (after any engine move), `finishRound`, `advanceRound` (host, once `everyoneDone`). Registered in `gameDefs`, `useGame` (`tendMove`), records adapter, spectator view and `database.rules.json`.

## Next

Deploy the database rules (`firebase deploy --only database`), neighbor gifting and choosing which neighbor card to keep, Home entry and lobby (`docs/adding-a-game.md` steps 3-4), lab page, the play screens, bots.
