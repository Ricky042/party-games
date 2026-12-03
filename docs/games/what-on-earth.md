# What On Earth Are You Talking About?

Logic: `src/utils/woeGameLogic.ts`. Words: `src/data/whatOnEarthWords.ts`. Screens: `WhatOnEarthLobbyScreen`, `WhatOnEarthPlayScreen`, `components/woe/Orbit.tsx`.
Decisions: #40–45, #55, #66, #73, #98 (joining late: see `docs/rooms.md`).

> The screens were redrawn in Direction A (#73). Where the text below names the old pulp components (`ComicBadge`, `OrbitTracker`, `RoleRevealCard`, `TeamRecapScreen`), read today's `Orbit`, `TurnReveal` and `TeamRecap`. The rules and state are unchanged.

## Flow

Digitizes the party edition of the physical game (rules PDF supplied by the user; see
`src/data/whatOnEarthWords.ts` and `src/utils/woeGameLogic.ts`). The host picks a mode in the
lobby (`WOEGameState.mode: 'ffa' | 'teams'`) — both share the same concept deck, `players`
map, and turn-timer scaffolding, but have entirely separate rotation/scoring logic below. In
either mode, the app doesn't enforce the actual verbal constraint (translator-card letters are
a private, client-side-only flavor widget, not synced state) — it just handles secret-info
visibility, the turn timer, rotation, and scoring.

### Free-for-all mode (`mode: 'ffa'`)

2 players are **Aliens** (guessers) each turn; everyone else is a **Human** (translator) who
sees a secret concept and describes it to the Aliens without saying its key words.

```
WOE lobby → host sets targetScore (10-30, default 20), clicks Start Game
startWOEGame() → phase: 'playing'
  → shuffled concept deck built, startOffset randomized (so turn 0 isn't always seat 0/1)
  → turnIndex: 0, alienIds = the first sliding-window pair, currentConcept drawn (side 'A')
  → turnTimerEndsAt = now + 150s

Humans see currentConcept (side A or B); Aliens see nothing but the timer + live tallies.
Any Human taps "{Alien} got it!" → markWOEGuess() → increments that Alien's tally, advances
  the concept (flip to side B, or draw a brand new card once both sides are used)
Any Human can also tap "Skip" → skipWOEConcept() → advances the concept, no score change

Timer hits 0 → host client calls resolveWOETurn():
  1. Each Alien's score += their own tally this turn
  2. Boost: floor(totalGuessed / 3) added to every Human's score
  3. Shutout: if exactly 2 Aliens and one guessed 3+ while the other guessed 0, +1 bonus
  4. If nobody has reached targetScore yet → set up the next turn in the rotation
  5. If someone just reached targetScore → mark triggeredAtTurnIndex, but keep playing until
     the current "round" (one full lap of the sliding window — everyone gets equal Alien turns)
     finishes, THEN check the leaderboard
  6. If there's a unique leader when the round finishes → phase: 'ended'
  7. If 2+ players are tied for the lead → isTiebreaker: true, tiebreakerIds = the tied
     players (ALL of them become Aliens simultaneously for one more turn — not just a pair);
     repeats, narrowing the tied set, until a unique winner emerges
```

### Design decisions specific to free-for-all mode

