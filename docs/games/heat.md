# Heat: Pedal to the Metal

Hidden while it is being built (`hidden: true` in `src/design/games.ts`, hue 28): no Home box, not on All games, not in
the tutorials list. The rules engine, our own bots and the room wiring are in; the two screens are **placeholders**
(plain text and buttons that play a whole race through the real engine). Base game only: no Garage, Legends, weather,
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
| `src/screens/HeatLobbyScreen.tsx`, `HeatGameScreen.tsx`, `heatPlaceholder.ts` | the placeholder screens |

Wiring: `gameDefs.ts`, `useGame.ts` (`createHeatGame`, `createHeatSoloGame`, `heatMove`, `heatMyPlayer`,
`heatAmHost`), `App.tsx`, `lazyScreens.ts`, `HomeScreen.tsx` (create call and solo test mode), `SoloSwitcher.tsx`,
`records/adapters.ts` (winner and placing), `spectate/publicView.ts` (place, lap and gear; never cards),
`database.rules.json` (the game-name lists; **not deployed yet**: run `firebase deploy --only database`, until then a
Heat room's watcher view and game record are refused).

The adrenaline move is `takeAdrenaline`, not `useAdrenaline`: a `use` name trips the hooks lint rule wherever it is called.

## Bots (`heatBot.ts`)

Our own driver, not the box's Legends (which hold no cards). It returns one move at a time (`botStep(state, rand)`) and
the host's phone applies it (any seat in solo test mode), so a bot's turn can be watched and survives a reload. It also
returns the reveal once every plan is in. `botMoveFor(state, pid, level)` drives any car: the placeholder offers it to
the host for a player who is away.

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

The look is design V, "Autumn Touge": `src/screens/heatDesigns/DesignV.tsx` and `DesignVFull.tsx` (lab at `/#/heat-designs?d=W`, every screen
on both tracks, `&track=usa|gb`). Board, spec and motion page: `docs/design/heat-autumn-touge/` (`index.html`, `SPEC.md`,
`motion.html`). The real screens are still the placeholders; building them from this is next.

## Open

- The real screens (lobby, track, hand, the turn), an emblem, a card back and an All games banner; then unhide it.
- Deploy the database rules.
- Nothing has been played in a browser or on a phone: the placeholder screens compile and the engine is tested, but
  no room has been opened.
- An away player stalls the race until the host drives for them; a timer could do that.
