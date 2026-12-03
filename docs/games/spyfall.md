# Spyfall

Logic: `src/utils/spyfallLogic.ts` (tests beside it). Locations: `src/data/spyfallLocations.ts`. Screens: `SpyfallLobbyScreen`, `SpyfallLocationsScreen`, `SpyfallPlayScreen`.
Decisions: #46–57, #66, #73. The screens were redrawn in Direction A, so button labels and emoji quoted below may differ; the rules and state are current.

## Flow

A minimal-component, phone-light hidden-role deduction game — added specifically because the
user wanted more "verbal/social, phone-as-facilitator-not-the-game" party games (in the same
spirit as What On Earth), with one twist on the classic Spyfall formula: **the location pool
isn't a bundled word bank — the players build it themselves** at the table before playing, the
same way a physical group would write locations on scraps of paper.

```
SpyfallLobbyScreen: room code, player list, a locationMode toggle (host-only — "✏️ Custom" or
  "🎲 Preset"), and a discussionSeconds slider (4–15 min, default 8). No location UI lives here
  at all. Start Game enabled once canBeginSpyfallSetup(gs) — just MIN_PLAYERS (3) seated;
  locations aren't checked in the lobby since preset mode needs none and custom mode's pool is
  built on the NEXT screen. Tapping Start Game calls beginSpyfallSetup(gs):
    locationMode 'preset' → seeds gs.locations from SPYFALL_PRESET_LOCATIONS (30 built-in
      generic location names, data/spyfallLocations.ts) and jumps straight into the first round
      (phase: 'playing') — no contribution step at all.
    locationMode 'custom' → phase: 'locations', a real synced gs.phase (NOT client-only nav
      state) — every player's screen changes together the instant the host taps Start Game.

SpyfallLocationsScreen (phase: 'locations', custom mode only): the shared contribution screen
  everyone lands on together. Any player types a location into the shared input →
  addLocation() appends it to gs.locations (case/whitespace-insensitive de-dupe, rejected once
  the pool hits MAX_LOCATIONS = 30 — the input visibly disables and shows "pool full"; raised
  from an earlier 20 to match the preset bank's own size). Only the HOST can remove entries
  here (a deliberate simplification from the earlier per-player self-delete model — see design
  decision below). The host's "Next →" button is gated on canProceedFromSpyfallLocations(gs)
  (MIN_LOCATIONS = 6 minimum) and calls startSpyfallRound(gs) to actually begin play — everyone
  else sees "Waiting for host to continue…".

startSpyfallRound(gs) → phase: 'playing'
  → drawLocation() picks a random not-yet-used location (reshuffles the WHOLE pool back in and
    tries again the moment every location has been drawn this session, so the game can never
    just run out no matter how many rounds you play with a small pool)
  → spyId chosen uniformly at random from gs.seatOrder
  → assignRoles(gs, location, spyId): if the drawn SpyfallLocation carries a curated `roles`
    list (always true for preset locations, never true for custom ones), every non-Spy is dealt
    one automatically — shuffled, cycling back through the list if there are more non-Spies than
    roles. Custom locations have no curated roles, so this starts as {} instead — see
    setSpyfallRole below for how non-Spies fill theirs in themselves.
  → currentRound: { spyId, locationId, location, roleAssignments, bannedRoles: [],
    timerEndsAt: <see below — not always set immediately anymore> }

**The discussion clock only starts once every non-Spy has a role** — `timerEndsAtIfReady()`
  checks `Object.keys(roleAssignments).length >= nonSpyCount(gs)`; for preset locations that's
  trivially true the instant the round starts (roles are auto-assigned), so `timerEndsAt` is set
  right away exactly as before. For a custom (roleless) location it's initially false, so
  `timerEndsAt` starts as `null` — SpyfallPlayScreen checks this single field to decide whether
  to show the dedicated `RoleSetupScreen` (below) instead of the normal discussion screen.

setSpyfallRole(gs, playerId, roleText): the only way roleAssignments ever gets filled in for a
  custom (roleless) location — any non-Spy player types in their own role while `timerEndsAt`
  is still null. No-op for the Spy, an already-banned role, or once the round has ended.
  **Duplicate handling**: if the (case-insensitive) text matches another non-Spy's already-
  claimed role, BOTH players lose their assignment, the text is pushed onto `bannedRoles` (so
  nobody — including those two — can claim it again this round), and neither player's role gets
  set from that submission; both simply see the input reappear next render. The moment a
  submission makes every non-Spy's `roleAssignments` entry present (no duplicate this time),
  `timerEndsAt` gets computed and set in that same update — the discussion timer and the normal
  play screen appear for everyone simultaneously, no separate "phase advance" step needed.

RoleSetupScreen (`SpyfallPlayScreen.tsx`, shown whenever `currentRound.timerEndsAt === null`):
  Spy view     → "YOU'RE THE SPY" + "Waiting for the other players to come up with their roles…"
                 — no location, no guess option, just a wait state (matches the physical rule
                 that the Spy has nothing to do until real discussion actually starts).
  Non-Spy, no role yet → the location card, an input to type a role, and the running
                 `bannedRoles` list so they don't waste an attempt on an already-taken one.
  Non-Spy, already submitted → their locked-in role (read-only) + "waiting for others" message.
  All views    → an "N / M players ready" progress counter. The screen has no vote button and
                 no discussion timer, since neither makes sense before roles (and therefore real
                 discussion) exist yet.

Once every non-Spy round-trips through RoleSetupScreen with a valid role, `timerEndsAt` flips
non-null and every player's next render falls straight through to the normal discussion screen
described below — same component, same `gs.currentRound`, just a different render branch.

Every player's SpyfallPlayScreen (main discussion screen, `timerEndsAt` non-null) renders based
on whether currentRound.spyId === myPlayerId:
  Spy view    → no location shown at all, just a static "Your Role: I am the Spy 🕵️" box for
                visual parity with the non-Spy role display (it's not a real role — there's
                nothing to type or submit, purely a "matching UI shape" touch).
  Non-spy view → "THE LOCATION IS: {location}" card, plus a read-only display of their role
                (guaranteed present by the time this screen ever renders).
  Both views  → a LocationReferenceList showing every location in the pool as a reference,
                directly on the main discussion screen (not hidden behind a button) — for the
                Spy it's interactive: tapping a location greys it out as a private process-of-
                elimination aid (purely local component state, resets every new round, never
                synced or treated as an actual guess); for everyone else it's a plain read-only
                list. A separate "🎯 Guess The Location" sheet is still the actual (consequential)
                guess action — it lists every location too, with any of the Spy's greyed-out
                marks carried over as a dimmed/struck visual hint, but every entry stays tappable
                there since it's still a real, resolving guess. Everyone (Spy included) also sees
                the shared discussion timer and a "📢 Call For a Vote" button.

Voting (#66, #57): callSpyfallVote() opens gs.activeVote (any player, any time, only if none is
  active and there's no roundResult yet). Every phone shows the full-screen vote for the whole
  VOTE_WINDOW_MS (30 s). castSpyfallVote() only records the vote: nothing resolves early, nothing
  locks, and a vote can be changed until the clock runs out. resolveSpyfallVoteTimeout() then
  checks once (tallyUnanimous): a suspect is accused when EVERY OTHER seated player voted for
  them. The accused's own vote never counts, because nobody can vote for themselves.
    - accused is the Spy       → roundResult: 'spyCaught', non-Spies win and score
    - accused is innocent      → roundResult: 'spyEscapedVote', the Spy wins and scores
    - nobody accused by all    → the vote clears with no score and the round carries on

The Spy's own private action, independent of any vote: guessSpyfallLocation(gs, text) compares
  (case-insensitively) against currentRound.location — correct → 'spyGuessedRight' (Spy wins
  instantly, scores SCORE_SPY_GUESS_RIGHT); wrong → 'spyGuessedWrong' (round ends, non-Spies win
  instantly and score SCORE_NON_SPY_WIN each). One shot only — the UI's guess sheet closes
  immediately after either outcome.

Timer hits 0 with no other resolution → resolveSpyfallRoundTimeout() sets 'timeExpired' — the
  Spy survived the whole round undetected, wins by default, and scores SCORE_SPY_ESCAPES.

**Scoring** (SpyfallPlayer.score, cumulative for the lifetime of the Firebase room — see design
  decision below for exactly when it resets, which is NOT on Start Game):
    - Every non-Spy scores SCORE_NON_SPY_WIN (1) when the Spy is unanimously caught or guesses
      wrong; whichever of them personally cast a vote FOR the real Spy during a spyCaught
      resolution additionally scores SCORE_CORRECT_VOTER_BONUS (1), so a correct voter nets 2.
    - The Spy scores SCORE_SPY_GUESS_RIGHT (4) for actively deducing the location, or
      SCORE_SPY_ESCAPES (2) for winning passively (surviving the timer, or the group unanimously
      accusing an innocent player instead).
    - Nobody scores anything from a vote that times out without reaching unanimity.
  Shown on RoundResultScreen (every player, sorted by score) and, once any player has a nonzero
  score, as a small number next to each name in the Lobby's player list.

Any roundResult → RoundResultScreen (reveals the Spy's identity + the actual location either
  way, so no one's left wondering, plus the scoreboard above) → host taps "🔁 Next Round"
  (nextSpyfallRound — same location-draw/spy-pick logic as the initial start, reusing the
  existing pool) or "Back to Lobby" (returnToSpyfallLobby — resets phase/round/vote state but
  deliberately KEEPS gs.locations AND scores). Pressing "Start Game" again from that Lobby
  (beginSpyfallSetup) ALSO does not touch scores — see design decision below.
```