- **Turn rotation is a sliding window of 2 seats over the full seat circle, advancing by 1
  seat per turn.** `aliensForTurn(gs, turnIndex)` returns `seatOrder[(startOffset+turnIndex)%n]`
  and the next seat over. Over exactly `n` consecutive turns (one "round"), every seat is
  covered by the window exactly twice — once entering, once leaving — which is what the
  physical rules mean by "each player completes two turns per round as an Alien." This is why
  the target-score trigger doesn't end the game immediately: it waits for `nextTurnIndex % n
  === 0` so the round completes and turn-count fairness is preserved, exactly matching the
  physical rule "finish the current round, ensuring each player has played as an Alien the
  same number of turns."
- **The physical board's actual loop length isn't printed anywhere in the rules** (it's on a
  fold-out box lid), so `targetScore` (default 20, host-adjustable 10–30 in the lobby) stands
  in for "returns to the starting space." This is mathematically equivalent to the physical
  loop for tie-breaking/ranking purposes — the winner is decided by score compared at the
  moment the round finishes, not by who technically crosses the line first.
- **Translator Cards are a private, client-side-only flavor widget** (`TranslatorCard` in
  `WhatOnEarthPlayScreen.tsx`) — 12 letters in a 4 × 3 grid of cards that flip face down when
  tapped as used (#73); a new card is dealt each turn and when every letter is used (#44, #45);
  letters are weighted by how often they start a word, never Q, X or Z, and at most two of one
  letter (#55). Never written to Firebase. The physical game's letter constraint is honor-system and
  personal to whichever Human is currently speaking; there was no gameplay reason to sync or
  enforce it, so it's kept purely local to avoid adding state complexity for zero functional
  benefit.
- **Any Human can mark a guess or skip — this isn't host-gated**, matching Fake Artist's
  collaborative-drawing precedent. A pair of humans double-tapping the same guess in the same
  instant could theoretically double-count (last-write-wins on the Firebase path), but this is
  a casual party game and the risk is accepted rather than engineered around.
- **Tiebreaker turns can have more than 2 "Aliens."** `alienIds` is typed as `string[]`, not a
  fixed pair, specifically because the physical rule says "any tied players become Aliens" —
  which could be 3 or more players if there's a multi-way tie. Shutout bonuses are skipped
  whenever `alienIds.length !== 2` since that bonus is only defined for the standard 2-Alien
  case.

### Teams mode (`mode: 'teams'`) — faithful port of the physical 2-team rules

Rebuilt from scratch after the user supplied the actual official rules PDF (two earlier
invented designs — a per-team-secret "interception steal" version, then a "both teams always
race the same shared word simultaneously" version — were both replaced; see git history if
ever curious). This is now a **faithful digital port**: teams alternate turns (never
simultaneous), race around a physical 16-space **Orbit Tracker** (4 quadrants of 4 spaces,
confirmed against the user's own board), and the specific quirks below (skip limits, Abduction
Rounds, Invasions, the asymmetric "equal turns" win condition) all come directly from the
rulebook, not invented.

```
WhatOnEarthLobbyScreen: host taps "Teams", players auto-balance onto Green/Blue (tap to swap),
  toggles "Unlimited skips" (recommended for a first game) instead of a target-score slider —
  the board itself defines the finish line now — clicks Start Game (2+ players per team)
startWOETeamGame(gs, teamAIds, teamBIds, unlimitedSkips) → phase: 'playing', mode: 'teams'
  → teams.A/B built: shuffled memberIds, alienIndex: 0, position: 0, skipsUsedThisTurn: 0
  → firstTeamId chosen randomly; currentTeamId = firstTeamId
  → ONE concept drawn onto gs.currentConcept/currentConceptSide; turnTimerEndsAt = now + 120s

