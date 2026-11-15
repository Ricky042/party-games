# Tend (IV Studio, flip-and-write)

Off Home, on the All games screen only (`moreOnly`, hue 170). A room game (1-6 players, solo test mode works) with a lobby, a lab and the sheets play screen (field, ledger, cargo); task choosing is built; bots are not. Source photos and the rulebook are in `A:\claude-work\tend\` (not in the repo). The user owns the real game.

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

`tendRound.ts`: `TendGame` (shared: round, face-up cards, decks, objectives), `newTendGame(rand, advanced)`, `nextRound` (round 2-12 setup: 3 task-deck cards + the top of each season deck; `scoreSeason` set at rounds 6, 10 and after 12), `drawNeighborPair`, `validTaskChoice`, `finalScores` (seats in table order; 2 players are each other's both neighbors; solo scores 3 per neighbor box). Per-player state to store at room wiring: `doneRound`, season points for each scoring. After round 12, `nextRound(12)` goes to round 13 (`FINAL_NEIGHBOR_ROUND`): no task cards, season 3 not yet scored; players take their last gifts, then the host's "Score the game" (`advanceRound` at 13) scores season 3 and ends the game.

`tendNeighbors.ts` (pure moves on the room, tested): `giftCard`, `claimGifts`, `drawOffer`, `pickOffer`, `swapCard`, `finishNeighbor`, `pendingGifts`, `neighborOf`. `hand[0]` is the card beside the left track, `hand[1]` the right; `''` is an empty place. Round 1: each player draws 2 and keeps 1 per track (the other is discarded); `startTend` deals no neighbor cards. Giving a card crosses `bonus` boxes of that track at once (goods go to the In hand tray), blanks the place and writes `cardId@round` to the giver's own `gifted[0 left|1 right]`. The neighbor on that side redeems it in a later round's neighbor phase (serial's round < current), picking either good on an OR card, recording the serial in their own `taken` and discarding the card to `table.neighborDiscard`. The giver refills in the next neighbor phase (draw 2, keep 1; `offer` is stored on the player so a reload keeps it). In rounds 2-12 a player may also Swap a held card for one new random card. Two players are each other's both neighbors; alone, gifting pays the track but nobody redeems. Player fields: `gifted`, `taken`, `offer`, `nbRound` (last round the neighbor phase was finished). `finishRound` needs the neighbor phase finished first. Known limits: a gift not redeemed before the giver gifts again from the refilled place is overwritten; a gift made in round 12 is redeemed in round 13.

## The room

`tendLogic.ts` (state type in `src/types/tend.ts`): each phone writes only its own `players/<id>/*`; the host writes `table`. Moves: `startTend` (deals the table and a scratch-off seed; no neighbor cards), `chooseTasks`, `setSheet` (after any engine move), `finishRound`, the neighbor moves above, `advanceRound` (host, once `everyoneDone`). Each phone writes only its own player paths, so nobody writes a neighbor's data. `tendPatch` sends table changes per key (`table/neighborDeck` etc.) so two phones drawing at once do not overwrite the whole table. Registered in `gameDefs`, `useGame` (`tendMove`), records adapter, spectator view and `database.rules.json`.

## Home, lobby and look

- `src/design/games.ts`: `tend`, `moreOnly`, hue 170, emblem `tend` (a sprout in a furrow), card back `furrow` (crossed-out boxes tile). The lamp uses the Lord of the Rings formulas at hue 170. Hue 170 is within 20 degrees of Spyfall (150) and Prey/Neuromod (190) and no free hue is 25 degrees from all, so `src/design/utils.test.ts` allows the pairs spyfall/tend and prey/tend.
- Own theme, "the farm ledger" (`src/components/tend/theme.ts`): a dark field-green table with a graph grid, cream ledger paper, Bodoni Moda for display, Recursive (casual hand) for names and the code.
- `src/components/tend/Lobby.tsx` (`TendLobby`, `TendFrame`, presentational): the code in six ruled boxes, six "plots" as seats (2x3), an Advanced tasks switch (`settings.advanced`: the harder task cards join the deck), a 3-step strip at height 740 and over, a mint Start the season button. `src/screens/TendLobbyScreen.tsx` wires it to `game.tendMove` (`startTend`, `setTendAdvanced`).
- `src/screens/TendGameScreen.tsx` shows the farm sheet (see "The sheets screen"); it saves through `game.tendMove(setSheet)`, `finishRound` and `advanceRound`. `App.tsx` and `SoloSwitcher` route `tendGameState`: lobby to the lobby screen, playing and ended to the game screen. Lazy chunks are in `lazyScreens.ts`.
- Lab: `src/screens/TendLab.tsx` at `/#/tend-lab` (listed in `/#/labs`), pretend data: seat count 1-6, host or guest, away.

## The sheets screen

`src/components/tend/FarmSheet.tsx` (with `CargoView.tsx`, `Play.tsx` and `Goods.tsx`), on `TendGameScreen`. Three tabs: Field | Ledger | Cargo.

- **Header** (`Play.tsx`, labelled "Your sheets"): round, season, Finish round, and the host's Next round once everyone is done.
- **Field tab:** an SVG farm grid. Tools: Till, Trellis, Crop S/M/L, Berries, Water, Animal S/M/L, Move, Grow (a 6x2 grid). `tendFarmView.ts` (tested) gives the die under a square, the legal spots for a tool and the spot covering a tapped square. The grid is width-limited: about 36px cells at 430.
- **Ledger tab:** the chop, mine and neighbor tracks, every farm cost area, and energy "Use +1", and the cargo sheet's special projects and badges.
- **Cargo tab** (`CargoView.tsx`): the 8x12 manifest in SVG with 3 stalls. A left gutter shows each row's free task (T/F/C/M), ticked once paid. Piece outlines, stall scores and badge points show on the sheet. Pick a good, tap a box to see the legal placements covering it, Rotate cycles them, Place confirms (`placeGood`, then `claimRowTasks`). Width-limited: about 31px boxes at 430, 26px at 375.
- **Placing goods:** the In hand menu has "Place in cargo" for goods with a shape. "Place a good..." (Edit only) lists every placeable item, for corrections.
- **In hand tray:** goods the sheet itself yields (harvests, track boxes, finished-line rewards). Tap one for Till/Fence, Sell or Drop. Saved per player (`players/<id>/tray`, written with the sheet by `setPlay`) so a reload keeps it; neighbor gifts and claimed gifts go straight in. Finishing the round with goods left loses them (the button asks first).
- **Undo** keeps the last 40 sheets.
- **Task choosing** (`TaskCards.tsx`): each round `Play.tsx` shows `TaskPicker` until the player has two picks this round and has not finished. It lists the five face-up cards (scrolls) with "Take these two" pinned at the bottom (`onPick` -> `chooseTasks`). A `TaskCard` has tags with x actions (`actionsFor`), an OR between options or a gain, a dashed divider, the condition with a tick or open circle (`conditionMet(sheetMetrics)`), and reward chips. A "Tasks" button beside Undo opens an opaque overlay with the two chosen cards (all overlays are opaque now). (Claiming and actions: see "Tasks as moves".)
- **Neighbor cards** (`NeighborCards.tsx`: `NeighborCardView`, `NeighborPhase`): `Play.tsx` shows the neighbor phase before the task picker (draw 2 keep 1, take gifts, swap). A "Cards" overlay button in `FarmSheet` gives a held card to the left or right neighbor. In round 13, "Finish round" calls `finishNeighbor`, which also marks the player done.
- **Strict crossing and Edit** (`tendCross.ts`): a cost box needs its good in hand, a `wild` on a badge item slot, or an `x:<scope>` token from a task card (scopes: `projects` = the cargo special projects, `generalist` = the generalist badge, `fishing-farming` = the fishing, plants and animals badges). Planting, watering and tilling need a running Tend task. An **Edit** toggle (Tasks overlay header; local, not saved, off after a reload; a dashed bar shows while on) turns those checks off for corrections, and is the only way to use "Place a good..." (cargo placement of any good). Scope membership of the three tokens is a reading of the card text (unconfirmed).
- **Tasks as moves** (`tendTask.ts`, pure, tested; saved per player as `work`, `cards`, `free`): the Tasks overlay gives each chosen card buttons: Do a task (starts it: `actions = actionsFor`), Take a gain (goods and coins into the tray, a free task into `free`, a `x:<scope>` cross-out token), Skip the top, and Claim the bottom (after the top is done or skipped, with no task running, once `conditionMet`). One task runs at a time; a strip above the status line shows its actions left, `Energy +1` (one use per task) and Done (unspent actions are lost). Planting (crops), watering and tilling cost one Tend action while a Tend task runs; trellis, animals, moving and groundskeeping are free. With no task running, planting, watering and tilling are refused unless Edit is on. Line rewards and manifest rows that give a free task queue it in `free` ('any' when a reward says A or B). `cards` is 4 chars (card 0 top, bottom, card 1 top, bottom) and resets with `chooseTasks` and each round. Gains the cards print as choices are `options` (one of several gains) and `cross` (cross out a good in projects / generalist / fishing-farming); no gain is free text any more.
- **Digging** (`Dig.tsx`, `dig` in `tendTask.ts`): while a Chop (woods) or Mine (mines) task runs, starting it opens a 7x7 overlay (also the Woods/Mines button in the task strip). `dig` reveals a square through `tendScratch.reveal`: 1 action in rows 1-3, 2 in rows 4-7; logs, stumps, fossils, bones and gems go into the tray, a level up crosses the next chop/mine track box (its good into the tray), `+1`/`+2` squares add actions, a mushroom gives +1 action and a coin, a geode puts a `geode` token in the tray; the bottom row unlocks the Lake or Grotto. No matching task running: nothing can be dug.
- **Fishing and geodes** (`tendFishing.ts`, `Fish.tsx`): a running Fish task opens an overlay: pick an unlocked place (pond, river with the bridge, lake and grotto from the scratch card), set the black die (row) and white die (column) by tapping the faces or Roll for me (the T face is wild and may name any row or column), then the roll is fixed for the task (`work.fish`: place, centre square, caught squares). Your best rod widens the area (base one square, rod plus, rod 2 3x3; only one rod applies). Each catch costs a fishing action (lures and energy add actions) and a square can't be caught twice per task; squares with nothing printed can't be caught. A `geode` token in the tray ("Open geode" in its menu) is resolved on the Geode card with the same dice for no action.
- **Goods** (`Goods.tsx`) are family-colour chips with initials, since the printed icons are not in the app.
- **Lab:** `/#/tend-lab?farm` opens the sheets, with Choose tasks, Neighbor r1 and Neighbor gifts buttons (a round-4 table dealt through `newTendGame` + `nextRound` so conditional cards show) (`tendLabSheet.ts` builds a mid-game sheet with engine moves, including placed goods; views Mid-game, Fresh, Round done).

## Next

The look is being rebuilt as "Valley Road" (decision 377; plan: shared `usePlay.ts` hook done, then scene kit, stage and road, boards per stop, icons, motion, flip). A results screen check. Bots are not wanted. Fishing dice: 1-2-3-4-5-T, T wild (the rulebook text says "1 is wild": unconfirmed which face). Rods: plus then 3x3 (user).
