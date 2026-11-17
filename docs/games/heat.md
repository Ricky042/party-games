# Heat: Pedal to the Metal

Live on the All games shelf (More games only, hue 28; `moreOnly`, so not on the Home stack). The rules engine, our own bots,
the room wiring and the real lobby and race screens (the Autumn Touge design) are in; the engine is tested and a whole
bot race has been auto-played in a browser, but no real room has been opened on two phones. Base game only: no Garage, Legends, weather,
championship or tournament mode. 1 to 6 seats, 2 or more cars (bots fill the grid). It can be opened from solo test
mode (Development tools, owner only) or by a room code. The user owns the real game.

The full rules, as transcribed from the rulebook with the user's rulings at the end, are in
[`heat-rules.md`](heat-rules.md). Read its Rulings section before changing a rule.

## Rules as built

- **Round.** Everyone puts down a gear and cards at once (phase `plan`; each phone writes only its own `plan`). When
  every car has, the host's phone reveals (`beginResolve`): gears shift, two steps cost a Heat. Then the cars move one
  at a time, leader first (phase `resolve`): reveal and move, react (cooldown, adrenaline, boost, in any order),
  slipstream, corners, discard, draw to seven.
- **Cards.** Exactly as many cards as the gear, any but Heat. A Stress card (and a boost) flips the deck until a
  speedometer card (1 to 4): the 0, the 5, Heat and Stress are discarded on the way. The flipped card joins the play
  area, so a reshuffle later in the turn leaves it out.
- **Too few playable cards.** All of them go down with Heat cards to fill; the car does not move, drops to 1st gear and
  goes straight to the draw. This is allowed in any gear the hand can't fill, not only when no gear can be filled.
- **Track.** Two spots a space; the first car in takes the race line (spot 0) and is ahead. A move that ends in a full
  space lands in the first space behind it with a free spot. Lapped cars fill their spots. Race order is `dist`
  descending, then the race-line spot.
- **Adrenaline.** The last car to move, or the last two when five or more **started**: one more cooldown, and one more
  space that adds 1 Speed if it wants it.
- **Cooldown.** 1st gear 3, 2nd gear 1, 3rd and 4th none. **Boost.** Once a turn, 1 Heat.
- **Slipstream.** Offered when the car ends beside another car or directly behind one (a lapped car counts): two
  spaces, no Speed. Never across the finish line, never after it.
- **Corners.** Every line crossed this turn (slipstream included) is checked at the turn's Speed, first crossed first:
  Heat equal to the Speed over the limit. A car that can't pay pays all it has and spins: back to the first free spot
  before that line, 1 Stress into the hand in 1st or 2nd gear and 2 in 3rd or 4th, then 1st gear. Later corners are not
  checked. Corners past the finish line don't count.
- **Finish.** A car is home at `finishDist` (the space after the line on the last lap). Finishers stay on the track
  until the round ends, then are placed furthest first (race line first when side by side). The race goes on until
  every car is home.
- Not modelled: the Stress reserve never runs out; a driver may not remove Heat to handicap themselves.

## State (`src/types/heat.ts`)

`HeatState`: `phase` (`lobby`, `plan`, `resolve`, `ended`), `settings.track`, `players`, `seatOrder`, `round`,
`starters`, `order` (this round's order of play), `turnIdx`, `turn?` (the moving car: `from`, `speed`, `step`
`react | slipstream | discard`, adrenaline, cooldown left, boosted, slipped, Heat paid, the corner it spun at),
`adrenaline`, `podium`, `log` (last 30 entries, structured: kind, amount, corner, where the car ended).
`HeatPlayer`: `deck`, `hand`, `discard`, `played` (card kinds as strings), `engine` (a count), `gear`, `dist`, `lane`,
`plan?`, `rank` (0 while racing), `bot?`. Every hand sits in the one room document, as in the other card games: the
screens must show a phone only its own hand and plan.

`dist` counts spaces from the start line: the grid is 0, 0, -1, -1, -2, -2; space 1 is the first after the line; a
corner's `at` is the first space after its line.

## Files

