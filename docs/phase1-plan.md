# Phase 1: identity and history (the data layer)

Planned 2026-11-12 (Fable plan, figures checked against the code by the planner). Decisions: `docs/decisions.md`. Rules already in `database.rules.json` (`profiles`, `history`, tested in `rules-test/`). The design brief is `docs/briefs/profile-stats.md`. **No UI is built until design answers it.**

## Facts that shaped it

- `GameKey` in `src/hooks/gameDefs.ts` has 12 keys (botc, fakeArtist, skull, whatOnEarth, spyfall, twoRooms, harmonies, duel, dc, dcRework, dcOrigins, lotr); Clocktower's three scripts go in a `variant` field.
- The connection check reads `stats/ping/<random>` (`useGame.ts`), so `stats` must stay readable to signed-in phones.
- Only Clocktower has a per-game id (`gameId`, `src/utils/botc/setup.ts`). Other rooms are reused for the next game, so a record's id is `<ROOM>-<base36 time>` stamped by the host as `rec` on the room.
- Spyfall never reaches `ended`: one round is one record. Two Rooms ends with no winner in state: result `none` unless design adds a "who won" step. Skull's winner is written by the screen (`SkullGameScreen.tsx`): test `!!winner`.
- Rooms hold no seat-to-uid link. Write `players/<id>/uid` at join so other players' records can carry a uid; without it records still work.

## `profiles/$uid`

`{ v: 1, name (1-20), createdAt, updatedAt?, token? (reserved), settings?: { mute?, haptics? }, legacy?: { deviceId }, migrated?: { stats } }`. `botc_player_name` becomes `name` (localStorage stays as the first-paint cache); `pg_device_id` becomes `legacy.deviceId`. Seats, last room, the approval key and other local keys stay local. Created lazily with `update()` on first name save or first record; never blocks a game.

## The game record: `history/$uid/$gameId`

One copy per player, written by that player's own phone (no trust in the host, nothing lost if the host is away, per-uid reads). A player can forge their own history; acceptable on the free plan, and leaderboards must go through `api/` (Phase 3).

`GameRecordV1 { v: 1, game, variant?, at, room, n, me, result: win|loss|draw|none, by?, score?, rank?, role?, side?, len?, src?: 'legacy', players: { [seat]: { name, won, score?, role?, side?, uid?, bot? } } }`. Built by a pure `buildRecord(key, state, room, mySeat, now)` ending in `compact()` (omits undefined, null and empty strings), driven by a per-game `ResultAdapter` (`isOver`, `seats`, `draw?`, `variant?`, `by?`, `len?`) in `src/utils/records/adapters.ts`.

| Game | Over when | Result comes from |
| --- | --- | --- |
| botc | `phase==='ended'` and `winner` | reuse `buildGameRecord` in `utils/stats.ts`; variant `script`; len `dayNumber` |
| fakeArtist | `phase==='ended'` | `winner`, `fakeArtistId` |
| skull | `!!winner` | `winner` seat id; score `tokens` |
| whatOnEarth | `phase==='ended'` | `winnerIds`, `players[].score`; variant `mode` |
| spyfall | `roundResult` set | `roundResult.kind`, `spyId`; role from `roleAssignments` |
| twoRooms | `phase==='ended'` | none: result `none` |
| harmonies | `phase==='ended'` | `harmoniesWinners(st)`; bots flagged |
| duel, lotr | `phase==='ended'` | `winner.{id,by}`, null id is a draw |
| dc, dcRework, dcOrigins | `phase==='ended'` | `winners[]`, `scores[].vp`; role is the hero; variant from `set` |

**Who writes:** one hook, `useGameRecord(game)`, mounted in `App.tsx`, replaces the effect in `WinScreen.tsx`. When `isOver` first turns true the host writes `rec: { id, at }` on the room with `update()` and clears it when play resumes; each seated, non-solo phone that sees `rec.id` writes its own record. Idempotent three ways: the id, the rule (`!data.exists()`), a `useRef`. Best-effort (`.catch(() => {})`).

## Migrating device-id stats

One-time `src/utils/records/migrate.ts` when a uid exists, `pg_device_id` is real and `profiles/$uid/migrated/stats` is absent: `loadStats()` once, a pure `legacyToRecords` keeps games where `devices[gameId][seat] === deviceId` (`src: 'legacy'`, original `at`, same gameId as key), writes only the missing keys, stamps `migrated.stats`. Games the phone never reported a seat for are skipped (matching by name is unsafe). `stats/games` and `stats/devices` stay readable and closed to new writes until the migration is retired. Clocktower's Stats screen swaps `loadStats()` for `loadMyHistory(uid)` via a pure `toLegacyGames(records)` into the existing `summarize()`; the numbers become "games I played in".

## Build order (no UI)

Status 2026-11-13: steps 1, 2 and 4 to 8 are built (data layer pushed in 251bcf7, wiring shipped after it, no visual change); step 3 was done in Phase 0. Left: step 9 and, once the rules are deployed and the migration has run, removing the legacy path (WinScreen's `saveGameRecord` and `saveDevice` are kept as a dual-write until then, and Stats keeps its `loadStats()` fallback until `migrated.stats` is stamped).

1. `records/types.ts`, `compact()`, `buildRecord` with the botc adapter (moved from `stats.ts`), tests.
2. Adapters for the other 11 games, tests.
3. ~~Rules blocks, emulator tests, CI~~ (done in Phase 0).
4. `historyStore.ts` (`saveRecord`, `loadMyHistory`) and `profileStore.ts` (`ensureProfile`, `saveName`, settings); `storeName()` mirrors to the profile.
5. The `rec` stamp in `useGame.ts` (host writes and clears, via `updateRoomPaths`), pure `recStamp(room, isOver)`, tests; `players/<id>/uid` at join.
6. `useGameRecord.ts` in `App.tsx` (best-effort, own record per seated non-solo phone, `at` capped at the phone's clock); the WinScreen effect, `saveGameRecord` and `saveDevice` stay until the rules are live.
7. `migrate.ts`, tests, run once after sign-in.
8. `Stats.tsx` reads history only once the migration is stamped, else the legacy `loadStats()` (one new record must not hide older games).
9. Docs.

## Tests

Pure Vitest: each of the 12 games with an ended fixture (win, loss, draw, bots, null winners, Spyfall's kinds, DC variants); `buildRecord` JSON round-trip identical, no empty objects, `players[me]` present, null when not over or solo; `legacyToRecords` cases; `toLegacyGames` + `summarize` equal today's `stats.test.ts` numbers; game id matches the rule's regex. Rules: `rules-test/` (`npm run test:rules`).
