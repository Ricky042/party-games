# Spectating and leaderboards (plan, 2026-11-13; spectating built through step 5, leaderboards built end to end and traced by reading code and tests, not yet seen live)

Planned by a Fable Plan agent at the user's request. Spectating steps 1 to 5 are built (see "Built so far"); step 6 is not; the leaderboards are built. Both fit the free plan; leaderboards need one user step (a service account key in Vercel), spectating only a rules deploy.

## Facts that shape both

- `games/$roomCode` is readable and writable by any signed-in (anonymous) phone: anyone with a room code can already read every role and hand and can fabricate a finished room. Spectating widens who is invited to that hole; it doesn't open one.
- Rooms are writable by anyone, so recomputing results on a server buys no security over trusting the host's stamp. The server carries no game logic.
- `api/` is plain JS with no dependencies on purpose; plan for zero new dependencies (no `firebase-admin`; mint the access token with `node:crypto`).
- `removeRoom` (`src/hooks/roomStore.ts`) deletes `games`, `talk`, `openRooms` in one root update: any new per-room path joins it, and its rule must allow the delete.

## Spectating: a host-written public mirror, `spectate/<code>`

The spectator never subscribes to `games/<code>`. The host's phone writes a small public view built by a pure allowlist function (never by spreading state). Friends-grade security today (a technical person with the code can still read the raw room); the real fix is a rules change later, not a rewrite.

What a spectator sees is what someone standing at the table, holding nobody's phone, would see; everything is revealed at the end. Never shown before the end: Clocktower roles, night info, bluffs; Skull's unflipped coasters and hands; Spyfall's location and spy; Fake Artist's word and fake; Two Rooms' roles; What On Earth's current concept; board games' deck and bag order and face-down ids; DC hand contents and deck order.

Flow: Join offers **Watch** for a started room (and `?watch=CODE`); watchers write `spectate/<code>/watchers/<uid>` with onDisconnect remove; the host mirrors only while a watcher is present and can turn watching off (`watch: false` on the room); players see an eye chip "2 watching" drawn once in `App.tsx`. Max 8 watchers (client-side); no chat in v1; no public list of live rooms.

Data: `spectate/<code>/view` `{ v:1, game, variant?, phase, at, seats, order, turn?, round?, timerEndsAt?, log?, result?, board? }`, `spectate/<code>/watchers/<uid>`. Rules block `spectate/$roomCode`: read signed-in; `view` write signed-in with shape checks; `watchers/$uid` write by that uid; node deletable. Add `spectate/<code>: null` to `removeRoom` and the sweeps.

**Built so far:** step 1 (`src/utils/spectate/publicView.ts` and its no-leak test for every game: every field a view does not name is scrambled and the view must not change). The view also carries `status` (what is happening, in a line), seats are keyed `s0`, `s1`… so a watcher never learns a player id, and `board` waits for step 6. Two things differ from "everything is revealed at the end": Two Rooms never shows roles (they are turned over at the table, after the Gambler guesses, and the app never learns who won), and Skull shows only each player's total coasters once a round is over (the hand and stack split would say which kind was thrown away). Step 2 (rules for `spectate/$roomCode` with emulator tests, `live` on an Open rooms entry, and the node deleted with its room by `removeRoom` and the sweep): **the user must run `firebase deploy --only database`** before watching works. Step 3 (`useSpectateMirror`, called from `useGame`): the phone that runs the room writes the view 300 ms after a change, only while `spectate/<code>/watchers` has someone in it and the game has started; the view is removed when the last watcher leaves or the host's phone drops, and, when the host turns watching off (`watch: false`), the view (the watchers' marks stay). A listed lobby that starts keeps its Open rooms entry, marked `live` (the room holds `live: <when listed>` until it is back in its lobby). Steps 4 and 5 (built, one commit): `useSpectate` and `SpectateScreen` (one screen for every game: status, seats, log, Stop watching), the Watch entries (Join, `?watch=CODE`, Open rooms), `WatchChip` (the eye chip, with the host's on/off switch), and the app lab sections "Watching a game" and "Someone is watching". Step 6 (per-game boards), chat and leaderboards are not built. Limits: nothing checked against the live database until the rules are deployed; the 8-watcher cap is client-side; anyone signed in can still read a raw room if they know its code.

