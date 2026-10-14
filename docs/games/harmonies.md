# Harmonies

Decisions: #92–97, #99, #102–104, #127.

**Five and six players (#127, our own variant, not in the published game).** From five seated players the bag is
180 tokens instead of 120 (`BIG_BAG_COUNTS`, each colour × 1.5), and 16 animals and 5 Nature's Spirits of our own
join the deck (`EXTRA_ANIMAL_CARDS`, `EXTRA_SPIRIT_CARDS` in `src/data/harmoniesCards.ts`), with two new habitat
shapes: a row of four and a fork. Dishes (5), the face-up row (5) and the hand limit (4) are unchanged. One to four
players is exactly the official game. The extra cards' ladders are estimates and haven't been playtested. Our own cards carry a small star
at the top-right corner (`NewMark`, `isExtraCard`). At five
or six the lobby seats sit three by two, the players strip drops names (initials and score only), and the end tally
narrows its columns.

A landscape-building tile game for 1 to 4 seats, any of which can be a bot (except the host's). It's the app's first board-game-style game: each phone is its player's board, and the dishes and animal cards are shared. Built from `design_handoff_party_games/final_A/harmonies/HANDOFF_HARMONIES.md` (decision #92).

- **State:** `HarmoniesState` (`src/types/harmonies.ts`), `gameType: 'harmonies'`, in `useGame` as `harmoniesGameState` / `harmoniesMyPlayer` / `harmoniesAmHost`. Phases: `lobby` → `playing` → `lastRound` → `ended`.
- **Rules engine:** `src/utils/harmoniesLogic.ts`, pure. Each move (`takeDish`, `placeToken`, `discardToken`, `takeCard`, `placeCube`, `undo`, `endTurn`, `skipTurn`) takes the state and returns the next one, or null if it isn't allowed. The turn in progress lives in `state.hand` (with a `log`, so Undo steps back exactly), so a phone that reloads mid-turn shows the same hand.
- **Saving:** screens call `updateRoomPaths(harmoniesPatch(prev, next))`: only the top-level keys and per-player fields that changed, written whole (never `players/<id>/connected`, which presence owns). `normalizeHarmonies` rebuilds every list on read, because Firebase drops empty arrays and objects (an empty space, an empty dish).
- **Scoring:** `src/utils/harmoniesScore.ts` (`scoreBoard`, `scorePlayer`, `harmoniesWinners`): trees 1/3/7, mountains 1/3/7 when touching another, fields 5 per group of 2+, buildings 5 with 3+ colours round them, water (side A: the longest river, measured end to end by the shortest route so loops add nothing, #99, 2/5/8/11/15 then +4 each; side B: 5 per island), animals (each card's highest uncovered value).
- **Boards:** side A is 23 spaces (columns of 5-4-5-4-5), side B is 25 (4-3-4-3-4-3-4). Geometry and indices: `src/components/harmonies/hexGrid.ts`.
- **Cards:** `src/data/harmoniesCards.ts`: the published game's 32 animal cards and 10 Nature's Spirits (decision #96), built from five shapes (lines of two and three, bends, triangles, diamonds) with the `habitat()` helper. The names are guesses and most glyphs are the shared paw print.
- **Screens:**
  - `HarmoniesLobbyScreen`: the open box; settings are the board side and running scores; one seat filled starts as "Play alone".
  - `HarmoniesGameScreen`: Layout 1 (players, dishes, card row, your board, your cards, tray), with the dishes folding away while you place. Also the card sheet, other players' boards, "What scores here", Scoring and How to play.
  - `HarmoniesEndScreen`: the tally counting up, what scored for each player, and a best score per board side when playing alone (localStorage `pg_harmonies_best_<side>`).
  - The presentational parts are design's, in `src/components/harmonies/`; `src/utils/harmoniesView.ts` turns the state into what they draw.
- **Bots:** `src/utils/harmoniesBot.ts` (decision #94). A bot is a seat with `bot: 'easy' | 'medium' | 'hard'`; the host adds one by tapping an empty lobby slot, and taps a bot to change its level or remove it. `botStep(state)` returns the state after the bot's next single action (place a ready animal, take a dish, place one token, take a card, end the turn), always through the engine's own moves. `HarmoniesGameScreen` runs it on the host's phone with a timer (a "thinking" pause, then about 0.7 s an action), so everyone watches the move land and a reload mid-turn just carries on; "Skip ahead" (host) is `botFinishTurn`. If the host is away, bots wait.
- **Nature's Spirits** (decision #95): a lobby setting. Each player is dealt two and keeps one (`phase: 'spirits'`, `pickSpirit`; a bot keeps one at once). A spirit is held as a card with one cube (it counts towards the four) and scores nothing itself; once its cube is on the board, `spiritPoints` adds its bonus (a `spirit` category, and a Spirit row in the tally).
- **Not built:** first-game hints. The host gets "Skip {name}'s turn" when a human whose turn it is has dropped.
- **Leaving** mid-game marks you away (the room stays); in the lobby it removes your seat. Closing the app pauses a game; the room is kept for a week (#102).
- **Who goes first is random** (#129): `startHarmonies` turns the seat order so a random player sits first, keeping
  the order round the table; turn order and the last round count from the first seat. Tests pass `first` to fix it.
- **Solo test mode** covers Harmonies, 1 to 4 seats (#93).
- **Small things:** each animal card has a strip in the colour of the token its cube goes on (`cardGround`, #103); the current player's chip keeps its score (#104); a building in a habitat takes any base (`stackMatches`, #95).
- **To re-measure:** the Hard bot's settings (#97) were tuned under the old river rule.
