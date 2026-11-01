# Harmonies

Decisions: #92–97, #99, #102–104, #127, #145, #216, #217, #225.

**Five and six players (#127, #130, our own variant, not in the published game).** One to four players is exactly
the official game: 120 tokens, the 32 animals and 10 spirits. Five players scale it × 1.25: 150 tokens
(`FIVE_BAG_COUNTS`), 8 of our animals (40 in the deck) and 3 of our spirits (13), chosen in `FIVE_PLAYER_ANIMALS` and
`FIVE_PLAYER_SPIRITS`. Six players scale it × 1.5: 180 tokens (`BIG_BAG_COUNTS`), all 16 of our animals (48) and all
5 spirits (15). Our cards are in `EXTRA_ANIMAL_CARDS` and `EXTRA_SPIRIT_CARDS` (`src/data/harmoniesCards.ts`). Our
animals use two or three spaces in the published shapes, each asking for something no other animal does (#217). Dishes
(5), the face-up row (5) and the hand limit (4) never change. Our animals were measured against the published ones in
bot games (#216, #217) but haven't been playtested by people; our spirits haven't been measured. All 16 animals can be seen at `/#/harmonies-cards`. They carry a small star at the top-right corner
(`NewMark`, `isExtraCard`). At five or six the lobby seats sit three by two, the
players strip drops names (initials and score only), and the end tally narrows its columns.

A landscape-building tile game for 1 to 6 seats, any of which can be a bot (except the host's). It's the app's first board-game-style game: each phone is its player's board, and the dishes and animal cards are shared. Built from `design_handoff_party_games/final_A/harmonies/HANDOFF_HARMONIES.md` (decision #92).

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
- **Solo test mode** covers Harmonies, 1 to 6 seats (#93).
- **The motion lab** (`/#/harmonies-lab`, `HarmoniesLab.tsx`, entries in `harmoniesLabScenarios.ts`, #225): each major moment set up through the engine, from the deal to the count, from either seat. Each moment is the first one a seeded game reaches, and games already played are kept, so only the first situation of a game takes time to build.
- **Designed but not built:** `motion-harmonies.css` holds design's tokens flying from the dish (H1), a card leaving the row (H4), a habitat's pulses (H5), a cube dropping and the score uncovering (H6) and the turn passing along the seats (H7). Nothing uses them, so those moments simply change on the screen, as the lab shows.
- **Put it back can't happen in a real game:** a turn starts with at least 3 empty spaces (at 2 or fewer the end has already been triggered and that player gets no further turn), so all 3 tokens always fit. The notice and the button stay as a safeguard. A bag running out also never came up in 25 seeded games of three players, so the lab has neither.
- **Small things:** if you could take an animal card and haven't, a notice says so once your tokens are down and End turn asks first (`couldTakeCard`, #145); each animal card has a strip in the colour of the token its cube goes on (`cardGround`, #103); the current player's chip keeps its score (#104); a building in a habitat takes any base (`stackMatches`, #95).
- **To re-measure:** the Hard bot's settings (#97) were tuned under the old river rule.
- **Seen in the design previews (2026-10-26):** a large Nature's Spirit card (240 × 336) clips a long text (the
  mountain goat's runs past the card's foot); a compact animal card's four score steps run past its edge.