ONLY the active team (gs.currentTeamId) plays each turn — the other team spectates (and can
SEE the concept too; it's not secret from spectators per the rules' FAQ, only from the active
team's own Alien). The active team's Humans have 3 possible actions:
  "Our Alien got it!"        → markTeamGuess(gs)          — +1 space, concept advances
  "Invader ({name}) got it!" → markInvaderGuess(gs)        — only shown if activeInvasion is
                                                              set; nobody scores, concept still
                                                              advances (denies the leader's point)
  "Skip"                     → skipTeamConcept(gs)         — capped per turn by quadrant
                                                              (Q1=4, Q2=3, Q3=2, Q4=1; unlimited
                                                              if the host enabled that toggle)

Timer hits 0 (ordinary turn) → host calls resolveTeamTurn():
  - If we're already in the post-orbit grace period AND it's the second team's granted final
    turn ending → compare gs.teams.A/B.position; higher wins, or a 2-guess tiebreaker Abduction
    if exactly equal
  - Otherwise → rotate the finishing team's alienIndex, reset their skipsUsedThisTurn, clear
    any activeInvasion, flip currentTeamId, deal a fresh concept, restart the 120s timer
```

**Abduction Rounds** — `checkAbductionTrigger()` fires automatically (not a player action)
whenever a team's move lands them on the exact same space as the other team, in Quadrant 2+
(per the rule "once both teams make it out of Quadrant 1, Abductions are fair game"). This
pauses the ordinary timer (`turnTimerEndsAt: null` — untimed) and both teams' CURRENT Aliens
(no separate nomination step — kept simple) race the same freshly-drawn concept via
`markAbductionGuess(gs, teamId)` until one side reaches the required count: 1 guess in
Quadrant 2/3, 2 guesses in Quadrant 4 or a game-ending tiebreaker. The winner's team gets +1
space; **the team that was landed ON (not necessarily the round's winner) always takes the
next ordinary turn** — `resolveTeamTurn` never runs for this transition, `markAbductionGuess`
sets `currentTeamId` directly to `otherTeam(abduction.initiatorTeamId)`.

**Invasions** — an **automatic** sabotage against the *current* leading team's turn, triggered
the instant the trailing team becomes eligible (originally a manual "INVADE!" button the
trailing team had to tap — changed to automatic per user request, since a voluntary button
meant the trailing team had to notice and act, and the invading player could still see the
concept as a spectator right up until the moment they declared). `canInvade(gs, invadingTeamId)`
implements the *exact* two conditions from the rules (not a general "N quadrants behind" rule):
leader in Quadrant 4 while the trailer isn't, OR leader in Quadrant 3 specifically while the
trailer is still in Quadrant 1 — Q3-vs-Q2 or Q2-vs-Q1 do **not** qualify, quirky as that is; it's
transcribed as written. Only eligible while it's actually the leader's turn
(`gs.currentTeamId === leaderId`) and no invasion/abduction is already active.
`WhatOnEarthPlayScreen.tsx` has a dedicated `useEffect` (host-only, keyed on `[woeGameState,
woeAmHost]`) that re-checks `canInvade()` on every state change and immediately calls
`declareInvasion()` the moment it first goes true — no player action, no separate nomination UI.
It nominates the invading team's own currently-assigned Alien (the same rotation-based pick who'd
be Alien on their own team's turn) as the invader. Once `activeInvasion` is set, `canInvade()`
(and the effect's own guard) both go false, so it only ever fires once per eligible turn.
**The invader is now treated exactly like an Alien — they must not see the concept.** Previously
the invading player was still rendered inside the ordinary spectating view (which shows the
concept to everyone on the non-active team, per the rules' FAQ), so tapping "INVADE!" didn't
actually blind them. Now `WhatOnEarthPlayScreen.tsx`'s Teams-mode ordinary-turn render checks
`invasion?.invaderPlayerId === myPlayerId` *before* the general spectating branch and, if true,
renders a dedicated blind-guessing view (saucer graphic, magenta Alien-facing background via
`isAlienFacing = (isMyTurn && amAlien) || (!isMyTurn && amInvader)`, no concept text) — identical
in spirit to the active team's own Alien view. `markInvaderGuess()` advances the concept with
**zero score change for anyone** if the invader calls it first — the entire effect is defensive
(denies the leader's point for that concept) rather than offensive (the invading team gains
nothing directly). `activeInvasion` is cleared the moment the invaded turn ends
(`resolveTeamTurn`), so eligibility is freshly re-evaluated (and can auto-trigger again) each
subsequent turn if the trailing team is still far enough behind.

**The asymmetric "equal turns" win condition** (`checkOrbitCompletion()`) is the trickiest
piece of state to get right — see the two-case breakdown:

- If the team that is **NOT** `gs.firstTeamId` completes an orbit (position ≥ 16) first, they
  win immediately — since turns strictly alternate starting with `firstTeamId`, this can only
  happen on the second team's own ordinary turn, by which point both teams already have an
  equal turn count, so there's no fairness reason to wait.
- If `gs.firstTeamId` completes an orbit first, `finalRoundTriggered` flips true but the game
  does **not** end yet — the other team's very next turn (guaranteed by strict alternation) is
  their one granted "final turn." Only once *that* turn's `resolveTeamTurn()` fires does the
  game compare final positions (or kick off a 2-guess tiebreaker Abduction if they're exactly
  equal) — checked via `gs.finalRoundTriggered && gs.currentTeamId !== gs.firstTeamId` at the
  top of `resolveTeamTurn()`, specifically so it doesn't misfire at the end of `firstTeamId`'s
  own crossing turn (when `finalRoundTriggered` has *just* become true in the same turn).

Design decisions and simplifications:

- **Team labels/colors are fixed to "Green"/"Blue"** (`WOE_TEAM_LABELS`, `WOE_TEAM_COLORS` in
  `types/whatOnEarth.ts`) to match the physical UFO tokens — internally still `WOETeamId = 'A'
  | 'B'` to avoid renaming everywhere; only the *display* changed.
- **No separate "nominate an Invader/Abduction-Alien" UI** — both mechanics reuse whichever
  player is already that team's current Alien (from the ordinary rotation) rather than adding
  an extra selection step. The physical rules do use the word "nominate," so a future session
  could add a genuine picker if this feels too restrictive in practice.
- **The Skeleton Crew co-op variant (2-3 players or "everyone vs. the clock") from the same
  rulebook was NOT implemented** — out of scope for this pass; the ask was specifically "make
  the team rules work properly." Worth a follow-up if requested.
- **`gs.targetScore` is unused/irrelevant in Teams mode** (set to `0` by `startWOETeamGame`) —
  the physical board's fixed 16-space track replaces it entirely; ffa mode still uses it
  normally. The lobby only shows the target-score slider when `mode === 'ffa'`.
- **Team sizes can differ, and are enforced independently (`MIN_TEAM_SIZE = 2`)** — no
  requirement that both teams be equal, only that each has at least 1 Alien + 1 Human at all
  times (`canStartWOETeams()` gates the lobby's Start button).
### Turn Reveal & Recap (the deferred "Turn Start Reveal" from decision #40, now built)

Every new turn's `turnTimerEndsAt` is padded with extra client-side-only display time before the
real countdown starts — no new synced "phase" field, no extra host round-trip. The UI derives
which of 3 things to show purely from comparing `Date.now()` against boundaries computed from
`turnTimerEndsAt` and `turnDurationSeconds`:

```
WOE_REVEAL_MS = 4000, WOE_RECAP_MS = 4000  (woeGameLogic.ts)

revealWindowEnd = turnTimerEndsAt - turnDurationSeconds * 1000
recapWindowEnd  = revealWindowEnd - WOE_RECAP_MS     (teams mode only, only when turnRecap is set)

now < recapWindowEnd   → TeamRecapScreen (teams mode only)
now < revealWindowEnd  → RoleRevealCard  (both modes)
otherwise              → the ordinary turn UI (ticking timer, guess/skip buttons, etc.)
```

- **`WOETurnRecap { teamId, fromPosition, toPosition }`** and **`turnStartPositions: Record<WOETeamId, number>`** (both in `types/whatOnEarth.ts`) are the only new synced state. `turnStartPositions[teamId]` is stamped the moment a team's turn *begins* (`startWOETeamGame`, and every place `currentTeamId` changes); `resolveTeamTurn`'s ordinary-rotation branch then diffs the finishing team's stamped start position against their current position to build the recap. `markAbductionGuess` explicitly sets `turnRecap: null` when handing the next turn to the abducted team — the Abduction round already has its own live guess-count UI, so a recap immediately afterward would be redundant.
- **Every `turnTimerEndsAt` write** (ffa turn start/rotation/tiebreaker, teams turn start, `resolveTeamTurn`'s ordinary branch, `markAbductionGuess`'s post-resolution branch) got `WOE_REVEAL_MS` added; `resolveTeamTurn`'s ordinary branch additionally adds `WOE_RECAP_MS` since that's the one transition with a previous turn to recap. The Abduction-trigger and game-ending branches deliberately do NOT add either — they either go untimed (`turnTimerEndsAt: null`) or end the game outright.
- **`RoleRevealCard`** (`WhatOnEarthPlayScreen.tsx`) is one shared component parameterized by `label`/`sublabel`/`isAlien` — ffa mode shows it per-player based on the *upcoming* turn's `alienIds` (already computed before the timer inflation, so the anticipation is accurate); teams mode shows one of 3 variants (this-turn Alien / this-turn Human teammate / spectating the other team) based on `myTeamId` vs. the *already-flipped* `gs.currentTeamId`.
- **`TeamRecapScreen`** animates a single token along a simplified circular arc from `fromPosition` to `toPosition` and counts the total up via a `useCountUp` hook (`requestAnimationFrame`-driven, independent of the 500ms timer tick that gates which screen is shown) over ~1.4s. It intentionally does not render the full `OrbitTracker` (both teams' positions, quadrant coloring, tick marks) — just the moving team's own token — to keep this a quick, low-clutter beat between turns rather than a second full board screen.

Tutorial: `#/tutorials/whatOnEarth` (Learn to play, `docs/tutorials.md`, #567).
