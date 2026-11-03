# Rooms: seats, rejoining, joining late, closing (every game)

Decisions: #60, #84, #98, #100–102, #113, #122.

Shared by all seven games; the pure parts are in `src/utils/roomSeats.ts` (tested in `roomSeats.test.ts`), the rest in `useGame.ts` (decision #98).

- **A seat is a player id that never changes.** Ids are used all through each game's state (seat order, votes, hands), so a phone that comes back takes the seat's id (`enterRoom(code, seatId)` → `adoptPlayerId`); no player record is ever moved. No game has rejoin code of its own.
- **Remembering the seat.** The tab's player id is still in sessionStorage (one tab = one player, for testing with several tabs), but each phone also keeps "room code → my player id" in localStorage (`rememberSeat`, the newest 6 rooms) and its last room (`pg_last_room`). Closing the app no longer loses the seat.
- **Getting back in.** (1) Reload: sessionStorage still has the room, straight back. (2) App closed: Home shows "You were in room X · Rejoin" (`rejoinOffer`), and typing the code does the same; `joinGame` finds the remembered seat. (3) Another phone, or storage wiped: `joinGame` on a started game sets `seatChoice` and Home's Join view shows the `SeatPicker` sheet listing the seats that are away; tapping one calls `claimSeat`. Only away seats (`connected === false`) can be taken, with no host approval. In a lobby a remembered seat is only taken back if it's away, so a second tab can join as someone new.
- **Presence in every game.** One effect writes `players/<id>/connected` (true now, false via Firebase onDisconnect) for all games. Tapping Leave mid-game also sets `players/<id>/left: true`; coming back clears it. `useGame` exposes the stored room as `room` (type `Room`), because some games' normalisers drop fields they don't know.
- **Dead connections (#232).** Firebase shows a phone its own write at once and queues it, so on a connection that has died unnoticed (common after the lock screen) the move shows on that phone and nobody else's. A room write (`updateRoomPaths`) the server hasn't taken within 4 s, or coming back to the app after 10 s hidden, drops and remakes the connection (`goOffline` / `goOnline`, at most once in 3 s), which sends what was queued. Seats flicker to away for that moment.
- **Leaving never deletes a running game** (it used to, in five games). Mid-game Leave marks the seat away and left. If the leaver is the host, the next connected player in seat order becomes host in the same write (`nextHost`, `hostPaths`).
- **Host away.** State can't tell a closed app from a locked phone: both are `connected: false`. So nothing moves by itself; once the host has been away for 2 minutes (`HOST_AWAY_MS`, timed on each watching phone), `HostAwayBar` in `App.tsx` offers "Take over as host" to everyone connected (`takeOverHost`). The old host comes back as an ordinary player.
- **Closing rooms.** The last person to tap Leave deletes the room (`emptyWithout`: everyone else has left). When everyone just closes the app there is no phone left to delete it, so each phone asks Firebase to stamp `idleAt` on the room as it drops (onDisconnect, server time) and any connected phone clears it; it stays set only when nobody is connected. `sweepEmptyRooms` (run on Home and when a room is created) deletes them by `shouldCloseRoom` (decision #102): a lobby or a finished game after 30 minutes idle (`EMPTY_ROOM_MS`), a game in progress after 7 days (`PAUSED_GAME_MS`), so closing the app pauses a game. No room outlives 30 days.
- **Solo test rooms** have no seats of their own (one phone plays them all), so they're marked `solo: true`, use the same `idleAt` with a 5-minute limit, and the phone that made one (`pg_solo_room` in localStorage) deletes it the next time it opens the app (`clearOrphanSoloRoom`).
- **Room code on game screens.** `TopStrip` reads `RoomCodeContext` (`src/design/roomCodeContext.ts`), which `App` fills during a game (not in lobbies, which show the code large, and not in solo test mode).
- **Joining late** is per game: `canJoinLate(room)`. Today only What On Earth, and only when the lobby's "Joining late" setting is on (`allowLateJoin`, written at start, default on). `joinWOELate` in `woeGameLogic.ts` gives the newcomer the lowest current score; in free-for-all it seats them where the current lap ends and restarts the turn count from the lap's start, so the turn in progress and the order are unchanged and the lap is one turn longer; in teams they join the smaller team. Clocktower will get it with travellers.
- **Away players are dimmed during a game.** `App` fills `AwayContext` (`src/design/roomCodeContext.ts`) with the ids and names of away seats; the shared `Token` dims itself to 0.45 and reads out "away" by name (names are unique in a room), which covers Clocktower, Skull, Spyfall and the Fake Artist result. Lists that don't use `Token` call `useIsAway()` themselves (What On Earth's standings and turn list, Fake Artist's turn chips). Harmonies already marked away seats; Two Rooms shows no player list. The context is empty in lobbies, which dim away seats themselves.
- **Not done:** a game still waits on an away player's turn (only Harmonies can skip one); two phones that claim the same seat at once both become that player.

## Solo test mode

Home → Development tools → Solo test mode: one phone plays every seat. Available for Clocktower, What On Earth,
Spyfall, Two Rooms, Harmonies and 7 Wonders Duel (`create…SoloGame` in `useGame.ts`); not Fake Artist or Skull.

- N fake players are made in one room; `soloPlayerIds` and `activeSoloPlayerId` (sessionStorage, keys still named `botc_solo_*`) say whose view is showing, and `switchSoloPlayer(id)` changes `myPlayerId` without leaving.
- The switcher is a round floating button showing the active player's initials: tap for the players and Leave, drag it out of the way (`SoloSwitcher.tsx`, #122). It doesn't move or resize the game, and `--pg-solo-top` is never set.
- Screens with local draft state are keyed by `myPlayerId` in `App.tsx`, so each fake player gets a fresh screen (#51).
- Solo rooms are marked `solo: true`, close after 5 minutes idle, and are never saved to stats.

## Other room behaviour

- **Room codes:** always `generateUniqueRoomCode()` when creating a room, never `generateRoomCode()` directly (#60).
- **Android Back** is swallowed while in a room (`useBackGuard` in `App.tsx`, #84); leaving is always explicit.
- **The app updates itself while open** (`src/appUpdate.tsx`, #100, #101): it checks when it comes to the front, when back online, and every 5 minutes, shows "Your game is out of date", reloads, then confirms the new build in a toast with one line on what came in (`__BUILD_NOTE__`, `vite.config.ts`: the commit's first line, or a merged PR's title, cut at 60 characters). Safe mid-game because seats are remembered.
