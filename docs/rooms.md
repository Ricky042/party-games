# Rooms: seats, rejoining, joining late, closing (every game)

Decisions: #60, #84, #98, #100–102, #113, #122, #328.

Shared by all seven games; the pure parts are in `src/utils/roomSeats.ts` (tested in `roomSeats.test.ts`), the rest in `useGame.ts` (decision #98).

- **A seat is a player id that never changes.** Ids are used all through each game's state (seat order, votes, hands), so a phone that comes back takes the seat's id (`enterRoom(code, seatId)` → `adoptPlayerId`); no player record is ever moved. No game has rejoin code of its own.
- **Remembering the seat.** The tab's player id is still in sessionStorage (one tab = one player, for testing with several tabs), but each phone also keeps "room code → my player id" in localStorage (`rememberSeat`, the newest 6 rooms) and its last room (`pg_last_room`). Closing the app no longer loses the seat.
- **Getting back in.** (1) Reload: sessionStorage still has the room, straight back. (2) App closed: Home shows "You were in room X · Rejoin" (`rejoinOffer`), and typing the code does the same; `joinGame` finds the remembered seat. (3) Another phone, or storage wiped: `joinGame` on a started game sets `seatChoice` and Home's Join view shows the `SeatPicker` sheet listing the seats that are away; tapping one calls `claimSeat`. Only away seats (`connected === false`) can be taken, with no host approval. In a lobby a remembered seat is only taken back if it's away, so a second tab can join as someone new.
- **Presence in every game.** One effect writes `players/<id>/connected` (true now, false via Firebase onDisconnect) for all games. Tapping Leave mid-game also sets `players/<id>/left: true`; coming back clears it. `useGame` exposes the stored room as `room` (type `Room`), because some games' normalisers drop fields they don't know.
- **Dead connections (#232).** Firebase shows a phone its own write at once and queues it, so on a connection that has died unnoticed (common after the lock screen) the move shows on that phone and nobody else's. A room write (`updateRoomPaths`) the server hasn't taken within 4 s, or coming back to the app after 10 s hidden, drops and remakes the connection (`goOffline` / `goOnline`, at most once in 3 s), which sends what was queued. Seats flicker to away for that moment. A phone only watching writes nothing, so (#234) every open app also checks every 20 s that the server still answers (a read of `stats/ping/<random>`, which no listener holds, so it can't come from the cache); no answer in 6 s remakes the connection, and the room comes back up to date (a player was left watching while everyone else saw their turn).
- **Leaving never deletes a running game** (it used to, in five games). Mid-game Leave marks the seat away and left. If the leaver is the host, the next connected player in seat order becomes host in the same write (`nextHost`, `hostPaths`).
- **Host away.** State can't tell a closed app from a locked phone: both are `connected: false`. So nothing moves by itself; once the host has been away for 2 minutes (`HOST_AWAY_MS`, timed on each watching phone), `HostAwayBar` in `App.tsx` offers "Take over as host" to everyone connected (`takeOverHost`). The old host comes back as an ordinary player.
- **Closing rooms.** The last person to tap Leave deletes the room (`emptyWithout`: everyone else has left). When everyone just closes the app there is no phone left to delete it, so each phone asks Firebase to stamp `idleAt` on the room as it drops (onDisconnect, server time) and any connected phone clears it; it stays set only when nobody is connected. `sweepEmptyRooms` (run on Home and when a room is created) deletes them (and their DC table talk, `talk/<code>`, with `removeRoom` and the sweeps) by `shouldCloseRoom` (decision #102): a lobby or a finished game after 30 minutes idle (`EMPTY_ROOM_MS`), a game in progress after 7 days (`PAUSED_GAME_MS`), so closing the app pauses a game. No room outlives 30 days.
  **Since the rules hardening (#321)** a phone's sweep can only list rooms that carry an `idleAt` stamp (`orderByChild('idleAt')`, `startAt(1)`, at most 50): the old rules refused every cleanup query, so it had never worked from phones. The createdAt / 24-hour sweep is gone (`cleanupStaleRooms` just calls `sweepEmptyRooms`). Rooms from before idle stamps, and the 30-day limit, wait for a server-side cleanup once `api/` has a service account. Phones sign in silently and anonymously, so a player on a new uid can still read the room and take an away seat back.
- **Solo test rooms** have no seats of their own (one phone plays them all), so they're marked `solo: true`, use the same `idleAt` with a 5-minute limit, and the phone that made one (`pg_solo_room` in localStorage) deletes it the next time it opens the app (`clearOrphanSoloRoom`).
- **Room code on game screens.** `TopStrip` reads `RoomCodeContext` (`src/design/roomCodeContext.ts`), which `App` fills during a game (not in lobbies, which show the code large, and not in solo test mode).
- **Joining late** is per game: `canJoinLate(room)`. Today only What On Earth, and only when the lobby's "Joining late" setting is on (`allowLateJoin`, written at start, default on). `joinWOELate` in `woeGameLogic.ts` gives the newcomer the lowest current score; in free-for-all it seats them where the current lap ends and restarts the turn count from the lap's start, so the turn in progress and the order are unchanged and the lap is one turn longer; in teams they join the smaller team. Clocktower will get it with travellers.
- **Away players are dimmed during a game.** `App` fills `AwayContext` (`src/design/roomCodeContext.ts`) with the ids and names of away seats; the shared `Token` dims itself to 0.45 and reads out "away" by name (names are unique in a room), which covers Clocktower, Skull, Spyfall and the Fake Artist result. Lists that don't use `Token` call `useIsAway()` themselves (What On Earth's standings and turn list, Fake Artist's turn chips). Harmonies already marked away seats; Two Rooms shows no player list. The context is empty in lobbies, which dim away seats themselves.
- **Not done:** a game still waits on an away player's turn (only Harmonies can skip one); two phones that claim the same seat at once both become that player.

## Open rooms (#251, #260)

Built from design's round (`design_handoff_party_games/final_A/open-rooms/`: `SPEC.md`, `Open Rooms v2.html` for
Home, the list and Join, `Open Rooms.html` §3–4 for the lobby).

- **Listing.** A **Listed** pill with a light sits in each lobby's top bar (`ListedChip` in `components/openRooms/Listing.tsx`). The host always sees it and taps it to open or close the room (light on = listed; "Full" / "Offline" when it is off the list for that reason); other players see it read-only, only while listed. DC keeps its own row. Off by default. The switch writes
  `open: <time>` on the room (`setRoomOpen`); when the game starts the host's phone clears it, so the next lobby starts
  unlisted. App provides the state through `ListingContext` (`useListingState`): `off`, `on`, `full` (every seat taken)
  or `offline` (the host's phone, or for players the host's seat, is disconnected). Full and offline keep the listing on
  and come back by themselves.
- **Where it sits.** `LobbyLayout` (Fake Artist, Skull, What On Earth, Spyfall, Two Rooms, Harmonies) and TopStrip carry
  the pill, as does Clocktower's séance (and Prey's). DC, The Rework, 7 Wonders Duel and Middle-earth place them
  themselves, in their own face (`ListingSkin`). Design's rule puts the chip after the room code in the top strip; no
  lobby's strip shows the code, so it follows the lobby's name there.
- **The index.** While the room is listed, in its lobby and not solo, the host's phone keeps `openRooms/<code>`: game,
  Clocktower script, host's name, players, most players (`listingMax`: the join limit, Clocktower 15), when listed
  (`openRoomEntry`, written by `useGame` through `hooks/openRoomsStore.ts`). A room that starts stays on the list as `live: true` (an "In play" ticket with Watch, unless the host turned watching off) until it is back in its lobby; `joinable` leaves it out, `listable` keeps it. Firebase removes it when the host's phone
  drops and it's written again on reconnect. A full room's entry stays, marked `full` by `listOpenRooms`; the list
  hides it (`joinable`).
- **Home.** The place card's helper line ends in the Open rooms pill: the newest three hosts' tokens, "N open" (or
  "Open rooms"), a chevron. It opens `OpenRoomsView` (`components/openRooms/Rooms.tsx`): tickets, newest first, live;
  times refresh every 30 s. A room that leaves shows why ("Just filled · leaving the list", "Just started", "No longer
  listed": a gone room's phase is read once to tell), holds 1.2 s and collapses. A tap reads the room's phase, listing
  and seats first (`whyDead`); a dead one is marked the same way with a toast, and Join never opens. Otherwise Join
  opens with the code arriving filled and the room named on the place card. None open: an empty dashed ticket and
  "Enter a room code", back to Home with the first box focused.
- **Join link (#320).** The Share button's URL carries `?join=CODE`. A `?watch=CODE` link goes straight to watching a started room (see Watching). `HomeScreen` reads it once on load, removes it from the address, checks the room and opens the Join step with the code filled.
- Motion is `design/motion-openrooms.css`. Like rooms, anyone can read and write the list until there are logins.

## Watching (decision 328)

Anyone can watch a started game; nobody at the table needs to do anything. Rules for the screen and the view: `docs/spectate-leaderboards-plan.md`.

- **On by default.** The host can turn it off (`watch: false` on the room, `setRoomWatch`; absent = on) from the eye chip's sheet. Off removes the view; watchers see "watching is off".
- **Who sees what.** A watcher reads only `spectate/<code>/view` (built field by field in `utils/spectate/publicView.ts`, seats keyed `s0`, `s1`…, no player ids, no hidden roles or hands) and, from the room, only `phase` and `watch` (`checkWatchable`). Never `games/<code>`. Max 8 watchers (`MAX_WATCHERS`, client side only). No chat.
- **The host's phone writes the view.** `useSpectateMirror` (from `useGame`): the phone that runs the room (host seat, or a solo room's phone) writes it 300 ms after a change a watcher would see, only while `spectate/<code>/watchers` has someone and the game has started. It is removed when the last watcher leaves, when the host's phone drops (onDisconnect) and when watching is turned off; if another phone removes or replaces it (host handover) it is rewritten. Firebase reads and writes are in `hooks/spectateStore.ts`.
- **The watcher's side.** `useSpectate(code)` marks `spectate/<code>/watchers/<uid>` (removed on disconnect, re-marked on reconnect). Statuses: connecting, live, waiting, off, gone, full, error. `SpectateScreen` is one screen for every game, in the watched game's lamp. `App` keeps `watchCode` (sessionStorage `pg_watch_room`) apart from `useGame`: a room the phone sits in always wins, a watcher is never a player, rejoin is untouched.
- **Ways in.** Join shows "Watch the game" above "Join room" when the code is a started room that can be watched. `?watch=CODE` goes straight to watching (a lobby opens Join instead; watching off shows a message on Home). Open rooms tickets for started rooms ("In play") have Watch.
- **Players see it.** Nothing floats over the game (decision 334). `WatchHost` (in `components/WatchChip.tsx`), drawn once in `App` around any started game, provides `WatchContext`: `TopStrip` shows a small eye mark with the count (the host always has it: a quiet eye, a struck eye when off), games with no top strip (DC, Duel, Middle-earth) have a Watching row in their menu, and the first watcher shows a brief toast. The sheet has the Watching on / off switch.
- **Limits.** Two Rooms never shows roles; Skull shows only total coasters once a round is over; DC victory points stay hidden until the end; Harmonies scores follow the room's running-scores setting. The rules need `firebase deploy --only database`; until then watchers see "Can't reach the table". Anyone signed in can still read a raw room if they have its code.

## Solo test mode

Home → Development tools → Solo test mode (shown only on a phone with the approval password, #263): one phone plays every seat. Available for Clocktower, What On Earth,
Spyfall, Two Rooms, Harmonies and 7 Wonders Duel (`create…SoloGame` in `useGame.ts`); not Fake Artist or Skull.

- N fake players are made in one room; `soloPlayerIds` and `activeSoloPlayerId` (sessionStorage, keys still named `botc_solo_*`) say whose view is showing, and `switchSoloPlayer(id)` changes `myPlayerId` without leaving.
- The switcher is a round floating button showing the active player's initials: tap for the players and Leave, drag it out of the way (`SoloSwitcher.tsx`, #122). It doesn't move or resize the game, and `--pg-solo-top` is never set.
- Screens with local draft state are keyed by `myPlayerId` in `App.tsx`, so each fake player gets a fresh screen (#51).
- Solo rooms are marked `solo: true`, close after 5 minutes idle, and are never saved to stats.

## Other room behaviour

- **Room codes:** always `generateUniqueRoomCode()` when creating a room, never `generateRoomCode()` directly (#60).
- **Android Back** is swallowed while in a room (`useBackGuard` in `App.tsx`, #84); leaving is always explicit.
- **The app updates itself while open** (`src/appUpdate.tsx`, #100, #101, #317): on launch a loading screen with a progress bar covers the app while it checks (max 4s) and downloads a new build; then it checks when it comes to the front, when back online, and every 5 minutes, shows "Your game is out of date", reloads, then confirms the new build in a toast with one line on what came in (`__BUILD_NOTE__`, `vite.config.ts`: the commit's first line, or a merged PR's title, cut at 60 characters). Safe mid-game because seats are remembered.

### Watching: real boards, and watching from a lobby (decision 335)

- **Boards in the view.** `SpectateView.board` carries a game's open table, built by value in `utils/spectate/boards/<game>.ts` (`encode…` on the host, `decode…` on the watcher, null on anything malformed). `SpectateScreen` draws the game's own watch screen (`screens/watch/`) when the board decodes and the game is live, and the generic table otherwise (lobby, game over, no board for that game yet). Built so far: Harmonies, DC. Next, in order: Duel, Middle-earth, Clocktower town, Fake Artist.
- **DC (decision 336).** `boards/dc.ts` carries the Line-Up (card ids, no instance numbers), the top Super-Villain once face up, the sizes of the Kick/Ritual, Weakness, main deck and Transformation Zone stacks, the Power left, and per seat its hero(es), Locations, hand/deck/discard counts (plus score pile and Crypt counts), and the cards played this turn. Never a hand's or pile's contents or order, prompts, queue, seed, dealt heroes, under-hero cards or Evolve counters. `screens/watch/DcWatch.tsx` reuses the game's own `LineUp`/`LineUpGrid`, `PlayerStrip`, `CardFace`, `CardView` and `HeroView` and follows the turn seat like Harmonies; its menu has the watcher count, "Scores and what happened" and Stop watching (DC has no rules reader, so no rules row).
- **Follow, or look around.** `screens/watch/follow.ts`: a watcher follows the seat whose turn it is (its board, its cards, each token as it lands); tapping another seat browses that board and an underline shows which; "Follow turn" goes back. Supply and the card row are always on view, read-only. The menu holds scores, rules, "Scores and what happened" (the generic table, with "The board" back) and Stop watching.
- **Lobby: Watch instead.** In a lobby with another person seated (`canWatchFromLobby`: not solo, watching on, someone besides bots), the leave dialog (`ConfirmRoomExit`, via `LobbyWatchContext` from `App`) offers "Watch instead": the player leaves the seat, then watches the same code. The host's seat passes on as on any leave (`heirOf`). The host's phone now mirrors lobbies too. The watch screen of a lobby has "Take a seat" (`joinGame` with the stored name), which shows an inline message if the table is full or the name is taken.
