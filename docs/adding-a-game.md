# Adding a game

Every place a new game has to be registered, in the order that keeps the build green. `<key>` is the game's key
(for example `harmonies`): it is the room's `gameType`, the key in `GAME_DEFS`, and the id in `games.ts`.

Before starting, agree with the user: the player range, which rules are in scope, whether it goes on Home's front
page (at most five on the stack and two beside it, so another game may have to move off Home, onto All games only), and whether
design is supplying a handoff. If the game has printed cards or tiles, get that data from the user's copy first;
data written from memory has had to be corrected every time.

## 1. State and rules (no screen yet)

- [ ] `src/types/<key>.ts`: the state, with `gameType: '<key>'`, `roomCode`, `phase` (starting at `'lobby'`),
      `players`, `seatOrder`, `hostId`, `createdAt`. Each player has `id`, `name`, `isHost`, `connected`.
- [ ] `src/utils/<key>Logic.ts`: pure functions that take the state and return the changes (or null when a move
      isn't allowed), plus `buildInitial<Key>State(roomCode, hostId, hostName)`, `build<Key>Player(id, name, isHost,
      seatIndex)` and `normalize<Key>(raw)`, which restores every list and object that can be empty (Firebase drops
      them). Never return `undefined` in anything that's written.
- [ ] `src/utils/<key>Logic.test.ts`: the rules, including a full game played to its end.

## 2. The room

- [ ] `src/hooks/gameDefs.ts`: add the key to `GameStates` and `NO_GAME`, and an entry in `GAME_DEFS` (`normalize`,
      `initial`, `player`, `hostIdOnRoom`, and `maxPlayers` with `fullMessage` if the lobby has a limit).
      `gameDefs.test.ts` then checks the new entry by itself.
- [ ] `src/hooks/useGame.ts`: name the state in the destructure at the top, add `create<Key>Game` (and
      `create<Key>SoloGame`) beside the others, add `<key>MyPlayer` / `<key>AmHost`, and return them all. Joining,
      leaving, presence, host changes and room clean-up need nothing.
- [ ] `src/utils/roomSeats.ts`: only if the game lets people join late (`canJoinLate`).
- [ ] `database.rules.json`: nothing, unless the game writes outside `games/<roomCode>`.

## 3. Screens

- [ ] `src/screens/<Key>LobbyScreen.tsx`, the play screen(s) and an end screen; parts in `src/components/<key>/`.
- [ ] `src/lazyScreens.ts`: add the screens there as lazy chunks (never a static import in `App.tsx`; #320).
- [ ] `src/App.tsx`: use them, add the state to the two destructures and to `inRoom`, add the theme line in
      `themeFor`, and a routing block. Key screens that hold local draft state by `game.myPlayerId`.
- [ ] Follow `docs/design-system.md`: the lamp for colour, `--pg-app-h` for height, `--pg-safe-top` /
      `--pg-safe-bottom`, `viewW()` / `viewH()`, no page scrolling on play screens.
- [ ] The lobby shows the room code large with no Share button; game screens get the code from `TopStrip`.
- [ ] Leaving: `ConfirmRoomExit`. An end screen offers the host Play again and Close room.
- [ ] Away players: use the shared `Token`, or `useIsAway()` in lists that don't.

## 4. Home and the design system

- [ ] `src/design/games.ts`: the entry (name, players, `shelf`, `moreOnly`, hue, emblem, card back) and the emblem
      id in `EmblemId`. Pick a hue no other game has.
- [ ] `src/design/icons.tsx`: the emblem and its small version. `src/design/cardBacks.ts`: the card back.
- [ ] `src/screens/HomeScreen.tsx`: the key in `GameType`, the create call, and for solo test mode an entry in
      `SOLO_GAMES` and the solo create call.
- [ ] `src/components/SoloSwitcher.tsx`: add the state to `activeState`.
- [ ] `src/index.css`: import the game's motion file if it has one. Every animation needs a reduced-motion fallback.
- [ ] Count Home: five on the stack, two beside.

## 5. Finish

- [ ] `npm run lint`, `npm test`, `npm run build`.
- [ ] Play it through in solo test mode, then on two real phones (reconnect, host leaving, a full game).
- [ ] `docs/games/<key>.md` (where things are, the rules as built, what's open), a row in `HANDOFF.md`'s table, a
      row in `CLAUDE.md`'s docs table and its first paragraph, the game list in `README.md`, and an entry in
      `docs/decisions.md`.