| File | What |
| --- | --- |
| `src/data/heat/tracks.ts`, `src/types/heatData.ts` | USA and Great Britain: spaces, laps, corners, a drawn path |
| `src/utils/heat/heatTrack.ts` | space and lap of a `dist`, the finish, the next corner |
| `src/utils/heat/heatDeck.ts` | the starting deck, drawing, the Stress and Boost flip |
| `src/utils/heat/heatMove.ts` | spots and blocking, spin-out placement, race order, slipstream, the corner check |
| `src/utils/heat/heatLogic.ts` | builders, `normalizeHeat`, every move (`setTrack`, `addBot`, `setBotLevel`, `removeBot`, `startRace`, `submitPlan`, `clearPlan`, `beginResolve`, `takeAdrenaline`, `cooldown`, `boost`, `endReact`, `slipstream`, `discardAndDraw`, `playAgain`), `HeatMove` and `applyHeatMove` (a move as data), `heatPatch` |
| `src/utils/heat/heatView.ts` | for the screens: `legalGears`, `cardSets`, `planOptions`, `flipOutcomes`, `speedPreview`, `paceNotes`, `standings` |
| `src/utils/heat/heatBot.ts` | the bots: `botStep`, `botMoveFor`, `HEAT_BOT_WEIGHTS` |
| `src/screens/HeatLobbyScreen.tsx`, `HeatGameScreen.tsx` | the real screens: which one shows follows the state (start lights, plan, locked in, cars move with react, slipstream and discard, watching, podium), with the lap banner and spin-out stamp over it |
| `src/screens/heat/` | `HeatShell` (menu, leaving), `live.tsx` (`HeatLiveCtx`: null in the design lab, set by the real screens, so one component set serves both), `PlanResolve.tsx`, `Extras.tsx` (lights, menu, lap, spin, watching, waiting, podium), `u/` (kit, parts, sheet, world, circuit, lobby, theme, `autumn.css`) |
| `src/screens/HeatPlayLab.tsx` | `/#/heat-play`: the real screens on a room held in the page, no Firebase (`?bots=3&humans=1&start=1&track=gb&level=hard&away=h1`) |

