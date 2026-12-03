# Two Rooms and a Boom

Logic: `src/utils/twoRoomsLogic.ts`. Screens: `TwoRoomsLobbyScreen`, `TwoRoomsPlayScreen`. Decision: #59 (the end screen has a host-only Close room).

A deliberately thin digitization of the published social-deduction party game (Basic Game rules
only — the ~93 Advanced character cards are out of scope). The app's job is limited to exactly
what the user asked for: **deal roles/rooms, show a reference card, run the round clock** —
everything else (electing a room leader, picking hostages, physically swapping rooms, checking
the win condition) happens at the table with zero app involvement. This is a much lighter game
than the others in the catalog; there's no interactive resolution logic to speak of.

- **Setup (`startTRBGame`, `twoRoomsLogic.ts`)** — on Start, every seated player is independently
  (a) split into Room A / Room B as evenly as possible via one shuffle, and (b) dealt a role via a
  second, unrelated shuffle: 1 President (Blue), 1 Bomber (Red), a Gambler (Grey) *only if the
  player count is odd*, and the remaining players split evenly Blue/Red. This matches the official
  card composition (equal Blue/Red counts around a fixed President+Bomber, Gambler as the "odd
  player out"). Room and role assignment are intentionally independent shuffles — a room's Blue/Red
  mix is random, exactly like the physical game.
- **Rounds (`advanceTRBRound`)** — `roundIndex` is `-1` (roles just dealt, Round 1 not started),
  then `0`/`1`/`2` for Rounds 1/2/3. `TRB_ROUND_DURATIONS = [180, 120, 60]` seconds, and
  `getTRBHostageCounts(playerCount)` reproduces the official chart (6-10p → 1/1/1, 11-21p → 2/1/1,
  22+p → 3/2/1). Round timers **do not auto-advance into each other** — when a round's timer hits
  0, the app just shows "round over" and waits; the group needs untimed real time to swap hostages
  before the host taps Continue (labelled "Start Round N" or, after Round 3, "Reveal Winner").
  This single `advanceTRBRound` call handles every transition, including the final one to
  `phase: 'ended'`.
- **No leader/hostage/room-swap state is tracked at all** — deliberately, per explicit user
  direction ("it doesn't really need to run the game like that"). The reference card
  (`TwoRoomsPlayScreen.tsx`) shows the hostage chart with the current round highlighted and the
  win condition text, but the app never knows which room anyone is actually standing in after
  Round 1 — that's entirely on the group.
- **Ending** — `phase: 'ended'` just shows a reminder to check the win condition in person (no
  win/loser computation, since the app doesn't track post-Round-1 room membership) plus a
  host-only "Play Again" (`returnToTRBLobby`, clears every player's room/team/role, back to
  `'lobby'`).
- **Solo Test Mode supported** (`createTRBSoloGame`, min 6 players) for previewing role/room
  assignment across every seat, same dev-tool rationale as the other games' solo modes.

## Open

- **Seen in the design previews (2026-10-26, at 375 × 812):** on the deal screen ("Go to room A"), the lamp pool is
  drawn over the middle of the line under the card ("Hold the card to see your team and role"), hiding it.

Tutorial: `#/tutorials/twoRooms` (Learn to play, `docs/tutorials.md`, #567).