Build order: (1) `utils/spectate/publicView.ts` + a no-leak test per game (sentinel strings in every secret field, assert the JSON contains none); (2) rules + emulator tests + removeRoom (user deploys); (3) `useSpectateMirror` (host, debounced ~300 ms); (4) `useSpectate` + a generic SpectateScreen + the Watch entry: first visible release, a live scoreboard for every game; (5) eye chip and host sheet; (6) per-game public boards, one commit each (Harmonies, Duel, Middle-earth, Fake Artist canvas, Clocktower town, DC line-up, then Skull, Spyfall, Two Rooms, What On Earth).

The real fix, later and ask first: restrict `games/$roomCode/.read` to members; costs mid-game rejoin from a new phone needing the host's tap.

## Leaderboards: the server is the only writer, the host's stamp is the evidence

Ranked per game by Elo (see the rulings at the end; the plan's original wins ranking is replaced). Default tab "Played with you" (filtered by the uids in my own history), second tab "Everyone". **Opt-in, off by default** (`profiles/<uid>/settings/board`).

Verification: the host's stamp grows to `rec: {id, at, game, variant?, res: {<seat>: 'w'|'l'|'d'}}` (existing adapters). Each phone posts `{room, idToken}` to `api/board.js`, which verifies the token (Identity Toolkit REST), reads only `games/<room>/rec`, `players/*/uid`, `solo`, and counts the result for the caller only if their uid is seated, the room isn't solo, 2+ distinct human uids are seated and the id is new. It writes `verified/<uid>/<gameId>` and recomputes that player's tally from their verified rows (no increments, no races). Stops: editing your own history; hurting or inflating others. Doesn't stop: one person with two accounts playing a fake room (damped by "Played with you", a daily cap of 60, and an admin `banned/<uid>`).

Data: `verified/$uid/$gameId` (owner or admin read, write false); `boards/$game/$uid` `{name, g, w, d, streak, best, last}` (signed-in read, write false, `.indexOn: ['w']`, only for opted-in players); `banned/$uid`; `settings/board` (profile rules' `$other: false` needs it). Developer view: everyone's tallies from `verified` (admins). Cost: zero (one small function call per player per game, Vercel Hobby; 4 of 12 functions).

Build order: (1) pure `utils/board/tally.ts` + `rank.ts` + tests; (2) `stampResults` on the host's stamp (harmless alone); (3) rules + emulator tests; (4) `api/_lib/google.js` + `api/board.js` ("not configured" until the env var exists); (5) `boardStore.ts` and the report call beside `saveRecord`; (6) opt-in toggle and Leaderboards view from the You sheet; (7) developer section.

Risks: a cleared-storage uid orphans an entry (account linking, Phase 3, fixes it); a room deleted before a late phone reports loses that result; team games inflate wins (the Rate sort offsets it); the service key lives only in Vercel env.

## Needs the user

1. Watching on by default for anyone with the code (recommended), or the host turns it on per room?
2. No public list of live rooms to strangers for now (recommended).
3. The real hidden-information fix later, with its mid-game rejoin cost?
4. Leaderboard defaults: opt-in; ranked by wins with a Rate sort; "Everyone" tab visible at all?
5. A Firebase service account key (Realtime Database Admin) set as `FIREBASE_SERVICE_ACCOUNT` in Vercel, for `api/board.js` (also closes `rateLimits` and does server-side room cleanup: GitHub #131).
6. Vercel Hobby is non-commercial: fine for this project; changes if the app is monetised.

## Rulings (2026-11-13, the user) — these override the plan above

- **Watching:** on by default, the host can disable it.
- **Live rooms:** a room that is open (listed in Open rooms) can be joined to spectate at any time after the game has started, not only with a code. Open rooms gets a Watch action for started rooms; the host's disable switch hides it. (Strangers can then watch listed rooms: the allowlist view matters more, and the per-game no-leak tests are mandatory.)
- **Leaderboards are always on:** no opt-in. Every player with a verified result is ranked (names are already sanitised to 20 characters); the opt-in card and `settings/board` are dropped. The You sheet still needs a clear note that results are public by name.
- **Rating: an Elo system, a separate rating per game** (not wins). Designed on build: start 1000, K 32 falling to 16 after 30 games; a multiplayer game is scored pairwise by placement (each pair of players is a match, the update is averaged over opponents); a team game uses each side's average rating; draws are half a point; a game with no result (Two Rooms) isn't rated. Rank by rating, shown beside games played; a player is listed once they've played 5 rated games of it (the old rate gate becomes a provisional marker below that). Recomputed from the player's `verified` rows in order, so a replay can't double count. Pure `utils/board/elo.ts` with tests first.
- **Service account key:** undecided; leaderboards cannot go live without it (spectating can).

## Built so far (leaderboards)

Steps 1 and 2 (2026-11-13, decision 330): `src/utils/board/{elo,tally,rank}.ts` with `board.test.ts`, and `utils/records/stampResults.ts` feeding the host's `rec` stamp (`game`, `variant?`, `res`, `rk?`, `sd?`; see `RecResults` in `adapters.ts`). Steps 3 and 4 (decision 331): rules for `verified`, `boards`, `banned` (**the user must run `firebase deploy --only database`**), and `api/_lib/{google,board}.js` + `api/board.js`, which needs `FIREBASE_SERVICE_ACCOUNT` in Vercel (set by the user 2026-11-13; not yet tried against the live database). Not built: step 5 (`boardStore.ts` and the report call beside `saveRecord`), 6 (Leaderboards view, the You-sheet note that results are public by name) and 7 (developer section).

Steps 5 to 7 (decision 332): `utils/boardStore.ts`, the report call in `useGameRecord`, `components/profile/Leaderboards.tsx` in the You sheet, the developer count, and an app lab scenario "Leaderboards". Rules deployed and `FIREBASE_SERVICE_ACCOUNT` set by the user 2026-11-13; the first real game through `api/board` has not been seen yet.

Verified 2026-11-23 (decision 433), by reading the code and running the tests (unit and emulator rules); nothing was written to the live database. The path: the host stamps `rec` (`useGame` `recStamp` + `stampResults`), each phone's `useGameRecord` saves the record then calls `reportResult`, `api/board.js` checks the ID token (`VITE_FIREBASE_API_KEY`), reads `rec`, `solo` and `players/<id>/uid`, and writes `verified/<uid>/<id>` and `boards/<game>/<uid>`. **Rated games:** every game except Two Rooms (decided at the table, deliberately unrated). The list is `RATED_GAMES` in `api/_lib/board.js` and in `src/utils/boardStore.ts` (`dcRework` and `dcOrigins` stay for old rooms); `stampResults.test.ts` checks every adapter game is in both. Wingspan, Tend and Heat were missing until this check, so the server answered "game is not rated". **A game counts nothing, silently, when:** it is a solo room; only one distinct human uid played; a phone is an old client with no `players/<id>/uid`; only bots played; the stamp has no `res`; the player is at the 60 a day cap or banned; or the game is not in `RATED_GAMES`. **On the phone:** each Your games card shows the rating and a status line from `ratingStatus()` in `utils/board/rank.ts` ("Early rating, N to be listed" under 5 rated games, "Early rating, listed" for 5 to 9, "Listed" from 10) in a fixed two-line slot; the Leaderboards own-note uses it and rows say "early rating (under 10 games)". Still never seen live: the first real two-phone game through `api/board`.