Wiring: `gameDefs.ts`, `useGame.ts` (`createHeatGame`, `createHeatSoloGame`, `heatMove`, `heatMyPlayer`,
`heatAmHost`), `App.tsx`, `lazyScreens.ts`, `HomeScreen.tsx` (create call and solo test mode), `SoloSwitcher.tsx`,
`records/adapters.ts` (winner and placing), `spectate/publicView.ts` (place, lap and gear; never cards),
`database.rules.json` (the game-name lists; **not deployed yet**: run `firebase deploy --only database`, until then a
Heat room's watcher view and game record are refused).

The adrenaline move is `takeAdrenaline`, not `useAdrenaline`: a `use` name trips the hooks lint rule wherever it is called.

## Bots (`heatBot.ts`)

Our own driver, not the box's Legends (which hold no cards). It returns one move at a time (`botStep(state, rand)`) and
the host's phone applies it (any seat in solo test mode), so a bot's turn can be watched and survives a reload. It also
returns the reveal once every plan is in. `botMoveFor(state, pid, level)` drives any car: the host gets a Drive button for a
player who is away, and after `HEAT_AWAY_AUTO_MS` (60 s) the host's phone drives for them by itself, once per driver per
turn, then the rest of that turn at bot speed. The host clock retries a step it skipped while a write was still on its way.
A plan written late (after the reveal) is cleared at the end of the round, and a plan that no longer fits the hand is dropped
at the reveal instead of freezing the race.

- **Plan.** For every gear it may shift to and every different set of cards (at most 98), it works out where the car
  ends for each way its Stress cards could flip, with the chances taken from the cards left in its own deck (it knows
  the cards, not their order), through the engine's own `landing` and `checkCorners`. Score: spaces gained, Heat paid,
  a spin out, the cooldown the gear gives, crossing the line, and an outlook for the next turn (the Speed the gear can
  carry to or through the next corner).
- **Heat's worth** rises as the engine empties, falls when there are few corners left to spend it on, and is almost
  nothing once no corner is left before the finish.
- **React.** Cools all it can; takes adrenaline's space unless that costs more than it gains; boosts when the expected
  gain beats a Heat by a margin; slipstreams unless that buys a corner it can't afford. Discards slow cards on a long
  straight and fast ones before a tight corner.
- **Levels.** Easy: the same sums with noise of 5 spaces either way, never boosts, discards nothing. Medium: the best
  expected turn. Hard: takes its best five plans and plays each a turn further with four sample draws.
- It never reads another driver's hand or plan, or the order of any deck. Weights are one object
  (`HEAT_BOT_WEIGHTS`); a paired self-play sweep (300 races a track per variant) found none clearly better than the
  defaults.
- Measured: hard beats easy about 59 in 60, medium beats easy about 58 in 60, hard beats medium about 35 in 60. A
  two-car USA race takes about 18 rounds.

## Unchecked against the printed boards

`confirmed: false` on both tracks. **The corner speed limits are confirmed by the user, in order from the start: USA
7, 3, 3, 2; Great Britain 10, 6, 5, 4, 3.** The corner positions and the 2 laps are likely but not confirmed: check
them against the boards and then set `confirmed`. France and Italy are not entered.

## Design (chosen 2026-11-17)

The look is design V, "Autumn Touge": `src/screens/heat/` (the design lab pages `heatDesigns/DesignV.tsx` and `DesignVFull.tsx` now re-export it; lab at `/#/heat-designs?d=W`, every screen
on both tracks, `&track=usa|gb`). Board, spec and motion page: `docs/design/heat-autumn-touge/` (`index.html`, `SPEC.md`,
`motion.html`). The real screens are built from it (decision 386). No Sound row in the menu (no sound system); "Leave the race" keeps the
seat (the race waits for it).

## Open

- Deploy the database rules (`firebase deploy --only database`).
- Play a real two-phone race; check the live screens at 375x667 and with the notch, and Great Britain's live run.
- Confirm the corner positions and the 2 laps against the boards (the limits are confirmed).returns the reveal once every plan is in. Only bots are ever driven: a human who is away is shown as away (a note on the
waiting and cars-move sheets) and the race waits for them like any turn; nothing skips or drives a human's turn
(decision 388). The host clock retries a step it skipped while a write was still on its way. A plan written late (after the
reveal) is cleared at the end of the round, and a plan that no longer fits the hand is dropped at the reveal instead of
freezing the race.

- **Plan.** For every gear it may shift to and every different set of cards (at most 98), it works out where the car
  ends for each way its Stress cards could flip, with the chances taken from the cards left in its own deck (it knows
  the cards, not their order), through the engine's own `landing` and `checkCorners`. Score: spaces gained, Heat paid,
  a spin out, the cooldown the gear gives, crossing the line, and an outlook for the next turn (the Speed the gear can
  carry to or through the next corner).
- **Heat's worth** rises as the engine empties, falls when there are few corners left to spend it on, and is almost
  nothing once no corner is left before the finish.
- **React.** Cools all it can; takes adrenaline's space unless that costs more than it gains; boosts when the expected
  gain beats a Heat by a margin; slipstreams unless that buys a corner it can't afford. Discards slow cards on a long
  straight and fast ones before a tight corner.
- **Levels.** Easy: the same sums with noise of 5 spaces either way, never boosts, discards nothing. Medium: the best
  expected turn. Hard: takes its best five plans and plays each a turn further with four sample draws.
- It never reads another driver's hand or plan, or the order of any deck. Weights are one object
  (`HEAT_BOT_WEIGHTS`); a paired self-play sweep (300 races a track per variant) found none clearly better than the
  defaults.
- Measured: hard beats easy about 59 in 60, medium beats easy about 58 in 60, hard beats medium about 35 in 60. A
  two-car USA race takes about 18 rounds.

## Unchecked against the printed boards

`confirmed: false` on both tracks. **The corner speed limits are confirmed by the user, in order from the start: USA
7, 3, 3, 2; Great Britain 10, 6, 5, 4, 3.** The corner positions and the 2 laps are likely but not confirmed: check
them against the boards and then set `confirmed`. France and Italy are not entered.

## Design (chosen 2026-11-17)

The look is design V, "Autumn Touge": `src/screens/heat/` (the design lab pages `heatDesigns/DesignV.tsx` and `DesignVFull.tsx` now re-export it; lab at `/#/heat-designs?d=W`, every screen
on both tracks, `&track=usa|gb`). Board, spec and motion page: `docs/design/heat-autumn-touge/` (`index.html`, `SPEC.md`,
`motion.html`). The real screens are built from it (decision 386). No Sound row in the menu (no sound system); "Leave the race" keeps the
seat and the host can drive it.

## Open

- Deploy the database rules (`firebase deploy --only database`).
- Play a real two-phone race; check the live screens at 375x667 and with the notch, and Great Britain's live run.
- Confirm the corner positions and the 2 laps against the boards (the limits are confirmed).

## Advanced modules (Garage quick start built; the rest follows the plan)

The plan and its rulings are in [`heat-modules-plan.md`](heat-modules-plan.md); the card list in
[`../data/heat-upgrades.md`](../data/heat-upgrades.md). Built so far:

- **Card registry** (`src/utils/heat/heatCards.ts`, table `src/data/heat/upgrades.ts`): a card is a string; upgrades are `g1` to
  `g66` (1-17 Regular, 18-48 Advanced, 49-66 expansions with 0 copies). `cardDef`, `isHeatCard`, `speedChoices`, `speedOf`,
  `plusOf`, `upgradeCopies(pool)`. `normalizeHeat` keeps any id `isHeatCard` accepts (a card missing from the table vanishes on
  read). The data test reads the markdown list and compares every row symbol by symbol.
- **Modules setting** (`settings.modules`: `garage` off/quick/draft, `pool` regular/advanced/all, `legends`, `pro`, `weather`,
  `road`, `tournament`, `champ`): `modulesOf` reads it (an old room or a bad value is all off), `setModules` is a lobby-only
  move, `playAgain` keeps it. `HeatPlayer.upgrades` lists the cards a car owns. `src/utils/heat/heatRace.ts` holds `trackOf`
  (the effective track; the printed track until weather and road arrive) and `HEAT_MODULES_READY`, which the Modes sheet
  reads so only finished modules are listed.
- **Race simulator** (`src/utils/heat/raceSim.ts`, tests only): `playRace(start, rand, chooser, { check, roundTrip, legalEvery })`
  plays a room to the end asserting at each step: the move applies and is in `legalMoves(st, pid)` (every legal move also
  applies), the room survives `throughFirebase` + `normalizeHeat` unchanged, no card is made or lost (one-time cards may leave,
  Stress only grows), no engine below 0, no two cars in a spot. `botGrid(levels, track, rand, modules)` builds the room.
  The whole-race bot tests run on it.
- **Modes UI** (`src/screens/heat/u/Modes.tsx`): a strip under the lobby grid header (chips for what is on, "Base game" when none) opens
  the Modes sheet (host switches, guests read). It lists a module only when `readyModules()` says it is finished, and the strip is
  hidden until one is; the race Menu gets a "Modes in this race" row when any is on. Check every module's screens in the play
  lab with `&ready=all`.
- **Garage, reveal effects** (`heatLogic.ts` `revealCards`): `startRace` with `garage` quick (draft is not built; it deals the same) gives
  every car 3 upgrades from the pool (the box's 2 copies each, shuffled, dealt) in place of the 0, 5 and extra Heat
  (`buildDeck`; 17 and 48 are plain `H` in the deck). At the reveal, in played order: Heat # is paid from the engine (an upgrade
  that can't be paid goes to the discard pile and is replaced by a "+" flip); every "+" flips (Stress, a card's own, the
  replacement); Scrap # moves cards off the deck top to the discard pile (the discard is turned over if the deck is empty);
  the cards' Cooldown, slipstream boost, Reduce Stress, Salvage and Accelerate are added to the turn (`HeatTurn`); the limit change
  goes to the corner check (`checkCorners(..., adj)`). Cards with a choice of Speed ("1 or 3") stop the turn at step
  `pick` (the car has not moved) until `pickValues` sets them. Modes off: the turn is exactly the base game's.
- **Garage, react effects** (moves in `heatLogic.ts`, all `HeatMove`s): Cooldown # (added to `coolLeft` at the reveal), `reduceStress`
  (`destress`: up to the played cards' total, from the hand to the discard pile), `salvage` (chosen discard cards shuffled into
  the deck, up to the total), `directPlay` (`direct`: a Direct Play card from the hand joins the play area and is revealed
  then and there; its Heat must be payable; its Speed moves the car on), `accelerate` (`accel`: once per Accelerate card, +1 Speed
  per "+" so far, and each later "+", such as a boost, adds 1 per armed card; counts at corners), slipstream boost (`slip`
  gets `add`: any total of the played cards' boosts, each all or none, never reaching the finish line), Refresh (`discard`
  gets `refresh`: those played cards go on top of the deck instead of the discard pile, so they are drawn again) and one-time
  cards (`once` in the table: none of the 48 owned cards is one; they leave the game at step 9). `legalMoves` lists them all.
- **Bot with upgrades** (`heatBot.ts`): plans are scored with `planEffects` (Heat paid, "+" flips, best value for each choice card, limit change, extra Cooldown, small credits for Calm, Refresh, Salvage, slip boost); the react step picks values for `pick`, cools, calms, plays a Direct Play card or Accelerates when it gains, boosts, salvages good cards (never Heat or Stress), takes the best slipstream total, and Refreshes fast cards. Upgrades are never thrown away. Easy ignores the optional extras.
- **Upgrade screens** (Garage quick is listed in the Modes sheet): `UpgradeFace` in `u/kit.tsx` (blue plate: Speed, symbol tags, family; tags hide the family name on narrow cards), Plan status notes (`usePlan`: Heat cost, limit change, unaffordable), `ResolveControls` in `u/parts.tsx` (pick panel, Direct play/Accelerate/Calm/Salvage buttons, slipstream totals, Refresh row). Lab: `/#/heat-play?bots=3&start=1&garage=quick&pool=all`. Not built: a card detail view, Draft.
- **Garage screen polish**: the Plan dials row shows the upgrade note ("limits -1") and its chips keep clear of the edge at 375; tapping an upgrade card in the hand shows a card note (`CardNote`, one line per symbol, tap to close); the lobby bot remove button has a 44px hit area; the fanned hand lifts a selected card's badge above its neighbour. Lab scenes: `/#/heat-play?bots=3&scene=pick|direct|accel|salvage|refresh|calm|limits`.
- **Garage draft** (`heatLogic.ts` `startRace`, `draftPick`; screen `heat/Draft.tsx`): with Garage on Draft the room starts in phase `draft` (`HeatState.draft`: round, market, pick order, index, the unturned pool). 3 rounds; each turns up cars + 3 upgrades from the shuffled pool copies and every car takes one: round 1 last on the grid first, round 2 leader first, round 3 last first. Leftovers leave the game. After the third round each deck is built (`buildDeck`) and the phase becomes `plan`. The pick is the `draftPick` move (`mustAct` is the picker; `legalMoves` lists one per distinct card). Bot: `upgradeValue` (static card worth); easy random, medium best, hard best that avoids a family it holds. Lab: `/#/heat-play?bots=3&start=1&garage=draft`. The start lights also show when the draft ends.

- **Weather and Road conditions** (`HeatState.race`, `heatRace.ts` `drawRace`/`trackOf`/`sectorFx`; data `src/data/heat/weather.ts`, `road.ts`; tests `heatWeather.test.ts`): `weather` draws one of 6 tokens (setup effect plus a sector effect); `road` draws a token per corner from a bag of 12 (limit +1/-1, Overheat, slip +1, Heat control = free boost, Weather). A corner's sector runs from its line to the next. Slipstream reach is 2 + slip bonus, no-slip skips it, the cooldown bonus is set by the sector the car ends in, Overheat adds 1 Heat when the limit is exceeded. The 6 Weather tokens are the wiki's (Freezing Cold, Heavy Rain, Rain, Fog, Cloudy, Sunny; ids 0-5 in that order; `?wtok=` forces one); the road token KINDS are confirmed but their counts in the 12 are not (2 each assumed, flagged in `heatWeather.test.ts`). Event cards (10 base, 8 expansion behind `eventsFor(exp)`) are data only in `src/data/heat/events.ts`; the Championship is not built. Map shows effective limits and tags; Menu lists tokens. Lab: `/#/heat-play?bots=3&start=1&weather=1&road=1`.

- **Tournament** (`heatLogic.ts` `shiftCost(..., tourney)`, `beginResolve`, `tourneyShift`; test `heatTournament.test.ts`): with the module on, the gear stays hidden and equals the cards put down; a two-step shift costs 1 Heat paid in the car's own reveal step (`player.shiftFrom` carries it). Cannot pay: shifting up discards a random played card to the discard pile; shifting down adds a "+" flip. The plan screen allows those shifts (cost shown 1); bots don't take the fallback shifts. Lab: `/#/heat-play?bots=3&start=1&tournament=1`.

## Animations and the motion lab

- **Events (`state.fx`)**: the engine leaves the last 14 events on the room (`HeatFx`, `src/types/heat.ts`): `flip` (cards turned over, the speed card last, Boost or Stress), `move` (from, to, lanes, slipstream), `corner` (speed, limit, Heat paid, Heat left) and `spin` (speed, limit, Heat needed and had, landing space, Stress taken). Every phone plays the new ones in order (`src/screens/heat/FxLayer.tsx`, `useFxDirector`); on joining, old events are not replayed. The state is already final: the map holds a car where it was (`FxViewCtx`, `hold`) until its drive has been shown. The host's bots wait while the host's own phone is still playing. Flips also go in the log (`flip`).
- **Driving (`u/drive.ts`, `Circuit`)**: one Web Animation on the car group and one on the camera wrapper (transform only): the car follows the centreline with its heading, eases (accelerate, cruise, brake), leaves a smoke trail and slipstream whoosh lines, the map zooms to follow it and returns. Duration `driveMs(spaces)` (0.9 to 3.4 s). A spin out is the same path with a skid, 600 degrees of spin and a slide back. Reduced motion: a quick fade at the end spot.
- **Reveals (`FxOverlay`)**: a Stress/Boost flip (cards without a speedometer flip past dimmed, the speed card turns over: "+3 speed", held about 1 s; a small version with the car's name for other cars), a light corner banner, and the spin out in three beats (speed vs limit and the Heat shortfall; the car spinning with the SPIN OUT stamp; back before the corner, Gear 1, Stress cards, Heat gone). Tap to skip or continue when it is your car. Phones under 720 px tall get a compact layout.
- **Speed**: the gear knob moves by transform, dials and the hand and the map are memoised, the dial glow is a div; frame time at 4x throttle fell from about 37 ms to 24 ms (all animations off is 22).
- **Animation cost rules**: never animate an SVG shape with `transform-box: fill-box` (it forces a layout of the shape every frame): give the origin in user units (`--ox`/`--oy`, see `.ao-puff`, `.au-flap`, `.au-shimmer`). `calm()` (`u/logic.ts`) puts `heat-calm` on the page for 0.9 s around a gear or card tap and the ambient loops pause (list at the foot of `u/autumn.css`). Gear shift at 4x throttle (430 x 932, under machine load): average frame 30.4 ms to 20.2, p95 50 to 33, frames over 33 ms 51 to 20 in a 12-shift run.
- **Short phones (under 720 px high)**: the Next corner card is a slim pill (`PacePill compact`), `MapLayer` takes a `cover` height (the foot of the map a card hides) so the follow camera keeps the car above it, corner tags draw after the cars, and the spin out's last beat is a top panel with no dim.
- **Motion lab `/#/heat-motion`** (also under `/#/labs`): a list of situations (deal, lift, gear shift, lock, reveal, flips, drives, corner, spin out, upgrades, lights, lap, podium, weather chips, draft, bot add and remove, track switch) in an iframe the size of the phone, with USA/GB, size, notch, 1x/0.5x/0.25x speed, Replay and a frame-time readout. It runs the play lab: `/#/heat-play?replay=drive|short|long|thru|slip|flip|flip4|boost|corner|spin|spin2|lap`, `act=tap|gear|lock|bots|track`, `speed=`, `fps=1`, `nolights=1`, `lights=1`, `scene=podium`.