Design decisions and simplifications:

- **A unanimous WRONG accusation ends the round in the Spy's favour** (`spyEscapedVote`). A vote
  needs everyone but the accused to agree; a majority is not enough (the user's rule).
- **Real per-location roles exist** (see decisions #49/#50 below) — the "no per-location roles,
  not feasible without an LLM" limitation from this decision's original wording no longer
  applies; preset locations carry a curated role list, and custom locations get player-typed
  roles via their own dedicated setup screen.
- **Custom locations survive "play again"** (Next round, or Edit locations: `editSpyfallLocations`, #73).
- **`returnToSpyfallLobby` resets `usedLocationIds` but deliberately preserves `locations` AND
  every player's `score`** — re-typing 6+ locations, or losing a session's progress, just to add
  a couple more locations to the pool would be tedious/unfair. *(An earlier version of this
  decision also had `beginSpyfallSetup()` — i.e. pressing Start Game — reset scores to 0; that
  was corrected in decision #52 below, since it broke "Play Again" from the win screen. Scores
  now only ever reset when the room itself is destroyed.)*
- **Solo Test Mode is supported** (`createSpyfallSoloGame`, `SoloSwitcher.tsx` generalized to
  `gameState ?? woeGameState ?? spyfallGameState`) even though a room full of fake players can't
  meaningfully "discuss" anything — it's there for verifying the reveal/vote/round-result state
  machine across every seat's POV, the same dev-tool rationale as BotC/WOE's solo mode, not for
  actually playing solo. `SpyfallPlayScreen`/`SpyfallLocationsScreen` are keyed by `myPlayerId` in
  `App.tsx` specifically so switching the solo POV remounts their local draft-text state fresh
  per fake player (see design decision below).

Tutorial: `#/tutorials/spyfall` (Learn to play, `docs/tutorials.md`, #567).
