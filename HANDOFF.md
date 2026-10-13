# Party Games PWA — Claude Code Session Handoff

## Project Overview

A mobile-first PWA called **Party Games** that automates several social/party games:

1. **Blood on the Clocktower – Trouble Brewing** (5–15 players, all 18 roles fully automated)
2. **Blood on the Clocktower – Bad Moon Rising** (all 25 roles fully automated)
3. **Blood on the Clocktower – Prey** (custom neuromod-economy script — see dedicated section below; the neuromod economy and all 21 non-demon roles' mechanics are implemented, tier upgrades still deferred)
4. **A Fake Artist Goes to New York** (4–10 players, drawing game with an imposter)
5. **Skull** (2–6 players, bluffing/bidding coaster game)
6. **What On Earth Are You Talking About?** (4–8+ players, Aliens guess concepts Humans translate; free-for-all or 2-team mode)
7. **Spyfall** (3–10 players, hidden-role deduction — one Spy vs. everyone else, with a fully player-built location pool)
8. **Two Rooms and a Boom** (6+ players, official Basic Game rules — the app deals roles/rooms and runs the round clock; leader election, hostage swaps, and the win check happen at the table)

Every player joins on their own phone. The game orchestrates night order, role abilities, information delivery, nominations, and voting — no physical Storyteller needed. Hosted on Vercel; state syncs via Firebase Realtime Database.

**Live URL:** deployed via Vercel on the `main` branch (push `master:main` to deploy)  
**Repo:** `Ricky042/botc-controller` on GitHub

---

## Critical Rules

- **NEVER commit `.env`** — it contains real Firebase API keys. `.gitignore` already excludes it.
- **Always push with** `git push origin master:main` (local branch is `master`, Vercel triggers on `main`).
- The `.env` file must exist locally with Firebase credentials for dev to work.
- **`database.rules.json` is not deployed by the Vercel build** — if you edit it, push it to Firebase separately with `firebase deploy --only database` (see design decision #60). `firebase.json`/`.firebaserc` (project `clocktower-host`) are checked in so this just works once you've run `firebase login` locally — Firebase CLI (`firebase-tools`) and Vercel CLI (`vercel`) are installed globally as of 2026-08-30; GitHub CLI (`gh`) is installed but needs a new terminal session to pick up PATH. None of the three are logged in yet — `firebase login` / `vercel login` / `gh auth login` each need to be run interactively (they open a browser) from your own terminal, not through Claude.
- **Never call `generateRoomCode()` directly from a create-room call site** — always use `generateUniqueRoomCode()` (see design decision #60), which checks Firebase for a collision first.

---

## Technologies

| Layer | Tech |
|---|---|
| Framework | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS v3 (utility-first) + inline styles for design system |
| Database | Firebase Realtime Database v9 (modular SDK) |
| Deployment | Vercel (auto-deploy on push to `main`) |
| PWA | `vite-plugin-pwa` + Workbox |
| Fonts | Cinzel + Cinzel Decorative (most of the app); Bungee + Baloo 2 + Space Mono (What On Earth's own pulp sub-brand only — see design decision #40); Special Elite + Courier Prime (Spyfall's own noir case-file sub-brand only — see design decision #54) — all loaded via one Google Fonts `<link>` in `index.html` |

---

## Architecture

### State Management

All game state lives in Firebase. There is **no local state store** — `useGame.ts` subscribes to Firebase via `onValue` and exposes the raw state plus action functions to every screen.

```
Firebase /games/{roomCode}         → GameState (BotC)
Firebase /fa-games/{roomCode}      → FAGameState (Fake Artist)
```

`useGame` returns one hook object passed as `game` prop to every screen. Screens never write to Firebase directly — they call action functions from `game.*`.

### Key pattern: `flattenForFirebase`

Firebase `update()` uses dot-notation paths. Nested objects like `{ players: { id: { field: val } } }` get written correctly via partial updates. Empty objects produce `null` (path deletion).

### Key pattern: stale closure prevention

Timer `useEffect` callbacks read game state via `useRef` (not the closure value) to avoid acting on stale data:

```ts
const gameStateRef = useRef(gameState)
useEffect(() => { gameStateRef.current = gameState })
// Inside timer callback: use gameStateRef.current, not gameState
```

### Key pattern: double-fire prevention

`resolvedRef` and `dawnFiredRef` are `useRef(false)` guards that prevent the host's timer from firing resolution or dawn twice when React re-renders.

---

## File Structure

```
a:\BloodOnTheClocktower\
├── index.html                    # Google Fonts (Bodoni Moda, Recursive, Cinzel) loaded here; title = "Party Games"
├── vite.config.ts                # Injects __BUILD_HASH__ + __BUILD_DATE__ at build time
├── tailwind.config.js            # Layout utilities only; colours/type/motion come from src/design
├── database.rules.json           # Firebase Realtime Database security rules — see design
│                                  #   decision #60; deploy with `firebase deploy --only database`
├── .env                          # Firebase keys — NEVER COMMIT
│
└── src/
    ├── App.tsx                   # Phase-based router (no React Router)
    ├── main.tsx
    ├── index.css                 # Global CSS; imports design/motion.css, motion-hv4.css, motion-night.css, design.css
    │
    ├── design/                   # Direction A design system (see "Design System" below)
    │   ├── tokens.ts, games.ts   # Colours, type, lamps per game, CLOCKTOWER (CV3) tokens, TABLETOP (Home)
    │   ├── theme.tsx             # GameThemeProvider: the lamp, lights down, skyPhase + the Clocktower sky
    │   ├── icons.tsx, cardBacks.ts, utils.ts, copy.ts, tabletop.ts (Home scene layout)
    │   ├── motion.css, motion-hv4.css, motion-night.css, design.css
    │   └── components/           # Screen, TopStrip, ActionTray, HUD, Sheet, Token, SeatingOval (day
    │                             #   circle), SeatingPlan (night), SecretCard, PrintedCardBack, Medallion,
    │                             #   LampPool, TabletopScene (Home), CodeEntry, Lobby, Tally, …
    │
    ├── types/
    │   ├── game.ts               # GameState, Player, RoleId, NightInfoPayload, etc.
    │   ├── fakeArtist.ts         # FAGameState, FAPlayer, FAStroke, FAPhase
    │   ├── skull.ts              # SkullGameState, SkullPlayer, CoasterType
    │   ├── whatOnEarth.ts        # WOEGameState, WOEPlayer, WOEEarthCard
    │   ├── spyfall.ts            # SpyfallGameState, SpyfallLocation, SpyfallRound, SpyfallVote
    │   └── twoRooms.ts           # TRBGameState, TRBPlayer, TRBRoleId, TRBRoom, TRBTeam
    │
    ├── data/
    │   ├── roles.ts              # All TB + BMR role definitions (ROLES map, MINIONS, TOWNSFOLK arrays)
    │   ├── setup.ts              # Player count → role composition table (both scripts)
    │   ├── nightOrder.ts         # Night order arrays (first night / other nights, per script)
    │   ├── fakeArtistWords.ts    # FA_CATEGORIES word bank
    │   ├── whatOnEarthWords.ts   # WOE_CONCEPTS flat pool (2 drawn per Earth Card)
    │   └── spyfallLocations.ts   # SPYFALL_PRESET_LOCATIONS — built-in "preset mode" location bank
    │
    ├── firebase.ts               # Firebase app init + db export
    │
    ├── hooks/
    │   └── useGame.ts            # Master hook: Firebase subscriptions + all game actions,
    │                              #   for every game type (gameType discriminator on games/{roomCode})
    │
    ├── utils/
    │   ├── gameLogic.ts          # BotC: initializeGame, startNight, resolveAllNightChoices,
    │   │                         #       endNight, addNomination, castVote, resolveVote,
    │   │                         #       endDay, slayerShoot, resolveRavenKeeper,
    │   │                         #       resolveMoonchildRevenge
    │   ├── nightInfo.ts          # Computes NightInfoPayload for every role each night;
    │   │                         #       exports isDrunk(player, gs) used by gameLogic
    │   ├── roleAssignment.ts     # Assigns roles to players; handles Drunk display role
    │   ├── faGameLogic.ts        # Fake Artist: startFAGame, startFADrawing, submitFAStroke,
    │   │                         #              submitFAGuess, skipToFAVoting, submitFAVote
    │   ├── skullLogic.ts         # Skull: buildSkullPlayer, startRound, nextActivePlayer, etc.
    │   ├── woeGameLogic.ts       # What On Earth: startWOEGame, markWOEGuess, skipWOEConcept,
    │   │                         #                resolveWOETurn, returnToWOELobby (ffa mode);
    │   │                         #                startWOETeamGame, markTeamGuess, markInvaderGuess,
    │   │                         #                skipTeamConcept, resolveTeamTurn, markAbductionGuess,
    │   │                         #                canInvade, declareInvasion, canStartWOETeams,
    │   │                         #                quadrantOf, skipLimitFor, otherTeam (teams mode)
    │   ├── spyfallLogic.ts       # Spyfall: addLocation, removeLocation, canStartSpyfall,
    │   │                         #          startSpyfallRound, nextSpyfallRound, returnToSpyfallLobby,
    │   │                         #          callSpyfallVote, castSpyfallVote, resolveSpyfallVoteTimeout,
    │   │                         #          guessSpyfallLocation, resolveSpyfallRoundTimeout
    │   ├── twoRoomsLogic.ts      # Two Rooms and a Boom: buildInitialTRBState, startTRBGame
    │   │                         #   (random room + Basic Game role assignment), advanceTRBRound
    │   │                         #   (starts next round's timer or ends the game),
    │   │                         #   returnToTRBLobby, getTRBHostageCounts (official chart)
    │   └── roomCode.ts           # Room code generation, name validation (validateName rejects
    │                              #   empty/invalid/duplicate names and a name matching the room code)
    │
    ├── components/
    │   ├── shared.tsx            # Clocktower HudBar (My card face up, All roles medallion grid,
    │   │                         #   Game log), RoomSettingsSheet, ConfirmRoomExit
    │   ├── botc/                 # TownOval (day circle + vote line), Night (NightChoice, plan, pool),
    │   │                         #   NightCards (Bone info/team/grimoire/choice cards), Dawn (dawn news),
    │   │                         #   Execution (the execution moment), RoleGuessSheet + useLongPress
    │   ├── woe/Orbit.tsx         # What On Earth orbit (steps along the arc, closes round the planet)
    │   ├── fa/Drawing.tsx        # Fake Artist drawing + stroke colours + legend
    │   └── SoloSwitcher.tsx      # Fixed top bar in solo mode to switch active player POV
    │
    └── screens/
        ├── HomeScreen.tsx        # Hub (HV4 tabletop scene): room-code place card, the five main
        │                         #   games (games.ts shelf 'main') as a lit stack, extras (shelf
        │                         #   'more': Prey, Skull) on the table; More games, Join, Create room,
        │                         #   Development Tools (issues + Solo)
        ├── LobbyScreen.tsx       # Room code, seating diagram, drag-to-reorder, Start Game
        ├── RoleRevealScreen.tsx  # Hold-to-see role card in the pool; "I've seen my role" gate
        ├── NightScreen.tsx       # Night + dawn (round 6 design): seating plan, choice card, info cards, dawn news
        ├── DayScreen.tsx         # Day phase: death banner, timer, player circle, nominations
        ├── WinScreen.tsx         # Game over: winner declaration, full role reveal
        ├── FakeArtistLobbyScreen.tsx  # FA lobby: room code, player list, word picker
        ├── FakeArtistDrawScreen.tsx   # FA word reveal + drawing canvas (SVG)
        ├── FakeArtistRevealScreen.tsx # FA reveal / voting / ended phases
        ├── SkullLobbyScreen.tsx       # Skull lobby: room code, player list, Start Game
        ├── SkullGameScreen.tsx        # Skull: placing/bidding/flipping/roundEnd/ended phases
        ├── WhatOnEarthLobbyScreen.tsx # WOE lobby: room code, mode toggle (ffa/teams), team
        │                              #   assignment, target-score slider, Start Game — pulp
        │                              #   comic styling, see design decision below
        ├── WhatOnEarthPlayScreen.tsx  # WOE: Alien/Human/Spectator views for both modes, turn
                                       #   timer,  /Invasion, Rules sheet, win screens —
                                       #   pulp comic styling, see design decision below
        ├── SpyfallLobbyScreen.tsx     # Spyfall lobby: room code, player list, preset/custom
        │                              #   location-mode toggle, discussion-length slider, Start
        ├── SpyfallLocationsScreen.tsx # Spyfall 'locations' phase: shared contribution screen
        │                              #   every player lands on together in custom mode (add/
        │                              #   host-only remove, capped at 30, host taps Next)
        ├── SpyfallPlayScreen.tsx      # Spyfall: RoleSetupScreen, discussion timer, mandatory
        │                              #   full-screen VotePage (unanimous/30s), Spy's private
        │                              #   location-guess sheet + shared LocationReferenceList,
        │                              #   RoundResultScreen with scoring (Next/Back to Lobby)
        ├── TwoRoomsLobbyScreen.tsx    # TRB lobby: room code, player list, min-6-players gate,
        │                              #   "how to play" blurb, Start deals rooms + roles
        └── TwoRoomsPlayScreen.tsx     # TRB: room + role card, reference card (hostage chart,
                                       #   win condition), round timer, host-only Continue button
                                       #   that starts the next round or ends the game — the app
                                       #   deals roles/rooms and runs the clock only; leader
                                       #   election and hostage swaps are handled at the table
```

---

## Routing

`App.tsx` does phase-based routing with no library. The active screen is determined by:

```
trbGameState present?       → TRB routing by trbGameState.phase
  'lobby'                   → TwoRoomsLobbyScreen
  else                      → TwoRoomsPlayScreen

faGameState present?        → FA routing by faGameState.phase
  'lobby'                   → FakeArtistLobbyScreen
  'wordReveal' | 'drawing'  → FakeArtistDrawScreen
  else                      → FakeArtistRevealScreen

gameState.phase:
  'lobby'      → LobbyScreen
  'roleReveal' → RoleRevealScreen
  'firstNight'
  'night'      → NightScreen
  'day'        → DayScreen
  'ended'      → WinScreen
```

---

## Design System: Direction A (`src/design/`)

The app's design is **Direction A, "the lamplit table"**, built from these handoffs (all in `design_handoff_party_games/final_A/`):
- `HANDOFF_A.md`: everything (tokens, components, printed card backs, icons, role medallions, CV3 Clocktower, the other games, motion).
- `hv4/HANDOFF_HV4.md`: Home, "the tabletop scene" (replaces A's HV3 fan).
- `night/HANDOFF_NIGHT.md`: Clocktower's night and dawn screens.
- The earlier unified system it builds on: `HANDOFF_unified.md`.

**Principles:**
- **One table, different lamps.** Each game's lamp (`games.ts`) sets its table, raised, deep, accent, pool, foil and wood colours. Screens read them through `useGameTheme()`; never hard-code a game colour.
- **Yellow (Highlighter) is you**, read through `lamp.you` in exactly four places: your token's ring, the "You" label/plate, the one primary button, and the tray edge while it's your turn. **Clocktower's lamp makes it gold.**
- **Fonts:** Bodoni Moda (display) + Recursive (everything else, mono for codes and clocks). **Cinzel** replaces Bodoni in Clocktower only, never under 16 px (`typeFor(lamp)`).
- **The lamp pool** (`LampPool`): one flat ellipse of lit table under the thing that needs attention.
- **Printed card backs** (`PrintedCardBack`, `cardBacks.ts`) on every face-down card; `cardBackBackground()` gives the plain tiled pattern (used on Home's box lids and What On Earth's used letters).
- **Material:** wooden tokens (a 2 px lower edge), cards with a Bone edge.
- **Motion:** every animation plays once on an event and has a reduced-motion fallback (the big `@media` block at the end of each motion file).
- **No page scrolling** on play screens at 375 × 812, 360 × 780 and 375 × 667; long lists scroll inside their own frame.

**Clocktower (CV3):** a violet sky that changes with the phase (`CLOCKTOWER.SKY`, painted behind every screen by `ClocktowerSky` in `theme.tsx`; `App.tsx` computes `skyPhase`), stars at night only, gold "you", Cinzel titles, engraved role medallions (`Medallion`, `src/data/medallions.ts`; characters without a drawn glyph show their frame + initial). **Prey stays on A's plain teal lamp** (yellow you, Bodoni, plain role icons).

**Home (HV4):** the tabletop scene (`TabletopScene`, `tabletop.ts`): the place card with the room code, a hanging lamp over the stack of five main games, Prey and Skull on the table, More games / Development tools at the foot. Pinned to the full screen (`position: fixed; inset: 0`) because viewport units come up short on iPhone.

---

## Clocktower Screens (Direction A)

- **Lobby (S04):** the room code centred in the pool, the seats, then the script picker and four role-count boxes (Townsfolk / Outsider / Minion / Demon type frames).
- **Reveal:** the card in the pool, as big as fits; hold to see (tap shows it 5 s). The face: type label (Townsfolk/Outsider/Minion/Demon), medallion, role name in Cinzel, ability, Good/Evil chip. The card slants while held.
- **My card (HUD):** face up, no holding.
- **Night / dawn:** see `night/HANDOFF_NIGHT.md`: a seating plan (everyone clockwise from your left) instead of the circle, your seat in the pool with your choice card, info on face-up Bone cards (no hiding), dawn "news". Evil teammates with no role named show their type frame.
- **Day:** the circle (`TownOval` → `SeatingOval`) with the clock face in the pool. **Voting happens on the circle**: a dashed line from nominator to nominee, the clock sweeps the 20 s vote, checks pop on voters, the tally and Vote yes / Vote no in the tray.
- **Execution moment:** when the day ends with an execution, every phone shows "{name} is executed" on the blood sky for ~2.5 s before nightfall. Derived client-side from `executedTodayId` (no state change).
- **Private role guesses:** hold another player's token by day to pick the role you think they are; its medallion replaces their initials on every screen. Stored only on that phone (`src/utils/roleGuesses.ts`, localStorage per room), cleared when the room returns to the lobby.
- **Result:** Bone cards with medallions, 4 across (5 for 13+ players).

---

## BotC Game Flow

```
initializeGame()
  → phase: 'roleReveal'
  → Each player taps "I know my role" → roleRevealed: true
  → Host sees "Begin First Night" when all confirmed

startNight()
  → phase: 'firstNight' or 'night'
  → nightTimerEndsAt: Date.now() + 30_000
  → nightActors: [ids of players with active choices]
  → nightInfoMap: pre-computed info for every player

[30s timer OR host "Resolve Now"]
resolveAllNightChoices()
  → Applies all choices in BotC night order
  → Night 1 order (TB): Poisoner → Washerwoman → Librarian → Investigator
                        → Chef → Empath → Fortune Teller → Butler → Spy
  → Other nights (TB):  Poisoner → Monk → Scarlet Woman → Imp
                        → Ravenkeeper (if killed) → Empath → Fortune Teller
                        → Undertaker → Butler → Spy → Dawn
  → BMR has its own night order (see BMR section)
  → Sets nightResolved: true, dawnTimerEndsAt: Date.now() + 20_000
  → Sets ravenKeeperPromptId if RK was killed (they choose during dawn window)

[20s dawn window — RK chooses here if applicable]
endNight()
  → phase: 'day'
  → dayNumber++
  → Checks win conditions

[Day phase]
addNomination() → castVote() → resolveVote() → endDay()
  → endDay() checks blockNom (highest vote count ≥ needed)
  → Executes that player if threshold met
  → Checks win conditions → back to startNight() or phase: 'ended'
```

### Night timer behavior
- **Always runs the full 30 seconds** — the early-submit shortcut was intentionally removed.
- Host can still manually trigger "Resolve Now" to skip early.
- Timer auto-resolves at 0 via the `useEffect` in `NightScreen.tsx`.
- **Auto-fill for missing choices is host-authoritative, computed INSIDE `resolveAllNightChoices()` itself** (`fillMissingChoices()` in `gameLogic.ts`), not client-side. An earlier version had each client self-submit its own random pick via a separate `updateGame()` call timed off the same countdown — that raced the host's own resolution over the network and the host almost always won the race, silently dropping the auto-fill for anyone but the host (whatever they'd been "hovering" also never mattered, since it lived in component state on a different device). Now: at resolution time, for every id in `gs.nightActors` without a submitted choice, the host generates one from the same pool `getPlayersForChoice()` (also exported from `gameLogic.ts`) produces for the live picker, and merges it into `choices` *before* any of the per-role switch statements run — so the exact same code that handles a manual submission produces the dawn result and the "My Role" history entry. There is no "lock in what they were hovering" behavior at all — an unsubmitted pick counts for nothing regardless of what was clicked; only a pressed Submit ever counts.
  - **Once-per-game discretionary abilities are exempt**: `isOptionalOncePerGameAbility(gs, myPlayer)` (in `gameLogic.ts`) returns true for Courtier, Professor, and Assassin (checked against `gs.cannibalRoleId` when the player is a Cannibal) — these are "use it whenever you decide to, if ever" abilities, so declining is always a valid choice and they're left unresolved (still `chooseRole`/`chooseTarget` kind) at timeout, exactly like before this feature existed. Every other night action is mandatory: a fully random valid choice is generated for it. This is safe by design — every role's target pool already allows picking a dead player (and some allow self-targeting) specifically so a forced/random pick can never be "unsafely" wasted.
  - `NightScreen.tsx`'s dawn-phase rendering must treat **all five** `choose*` kinds identically when deciding "show result" vs. "show didn't-act" fallback (`chooseTarget`, `chooseTwoTargets`, `chooseThreeTargets`, `chooseRole`, `chooseTargetAndRole`) — an earlier version only excluded two of the five from the normal-result branch, so an unfilled Courtier/Gambler-shaped prompt would render both the (empty) picker echo *and* the "you did not submit in time" message at once.

---

## `isDrunk(player, gs)` — The Drunk Check

Defined in `nightInfo.ts`, used everywhere. Checks ALL sources of drunkenness:

```ts
export function isDrunk(player: Player, gs: GameState): boolean {
  return (
    player.poisoned ||
    player.role === 'drunk' ||
    gs.goonDrunkedId === player.id ||
    gs.sailorDrunkId === player.id ||
    gs.innkeeperDrunkId === player.id ||
    gs.minstrelDrunkActive ||
    (gs.courtierDrunkRole !== null && player.role === gs.courtierDrunkRole) ||
    (gs.cannibalPoisoned && gs.cannibalRoleId === player.role)
  )
}
```

**Always use `isDrunk(player, gs)` for drunk checks in game logic — never check `player.poisoned` or individual fields alone.**

Inside `resolveAllNightChoices`, there is also a local `isEffDrunk(players[id])` closure that uses the *current night's* computed drunk state (including updates made earlier in the same resolution pass, like Sailor setting `newSailorDrunkId`).

---

## BotC Roles Implemented

### Trouble Brewing (all 18)

**Townsfolk (13):** Washerwoman, Librarian, Investigator, Chef, Empath, Fortune Teller, Undertaker, Monk, Ravenkeeper, Virgin, Slayer, Soldier, Mayor

**Outsiders (4):** Butler, Drunk, Recluse, Saint

**Minions (4):** Poisoner, Spy, Scarlet Woman, Baron

**Demon (1):** Imp

#### TB Special mechanics
- **Drunk** — sees a random Townsfolk role; receives that role's (potentially wrong) info
- **Recluse** — randomly registers as evil (50% per check) for Empath/FT/Investigator/etc.
- **Poisoner** — poisons one player; their info is corrupted that night
- **Monk** — protects one player from Imp kill (resets each night); fails if drunk/poisoned
- **Scarlet Woman** — becomes Imp automatically if Imp dies with 5+ players alive
- **Ravenkeeper** — if killed by Imp, chooses any player during the 20s dawn window to learn their role
- **Imp** — can kill themselves (triggers Scarlet Woman or random minion Imp transfer); ability fails if drunk/poisoned; target list includes dead players (killing one is a no-op, used to hide the real kill)
- **Spy** — sees the Grimoire (all roles and alive status), sorted by seating order with a colored accent bar per row (redesigned from a plain dense table — see design decision below)
- **Fortune Teller** — has a permanent red herring player who always pings as Demon; can choose themselves as one of their two targets (they are also a valid red herring)
- **Virgin** — if nominated by a Townsfolk, that nominator dies immediately
- **Slayer** — one daytime shot; kills the Demon if chosen correctly; one-time ability consumed when used drunk (no effect)
- **Butler** — can only vote execute if their chosen Master votes first
- **Baron** — adds 2 Outsiders to the game during role assignment
- **Washerwoman** — sees two players + one Townsfolk role (one of them is that role); true roles used (not displayRole); Spy can appear as any random Townsfolk; Drunk never appears
- **Librarian** — sees two players + one Outsider role; true roles used; Drunk shows as "Drunk"; Spy can appear as any random Outsider
- **Investigator** — when drunk/poisoned: picks two random players + random minion role (fake info)

---

### Bad Moon Rising (all 24)

**Townsfolk (13):** Grandmother, Sailor, Chambermaid, Exorcist, Innkeeper, Gambler, Cannibal, Courtier, Professor, Minstrel, Tea Lady, Pacifist, Fool

**Outsiders (4):** Tinker, Moonchild, Goon, Lunatic

**Minions (4):** Godfather, Devil's Advocate, Assassin, Mastermind

**Demon (4, one per game):** Zombuul, Pukka, Shabaloth, Po

#### BMR Special mechanics

**Grandmother** — Night 1: secretly assigned a Grandchild (random living Townsfolk), and is told the Grandchild's name **and their true role** — both live in her Night 1 info and get logged into her My Role history. If drunk Night 1: sees fake player + fake role instead. If Grandchild dies: Grandmother also dies (co-death), skipped if Grandmother is currently drunk.

**Sailor** — each night chooses a player. If good target chosen: that player is drunk until dusk. If evil target chosen: Sailor is drunk instead (tracked via `sailorDrunkId`). Only the Sailor is ever protected from dying at night (when they're the sober one) — **the chosen target gets no such protection**; night info/My Role history always just says "You chose X," never revealing who ended up drunk. Sober Sailor cannot die by execution either (survives and sets `survivedExecutionPending`). Drunk Sailor can die to anything.

**Chambermaid** — wakes each night to learn how many of two chosen players "woke tonight for their ability," plus the names of both chosen players (shown live and in My Role history — `computeChamberMaidInfo` returns `names` on the `count` payload).

**Exorcist** — chooses a Demon each night; that Demon does not wake or act. Can't pick the same player two nights in a row — enforced in the picker UI itself (`getPlayersForChoice`), not just as a silent no-op.

**Innkeeper** — chooses two players each night to protect (can choose themselves — `getPlayersForChoice()` includes self for Innkeeper); one of the two randomly becomes drunk (`innkeeperDrunkId`). If that random pick lands on the Innkeeper themselves, their own ability has malfunctioned: **neither** chosen player is protected that night (`innkeeperProtectedIds` stays empty), though `innkeeperDrunkId` is still set to the Innkeeper so `isDrunk()` correctly treats them as drunk. The Innkeeper is never told which of the two ends up drunk — their night info always says "One of them is drunk until dusk."

**Gambler** — must pick a player + role every night. If correct: survives. If wrong: dies (Storyteller kill). No pick = death. Can pick themselves. If drunk: picks but never dies regardless.

**Soothsayer** (custom, replaces the Cannibal in the BMR script, decision #82) — each night except the first, may choose a player and guess their character; if right (and the Soothsayer is sober), a random living Townsfolk or Outsider (never the Soothsayer itself) dies, with the usual protections (Tea Lady, Innkeeper, Fool). The guess is used up either way, and nobody can be guessed twice (`soothsayerGuessedIds`). Feedback is only "You guessed {name} is the {character}", never whether it was right. Optional: declining is letting the night timer run out (not forced on timeout). Glyph: the speech bubble design drew for the Gossip.

**Cannibal** (defined but no longer dealt: the Soothsayer took its slot) — gains the ability of the most recently executed player. If that player was evil: Cannibal is poisoned until next execution. **They are never told which ability they have** (matches real BOTC) — `nightInfo.ts` only shows them the *shape* of the choice ("Choose 1 player.", "Choose 2 players.", "Choose 1 character.", "Choose 1 player and 1 character."), and `resolveAllNightChoices` only gives back non-specific feedback: an echo of their own pick ("You chose X."), a bare number with no label for info-gathering abilities (Chambermaid-shaped — never "X players woke", just the number), or a safe survive/die outcome for Gambler (never which role was guessed). **If poisoned** (`cannibalPoisoned`, or any other `isDrunk` source), the ability doesn't function at all — their pick is discarded and the "feedback" is fabricated nonsense naming random players/roles, same idea as a Drunk Townsfolk's fake info. See design decision below for a bug this uncovered in `buildNightActors`.

**Courtier** — once per game, chooses a role; the player with that role is drunk for 3 nights. One-time ability consumed when used drunk (no effect applies).

**Professor** — once per game, at night, chooses a dead player: if they are a Townsfolk, they are resurrected. Target list is restricted to dead players (`NightScreen.tsx`'s `isProfessor` branch). One-time ability consumed when used drunk (no effect applies). On success, the dawn message is just "X was resurrected" — the Professor is never told the resurrected player's role. Note: the flavor text in `roles.ts`/`shared.tsx` previously said "pick a living non-Townsfolk" — that was always wrong; the game logic was already correct, only the displayed ability text was fixed (2026-07-02).

**Minstrel** — when a Minion is executed: all other players are drunk until dusk (`minstrelDrunkActive`).

**Tea Lady** — if both of Tea Lady's alive neighbours are good: execution is blocked for either of them (`survivedExecutionPending`).

**Pacifist** — the first Townsfolk executed while the Pacifist is alive and sober doesn't die; once per game, never an Outsider or an evil player (decision #81; this replaced #37's escalating chance).

**Fool** — first time they would die, they don't (sets `foolUsed`).

**Tinker** — from night 3 on, a 40% chance each night to die while living good players outnumber evil 2:1 or more (`TINKER_CHANCE`, `TINKER_FIRST_NIGHT`); never on nights 1 and 2. Drunk/poisoned Tinker: no random death chance.

**Moonchild** — when they die (day or night): choose a player publicly. That choice is broadcast to all players via banner and night log. At the NEXT NIGHT, if Moonchild was sober when they died AND the target was good (at time of choice): target dies. Goon's alignment is captured at time of choice. Two-phase: `resolveMoonchildRevenge()` stores `moonchildChosenTargetId` + `moonchildChosenTargetWasGood`; `resolveAllNightChoices` section 4e resolves using Moonchild's night drunk state.

**Goon** — when targeted at night by any player: Goon turns that player's alignment good for the night (`goonDrunkedId`) AND flips Goon's own alignment (`goonIsEvil`). Goon's My Role card turns red/evil when alignment is flipped. Assassin kills Goon AND flips alignment (no goon-drunk block for Assassin). Dawn info is deliberately minimal: the Goon is never told *who* targeted them, and if the targeting doesn't actually change their alignment (e.g. already good, targeted by a good player) they see and log nothing at all — `gameLogic.ts` compares `goonIsEvil` before/after and only writes a nightInfoMap entry ("You are now evil/good.") when it flips.

**Lunatic** — thinks they are the Demon; acts like the Demon but choices have no effect.

**Godfather** — knows the Outsiders. Each night after an Outsider dies, Godfather kills a player. Target list includes dead players (no-op if picked, used to hide the real kill). Night 1's "which Outsider roles are in play" info uses its own `roleList` payload kind (pill badges of role names) instead of misusing the Spy's `grimoire` kind with blank player names — see design decision below.

**Devil's Advocate** — each night, chooses a living player; if that player would be executed today, they survive. Uses full `isDrunk(p, gs)` check.

**Assassin** — once per game, can kill any player at night, bypassing all protections (including Goon drunk block). Kills Goon and still flips their alignment. Target list includes dead players (no-op if picked).

**Mastermind** — if the Demon is executed, the good team does not win that day (Mastermind activates). Uses full `isDrunk(p, gs)` check when the grace day starts. If the Mastermind becomes drunk/poisoned (or dies) *during* the grace day itself (e.g. Poisoner target that night), their trap fizzles: `endDay()` re-checks `isDrunk` on the current Mastermind before applying the grace-day loss condition (`graceMastermind` — see design decision below), so an execution on the grace day no longer force-loses the game for good.

**Zombuul** — appears dead when first killed; wakes and kills if still "alive" underneath. Target list (for its own kill) includes dead players. If executed while drunk/poisoned (any `isDrunk` source, not just individually poisoned), the fake-death passive does not activate — they just die for real, since a malfunctioning passive shouldn't still save them.

**Pukka** — poisons a player each night; the previously-poisoned player is attempted to die at the start of the following night, then the poison is cleared either way (so a saved victim — e.g. protected by the Innkeeper — isn't left permanently poisoned). Target list includes dead players. If Pukka is blocked (Exorcist) or drunk, nothing resolves that night: no new poison is applied, and the previous victim isn't attempted either — the poison simply carries over to whenever Pukka next acts normally, sober.

**Shabaloth** — kills two players each night. Revival candidates are both of the *previous* night's targets, dead now, regardless of whether they died from that attack or were already dead when targeted as a decoy (including a dead minion teammate deliberately "eaten" for a chance to bring them back). Kept rare on purpose: `SHABALOTH_REGURGITATION_CHANCE` (20%) per eligible night — one roll overall, not per-candidate; a success then picks uniformly among the eligible dead targets — hard-capped at `SHABALOTH_MAX_REGURGITATIONS` (1) per game. **Minion bonus**: if a revival turns out to be a Minion, `shabalothMinionRegurgitated` flips true, which unlocks exactly one additional revival for the rest of the game at a higher `SHABALOTH_MINION_BONUS_CHANCE` (35%) — but that bonus attempt's pool is filtered to Townsfolk only (`ROLES[...].type === 'townsfolk'`), so it can't chain into reviving another Minion. A revived player regains use of a once-per-game ability already spent (Courtier/Professor/Assassin/Cannibal's currently-gained once-used ability) — first-night-only/"start knowing" abilities (Grandmother's grandchild, Godfather's outsider list) are *not* re-triggered on revival, a known limitation. Target list includes dead players — a classic way to obscure which of the two kills is real.

**Po** — can attack 0 players one night, then attack 3 players the next night. Target list includes dead players. **Only the charged (3-target) night is mandatory.** On a normal (uncharged) night, passing without submitting is a real strategic choice — it's what charges the 3-kill night — so `isOptionalNightAction()` exempts Po (and Lunatic-as-Po) from timeout auto-fill *unless* `poSkippedLastNight`/`lunaticPoSkippedLastNight` is already true, in which case a missed charged night gets a full random 3-target auto-fill rather than wasting the charge unsubmitted.

**Lunatic** — mimics the demon type the real demon actually is (`roleAssignment.ts` sets `displayRole` to match). Their kills never land; dawn feedback only says "You killed X" if the real demon *independently* also killed that exact player that night (`demonKillIds.includes(...)`) — otherwise they get the same "Your attack on X had no effect" wording used for a real demon's blocked/failed attack, so they can't distinguish "I'm not the real demon" from "my target was protected." When mimicking Po, the Lunatic's own 1-vs-3-target charge state is tracked separately (`lunaticPoSkippedLastNight`) from the real Po's (`poSkippedLastNight`) — if the Lunatic attacked on Night 1 but the real Po waited, the Lunatic still only gets 1 target on Night 2, not 3. Minions never see the Lunatic in their evil reveal — only the real Demon is told who the Lunatic is (a distinct "here's your decoy" reveal, not a teammate-role leak). Their own fake "evil reveal" now shows a set of *fake* minions (random other players, names only, no roles) sized to match the real minion count in this game, so it looks the same shape as a real demon's reveal — previously it showed zero fake minions regardless of how many real ones existed. Their fake "bluffs" are also independently random (any Townsfolk/Outsider role, not restricted to roles absent from play) rather than reusing the real demon's actual `demonBluffs` — none of this Lunatic-facing data is real information, so it's generated fresh and unconstrained.

---

### Prey

Third `BotcScript` value (`'prey'`), riding the **exact same** BotC engine as TB/BMR — no new
`GameType`, no new Lobby/Night/Day screen components, no new `initializeGame`/`assignRoles`
signatures. Full design record (roster history, the neuromod economy's design rationale, and the
still-undesigned tier 1/2/3 upgrade content) lives in `PREY_SCRIPT_DESIGN.md`.

**Homepage/lobby (Phase 1):** a non-featured homepage card creates a room via the same
`game.createGame()` path as the main BotC card, passing `initialScript: 'prey'` so the room is
created with `script: 'prey'` already stashed on the lobby-phase document. `LobbyScreen.tsx` seeds
`selectedScript` from `gameState.script` and shows a third script button — host can still switch to
TB/BMR from the same lobby. Visual sub-brand lives in `src/components/preyShared.tsx` (Poiret
One/Rajdhani fonts, brass/teal/charcoal art-deco palette, `BG_PREY`, `PreyCTA`, `DecoFrame`,
`ScanlineOverlay`), applied via `script === 'prey'` conditionals *inside* the existing
`LobbyScreen`/`NightScreen`/`DayScreen`/`RoleRevealScreen` — not forked into separate screens.
`AllRolesSheet` (`shared.tsx`) and `RoleListModal.tsx` both have a third `PREY_GROUPS`/
`PREY_SECTIONS` branch.

**Locked roster (13 Townsfolk / 4 Outsiders / 4 Minions / 1 Demon):** Technician, Psychologist,
Overseer, Volunteer, Surveyor, Recycler, Operator, Nullwave, Uplink, Bulwark, Cartographer,
Custodian, Distiller · Transfusion, Malfunction, Cryptographer, Recoded · Weaver, Mimic, Telepath,
Phantom · The Nightmare. Full ability text for all 22 (base tier-0 only — no tier upgrades exist
yet) is in `data/roles.ts` and `PREY_SCRIPT_DESIGN.md`.

**The neuromod economy is real and playable:**
- `Player.neuromodCurrency` (unspent currency, starts at 1) and `Player.installedTier` (0-3,
  starts at 0). Install cost is a flat 1 neuromod per tier (`installNeuromodTier` in
  `gameLogic.ts`), spent via a day-phase mini-flow in `DayScreen.tsx` (same `view`-state pattern as
  Slayer's picker).
- The tally is **computed, never stored** — `getNeuromodTally(gs)` sums every player's
  `installedTier`, living or dead. Strength band (`getNightmareBand(gs)`, 0-3) is computed from the
  tally as a fraction of starting supply (1 per player), shown as a public readout in
  `NightScreen.tsx` (band only, not the exact number).
- **The Nightmare auto-targets the highest effective tier** — no free choice. Operator's passive
  cap (`effectiveTierForTargeting`) and Volunteer's substitution are factored in before the target
  is chosen. A genuine tie prompts the demon player to pick among just the tied candidates
  (`nightmareTieCandidateIds`, computed once in `startNight` and consumed by `buildNightActors`/
  `getPlayersForChoice`); every other night it's fully automatic and no prompt is shown at all.
  Band 2 kills a second target; Band 3 bypasses Bulwark's standing protection.
- **Death-transfer**: a dying player (night-kill or execution) holding unspent currency gets a
  Ravenkeeper-style prompt to choose a living heir (`resolveNeuromodHeir`); if the dawn window
  closes with no response, `autoResolveNeuromodHeir` picks a random living player automatically
  (wired into `endNight`).
- Minting: **Technician** (mint-or-audit, the only genuinely new `NightInfoPayload` kind —
  `chooseTargetAndOption`, a player picker plus a two-option picker, reusing the `chooseTargetAndRole`
  UI shape) and **Weaver** (force-installs a tier into an unwilling target, no consent, no cost).

**All 21 non-demon roles have real mechanics**, wired into `resolveAllNightChoices` inside one
`if (gs.script === 'prey') { ... }` block (plus a few script-gated additions to `addNomination`/
`endDay` for Overseer's block and execution-triggered death-transfer). Notable implementation
choices/simplifications, flagged here rather than silently assumed:
- **Telepath** only overrides a `chooseTarget`-shaped ability's single target this pass (not
  2-target/3-target abilities).
- **Transfusion**'s death-swap is an automatic random 2-player role/alignment swap, not an
  interactive choice for the Nightmare player (the full interactive version would need real UI
  plumbing beyond this pass's scope).
- **Recoded** transforms by directly overwriting her own `role`/`displayRole` (and `impOwnerId` if
  she copies the Demon) — fresh at tier 0, matching the design doc.
- **Uplink** resolves last in night order specifically so "who targeted them tonight" reflects
  Telepath's override and Nullwave's redirect correctly.
- **Nullwave**'s redirect is a blanket swap applied to every other actor's submitted choice that
  night — it isn't scoped role-by-role.

**Explicitly NOT built yet**: tier 1/2/3 upgrade content for any of the 22 roles (63 effects
drafted only as flavor text in `PREY_SCRIPT_DESIGN.md`, not implemented) — a clearly separate
follow-up pass once these base mechanics have been played and confirmed working.

---

## `GameState` Fields Reference

Key fields added for BMR (beyond the base TB fields):

```ts
// Game log (all scripts)
eventLog?: GameEvent[]  // public history: night deaths, nominations (voters, needed, passed), executions
                        //   (incl. survived / already dead), no execution, Slayer shot, Virgin trigger,
                        //   Moonchild curse. Each event has phase 'night' | 'day' and n (Night 1, Day 1…).
                        //   Appended by thin wrappers at the end of gameLogic.ts around resolveAllNightChoices,
                        //   resolveMoonchildRevenge, addNomination, resolveVote, endDay and slayerShoot
                        //   (the originals are now *Inner). endDay logs once per day (it runs again after a pause).
                        //   Reset by initializeGame / resetToLobby / room creation; NOT by startNight.

// BMR Demon/special state
pukkaVictimId: string | null
poSkippedLastNight: boolean
lunaticPoSkippedLastNight: boolean  // Lunatic-as-Po's own charge state, tracked separately
zombuulFakeDead: boolean
shabalothLastTargetIds: string[]
shabalothRegurgitationsUsed: number  // caps revival to SHABALOTH_MAX_REGURGITATIONS per game
shabalothMinionRegurgitated: boolean  // true once a Minion has been revived — unlocks 1 bonus Townsfolk-only revival

// BMR execution modifiers
devilsAdvocateProtectedId: string | null
assassinUsed: boolean
mastermindActive: boolean
survivedExecutionId: string | null
survivedExecutionPending: boolean

// Goon
goonDrunkedId: string | null   // player drunk-until-dusk by Goon
goonIsEvil: boolean            // Goon's current alignment

// Moonchild
moonchildRevengePending: boolean
moonchildChosenTargetId: string | null    // survives day→night boundary
moonchildChosenTargetWasGood: boolean | null  // Goon alignment at choice time

// BMR Townsfolk state
grandmotherGrandchildId: string | null
foolUsed: boolean
sailorDrunkId: string | null
exorcistLastTargetId: string | null
innkeeperProtectedIds: string[]
innkeeperDrunkId: string | null
minstrelDrunkActive: boolean
courtierUsed: boolean
courtierDrunkRole: RoleId | null
courtierNightsLeft: number
professorUsed: boolean
cannibalRoleId: RoleId | null
cannibalPoisoned: boolean
cannibalOnceUsed: boolean
outsiderKilledLastNight: boolean
```

`startNight()` does NOT reset `moonchildChosenTargetId` — it must survive into `resolveAllNightChoices`. It is cleared in the return value of `resolveAllNightChoices`.

---

## Fake Artist Flow

```
FA lobby → host picks category/word
startFAGame() → phase: 'wordReveal'
  → fakeArtistId set randomly
  → drawOrder shuffled
  → Each player sees their word (fake artist sees "???")

host clicks "Start Drawing!"
startFADrawing() → phase: 'drawing'
  → drawStep: 0, drawTimerEndsAt set

Players draw in turn (SVG path, per-player color)
submitFAStroke() → drawStep++
  → When drawStep >= drawTotalSteps → phase: 'reveal'

Fake artist sees drawing + has guessTimerEndsAt (30s) to guess the word
skipToFAVoting() → phase: 'voting'
submitFAVote() → votes accumulate
  → When all voted → host triggers reveal → phase: 'ended'
```

---

## What On Earth Are You Talking About? Flow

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
  `WhatOnEarthPlayScreen.tsx`) — random 4–6 letter sequences (with `_` wildcards) regenerated
  on tap, never written to Firebase. The physical game's letter constraint is honor-system and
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
- **All of this was verified with a Node.js repro script** (esbuild-bundled `woeGameLogic.ts`,
  no browser) covering: quadrant-scaled skip caps, turn alternation, both branches of the
  asymmetric win condition, the tiebreaker Abduction, same-space Abduction triggering with the
  correct "abducted team goes next," and Invasion eligibility/effect — all passed before this
  was considered done.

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
- **Verified with a Node.js script** (esbuild-bundled `woeGameLogic.ts`) asserting: game start has `turnRecap: null` and `revealWindowEnd ≈ now + WOE_REVEAL_MS`; an ordinary turn end sets the correct recap (`teamId`/`fromPosition`/`toPosition`) and both window boundaries; a post-Abduction turn handoff has `turnRecap: null` and only the reveal window. `tsc --noEmit` and `npm run build` both clean.

---

## Spyfall Flow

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

Voting: callSpyfallVote() opens gs.activeVote (any player, any time, only if none is already
  active and no roundResult yet) — every player is immediately pulled into a mandatory,
  non-dismissible full-screen VotePage (SpyfallPlayScreen.tsx) for up to VOTE_WINDOW_MS (30s).
  Every cast vote (castSpyfallVote) immediately re-tallies — but it only resolves once EVERY
  seated player has voted AND all of them named the same one suspect (UNANIMOUS, not majority):
    - unanimous, correctly names the Spy → roundResult: 'spyCaught', non-Spies win + score
    - unanimous, names an innocent player → roundResult: 'spyEscapedVote', the Spy wins + scores
      (a costly mistake for the group, matching the physical game's spirit — see design
      decision below for why this replaced the earlier no-penalty "majority" rule)
  **The instant every seated player has cast a vote — win, lose, or draw — the tally LOCKS**:
  `castSpyfallVote` rejects (no-ops) any further vote, including someone trying to change their
  own, the moment `Object.keys(votes).length >= seatOrder.length`. If that final, locked tally
  happened to be unanimous, the round already ended in the same call. If it wasn't, the vote
  stays open (`gs.activeVote` non-null) but frozen — VotePage shows a "🔒 votes locked, not
  unanimous" message and disables every button. **The exact submission that completes a
  non-unanimous full house also shortens `activeVote.deadline` to `Date.now() +
  LOCKED_VOTE_REVEAL_MS` (5s)** rather than leaving whatever was left of the original 30s window
  — the group shouldn't have to sit through a dead vote for up to 25 more seconds once the
  outcome is already known. resolveSpyfallVoteTimeout() then clears it (at whichever deadline is
  now in effect — the full 30s if unanimity was never reached at all, or the shortened 5s reveal
  if it was reached-but-failed) with no penalty and no scoring; nobody can keep negotiating or
  flip their vote to try to force unanimity after the fact, either way.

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

- **A unanimous WRONG accusation now ends the round in the Spy's favor** (`spyEscapedVote`) —
  changed from an earlier version where any non-unanimous *majority* vote (right or wrong) had
  zero penalty and never ended the round. Requiring genuine unanimity (not just majority) before
  a vote can resolve at all, in either direction, was an explicit user request; it also gives
  "the group guessed wrong" real teeth again, matching the physical game's spirit, without
  reintroducing the old majority-based edge cases.
- **Real per-location roles exist** (see decisions #49/#50 below) — the "no per-location roles,
  not feasible without an LLM" limitation from this decision's original wording no longer
  applies; preset locations carry a curated role list, and custom locations get player-typed
  roles via their own dedicated setup screen.
- **Votes now require literally everyone to have voted, not just a majority** — a deliberate
  reversal of the earlier "resolves the instant a majority forms" behavior (which no longer
  applies now that majority isn't the bar at all). This does mean a slow-to-respond player can
  hold up resolution for the full 30s, but that's the explicit tradeoff of requiring unanimity.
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
- **Verified with Node.js repro scripts** (esbuild-bundled `spyfallLogic.ts`, no browser) —
  113 assertions total across 5 scripts covering: location add/dedupe/remove/cap, the full round
  lifecycle, unanimous-vote resolution in both directions (with partial/non-unanimous votes
  correctly NOT resolving), a vote timing out with zero scoring, both Spy-guess outcomes
  (case-insensitive matching), timer-expiry survival, preset-vs-custom role assignment (including
  the duplicate-role-ban mechanic and cycling roles across more players than roles), location-
  pool exhaustion reshuffling instead of crashing, `returnToSpyfallLobby` preserving locations/
  scores while resetting round state, and every scoring payout (delta-based, since scores
  accumulate across rounds within a session).

---

## Two Rooms and a Boom Flow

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

---

## Harmonies Flow

A landscape-building tile game for 1 to 4 seats, any of which can be a bot (except the host's). It's the app's first board-game-style game: each phone is its player's board, and the dishes and animal cards are shared. Built from `design_handoff_party_games/final_A/harmonies/HANDOFF_HARMONIES.md` (decision #92).

- **State:** `HarmoniesState` (`src/types/harmonies.ts`), `gameType: 'harmonies'`, in `useGame` as `harmoniesGameState` / `harmoniesMyPlayer` / `harmoniesAmHost`. Phases: `lobby` → `playing` → `lastRound` → `ended`.
- **Rules engine:** `src/utils/harmoniesLogic.ts`, pure. Each move (`takeDish`, `placeToken`, `discardToken`, `takeCard`, `placeCube`, `undo`, `endTurn`, `skipTurn`) takes the state and returns the next one, or null if it isn't allowed. The turn in progress lives in `state.hand` (with a `log`, so Undo steps back exactly), so a phone that reloads mid-turn shows the same hand.
- **Saving:** screens call `updateRoomPaths(harmoniesPatch(prev, next))`: only the top-level keys and per-player fields that changed, written whole (never `players/<id>/connected`, which presence owns). `normalizeHarmonies` rebuilds every list on read, because Firebase drops empty arrays and objects (an empty space, an empty dish).
- **Scoring:** `src/utils/harmoniesScore.ts` (`scoreBoard`, `scorePlayer`, `harmoniesWinners`): trees 1/3/7, mountains 1/3/7 when touching another, fields 5 per group of 2+, buildings 5 with 3+ colours round them, water (side A: the longest river, 2/5/8/11/15 then +4 each; side B: 5 per island), animals (each card's highest uncovered value).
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
- **Leaving** mid-game marks you away (the room stays); in the lobby it removes your seat.

---

## Rooms: Seats, Rejoining, Joining Late, Closing (every game)

Shared by all seven games; the pure parts are in `src/utils/roomSeats.ts` (tested in `roomSeats.test.ts`), the rest in `useGame.ts` (decision #98).

- **A seat is a player id that never changes.** Ids are used all through each game's state (seat order, votes, hands), so a phone that comes back takes the seat's id (`enterRoom(code, seatId)` → `adoptPlayerId`); no player record is ever moved. No game has rejoin code of its own.
- **Remembering the seat.** The tab's player id is still in sessionStorage (one tab = one player, for testing with several tabs), but each phone also keeps "room code → my player id" in localStorage (`rememberSeat`, the newest 6 rooms) and its last room (`pg_last_room`). Closing the app no longer loses the seat.
- **Getting back in.** (1) Reload: sessionStorage still has the room, straight back. (2) App closed: Home shows "You were in room X · Rejoin" (`rejoinOffer`), and typing the code does the same; `joinGame` finds the remembered seat. (3) Another phone, or storage wiped: `joinGame` on a started game sets `seatChoice` and Home's Join view shows the `SeatPicker` sheet listing the seats that are away; tapping one calls `claimSeat`. Only away seats (`connected === false`) can be taken, with no host approval. In a lobby a remembered seat is only taken back if it's away, so a second tab can join as someone new.
- **Presence in every game.** One effect writes `players/<id>/connected` (true now, false via Firebase onDisconnect) for all games. Tapping Leave mid-game also sets `players/<id>/left: true`; coming back clears it. `useGame` exposes the stored room as `room` (type `Room`), because some games' normalisers drop fields they don't know.
- **Leaving never deletes a running game** (it used to, in five games). Mid-game Leave marks the seat away and left. If the leaver is the host, the next connected player in seat order becomes host in the same write (`nextHost`, `hostPaths`).
- **Host away.** State can't tell a closed app from a locked phone: both are `connected: false`. So nothing moves by itself; once the host has been away for 2 minutes (`HOST_AWAY_MS`, timed on each watching phone), `HostAwayBar` in `App.tsx` offers "Take over as host" to everyone connected (`takeOverHost`). The old host comes back as an ordinary player.
- **Closing rooms.** The last person to tap Leave deletes the room (`emptyWithout`: everyone else has left). When everyone just closes the app there is no phone left to delete it, so each phone asks Firebase to stamp `idleAt` on the room as it drops (onDisconnect, server time) and any connected phone clears it; it stays set only when nobody is connected. `sweepEmptyRooms` (run on Home and when a room is created) deletes them by `shouldCloseRoom` (decision #102): a lobby or a finished game after 30 minutes idle (`EMPTY_ROOM_MS`), a game in progress after 7 days (`PAUSED_GAME_MS`), so closing the app pauses a game. No room outlives 30 days.
- **Solo test rooms** have no seats of their own (one phone plays them all), so they're marked `solo: true`, use the same `idleAt` with a 5-minute limit, and the phone that made one (`pg_solo_room` in localStorage) deletes it the next time it opens the app (`clearOrphanSoloRoom`).
- **Room code on game screens.** `TopStrip` reads `RoomCodeContext` (`src/design/roomCodeContext.ts`), which `App` fills during a game (not in lobbies, which show the code large, and not in solo test mode).
- **Joining late** is per game: `canJoinLate(room)`. Today only What On Earth, and only when the lobby's "Joining late" setting is on (`allowLateJoin`, written at start, default on). `joinWOELate` in `woeGameLogic.ts` gives the newcomer the lowest current score; in free-for-all it seats them where the current lap ends and restarts the turn count from the lap's start, so the turn in progress and the order are unchanged and the lap is one turn longer; in teams they join the smaller team. Clocktower will get it with travellers.
- **Away players are dimmed during a game.** `App` fills `AwayContext` (`src/design/roomCodeContext.ts`) with the ids and names of away seats; the shared `Token` dims itself to 0.45 and reads out "away" by name (names are unique in a room), which covers Clocktower, Skull, Spyfall and the Fake Artist result. Lists that don't use `Token` call `useIsAway()` themselves (What On Earth's standings and turn list, Fake Artist's turn chips). Harmonies already marked away seats; Two Rooms shows no player list. The context is empty in lobbies, which dim away seats themselves.
- **Not done:** a game still waits on an away player's turn (only Harmonies can skip one); two phones that claim the same seat at once both become that player.

## Solo Test Mode (`src/hooks/useGame.ts`, `SoloSwitcher.tsx`)

Originally BotC-only; now also supports What On Earth (`createWOESoloGame(playerCount)`),
Spyfall (`createSpyfallSoloGame(playerCount)`), and Two Rooms and a Boom
(`createTRBSoloGame(playerCount)`), all reachable from Home → Development Tools →
🧪 Solo Test Mode → toggle the game-type selector (the old standalone home-screen link was
folded into the Dev Tools page, see below). Mechanically identical to BotC's solo mode: N fake
players are created in one room, `soloPlayerIds`/`activeSoloPlayerId` (session-storage-backed,
key names still say `botc_solo_*` for legacy reasons but are generic in practice) track which
fake player's POV is currently active, and `switchSoloPlayer(id)` flips `myPlayerId` without
leaving the room. `SoloSwitcher.tsx` reads `gameState ?? woeGameState ?? spyfallGameState ??
trbGameState` (previously hardcoded to BotC's `gameState` only) so the switcher bar and its
`App.tsx` padding offset work for any of the four. Once a solo room is created, the host proceeds
through the *normal* lobby for that game (WOE: pick ffa/teams, assign teams; Spyfall: add
locations; TRB: just Start once 6+ fake players exist) — solo mode doesn't need any game-specific
lobby/play logic, it only needed a way to spin up fake players and let the "host" flip between
every seat's screen. Fake Artist and Skull still have no solo entry point in `HomeScreen.tsx`
(not requested, so left as-is).

---

## Known Issues / Incomplete Logic

All of the mechanics previously tracked here (Mayor win, Saint execution, Soldier immunity, Butler vote enforcement, Virgin nomination trigger, FA reveal button, BMR Exorcist feedback, BMR Pacifist feedback) have been verified fixed in the current code — see "Verified Fixed (previously tracked here)" below. Only genuine gaps remain:

1. **BMR Cannibal was completely non-functional until 2026-07 — now fixed and redesigned.** `buildNightActors()` was silently excluding the Cannibal from every night (see design decision #21) — this has never actually prompted a real player in any live game before this fix. While fixing it, the ability was also reworked to match real BOTC: the Cannibal is no longer told which ability they have, only its shape, and dawn feedback is stripped of specifics (see the Cannibal bullet under BMR Special mechanics). `cannibalOnceUsed` reset-on-role-change logic (`gameLogic.ts` ~line 1510+) has not been separately re-audited since — worth a dedicated playtest now that the Cannibal can actually act.

2. **No reconnection UI feedback** — `useGame.ts` already tracks Firebase presence (`connected` field, `onDisconnect`, reconnect listeners on `visibilitychange`/`online`), but no screen surfaces a "Reconnected" toast to the player. Purely cosmetic gap.

3. **Night order visibility for host** — the host still only sees "N / M players submitted" during night; no step-by-step night order display.

4. **Nomination history** — now kept in `eventLog` and shown in the Game log sheet (see decision #74).

### Verified fixed (previously tracked here — confirmed against code 2026-07-02)

- **Mayor win condition** — `gameLogic.ts:1598` checks `aliveNow.length === 3 && !executedTodayId && mayor alive`.
- **Saint execution** — `checkSaintExecution()` (`gameLogic.ts:1701`), called from both the Virgin-nominator path and normal execution.
- **Soldier immunity** — `gameLogic.ts:1191` skips the Demon kill for `role === 'soldier'` (unless poisoned).
- **Butler vote enforcement** — `castVote()` (`gameLogic.ts:1341`) returns `null` (vote rejected) if Butler votes yes before their chosen master.
- **Virgin nomination trigger** — `addNomination()` (`gameLogic.ts:1306`) executes the nominator when a Townsfolk nominates the Virgin, gated by `virginNominated` so it can't refire.
- **FA reveal flow** — `submitFAVote()` (`faGameLogic.ts:112`) auto-transitions to `phase: 'ended'` once all players have voted; `endFAVoting()` exists as the manual host fallback and is what `FakeArtistRevealScreen.tsx` calls (not `skipToFAVoting()`).
- **BMR Exorcist feedback** — superseded by design decision #34: the Exorcist no longer gets a direct confirmation (always sees a generic "You chose X" echo); the Demon is told at dawn if they were blocked, and by whom.
- **BMR Pacifist feedback** — Pacifist saves route through the same `survivedExecutionPending`/`survivedExecutionId` banner used by Fool/Tea Lady/Sailor (`DayScreen.tsx:235`), so the village sees the executed player survived.

---

## `useGame` Hook API

The `game` object passed to every screen:

```ts
// State
game.gameState: GameState | null
game.faGameState: FAGameState | null
game.myPlayer: Player | null
game.myPlayerId: string
game.amHost: boolean
game.roomCode: string
game.loading: boolean
game.error: string | null
game.isSoloMode: boolean

// BotC actions
game.createGame(name: string): Promise<void>
game.joinGame(code: string, name: string): Promise<boolean>
game.createSoloGame(playerCount: number): Promise<void>
game.updateGame(updates: Partial<GameState>): Promise<void>
game.setGame(state: GameState): Promise<void>
game.leaveGame(): Promise<void>
game.closeRoom(): Promise<void>

// Fake Artist actions
game.createFAGame(name: string): Promise<void>
game.updateRoom(updates: Record<string, unknown>): Promise<void>

// Fake Artist player state
game.faMyPlayer: FAPlayer | null
game.faAmHost: boolean

// Skull actions/state
game.createSkullGame(name: string): Promise<void>
game.skullGameState: SkullGameState | null
game.skullMyPlayer: SkullPlayer | null
game.skullAmHost: boolean

// What On Earth actions/state
game.createWOEGame(name: string): Promise<void>
game.createWOESoloGame(playerCount: number): Promise<void>
game.woeGameState: WOEGameState | null
game.woeMyPlayer: WOEPlayer | null
game.woeAmHost: boolean

// Error handling
game.setError(msg: string | null): void
game.roomClosed: boolean
game.setRoomClosed(v: boolean): void
```

---

## Build System

`vite.config.ts` injects at build time:
```ts
declare const __BUILD_HASH__: string  // 7-char git SHA (VERCEL_GIT_COMMIT_SHA on Vercel)
declare const __BUILD_DATE__: string  // e.g. "22 Jun"
```

These are displayed on the home screen below "GAME NIGHT · FULLY AUTOMATED".

---

## Important Design Decisions

1. **No React Router** — routing is a simple switch on `gameState.phase`. Avoids URL/history complexity for a session-based game with no deep links needed.

2. **Firebase as single source of truth** — all state in Firebase, zero local state for game data. This gives free real-time sync across all players' phones with no WebSocket infrastructure to maintain.

3. **`flattenForFirebase` pattern is implicit** — `updateGame(updates)` does a Firebase `update()` call which merges at the path level. Passing `{ players: { [id]: { field: val } } }` correctly merges without overwriting other players. Do NOT use `set()` for game updates.

4. **Night info is pre-computed and stored in Firebase** — `nightInfoMap` is written once at `startNight()`. Players read their own entry (`nightInfoMap[myPlayerId]`). This means all players see their info simultaneously and it survives page refreshes.

5. **Inline styles for design system, Tailwind for layout** — The design system uses inline styles for colors/typography (easier to match exact design specs). Tailwind handles flex, gap, padding, overflow, etc. Don't try to move design colors into Tailwind classes — the current mix is intentional.

6. **Evil info stored at `nightInfoMap['evil_${playerId}']`** — Separates the evil team reveal (shown immediately) from the player's active night choice info (shown after submitting, or at dawn). In the dawn-results branch of `NightScreen.tsx`, the final-info `NightAction` must be passed `showHeader={!myEvilInfo}` (matching the input-phase versions) — this was missing once and caused evil players with a Night 1 action (e.g. Poisoner) to see the "You wake… Poisoner" header twice, once on the evil-reveal card and again on the result card. Fixed 2026; if a duplicate header reappears, check every `<NightAction>` call site sets `showHeader` consistently.

7. **Night always runs full 30s** — The early-resolve-on-all-submitted logic was intentionally removed. Players can change their mind up to the last second. Host can still manually resolve early via "Resolve Now".

8. **Ravenkeeper acts during the 20s dawn window** — Not on a separate blocking screen. Other players see their results simultaneously while the RK picks their target.

9. **Evil team reveal only on Night 1** — The minion/demon identity reveal is suppressed on subsequent nights. Checked with `isFirstNight` in `nightInfo.ts`.

10. **`displayRole` vs `role`** — `role` is the player's true role (used for game logic). `displayRole` is what shows on their phone (Drunk sees a fake Townsfolk role). Always use `displayRole` for UI, `role` for mechanics. Exception: Washerwoman/Librarian use `role` (not `displayRole`) for their checks.

11. **One-time abilities consumed when drunk** — Courtier, Professor, Slayer: using the ability while drunk marks it as spent (`courtierUsed`, `professorUsed`, `slayerUsed`) but the effect does not apply. This is intentional design.

12. **Moonchild timing split** — `resolveMoonchildRevenge()` runs at time of choice (captures alignment, broadcasts to all, stores `moonchildChosenTargetId`). The actual kill is resolved in `resolveAllNightChoices` section 4e using Moonchild's drunk state *at night*, not at time of choice.

13. **claude-mem plugin** — Disabled in `~/.claude/settings.json` (`"claude-mem@thedotmack": false`) because the plugin worker was unreachable and spamming hook errors. Re-enable by setting it to `true` once the service is working.

14. **Dead players are valid targets, in two places, by design:**
    - **Night targeting** — demons (Imp/Zombuul/Pukka/Shabaloth/Po, tracked via `impOwnerId`) and killing minions (Godfather, Assassin) can select dead players via `getPlayersForChoice()` in `NightScreen.tsx` (gated by `isAttacker`). This isn't cosmetic — real BOTC storytellers let multi-kill demons (Shabaloth, Po) "waste" one of their kills on a corpse to hide which target actually died. The kill-resolution helpers (`attemptKill`, `resolveImpKill`) already no-op safely on a dead target (`if (!players[targetId]?.alive) return false`), so this only required loosening the UI's target filter — no gameLogic changes were needed there.
    - **Day nomination** — any dead player can be nominated and voted on, in any script, not just BMR (`InteractiveCircle` in `DayScreen.tsx`, `addNomination()` in `gameLogic.ts`). Executing an already-dead player is a no-op **except** for a fake-dead Zombuul (`zombuulFakeDead`), where a second execution is their real death. `endDay()`'s dead-player branch handles both cases; the no-op path deliberately does not set `executedTodayId`, so it doesn't count as "an execution happened" for Mayor's win check or retrigger Saint/Cannibal/etc.

15. **`getPlayersForChoice(gs, myPlayerId)`** (exported from `gameLogic.ts`) is the single source of truth for "who can this player pick tonight" — `NightScreen.tsx` calls it (then applies `sortBySeat()`) to render the live picker, and `resolveAllNightChoices()`'s internal `fillMissingChoices()` calls it directly to generate a random fallback for anyone who ran out of time. It moved from `NightScreen.tsx` to `gameLogic.ts` specifically so both call sites share one implementation — any new role-specific targeting restriction (dead/alive eligibility, self-targeting, no-repeat-target, etc.) belongs here so the UI and the resolution logic can never drift apart.

16. **Demon/Minions know WHO their teammates are, not WHAT they play** — `computeEvilReveal()` in `nightInfo.ts` sets `role: ''` on `minionEntries` and `demonRole: ''`; the UI (`NightAction.tsx`) and `summarizeNightInfo()` only print the role suffix when it's non-empty. Player *names* are still shown so the evil team can coordinate. The Lunatic is the one exception — the real demon is still told a given player *is* the Lunatic (`role: 'Lunatic'`), since that's a distinct "here's your decoy" reveal, not a teammate-role leak.

17. **Innkeeper never learns which of their two protected players is drunk** — `gameLogic.ts` picks `newInnkeeperDrunkId` randomly as before, but the Innkeeper's own `nightInfoMap` entry (both the real-Innkeeper path and the Cannibal-gained-Innkeeper path) always says "One of them is drunk until dusk," never naming which.

18. **Exorcist can't even select their previous target** — enforced in the UI (`getPlayersForChoice()` filters out `gs.exorcistLastTargetId` for the Exorcist and Cannibal-as-Exorcist), not just as a silent no-op in resolution. The resolution-time check (`tid !== gs.exorcistLastTargetId` in `resolveAllNightChoices`) is now a defensive backstop that should never actually trigger via normal UI flow.

19. **Mastermind's grace day re-checks drunk state live, not just at trigger time** — `endDay()`'s grace-day block now computes `graceMastermind = gs.mastermindActive ? players.find(mastermind, alive, !isDrunk) : undefined` and only applies the loss-on-execution rule if `graceMastermind` exists. If the Mastermind got poisoned/drunk (or died) during the intervening night, execution on the grace day resolves normally instead of ending the game for evil. The later `checkWinConditions(...)` call in `endDay()` explicitly passes `mastermindActive: false` — by the time control reaches that line, any *real* grace period already returned early above, so the flag is always stale/moot there and must not suppress a good win.

20. **Lunatic vs. real-demon state must be tracked separately whenever it persists across nights** — `poSkippedLastNight` (real demon) and `lunaticPoSkippedLastNight` (Lunatic mimicking Po) are two different `GameState` fields for exactly this reason: they can diverge (e.g. real Po waits, Lunatic attacks, or vice versa), and the Lunatic's own prompt/behavior must follow their own history, not the real demon's. If a future role has similar "remembers last night" state shared between a real demon/minion and the Lunatic's mimicry, give it the same treatment rather than reusing one field for both.

21. **Bug found & fixed: `buildNightActors()` was silently excluding the Cannibal from every night, always.** The function looked up `ROLES[effectiveRole]` to decide `hasNightChoice`/`firstNight`/`otherNights` eligibility, but for a Cannibal `effectiveRole` is always `'cannibal'` itself (their `displayRole` is never faked the way Drunk/Lunatic's is) — and `ROLES.cannibal.hasNightChoice` is `false` (the Cannibal has no ability of their own). That caused an early `continue` before the dedicated Cannibal-handling code further down the loop could ever run, meaning **the Cannibal never received a night prompt of any kind, ever**, regardless of anything in `gs.cannibalRoleId`. Fixed by special-casing `effectiveRole === 'cannibal'` at the top of the loop and evaluating eligibility against the *gained* ability's `ROLES[gs.cannibalRoleId]` def instead — poisoned Cannibals now also correctly get pushed into `nightActors` (with a fake prompt) whenever they have any gained ability at all, not just when the real one has `hasNightChoice`. If you touch this function again, remember: **never look up `ROLES[player.role/displayRole]` for a Cannibal player** — always resolve through `gs.cannibalRoleId`.

22. **Night-choice player lists are sorted by seating, not object order** — `sortBySeat()` in `NightScreen.tsx` orders every player list handed to `<NightAction>` by `gs.seatOrder`. This is still an in-person game: players need to visually scan the list in the same order people are sitting around the table to match an in-game name back to the real person. `Object.values(gs.players)` has no guaranteed meaningful order, so every call site that builds a target list (the main `getPlayersForChoice()`, plus the Ravenkeeper and Moonchild dawn/day prompts) routes through this helper. Apply the same treatment to any new player-list UI added to the night flow.

23. **CRITICAL bug found & fixed: `nightInfoMap` entries with an explicit `detail: undefined` permanently froze the game at night.** `NightInfoPayload`'s `detail` field is optional (`detail?: string`), but three call sites built it as `detail: someCondition ? '...' : undefined` — a ternary that still writes the key with value `undefined` rather than omitting it. Firebase Realtime Database's `update()` **throws** if any value in the payload is `undefined` (not just at that key — the whole write rejects). Since the host's night-timer auto-resolve just does `resolveAllNightChoices(gs)` then `updateGame(updates).catch(() => { resolvedRef.current = false })`, a rejected write means the flag resets and the *identical* write is retried every 500ms tick, forever — the game appeared permanently stuck at night with no error shown anywhere in the UI. The three sites (all in `gameLogic.ts`, all pre-existing — none introduced today): (1) Imp's "you killed yourself" message when there's no new Imp to name (rare — only when literally no minions remain); (2) **Shabaloth's kill message whenever no one was revived that night** — this is the *common* case (revival needs a 50/50 roll against a dead previous target), so any BMR game with Shabaloth as the demon would hit this almost every night; (3) a drunk/poisoned Gambler's result message — hit any time a Gambler is poisoned and still acts. All three fixed by branching into two full object literals (one with `detail`, one without) instead of a ternary inside a single literal. **If you add any new `activeResult` (or other optional-field) payload with a conditional field, never write `field: cond ? x : undefined` — omit the key via an if/ternary over the whole object instead.** No lint rule currently catches this; consider adding one (e.g. `no-undefined` combined with a check for object literals) if this class of bug recurs.

24. **Bug found & fixed: the Moonchild-curse day banner showed "was not good" based on the target's CURRENT alive status, not their actual alignment.** `DayScreen.tsx`'s public "Moonchild's Final Curse" banner is shown on the day the Moonchild made their choice — before the curse can possibly have killed anyone (the kill only resolves at the *next* night's `resolveAllNightChoices`, and `moonchildChosenTargetId`/`moonchildChosenTargetWasGood` are cleared immediately after that resolution). The banner's condition was `players[moonchildChosenId].alive === false ? 'was good' : 'was not good'` — since the target is *always* still alive at the moment this banner is shown, it would unconditionally claim "was not good — they live," regardless of the target's real alignment (e.g. a good Professor target would incorrectly display as bad, then die that night, contradicting the banner). Fixed to read the actual precomputed `gameState.moonchildChosenTargetWasGood` field instead of inferring from `alive`.

25. **Bug found & fixed: the Cannibal's freshly-gained ability was invisible for exactly the first night after gaining it.** `buildNightActors()` (design decision #21) correctly reads `gs.cannibalRoleId` — but `endDay()` builds a `gsForNight` object at 4 separate call sites to hand off into `startNight()` in the same tick as the execution (`{ ...gs, players, executedTodayId, ... } as GameState`), and none of them included the just-computed `newCannibalRoleId`/`newCannibalPoisoned`/`newCannibalOnceUsed` — only `...gs` (the *pre-execution* snapshot) was spread, so `startNight`/`buildNightActors`/`computeAllNightInfo` all saw the *stale* (pre-gain) cannibal state for that immediate night, even though the correctly-updated value was included in `endDay()`'s own top-level return and got persisted to Firebase just fine. Net effect: the Cannibal would silently skip the very night they gained a new ability, then work normally from the *next* role change onward — exactly the "not inheriting abilities properly" symptom. Fixed by adding `cannibalRoleId: newCannibalRoleId, cannibalPoisoned: newCannibalPoisoned, cannibalOnceUsed: newCannibalOnceUsed` to all 4 `gsForNight` constructions in `endDay()`. **If you add a new per-day-computed field that affects night eligibility/prompts, audit every `gsForNight`/`startNight(...)` call site inside `endDay()` — spreading `...gs` alone only gives you the state from *before* that day's execution, not the values computed during it.**

26. **Bug found & fixed: the Grandmother never actually learned her Grandchild on Night 1.** `startNight()` picked `grandmotherGrandchildId` *after* already calling `computeAllNightInfo(gs, isFirst)` — so on the only night this matters (the grandchild is assigned once, at Night 1, and never again), `gs.grandmotherGrandchildId` was still `null` at the moment her info was computed, and `computeAllNightInfo`'s Grandmother branch (gated on `gs.grandmotherGrandchildId` being truthy) never ran. The id *was* correctly returned and persisted for later use (the Night-1-death co-death check reads it fine), so nothing else broke — she just never got told who it was. Fixed by moving the grandchild selection above the `computeAllNightInfo`/`buildNightActors` calls and building a `gsForInfo = { ...gs, grandmotherGrandchildId }` to pass into both. Same general lesson as #25: a value computed partway through a function that's read by something called earlier in that same function will see the stale version — order matters, `...gs` doesn't retroactively pick up local variables computed after the spread.

27. **Sailor's ability protects only the Sailor from dying at night, never the chosen target.** This had been implemented backwards: `resolveAllNightChoices` unconditionally set `protected: true` on the *target* regardless of outcome (on top of correctly protecting the Sailor when they weren't the one who ended up drunk). Real ability text is "you cannot die" (first person) — there's no target protection at all. Fixed in both the real-Sailor path and the Cannibal-gained-Sailor path. Also, Sailor's dawn info/My Role log now always says "You chose X" and never reveals who ended up drunk — same "echo your own pick, no specific mechanism outcome" treatment as Innkeeper (#17) and the redesigned Cannibal.

28. **`isOptionalNightAction()`** (renamed from `isOptionalOncePerGameAbility()` — same function, broader scope now) is where *any* "this player may legitimately decline to act tonight" exception belongs, not just once-per-game abilities. Po (real or Lunatic-mimicked) was added here: on an uncharged night, not submitting is a deliberate charge-up choice, not a lapse — only the charged (3-target) night should ever be force-filled. If a future role has a similar "not acting is itself a valid strategic choice with defined consequences" shape, add it here rather than special-casing it elsewhere.

29. **Bug found & fixed: a BMR demon blocked from acting (Exorcist, or otherwise drunk) could fall through into Trouble-Brewing Imp-kill logic and wrongly kill someone anyway.** The demon-kill dispatch is `if (isActive && !exorcistBlockedDemon && ... && !isEffDrunk(demonPlayer)) { switch(role) {...BMR cases...} } else if (demonPlayer?.alive) { /* TB Imp kill */ }` — the `else if` had no script check, so *any* reason the first branch's guard failed (blocked, drunk, goon-drunk) for a BMR game sent it into the TB Imp-kill fallback instead of just correctly doing nothing. Confirmed via repro: an Exorcist correctly blocking a charged Po still resulted in a real kill, using whatever the Po's auto-filled `t1` happened to be (via `resolveImpKill`, which only reads `t1` — `t2`/`t3` were silently ignored) — and `poSkippedLastNight` was left stuck on its pre-night value since the real Po switch-case never got a chance to run. Fixed by requiring `gs.script === 'troubleBrewing'` on the `else if`. **Any code that branches on "did the BMR-specific handling run" must never have a same-shaped TB fallback without also checking `gs.script` — an unguarded `else` will silently catch BMR states it was never meant to see.**

30. **Godfather's outsider list got its own `roleList` payload kind instead of reusing `grimoire` with blank names.** Before: `nightInfo.ts` built the Godfather's Night 1 info as `{ kind: 'grimoire', entries: outsiderRoles.map(r => ({ name: '', role: r, alive: true })) }` — reusing the Spy's full per-player table renderer for a case that has no players at all, just a bare list of role names, so every row rendered with an empty name column and irrelevant alive/poisoned/protected chrome. Added `{ kind: 'roleList'; title: string; roles: string[] }` to `NightInfoPayload` and a matching pill-badge renderer in `NightAction.tsx`. **When a role's info doesn't map to specific players, give it its own payload kind — don't force it into a player-shaped one just because the visual container looks similar.**

31. **Removed the "You wake… {Role}" header from every night-action card** (`NightAction.tsx`) to reclaim vertical space on small phones — the role identity is already implied by the prompt/result text on each card, and the countdown it also showed was already duplicated by the large central timer in `NightScreen.tsx`. The `showHeader` prop was removed entirely (not just defaulted off) — if a future card genuinely needs a label, add one scoped to that specific `info.kind` case rather than reintroducing the global header.

32. **Bug found & fixed: the generic `attemptKill()` helper never checked the `protected` flag at all.** It only checked `teaLadyProtected`/Fool/Cannibal-as-Fool before killing — `players[targetId].protected` (set by Innkeeper, Sailor's self-protection, and their Cannibal-gained equivalents) was silently ignored. This meant Innkeeper's entire purpose — protecting two players from a demon's night kill — did nothing against BMR demon kills (Pukka/Shabaloth/Po) or minion kills (Godfather/Assassin bypasses anyway), and a sober Sailor's own "you cannot die" protection likewise never blocked a demon kill. (TB's Imp kill goes through the separate `resolveImpKill()`, which already checked `target.protected` correctly — this bug was BMR-only, via the `attemptKill` closure inside `resolveAllNightChoices`.) Fixed by adding `if (players[targetId].protected) return false` as `attemptKill`'s first check (still bypassed by `bypassProtection`, e.g. Assassin). **Any new protection mechanic must set `player.protected = true` to actually do anything for BMR demon/minion kills — that flag is now the single thing `attemptKill` checks, so don't invent a second parallel protection field without a reason.**

33. **Pukka's poison is now explicitly cured when resolved, whether the victim dies or is saved.** Previously the victim's `poisoned` flag was only ever set (on the new target) and never cleared (on the old one) — a victim saved by the Innkeeper (or Fool/Tea Lady) stayed `poisoned: true` forever, which matters beyond flavor: `isDrunk()` treats `poisoned` as a standing drunk source, so a saved Pukka victim would have every ability of theirs silently malfunction for the rest of the game. Fixed: after `attemptKill(gs.pukkaVictimId)` resolves (success or not), that player's `poisoned` is explicitly set back to `false` before checking for a new victim.

34. **Exorcist no longer gets a direct confirmation of blocking the Demon — the Demon learns it at dawn instead.** Previously the Exorcist's own night-result said "The Demon was exorcised!" the instant they picked correctly — an immediate tell that let the Exorcist deduce the Demon's identity with zero risk. Now the Exorcist always just sees `You chose {name}.` (same echo-only treatment as Sailor/Innkeeper) and must infer success from the day's body count instead. When the Exorcist *does* pick the real Demon, `gameLogic.ts` now tracks `blockingExorcistId` alongside `exorcistBlockedDemon`, and the Demon's own dawn message is overridden to `You were blocked by the Exorcist! The Exorcist is {name}.` — this also incidentally fixed a latent bug where Pukka/Shabaloth/Po's per-actor result messages ("You killed X…") fired unconditionally, even when the Exorcist had actually blocked the kill that night.

35. **Gambler's dawn message never reveals correctness or drunkenness — only life or death.** Previously a correct guess said "Correct! You survive," a wrong one said "Wrong — you die" plus the target's real role, and a drunk Gambler got an explicit "Your ability malfunctioned" — all of which let the Gambler (or anyone reading over their shoulder) deduce a role, or realize they were drunk and therefore safe regardless of their guess. Now every path (correct, wrong, drunk, or didn't act) collapses to one of two headlines: `You wake up, alive.` or `You do not wake up.` A drunk Gambler who "guesses wrong" and a sober Gambler who guesses right are now indistinguishable from the message alone — matching the real rule's spirit that the Gambler should never really know why they lived.

36. **Night-choice cards now show a small role-name title above the prompt.** `NightAction.tsx` renders `<RoleTitle role={role} />` (using `myPlayer.displayRole`, imported from `ROLES` in `data/roles.ts`) directly above the prompt text for all 5 choice-based `NightInfoPayload` kinds (`chooseTarget`, `chooseTwoTargets`, `chooseThreeTargets`, `chooseRole`, `chooseTargetAndRole`). Because it reads `displayRole` (not `role`), this reuses the exact same obfuscation as everywhere else — the Cannibal always sees "Cannibal" regardless of which ability they've inherited, the Drunk sees their fake Townsfolk role, and the Lunatic sees whichever Demon they're mimicking. This is scoped only to the active-choice cards, not the removed global "You wake as…" header from #31 — result/`activeResult` cards still show no role title.

37. **Pacifist now saves at most once per game, with an escalating (not flat) trigger chance.** Previously every eligible execution independently rolled a flat 25%, with no cap — a game could see the Pacifist save two or three different players, or none at all. Requested change: cap total saves at 1, and make it near-certain that the cap actually gets used at least once over a full game. Implemented as a pity-timer, the same pattern already used for Shabaloth's regurgitation (#33's sibling mechanic): `PACIFIST_BASE_CHANCE = 0.3` and `PACIFIST_CHANCE_INCREMENT = 0.2` (both module-level constants near the Shabaloth ones), with new persistent `GameState` fields `pacifistUsed: boolean` and `pacifistMissedAttempts: number`. Each eligible good-player execution that *doesn't* trigger the save increments `pacifistMissedAttempts`, raising the next attempt's chance (`min(1, BASE + INCREMENT * missedAttempts)` — 30% → 50% → 70% → 90% → guaranteed by the 5th eligible execution). Once used, `pacifistUsed` permanently blocks any further saves for the rest of the game, even if the ability later passes to a Cannibal who ate the original Pacifist — the cap is global, not tied to a specific role-holder. **Both new fields had to be threaded through all ~10 return points inside `endDay()`'s execution-resolution branch** (mirroring `foolUsed`'s existing pattern) — same lesson as #25/#26: a per-game persistent flag computed partway through a multi-return function must be explicitly included in every exit path, or intermediate branches will silently keep serving the stale pre-update value to Firebase.

38. **HomeScreen's game cards moved from one-off bespoke components to a data-driven grid.** Previously each game had its own hardcoded component (`BOTCCard`, `FACard`, `SkullCard`, `WhatOnEarthCard`) stacked full-width in a `flex-col`, with heights hand-picked per game (200/148/148/112px) — this didn't scale as more games were added. Replaced with a single `GameCard` component driven by a `GAME_CARDS: GameCardSpec[]` array (title, subtitle, badge, gradient/glow colors, icon colors) rendered in a `grid grid-cols-2` — **adding a new game to the home screen is now just appending one object to `GAME_CARDS`**, no new component needed. BotC keeps a `featured: true` flag that makes its card span both columns (`col-span-2`) and render slightly taller with the glowing icon treatment, preserving its "flagship game" visual hierarchy while every other game sits in a uniform 2-up grid below it.

39. **The always-visible IssuesPanel pill and standalone "Solo Test Mode" link were removed from the home view and consolidated into a new "Development Tools" grid card.** `GameCardSpec.gameType` is now optional specifically to support this — `DEV_TOOLS_CARD` is a `GameCardSpec` with no `gameType`, rendered via the same `GameCard` component as a plain extra grid cell, but with its own `onClick={() => setView('devtools')}` instead of the game-launch `setGameType/setView('create')` handler the `.map()` uses for real games. The new `view === 'devtools'` sub-view (in the same `home | create | join | solo | devtools` state machine as the other sub-views) just renders the existing `<IssuesPanel />` plus a button into `view: 'solo'` — Solo Test Mode itself didn't move, only its entry point did. This keeps the home grid uncluttered (no dev-only chrome mixed in with game cards) while keeping both tools one tap away via their own card.

40. **What On Earth got its own pulp comic-book visual sub-brand, entirely separate from the rest of the app's Cinzel/Georgia literary look.** Driven by a design handoff the user produced externally (`design_handoff_party_games/HANDOFF_whatonearth.md` + a 12-frame mockup canvas, `What On Earth Design.dc.html`) modeling the actual physical party game's pulp alien-abduction energy. Implementation:
    - **Fonts**: Bungee (headlines/buttons/badges, always uppercase), Baloo 2 (body/labels, weight 600–700), Space Mono (room code) — added to the existing Google Fonts `<link>` in `index.html` alongside BotC's Cinzel/Spectral (no conflict, just more `@font-face`s).
    - **New shared CSS classes** in `index.css`: `.woe-comicb` (3px near-black border + hard offset shadow), `.woe-halftone` (repeating radial-dot texture overlay), `.woe-outline-txt` (4-direction stacked text-shadow for a poster/sticker headline look), plus `.woe-hover`/`.woe-wobble`/`.woe-beam-pulse` animation classes. Prefixed `woe-` since these are a distinct visual language, not general design-system utilities — don't reuse them outside this game.
    - **New `src/components/woeShared.tsx`**: `ComicBadge` (rotated sticker pill — HOST, team tags, "ABDUCTION ROUND!", win banners, etc.), `FlyingSaucer` (hand-built CSS dome+body graphic, `domeColor` prop swaps between green "friendly" and magenta "alien/abduction" contexts), `WoeCTA` (the big green gradient comic-bordered primary button reused everywhere — Start Game, guess buttons, Play Again), `OrbitTracker` (full circular SVG board — 16 dots around a ring, quadrant boundary tick marks, both teams' tokens, exact geometry from the handoff doc), `CompactOrbitTracker` (dual progress bars — used on secondary/spectating screens where the full circle would be too much visual weight, matching the mockup's frame-8 treatment).
    - **Color/background split**: `bg-base` (`#070c08`, green radial glow) for ordinary Human/spectator screens; `bg-alien` (`#0c0713`, magenta radial glow) specifically for Alien-facing and Abduction screens — computed per-screen (`isAlien` / `isAlienFacing` booleans) rather than being a fixed per-mode background.
    - **Rules bottom sheet** — a `❓` button now sits next to the existing `⚙️` settings gear on both play screens, opening `RulesSheet` (same slide-up-sheet pattern as BotC's HUD sheets, restyled: `#0e1a0d` background, 3px near-black top border) with the same mode-appropriate how-to-play copy already written for the lobby's rules card.
    - **Win screens split by mode**: FFA keeps a wobbling 🛸 + medal-emoji standings (`ScoreBoard`'s new `medals` prop); Teams leads with a rotated `ComicBadge` sized up as a banner in the *winning* team's color (`BLUE WINS` / `GREEN WINS`), then a 2-card roster comparison — winner card with a solid team-color border, loser card dimmed to `.75` opacity showing their final `position` past/short of the finish line.
    - **The optional "Turn Start Reveal" screen from the handoff was deferred at the time** (it needed new per-turn state and the handoff flagged it as "confirm before building") — it was built in a later pass; see decision #41 and "Turn Reveal & Recap" above for the actual implementation (it ended up not needing a Ready-button gate — timed instead, off the existing turn timer).
    - **Scope discipline**: this was a pure visual restyle — no scoring, turn order, Abduction/Invasion, or win-condition logic changed. Anywhere the copy needed to shift (e.g. concept text rendered `.toUpperCase()` to match the Bungee display-font treatment) it's presentation-only.

41. **A follow-up batch of 9 What On Earth polish requests, after the pulp restyle (#40) shipped**, covering: (a) Translator Card fixed to exactly 10 characters (`TRANSLATOR_LENGTH` constant, was a random 4–6); (b) Translator Card no longer regenerates when a solo-mode viewer switches between player tabs — it's cached in a module-level `Map<playerId, string[]>` (`translatorSequenceCache`) instead of being derived fresh in `useState`'s initializer every remount, since switching POV tabs in Solo Test Mode can unmount/remount `TranslatorCard` (e.g. crossing the Alien/Human branch); (c) general vertical-space tightening on the play screen (`gap-3.5`→`gap-2.5`, card padding `p-5`→`p-4`, etc.) plus removing the full `OrbitTracker` from the Teams-mode active-Human view (it already showed on the Alien view; showing it twice per turn was the main source of scroll on small phones); (d) removed the "How to Play" card from the lobby screen (the same copy is still one tap away via the in-game `❓` Rules sheet, so nothing was lost, just decluttered the lobby); (e) Teams-mode lobby now renders players in two columns (one per team, `WhatOnEarthLobbyScreen.tsx`), filtered live off `teamOf` state so tapping a player to swap teams visibly moves their row to the other column immediately, rather than a single flat list with small team tags; (f) `OrbitTracker`'s ring got 4 colored quadrant arc segments (`WOE_QUADRANT_COLORS`, green→orange→yellow→red) instead of a plain dark ring, matching the physical board's named quadrants (Q1 "Green," Q3 "Yellow," Q4 "The Red Zone" — Q2 is unnamed in the rules, orange fills the gap for a natural progression) and making "how close is each team to danger" readable at a glance; (g)+(h) the deferred Turn Start Reveal screen (#40) was finally built as `RoleRevealCard`, plus a brand-new `TeamRecapScreen` for Teams mode — both timed purely off an inflated `turnTimerEndsAt`, see "Turn Reveal & Recap" above for the full mechanism. All 9 were delivered in one pass; verified via `tsc --noEmit`, `npm run build`, and a Node.js repro script (no browser QA per standing project convention).

42. **A second follow-up pass on the Turn Reveal (#41) and general play-screen density**, after seeing it live: (a) `RoleRevealCard` was rebuilt to copy the handoff's actual "Turn Start Reveal" frames (`What On Earth Design.dc.html`, Frames 3 & 4) property-for-property — a rotated sticker corner badge (EARTHLING/ABDUCTOR/SPECTATING), a `.woe-comicb .woe-halftone` panel, a `.woe-outline-txt` headline, and a colored info pill — rather than the simpler ad-hoc badge+saucer layout from the first pass; the "READY" button + "N/M ready" footer from the mockup was intentionally **not** copied (still no per-turn ready-gate state — see #41's rationale), replaced with a passive "get ready…" line so the same timed-not-gated approach still holds. Added a third `SPECTATING` variant (not in the original 2-frame mockup, which only covers Human/Alien) for Teams mode's non-active team. (b) The main playing/spectating content column in both modes now uses `justify-center` + `minHeight: '100%'` on the scrollable wrapper's inner flex column, so short views (Alien screens, the reveal/recap screens) sit vertically centered in the viewport instead of pinned to the top, while taller views (Human view with standings, etc.) still grow and scroll normally — `justify-center` on a `min-height`-only flex container is a no-op once content exceeds that height, so this doesn't reintroduce any clipping. Gaps went back from `2.5` (10px) to `3.5` (14px) and concept-card padding from `p-4` to `p-5`, undoing some of #41's over-tightening now that the reveal/recap screens (not more cramming) are absorbing most of the "turn just changed" information. (c) **`TranslatorCard`** was the main readability fix: swapped the single-row 10-tile strip (27×33px tiles, 14px font — cramped once the card grew from ~5 to 10 characters) for a `grid-cols-5` layout (two rows of 5, capped at 280px wide) with much bigger tiles and an 22px font — same data, just laid out to actually be readable at a glance during play. (d) **`randomTranslatorSequence()` now guarantees exactly 2 or 3 wildcard (`_`) positions** (chosen randomly which of the two, then placed at random indices) instead of each of the 10 slots independently rolling a 15% chance (which could occasionally produce 0 wildcards — trivial — or 4+ — near-unplayable). Verified with a Node.js script (5000 generated sequences, all length-10 with exactly 2 or 3 `_`s). `tsc --noEmit` and `npm run build` both clean.

43. **Invasion changed from a voluntary manual declaration to an automatic trigger, and the invader is now correctly blinded to the concept like a real Alien.** Two bugs/gaps the user flagged after playing: (1) the trailing team had to notice eligibility and tap an "INVADE!" button — easy to miss, and added a decision the physical rules don't actually require (eligibility is purely mechanical: quadrant gap thresholds, not a strategic choice); (2) the nominated invader was still rendered inside the ordinary spectating view up until they tapped, which itself shows the concept to the whole non-active team — so the invader could read the word before "blind-guessing" it, defeating the entire point of an Invasion. Fixed: `WhatOnEarthPlayScreen.tsx` gained a host-only `useEffect` (keyed on `[woeGameState, woeAmHost]`) that calls the *existing, unchanged* `canInvade()`/`declareInvasion()` from `woeGameLogic.ts` the instant eligibility first goes true — no UI trigger at all now; the manual button and its `handleDeclareInvasion` handler were deleted. Separately, the Teams-mode ordinary-turn render now checks `invasion?.invaderPlayerId === myPlayerId` *before* falling into the general spectating branch, and when true renders a dedicated blind-guessing view (saucer graphic, magenta Alien-facing background, no concept text) — `isAlienFacing` was extended to `(isMyTurn && amAlien) || (!isMyTurn && amInvader)` so the visual "you're blind right now" treatment applies to both real Aliens and invaders. **No scoring logic changed** — `markInvaderGuess()` was already (and remains) a pure denial mechanic: if the invader calls it first, the concept advances with zero score change for anyone; the leader's team just doesn't get credit for that concept. See "Invasions" under Teams mode above for the full current mechanism.

44. **Translator Card switched from a manual "🔀 New Letters" reroll button to a tap-to-mark-used checklist that auto-deals a fresh card once every tile is used.** Requested so players physically tap each letter the moment they say a word for it, instead of eyeballing progress and rerolling whenever they felt like it (which also meant a card could be abandoned half-used with no real signal of how many letters had actually been said). `TranslatorCard`'s per-player module-level cache (still client-side-only, never synced to Firebase) now stores `{ seq, used: Set<number> }` instead of just `seq`, so tapped-tile progress survives the same remounts (solo-mode POV switches, turn transitions) that the letters themselves were already being preserved across. Tapping a tile toggles it between used/unused (forgiving of mis-taps — no separate undo needed); the moment every tile in the current card is used, `dealNewTranslatorCard()` is called automatically and the card silently replaces itself with a fresh one (new letters, empty used-set). No manual reroll action exists anymore — running out of letters *is* the reroll trigger.

45. **Translator Card letters are now frequency-weighted (not uniform-random), and a fresh card deals automatically every new turn/round, not just when fully used.** Two related "make it easier" requests: (a) `randomWeightedLetter()` replaced the uniform `String.fromCharCode(65 + random*26)` pick with a weighted table (`WEIGHTED_LETTERS`, approximate real English letter frequency — E/T/A/O/I/N/S/H/R dominate) that **excludes Q, X, and Z entirely** — there are barely any common English words starting with those, so a card that drew one was less "harder," more "unplayable"; J is kept (low weight) since common words like *jump*/*joy* exist. Verified with a 200,000-sample Node script confirming Q/X/Z never appear and E/J land within ~0.1 of their expected real-world frequency. (b) `TranslatorState` gained a `turnKey: number | null` field (fed `gs.turnTimerEndsAt` from every call site) — `getTranslatorState()` now compares the cached entry's `turnKey` against the current one and deals a brand-new card the moment they differ, instead of only ever re-dealing when a card was fully used up. Since `turnTimerEndsAt` changes at the start of literally every new turn (ordinary rotation, ffa aliens swap, tiebreaker turns, and the handoff back from an Abduction round), this single comparison covers "new round → new card" for every mode without needing a separate top-level effect: the same `getTranslatorState()` call already used for both mount-time initialization and the `[playerId, turnKey]`-keyed resync effect handles the invalidation, so a `TranslatorCard` that stays mounted across a turn boundary (rare, but possible) picks up the fresh card via its resync effect, and one that mounts fresh mid-turn (the common case — Alien/Human branch changes) just finds a stale cache entry and replaces it on first read. Verified with a Node.js repro (same turnKey re-fetch preserves used-tile progress; different turnKey deals a fresh, empty-used card).

46. **Added Spyfall as a 6th game** (`types/spyfall.ts`, `utils/spyfallLogic.ts`, `screens/SpyfallLobbyScreen.tsx`, `screens/SpyfallPlayScreen.tsx`), requested after a brainstorm about phone-light/highly-social word-and-deduction party games — the user specifically wanted the location list to be built by the players themselves rather than a bundled word bank (they already own physical Codenames and Decrypto, so those weren't candidates; Spyfall wasn't owned and its location list is a natural fit for player customization). Uses the app's existing gold/Cinzel design language (`BG_SPYFALL`, `SPYFALL_GOLD` in `SpyfallLobbyScreen.tsx`, reused by the play screen) rather than inventing a new pulp sub-brand like What On Earth (#40) — scope/time tradeoff, and Spyfall's presentation is inherently plainer (a location name and a timer, not a comic-book alien game). See "Spyfall Flow" above for the full rules/state-machine writeup and its design-simplification notes (no penalty for a wrong majority vote, no per-location roles, votes resolve the instant a majority forms). Wired into every shared integration point the same way each prior game was: `useGame.ts` (state, `createSpyfallGame`/`createSpyfallSoloGame`, join/leave/close-room branches), `App.tsx` routing, `HomeScreen.tsx`'s `GAME_CARDS` + create/solo flows, and `SoloSwitcher.tsx`'s active-state fallback chain. `tsc --noEmit`, `npm run build`, and a 30-assertion Node.js repro script all passed before this was considered done.

47. **Follow-up Spyfall UX pass, after seeing the first version live**: (a) the location-building UI moved out of the main lobby into its own dedicated `SpyfallLocationsScreen`, reached via a "📍 Locations — N added (min 6)" summary button — plain client-side `view` state in `SpyfallLobbyScreen.tsx` (`'lobby' | 'locations'`), not a new synced `gs.phase`, since only the local viewer's navigation needs to change, not anything every player needs to agree on. *(Superseded by decision #48 below — this local-nav-state approach was replaced with a real synced `gs.phase` once the user asked for the contribution screen to be something "all of us" land on together.)* (b) A `LocationReferenceList` was added directly to the main in-round discussion screen (previously the full location list only existed inside the Spy's separate "Guess" sheet) so non-Spy players have the whole pool as a reference during questioning, not just the one revealed location. (c) For the Spy specifically, that same reference list is interactive — tapping an entry greys it out as a personal process-of-elimination aid, mirroring the existing "tap to eliminate, personal tool, not shared" pattern already used for BotC's `AllRolesSheet` (`shared.tsx`) — implemented as plain `useState<Set<string>>` component state (not `localStorage`, unlike the BotC version) specifically because elimination marks are only meaningful for the *current* location, so they're reset via a `useEffect` keyed on `currentRound.locationId` the moment a new round starts, rather than persisting indefinitely. **Greying out a location is explicitly NOT the same as guessing it** — it's just a scratchpad with zero game effect; the actual (consequential, round-ending) guess still requires opening the separate "🎯 Guess The Location" sheet, which now visually carries over the same grey/strikethrough marks (still fully tappable there) so the Spy's notes stay consistent between the reference list and the real guess picker.

48. **Spyfall's location-building was redesigned again into a real 3-phase flow** (`gs.phase: 'lobby' | 'locations' | 'playing'`), replacing #47(a)'s client-only nav toggle. The user specifically wanted: no location UI at all in the main lobby; a genuinely *shared* contribution screen that "takes all of us" the moment the host starts the game (i.e. a synced state transition every player experiences together, not a per-viewer local toggle); a hard cap so the pool can't grow unbounded (`MAX_LOCATIONS`, originally 20 — see #49, raised to 30); host-only deletion (simplified from the previous "adder or host" rule — see below); and a **preset vs. custom** choice made in the lobby itself. Implementation: `beginSpyfallSetup(gs)` is the Lobby's new "Start Game" handler — in `'preset'` mode it seeds `gs.locations` from the new `SPYFALL_PRESET_LOCATIONS` bank (`data/spyfallLocations.ts`, 30 generic location names — plain common-noun place names, not tied to any commercial product's specific card content) and calls straight into the existing round-start logic, skipping the contribution screen entirely; in `'custom'` mode it just sets `phase: 'locations'`. The new standalone `SpyfallLocationsScreen.tsx` (routed in `App.tsx` alongside the Lobby/Play screens, not nested inside the Lobby component) is what every player's client renders while `phase === 'locations'` — `addLocation()` now rejects submissions once `gs.locations.length >= MAX_LOCATIONS` (UI shows "pool full" and disables the input), and `removeLocation()`'s call site in this screen only ever renders the delete button for `spyfallAmHost` (the old per-adder self-delete permission was dropped for this flow, since a hard-capped shared list benefits from one clear curator rather than everyone independently pruning). The host's "Next →" button (gated on `canProceedFromSpyfallLocations` — still `MIN_LOCATIONS = 6`) calls the *existing, unchanged* `startSpyfallRound()` to actually begin play. The Lobby's own gate changed from checking both players AND locations (`canStartSpyfall`, now removed) to just `canBeginSpyfallSetup` (players only) — locations are either irrelevant (preset) or checked on the next screen (custom). Verified with an expanded Node.js script covering both `beginSpyfallSetup` branches (preset seeds all 30 + jumps straight to `'playing'`; custom moves to `'locations'` with no `currentRound` yet), the `MIN_LOCATIONS`/`MAX_LOCATIONS` gates, and that `startSpyfallRound` from the locations phase correctly begins a round — plus the full original 30-assertion round-lifecycle suite re-run clean against the updated API surface. `tsc --noEmit` and `npm run build` both clean.

49. **Added real per-location roles, matching how the physical Spyfall game actually works** (every non-Spy is dealt a specific role at the location, not just told the bare location name — confirmed with the user this is genuinely part of the official rules before building it, not just flavor text that could be skipped). `SPYFALL_PRESET_LOCATIONS` (`data/spyfallLocations.ts`) changed from a flat `string[]` to `{ name, roles }[]` — all 30 preset locations now carry a curated list of ~7 generic occupational roles each (e.g. Airplane → Pilot, Co-Pilot, Flight Attendant, Air Marshal, Mechanic, First/Economy Class Passenger), written as plain generic role names in the spirit of the party-game genre, not copied from any specific commercial product's card text. `SpyfallLocation` gained an optional `roles?: string[]` field (present only for preset-seeded locations) and `SpyfallRound` gained `roleAssignments: Record<playerId, string>`. `assignRoles()` (called from `startRoundCommon`, so both `startSpyfallRound` and `nextSpyfallRound` get it automatically) shuffles a preset location's role list and deals one to each non-Spy, cycling back through the list if there are more non-Spies than roles (verified with a 9-player round against a 7-role location) — the Spy never receives an entry, matching the rule that the Spy doesn't know the location and so can't have a role in it. **Custom locations have no curated roles at all** (there was no quick way to auto-generate meaningful ones for arbitrary player-typed text), so for those `roleAssignments` starts empty and the new `setSpyfallRole(gs, playerId, roleText)` lets each non-Spy privately type in their own once the round begins — exactly the "everyone creates a role, the Spy doesn't" mechanic the user asked for. `SpyfallPlayScreen.tsx`'s original `RoleBox` component showed the assigned/typed role once one exists, or the type-your-own input if not, inline on the main discussion screen. *(Superseded by decision #50 below — merging the role input into the live discussion screen turned out to both crash for custom-mode players, via a pre-existing Firebase gotcha, and not match what the user actually wanted, which was a dedicated waiting screen.)* The Spy's own screen shows a static "Your Role: I am the Spy 🕵️" box — not a real role, purely a parity touch so the round-start experience has the same visual shape for every player regardless of whether they got a role. **Also raised `MAX_LOCATIONS` from 20 to 30** (matching the preset bank's size) per the same request. Verified with a dedicated Node.js script (15 assertions: preset auto-assignment excludes the Spy and only uses that location's own roles, role-list cycling with more players than roles, custom-mode starts with zero assignments, the Spy's `setSpyfallRole` call is a no-op, blank role text is rejected without clearing an existing entry, `MAX_LOCATIONS`/preset-bank-size are both 30) plus the full prior test suites re-run clean. `tsc --noEmit` and `npm run build` both clean.

50. **Bug found & fixed: custom-mode Spyfall rounds crashed to a blank screen for every non-Spy player**, immediately after #49 shipped. `startRoundCommon()` set `roleAssignments: {}` for custom (roleless) locations — but Firebase Realtime Database silently drops empty objects on write (the same long-standing gotcha `flattenForFirebase`'s own doc-comment already calls out: "Empty objects ({}) are treated as null"), so any client reading the room back via `onValue` saw `currentRound.roleAssignments` as `undefined`, not `{}`. `SpyfallPlayScreen.tsx`'s non-Spy branch immediately did `round.roleAssignments[myPlayerId]`, which threw on `undefined` and blanked the whole screen — while the Spy's branch never touched that field, so the Spy's own screen looked fine, exactly matching what the user reported ("the spy is currently going to the game screen and the other people... just go to a blank screen"). Fixed in `normalizeSpyfallGame()` (`useGame.ts`), which now defensively rebuilds `currentRound.roleAssignments` (`?? {}`) and the new `bannedRoles` (array-or-object-values coercion, the same pattern used for every other array field in this codebase) every time state comes back from Firebase — the same defensive-normalization convention already used for `WOEGameState`/`SkullGameState`/etc., just not yet applied to this brand-new field. **Lesson reinforced: any new object-typed field on a synced game state that can legitimately start empty (`{}`) needs an explicit `?? {}` (or array equivalent) in that game's `normalize*Game()` function, in the same commit that introduces the field — it's easy to remember for arrays (there's already a habit of `Array.isArray(x) ? x : Object.values(x ?? {})`) but just as easy to forget for a plain empty object, since `{}` doesn't `Array.isArray()`-fail loudly the way a missing array does.**

    Separately, this pass **redesigned role creation into its own dedicated screen**, per explicit user feedback that inline role-entry on the live discussion screen wasn't what they wanted — they wanted a distinct waiting/setup step, the Spy visibly waiting ("You are the Spy, waiting for players to come up with roles"), and **duplicate role claims to reject BOTH players and ban that role for the round**. Implementation: `SpyfallRound.timerEndsAt` became `number | null` — non-null immediately for preset locations (nothing to wait on), but `null` for a custom location until every non-Spy has a role, computed via `timerEndsAtIfReady()` (checked both at round start and inside `setSpyfallRole` after every submission). `SpyfallRound` also gained `bannedRoles: string[]` (lowercased). `setSpyfallRole()` now searches `roleAssignments` for another non-Spy already holding the same (case-insensitive) text; if found, it deletes BOTH that holder's and the new submitter's assignments and pushes the text onto `bannedRoles` — a subsequent attempt to submit an already-banned role is a flat no-op. `SpyfallPlayScreen.tsx` gained a new `RoleSetupScreen` component, rendered instead of the normal discussion screen whenever `currentRound.timerEndsAt === null`: the Spy sees a pure wait state, a non-Spy without a role yet sees the location + input + the live `bannedRoles` list + an "N/M ready" counter, and a non-Spy who already submitted sees their locked role plus the same counter — all with zero vote/timer/guess UI, since none of that is meaningful before real discussion (which can't meaningfully start until everyone knows what character they're playing) has begun. The moment the last valid, non-duplicate role comes in, `timerEndsAt` flips non-null and every client's next render falls straight through to the pre-existing discussion screen — no separate phase-advance action needed. Verified with an 18-assertion Node.js script (preset timer starts immediately; custom timer stays null through partial submissions; a same-text conflict clears both sides' assignments, bans the text, and correctly leaves the timer null since effectively 0/3 roles are actually set after the conflict; the banned text is rejected outright from a third player; all three non-Spies successfully re-picking distinct roles flips the timer on the very submission that completes the set; the Spy can never call `setSpyfallRole` successfully) plus all three prior Spyfall test suites re-run clean against the updated API. `tsc --noEmit` and `npm run build` both clean.

51. **Fixed a Solo Test Mode bug, added Spyfall scoring end-to-end, and overhauled the vote mechanic to require unanimity.** Three requests in one pass: (a) **Bug found & fixed**: typing a draft role/location into `RoleSetupScreen`/`SpyfallLocationsScreen` and then switching the active POV via Solo Test Mode's switcher left the un-submitted text visible to the *next* fake player too — because neither screen ever unmounted on a solo POV switch (same component instance, only the underlying `myPlayerId` changed), their local `useState` draft text just carried over. Fixed by giving both `<SpyfallPlayScreen key={game.myPlayerId}>` and `<SpyfallLocationsScreen key={game.myPlayerId}>` (in `App.tsx`) an explicit React `key` — forces a full remount (and therefore fresh local state) every time the active solo player changes. This is a no-op in real multiplayer play, since a real device's `myPlayerId` never changes after joining. (b) **Scoring**: `SpyfallPlayer` gained a `score: number` field. Every round-ending resolution now awards points via two small helpers in `spyfallLogic.ts` — `awardNonSpyWin()` (every non-Spy gets `SCORE_NON_SPY_WIN`=1, plus `SCORE_CORRECT_VOTER_BONUS`=1 for whoever specifically voted for the real Spy in a `spyCaught` resolution) and `awardSpyWin()` (`SCORE_SPY_GUESS_RIGHT`=4 for a correct guess, `SCORE_SPY_ESCAPES`=2 for surviving the timer or winning via a wrong unanimous vote) — values loosely modeled on the official game's scoring spirit (a Spy who actively out-deduces the group is worth more than one who merely survives) rather than transcribed verbatim, since this app's simplified round structure (no penalty for a *non-unanimous* wrong guess, see (c)) doesn't map onto the physical rulebook 1:1 anyway. *(This entry originally also had `beginSpyfallSetup()` reset scores to 0 on every Start Game — that was wrong and got corrected the same day; see decision #52.)* Displayed on `RoundResultScreen` (full sorted scoreboard, every round) and in `SpyfallLobbyScreen`'s player list (a small number next to each name, shown only once `ordered.some(id => players[id].score > 0)` so a brand-new game's all-zero lobby stays uncluttered). (c) **Unanimous voting**: replaced the majority-based `tallyMajority()`/`requiredMajority()` with `tallyUnanimous()`, which only returns a suspect once `Object.keys(votes).length >= gs.seatOrder.length` (literally everyone) AND `new Set(Object.values(votes)).size === 1` (all of them agree). This changes the win condition itself, not just the threshold: previously a non-majority or wrong-majority vote had zero consequence and never ended the round; now ANY unanimous vote ends the round one way or the other — correctly naming the Spy still wins it for the non-Spies, but a unanimous WRONG accusation now hands the Spy the win too (`spyEscapedVote`, a new `SpyfallRoundResult` kind carrying `accusedId`) — matching the user's literal spec ("if there is ever a unanimous vote on a player then the game ends, if not we go back to normal playing") and giving a failed accusation real teeth again. `VOTE_WINDOW_MS` raised from 20s to 30s. The vote UI itself (`VoteSheet` → renamed `VotePage`) changed from a dismissible bottom-sheet overlay (`showVote` state + `onClose`) to a mandatory full-screen page rendered as its own top-level branch in `SpyfallPlayScreen` whenever `gs.activeVote` is truthy — "pull all players into a voting page," per the request, with no way to back out except waiting out the clock. Verified with two Node.js scripts: a 30-assertion scoring suite (delta-based, since scores accumulate across rounds — an earlier draft of this test wrongly asserted absolute values and had to be rewritten) covering every payout path plus the reset-on-Start-Game behavior, and the pre-existing `verifySpyfall.cjs` round-lifecycle suite updated in place to exercise unanimous (not majority) resolution in both directions. All 113 assertions across the 5 Spyfall test scripts pass; `tsc --noEmit` and `npm run build` both clean.

52. **Corrected #51's score-reset rule, and made votes LOCK once everyone has voted.** (a) The user clarified that scores should NOT reset when Start Game is pressed — they specifically wanted "Play Again" from the win screen (`returnToSpyfallLobby` → `beginSpyfallSetup` again) to keep the same players' running scores intact, and only reset "when the room is closed." Since `closeRoom()` (`useGame.ts`) already `remove()`s the entire Firebase room outright, there's nothing to explicitly reset there — a brand-new room's players are simply built fresh at `score: 0` (`buildSpyfallPlayer`/`buildInitialSpyfallState`) by construction, so the fix was just to delete the score-zeroing loop that `beginSpyfallSetup()` had grown in #51. Scores now persist for the entire lifetime of a room, across as many "Back to Lobby → Start Game" cycles as the group wants. (b) **Votes now LOCK the instant every seated player has cast one**, regardless of whether that final tally happens to be unanimous — a stricter rule than #51's "resolves the instant unanimity forms, otherwise keeps collecting votes indefinitely until the 30s timeout." `castSpyfallVote()` gained a guard at the very top: `if (Object.keys(gs.activeVote.votes).length >= gs.seatOrder.length) return {}` — checked against the vote count *before* this call's own vote is added, so the call that completes the full set is still allowed to register and be checked for unanimity (ending the round immediately if so), but any subsequent call — including an already-voted player trying to switch their pick — is flatly rejected once the set is complete. If that completed set wasn't unanimous, the vote simply sits locked (still `gs.activeVote !== null`, so VotePage stays up) until `resolveSpyfallVoteTimeout()` clears it at the 30s mark; there is no way to negotiate further once everyone's committed. `VotePage` reflects this visually — once `votedCount >= seatOrder.length`, a "🔒 votes locked, not unanimous" message appears and every vote button becomes disabled/dimmed. Verified with 3 new/rewritten Node.js assertions covering: scores surviving a `beginSpyfallSetup()` call unchanged; a full non-unanimous house staying open-but-locked (a subsequent vote-change attempt is a no-op, and only `resolveSpyfallVoteTimeout` — not a vote — clears it); and the resolving call itself correctly still winning when the final vote happens to complete a unanimous set. `tsc --noEmit` and `npm run build` both clean.

53. **Shortened the locked-but-not-unanimous vote wait from "whatever's left of 30s" to a fixed 5-second reveal beat.** Immediate follow-up to #52(b): once #52 made a full non-unanimous house lock and just sit there, the user pointed out the group could otherwise be stuck staring at a dead vote for up to ~25 more seconds if everyone voted quickly. New constant `LOCKED_VOTE_REVEAL_MS = 5_000`; the exact `castSpyfallVote()` call that completes a non-unanimous full house now also overwrites `activeVote.deadline` to `Date.now() + LOCKED_VOTE_REVEAL_MS`, shortening whatever remained of the original `VOTE_WINDOW_MS` (30s) window. No other mechanism needed touching — `resolveSpyfallVoteTimeout()` and the play screen's existing deadline-watching timer effect both already just react to whatever `activeVote.deadline` currently holds, so overwriting that one field is sufficient to make the reveal-then-bounce-back happen automatically; `VotePage`'s own countdown (already driven by `vote.deadline` via a `useEffect` dependency) correctly starts counting down from 5 the instant the deadline is shortened, with no separate UI wiring required. The "votes locked" message text was also tightened ("returning to discussion shortly…") since the wait is now reliably brief. Verified by asserting, at the exact submission that completes a non-unanimous full house, that the new deadline is both earlier than the original 30s one AND within 50ms of `now + LOCKED_VOTE_REVEAL_MS`. All 5 Spyfall Node.js test scripts (119 assertions total) still pass; `tsc --noEmit` and `npm run build` both clean.

54. **Spyfall got its own noir case-file visual sub-brand, replacing the plain gold/Cinzel look it launched with (#46).** Driven by a design handoff the user produced externally (`design_handoff_party_games/HANDOFF_spyfall.md` + an 8-frame mockup canvas, `Spyfall Design.dc.html`), same workflow already used for What On Earth (#40). Direction: a desk-lamp-lit interrogation room — manila paper/index-card surfaces instead of translucent glass panels, rubber-stamp ink verdicts, typewriter type, and redacted black bars standing in for hidden information (thematically apt, since the whole game is about who knows what). Implementation:
    - **Fonts**: Special Elite (stamps, headlines, badges, buttons) + Courier Prime (body copy, data, room code, timers) — added to the existing combined Google Fonts `<link>` in `index.html`.
    - **New shared CSS classes** in `index.css`, prefixed `spyfall-` (own visual language, not general design-system utilities): `.spyfall-torn-top` (jagged clip-path for hero paper cards), `.spyfall-paper-grain` (tiny repeating radial-dot texture under paper card content), `.spyfall-redact` (black repeating-gradient bar), `.spyfall-dossier-shadow`, plus `.spyfall-dust`/`.spyfall-swing` animation classes (`@keyframes spyfall-dust`, `@keyframes spyfall-swing`).
    - **New `src/components/spyfallShared.tsx`**: `SPYFALL` color tokens (paper `#e6dcc0`, ink `#241f16`, stamp red `#9c2b2e`, ink blue `#33506b`, brass `#9c8558`, cream `#e8d9b0`), `BG_SPYFALL` (warm desk-lamp gradient fading to near-black, replacing the old teal one), `DeskLampGlow` (soft radial glow from the top of the screen — red-tinted for Mole/danger views, untinted/blue-tinted for witness views, with an optional `swing` prop used only on the vote screen), `DustMotes`, `PaperCard` (manila surface, optional torn-top edge), `InkStamp` (rotated `border: 4px double` verdict/classification badge), `RedactBar`, `FolderTab` (darker-manila tab above the room code), `SpyfallCTA` (rubber-stamp primary button). The old `BG_SPYFALL`/`SPYFALL_GOLD` exports that used to live in `SpyfallLobbyScreen.tsx` (and were imported from there by the other two Spyfall screens) were removed — all three screen files now import design tokens from `spyfallShared.tsx` instead.
    - **Copy changes** (per the handoff's screen-by-screen table): "Start Game" → "OPEN THE CASE", "Next →" → "SEAL THE FILE →", "YOU'RE THE SPY" → "YOU ARE THE MOLE", "Call For a Vote" → "CALL AN INTERROGATION", "Next Round" → "REOPEN THE CASE" — plus general Spy/Mole and vote/interrogation terminology swapped throughout visible copy (variable/function names like `isSpy`/`castSpyfallVote` were left alone; this was copy-only).
    - **Redacted bars used only where the game actually hides information**: the Mole's blank location-briefing card (`RoleSetupScreen`'s `isSpy` branch, two stacked bars under a rotated "CLASSIFIED" ink stamp) and small "mugshot" placeholder boxes next to each suspect's name on the interrogation/vote screen (`VotePage`) — not used decoratively elsewhere, except for one specific case carried over faithfully from the mockup itself: the word "faking it" inside the Lobby's "CASE BRIEFING" paper card is redacted as a stylistic wink, since that exact usage is already present in the reference mockup's own briefing copy.
    - **Round-result screen** (`RoundResultScreen`) now gives all 5 `roundResult.kind` variants their own rotated ink-stamp verdict text (not just the one example the mockup showed): `spyCaught` → "MOLE CAUGHT" (ink blue, witnesses win), `spyEscapedVote` → "WRONG SUSPECT" (stamp red, Mole wins), `spyGuessedRight` → "CASE CRACKED" (stamp red, Mole wins), `spyGuessedWrong` → "MOLE EXPOSED" (ink blue, witnesses win), `timeExpired` → "CASE COLD" (stamp red, Mole wins).
    - **Scope discipline**: pure visual/copy restyle — no changes to phases, scoring, timers, or vote/guess resolution logic in `spyfallLogic.ts`. Verified with `tsc --noEmit` and `npm run build` only (no new logic to Node-script-verify, no browser QA per standing project convention).

55. **Translator Card letters reweighted from overall English letter frequency to word-initial letter frequency, plus new anti-clump generation guardrails**, after the user reported that players trying to speak real sentences kept getting runs of the same common letter (multiple E's/O's clumped together), which doesn't read like natural sentence starters. Two contributing causes, both fixed in `WhatOnEarthPlayScreen.tsx`: (a) `WEIGHTED_LETTERS` (added in #45) was weighted by how often each letter appears *anywhere* in English prose — dominated by E, which is common inside/at the end of words ("the," "be") but a mediocre word-*starter*. Replaced with a table weighted by word-initial letter frequency instead (T/A/S/O/W/C/H/B are the real heavy hitters; E dropped from the most common draw to one of the least, behind R/Y/U). Q/X/Z are still excluded entirely, unchanged from #45. (b) Even with a better table, independent per-slot draws could still land the same letter 3+ times or twice in a row on one card. `randomTranslatorSequence()` now tracks a running per-letter count and the previous tile as it fills each non-wildcard slot, retrying the weighted draw (capped at `MAX_DRAW_ATTEMPTS = 40` as a safety valve, never actually needed given 23 candidate letters and a cap of 2) until it finds a letter that both stays under `MAX_LETTER_REPEATS = 2` for the whole card and doesn't match the immediately preceding tile. Verified with a 50,000-sample Node.js script: Q/X/Z never appear, no letter ever exceeds 2 occurrences on a single card, no two adjacent tiles share a letter, both 2- and 3-wildcard cards still occur, and T/A are now drawn several times more often than E (confirming the reweight took effect, versus E previously topping the tally). `tsc --noEmit` and `npm run build` both clean.

56. **Removed the "CASE BRIEFING" rules card from the Spyfall lobby screen** (`SpyfallLobbyScreen.tsx`), per direct user request — same declutter as What On Earth's lobby rules-card removal (#41(d)); the rules aren't explained anywhere else in Spyfall (unlike WOE's in-game `❓` Rules sheet), so this is a pure trim, not a "moved elsewhere."

57. **Bug found & fixed: Spyfall's "unanimous" vote could never actually resolve when the whole group correctly ganged up on one suspect, because a player can never vote for themselves.** The user's exact repro: 6 players, 5 of them (everyone except Alice) vote for Alice — this should end the round, but `tallyUnanimous()` required `Object.keys(votes).length >= gs.seatOrder.length` (literally all 6 votes in) before checking agreement. Since Alice can't vote for herself (the candidate list in `VotePage` already excludes self), the only way to reach "all 6 voted" is for Alice to vote for someone else — which then breaks the single-suspect unanimity check, so the vote could *never* resolve in favor of accusing any specific player; it would always fall through to the non-unanimous "locked" path once the last (necessarily off-target) vote came in. **Fixed the actual definition of "unanimous" to exclude the accused**: `tallyUnanimous(gs, votes)` now checks, for each seated player as a candidate suspect, whether every *other* seated player has voted for them — the candidate's own vote (whatever it is, or if they haven't voted at all) is irrelevant to their own accusation. This means a round can now resolve before every single player has voted (the accused is never required to vote), which is exactly the behavior the user wanted. The existing "locked once everyone's voted without reaching unanimity" fallback (`justLocked` in `castSpyfallVote`, and the reject-guard for a full house) needed no changes — it's still a fine backstop for a genuinely split vote where no candidate ever reaches full non-self agreement. Verified with a 17-assertion Node.js script (bundled via esbuild): the exact reported scenario resolves on the vote that completes it, without the accused ever voting, for both an innocent accusation (`spyEscapedVote`) and correctly catching the real Spy (`spyCaught`); the accused casting their own vote for someone else doesn't block or change their own resolution; a genuinely split full-house vote still locks without resolving and rejects further vote changes; the timeout path is unaffected. `tsc --noEmit` and `npm run build` both clean.

58. **The BotC post-game screen now surfaces two facts the game assigns automatically at start and never shows anyone during play.** The Fortune Teller's red herring (`gameState.fortuneTellerRedHerringId`) and the Prey Cryptographer's secret mark (`gameState.cryptographerMarkedId`) both drive real mechanics all game long but, by design, are never displayed on any screen while the game is running — `WinScreen.tsx` is the only place either could ever be revealed, so it now adds a small italic trivia line ("🔮 Showed as the Demon to the Fortune Teller all game" / "🔒 Secretly marked for the Cryptographer's guess") under that player's name in the full role-reveal list. Purely additive/cosmetic — no gameplay logic changed, `WinScreen.tsx` only.

59. **Two Rooms and a Boom's end screen gained a host-only "✕ Close Room" button, matching every other game's end screen.** Previously `phase: 'ended'` only offered "Play Again" (`returnToTRBLobby`, which resets state via `update()` — the room stays alive in Firebase), so TRB was the one game with no way to actually delete its room once a session finished. `TwoRoomsPlayScreen.tsx` now also destructures `closeRoom` from the `game` hook (already existed as a generic action — every other game's end screen already called it, TRB's own end-screen branch just hadn't wired it up yet) and renders it as a small dim text button beneath the primary "Play Again" CTA.

60. **Added real Firebase Realtime Database security rules (`database.rules.json`), and fixed a room-code collision risk that predated them.** Two related fixes landed together:
    - **Security rules**: the project had been running on Firebase's "Test Mode" rules (`.read`/`.write: true` for everything, no auth, no shape checks) since it was first stood up — these expire 30 days after project creation and revert to fully locked-down, which would have taken the live app down with no warning. `database.rules.json` replaces them with a scoped policy: deny by default at the root; under `games/$roomCode`, allow read/write only when `$roomCode` matches the app's actual 6-character room-code alphabet (`/^[A-HJ-NP-Z2-9]{6}$/` — excludes visually-ambiguous `I`/`O`/`0`/`1`, matching `roomCode.ts`'s existing generation alphabet) and the written data at least `hasChildren(['roomCode', 'phase'])` (rejects writes that aren't shaped like a real game document); `createdAt` is indexed to keep the existing stale-room cleanup query (`cleanupStaleRooms()`, deletes rooms >24h old, fire-and-forget on every room creation) efficient. No app auth exists, so this is a shape/scope gate, not a per-user permission system — anyone can still read/write a room they know the code for, which matches how every other game in this app already works (the room code *is* the access control, same as a physical party game). Deploy with `firebase deploy --only database` (not part of the Vercel build — this has to be pushed to Firebase directly and separately whenever the rules file changes).
    - **Room-code collision fix**: `generateRoomCode()` (still the raw random-code generator) had no check that the code it returned wasn't already in use — with 33^6 ≈ 1.3 billion possible codes a collision was rare but real, and the naive path was a plain `set()` on whatever code came back, which would have silently overwritten someone else's live game data with no error. Added `generateUniqueRoomCode()` (`useGame.ts`) — calls `generateRoomCode()`, checks Firebase via `get()` for an existing room at that code, and retries (up to 10 attempts, throwing only if all 10 collide) until it finds a free one. **All 10 create-game call sites** (`createGame`, `createSoloGame`, `createFAGame`, `createSkullGame`, `createWOEGame`, `createWOESoloGame`, `createSpyfallGame`, `createSpyfallSoloGame`, `createTRBGame`, `createTRBSoloGame`) now `await generateUniqueRoomCode()` instead of calling the raw generator directly. **If a new game type's create-room path is added, it must use `generateUniqueRoomCode()`, not `generateRoomCode()`** — the raw generator should no longer be called directly from any room-creation call site.

61. **Prey is no longer switchable to/from inside the main BotC lobby's script selector — it's reachable only via its own Home → More Games → Prey card.** `LobbyScreen.tsx`'s script-selector button row previously offered three options (Trouble Brewing / Bad Moon Rising / Prey) and would let the host switch a normal BotC room into Prey, or a Prey room back into TB/BMR, via `setSelectedScript`. The Prey entry was dropped from that row entirely, and the whole selector is now hidden when `isPrey` is true (`{!isPrey && (...)}`) — a room created via the Prey home card (`initialScript: 'prey'`) still renders with full Prey styling (seeded from `gameState.script`, per decision under "Prey" above) but now has no script switcher at all, so there's no way in or out of Prey from this screen in either direction. A normal BotC room's lobby still lets the host toggle between TB and BMR as before.

62. **The BotC lobby's top-left back arrow now actually does something.** It was a plain `<span>←</span>` with no click handler — visually implying "go back," but tapping it was a no-op; the only working way to leave/close a room was the text link at the bottom of the screen (`Leave Game` for non-hosts, `Close Room for Everyone` for the host). Turned it into a real button that opens the same confirm modal already wired to those bottom links (`setConfirming(amHost ? 'close' : 'leave')`) — host gets the close-room confirmation, everyone else gets the leave-room confirmation, both dismissible via the existing Cancel button.

63. **Bug found & fixed: the issue tracker (Dev Tools → 🐛 Issues) silently stopped saving anything the moment the new Firebase security rules (#60) shipped.** `useIssues.ts` reads/writes a top-level `issues/` path — a completely different subtree from `games/$roomCode`, which is the only path decision #60's `database.rules.json` granted read/write access to. Once that ruleset replaced Test Mode's wide-open rules, every `push()`/`update()` call against `issues/...` started getting rejected by Firebase with a permission-denied error that nothing in `useIssues.ts` awaits or surfaces to the UI — so adding or resolving an issue just silently did nothing, while the panel itself kept rendering normally (it was still allowed to do nothing gracefully). Fixed by adding a sibling `"issues"` block to `database.rules.json`, alongside `"games"`, granting read/write and validating each `$issueId` child has the shape `useIssues.ts` actually writes (`text: string`, `resolved: boolean`, `createdAt: number`). **This rule change still needs to be deployed to Firebase separately** — pushing to `master`/`main` does not touch Realtime Database rules (see Critical Rules); either run `firebase deploy --only database` from a Firebase-CLI-linked checkout, or paste the updated `database.rules.json` contents into the Firebase console's Realtime Database → Rules tab. **Any future new top-level Firebase path (i.e. anything not nested under `games/$roomCode`) needs its own explicit block in `database.rules.json` — the root `.read`/`.write: false` denies everything not explicitly listed, so a new feature that writes to a new path will fail exactly this way until its path is added.**

64. **Added an end-to-end "issue → GitHub → Claude fix → PR" pipeline**, built for a professional presentation on 2026-09-07 — the app now demonstrates a live "self-healing" loop: a player reports a bug in the in-app Dev Tools issue tracker, it becomes a real GitHub Issue, a GitHub Action running Claude investigates and opens a fix PR, and the repo owner gets notified to review it. Three pieces:
    - **`api/create-github-issue.js`** (new Vercel serverless function, zero-config — any file under `/api` auto-deploys). `useIssues.ts`'s `addIssue()` now fire-and-forgets a POST here (wrapped in `.catch()` so a GitHub outage never blocks the existing Firebase-only UX) alongside its existing `push()` to Firebase. The function creates a real GitHub issue on `Ricky042/botc-controller` via a server-side-only `GITHUB_ISSUES_TOKEN` (a fine-grained PAT, never exposed to the client — the app has no other backend, so this is the one place a GitHub token can safely live), then best-effort PATCHes the resulting `githubIssueUrl`/`githubIssueNumber` back onto the Firebase issue record using the existing public-write `issues` rule from decision #63 (no Firebase Admin SDK/service account needed). Deliberately plain JavaScript, not TypeScript — `tsconfig.json`'s `include` is `["src"]` only, so keeping this file out of `src/` avoids entangling it with the app's strict `tsc` build step. `Issue` (`useIssues.ts`) gained optional `githubIssueUrl`/`githubIssueNumber` fields; `IssuesPanel.tsx` renders a small "View on GitHub ↗" link under any issue that has one.
    - **`.github/workflows/claude-fix-issue.yml`** (new) — triggers on every new GitHub issue (`issues: opened`, no label gate), runs `anthropics/claude-code-action@v1` authenticated via `secrets.CLAUDE_CODE_OAUTH_TOKEN_2` (generated from the repo owner's own Claude subscription via `claude setup-token`, **not** a separately-billed `ANTHROPIC_API_KEY` — draws from the same usage pool as their normal Claude Code use, so it just fails gracefully if that plan's limit is hit rather than incurring extra cost). The prompt instructs Claude to investigate the issue, make the smallest correct fix, verify with `npm run build`, commit **without** a Claude/Anthropic co-author line (per this repo's own `CLAUDE.md`, decision from earlier this session), push a `claude/issue-N` branch, open a PR via `gh pr create` referencing `Closes #N`, request the repo owner as reviewer, and comment back on the issue — or, if the report is too vague to act on, just comment explaining why and skip the PR. Tool access is scoped via `claude_args --allowedTools` to `Edit,MultiEdit,Write,Read,Glob,Grep,Bash(git:*),Bash(npm:*),Bash(gh:*)` only. **No auto-merge step exists anywhere in this workflow, by deliberate design** — this is a live app with real game rooms, so every fix lands as a PR for a human to review, never a direct push to `main`.
    - **Notification + preview reuse existing infrastructure, nothing new was built for them**: requesting the repo owner as a PR reviewer triggers GitHub's own default "review requested" email/mobile-push notification — that alone satisfies "get notified, then approve or reject," with zero extra services (a real SMS/Twilio integration was considered and explicitly deferred as too large a lift for the time available). Vercel already builds a live preview deployment for every PR on a connected repo by default, so the fix can be checked live before merging with no extra configuration.
    - **This pipeline is inert until three manual, credential-sensitive setup steps are completed** (none of these can be done by Claude — they require the repo owner's own GitHub/Vercel/Anthropic accounts): (1) create a fine-grained GitHub PAT scoped to just this repo's Issues (`Issues: Read and write`) and set it as the Vercel env var `GITHUB_ISSUES_TOKEN` (`vercel env add GITHUB_ISSUES_TOKEN production`); (2) run `claude setup-token` locally and `gh secret set CLAUDE_CODE_OAUTH_TOKEN_2 --repo Ricky042/botc-controller` with the result; (3) push to `main` once step 1's env var is set so the new `/api` route picks it up. Until all three are done, issues still save to Firebase as before, they just don't bridge to GitHub or get auto-fix attempts.
    - The exact `claude-code-action` syntax used here (inputs, `claude_args --allowedTools` shape, the `issues: opened` trigger, the checkout → git-identity → action step ordering) was pulled directly from the action's own live docs/example workflows via `gh api repos/anthropics/claude-code-action/contents/...` at the time this was built, not guessed — specifically mirroring its official `examples/ci-failure-auto-fix.yml` pattern for "Claude fixes something and opens a PR."

65. **Added a two-tap confirm before resolving/deleting an issue, and anti-spam guards on the issue → GitHub bridge**, after the pipeline (#64) went live and it became clear the tracker is reachable by anyone who knows the app's URL (there's no auth on any of this app's Firebase paths — the room code model is the only access control, see #60). Two independent changes:
    - **`IssuesPanel.tsx`**: the ✕ button no longer resolves immediately — the first tap arms it (button becomes a small red "Sure?" pill), a second tap within `CONFIRM_TIMEOUT_MS` (3s) actually calls `resolveIssue`, and it auto-disarms after the timeout or if a different issue's ✕ is tapped instead. Plain local component state (`confirmingId` + a `setTimeout` ref), nothing synced.
    - **`api/create-github-issue.js`**: this endpoint is the expensive part of the pipeline — every call that reaches GitHub costs a real API call *and* triggers a full Claude Code Action run against the repo owner's own subscription usage (#64), so it's guarded server-side regardless of who calls it (the app, a curl script, or a bot hitting the URL directly):
      - **`MIN_TEXT_LENGTH = 8`** — anything shorter (e.g. "zzzz") is still saved to Firebase by the caller as before, just skipped for the GitHub bridge (`{ skipped: true }`, HTTP 200).
      - **Per-IP limit**: `PER_IP_LIMIT = 5` GitHub issues per hour per IP (`req.headers['x-forwarded-for']`), tracked as a fixed-window counter at `rateLimits/byIp/{sanitized-ip}` in Firebase.
      - **Global daily cap**: `GLOBAL_DAILY_LIMIT = 30` GitHub issues per day across every caller, tracked at `rateLimits/daily/{YYYY-MM-DD}` — the backstop against many different IPs spamming at once.
      - Both counters are plain Firebase REST GET-then-PUT, **not atomic** — acceptable for deterring casual/scripted spam, not hardened against a coordinated distributed attack. If that ever becomes a real threat model, this needs a proper atomic counter (Firebase transactions aren't available over plain REST the way they are in the client SDK) or a dedicated rate-limiting service.
      - A caller that trips either limit gets HTTP 429; the Firebase-side issue record is unaffected either way (it's written by the client before this endpoint is ever called) — rate-limiting only ever blocks the *GitHub* side of a report, never the in-app tracker itself.
    - **`database.rules.json`**: added a `rateLimits` block (public read/write, no shape validation — pure counters, not user content) alongside `games`/`issues`. Also tightened the `issues` validate rule to bound `text` length (`1`–`1000` chars, matching the client's `maxLength`) — the rate limiting above only protects requests that go through `api/create-github-issue.js`; a raw Firebase REST write straight to `/issues` (bypassing the app and the Vercel function entirely, the same way this session tested/cleared the list via `firebase database:*`) was already possible before this change and still is, since the room-code-style "no auth" model is unchanged — this just stops that path from writing obviously-malformed data, it doesn't add real authentication.

66. **A batch of 4 requests re-surfaced from the (now-cleared) old issue tracker data — checked each against the actual current code before touching anything, since 2 of the 4 turned out already built:**
    - **Fake Artist's voting was already exactly what was asked** (full 30s always, freely changeable votes, host-only early-lock override) — verified by reading `faGameLogic.ts`/`FakeArtistRevealScreen.tsx` directly rather than trusting the old HANDOFF text describing an auto-lock-on-all-voted behavior that no longer exists in the current code (a good example of why memory/docs need verifying against current code, not assumed current).
    - **Fake Artist's turn reminder was already built** (`FakeArtistDrawScreen.tsx`'s `showTurnAlert` — a full-screen "Your Turn!" overlay + phone vibration the instant drawing starts) — no change needed.
    - **Spyfall's voting was changed to match Fake Artist's model, superseding decisions #51–53/#57's "resolve the instant unanimity is reached" behavior.** Previously a vote could end well before the 30s window if the group reached unanimity early, and once everyone had voted without unanimity it locked (`LOCKED_VOTE_REVEAL_MS`, a 5s reveal beat) — the user explicitly asked for it to always run the full 30 seconds with votes changeable throughout instead. `castSpyfallVote` (`spyfallLogic.ts`) now just writes the vote with no resolution check or lock at all; `resolveSpyfallVoteTimeout` — previously only the "nothing happened" fallback — now does the one-time `tallyUnanimous` check that used to run on every single vote, moved to fire once at the deadline. `LOCKED_VOTE_REVEAL_MS` and the `locked` UI state (disabled buttons, "🔒 not unanimous" message) were removed from `VotePage` (`SpyfallPlayScreen.tsx`) entirely — every vote button stays tappable for the whole window now. `tallyUnanimous`'s accused-excluded logic (#57) is unchanged, just relocated.
    - **What On Earth's concept pool got ~65 new, deliberately simple/concrete entries** (`data/whatOnEarthWords.ts`) — e.g. "Riding A Rollercoaster," "Popping Bubble Wrap," "Cracking An Egg" — alongside the existing, more abstract/idiom-heavy pool (e.g. "Imposter Syndrome," "Mercury In Retrograde"), addressing "more words, easier words." Verified no duplicates against the existing 190-entry pool with a one-off Node script (393 unique strings total, 0 collisions — the count includes the array's existing apostrophe-containing entries, matched via a small regex, not a meaningful number on its own).
    - **Fake Artist got a genuine "fake typing" mechanic — it wasn't actually implemented before**, despite having been marked resolved in old tracker data at some point (a reminder that a "resolved" flag on an old issue isn't proof something was actually built — verify against code, same lesson as the voting bullet above). **The key insight, after an initial wrong guess at the requirement**: this game is played in person, so the tell isn't just an in-app signal — it's that people can physically see who's actually got their thumbs moving on their phone. A shared "is typing…" indicator (the first attempt) only hides *which app screen* looks different; it does nothing if only the real Fake Artist is bothering to type at all, since everyone else's decoy guess was previously 100% optional and never synced anywhere.
      - **Typing is now mandatory for every seated player**, not just available. `FAGameState` gained `guessSubmitted?: Record<playerId, boolean>` — the real Fake Artist's `submitFAGuess(playerId, guess)` and everyone else's new `submitFADecoy(playerId)` (`faGameLogic.ts`) both just record "this player is done" (the decoy's actual text is never synced — it's meaningless to the game, only that they typed *something*), and **critically, neither one advances the phase by itself anymore**. A new `resolveFAGuessPhase(gs)` — evaluating whatever `fakeArtistGuess` currently holds (correct/wrong/never-submitted, the last treated as wrong) — only fires once every player in `seatOrder` has a `guessSubmitted` entry, or the 30s `guessTimerEndsAt` runs out, whichever comes first (`FakeArtistRevealScreen.tsx`'s reveal-phase effect, replacing the old immediate-transition-on-guess behavior). This means the real guess's correctness is never revealed the instant it's typed — the whole group's screens change together, at the same moment, every time, so there's no timing tell either.
      - **The real Fake Artist's guess box lost its distinct red/urgent styling** ("You are the Fake Artist — guess the word to win!" in red) — both branches now render identical box/button styling and near-identical prompt copy, so a glance at a screen doesn't give it away by color either. The real Fake Artist doesn't need to be re-told their identity here — they already learned it at word-reveal, several screens earlier.
      - A live "N / M typed" counter (`SignalTopBar`'s `right` prop, mirroring Spyfall's "N/M testified" pattern) gives the group visible pressure/awareness that everyone genuinely needs to participate, not just the real guesser.

67. **Added a real CI check** (`.github/workflows/ci.yml`) — `npm ci && npm run build` (type-check + build) on every `pull_request` and every push to `main`, giving a pass/fail status directly on PRs (including the ones decision #64's pipeline opens). Before this, nothing actually verified a PR built cleanly before it could be merged — Vercel deploys `main` regardless of whether the code compiles, so the only real gate was remembering to run `npm run build` locally.
    - **Deliberately did NOT enable branch protection requiring this check before merge.** GitHub's "require a pull request before merging" branch protection rule blocks *direct pushes* to the branch, not just PR merges — and this project's normal deploy flow is `git push origin master:main` directly, with no PR involved at all for the app owner's own commits (only Claude's auto-fix PRs go through a PR). Turning that on would have silently broken the existing `git push origin master:main` workflow used throughout this whole session. If real merge-gating is wanted later, it needs a deliberate decision to switch the normal deploy flow to PR-based merges first — not something to flip on as a side effect of adding CI.

68. **Added a public-facing `README.md`** (there wasn't one before — `HANDOFF.md` is the working technical log, but nothing gave a newcomer or a non-technical reader a one-screen summary) — project description, the game list, tech stack, the live URL, a short CI/CD section explaining both the `ci.yml` check and the issue-fix pipeline, local dev setup, and a pointer to `HANDOFF.md` for anything deeper. Carries a live CI status badge (`![CI](.../ci.yml/badge.svg)`) linked to the Actions tab.
    - **Enabled Dependabot**, both the config and the repo-level settings that actually make it do anything:
      - `.github/dependabot.yml` — weekly version-update PRs for both the `npm` ecosystem (`package.json`) and `github-actions` (the pinned action versions inside the workflow files themselves — `actions/checkout@v6`, `anthropics/claude-code-action@v1`, etc. are just as much a dependency as anything in `package.json`, and just as capable of going stale).
      - **The config file alone does nothing without two separate repo-level toggles**, which aren't stored in a committed file — `vulnerability-alerts` and `automated-security-fixes` were both off by default and were enabled via `gh api -X PUT repos/Ricky042/botc-controller/vulnerability-alerts` / `.../automated-security-fixes`. The first is what actually scans dependencies against known CVEs and raises alerts; the second is what turns a detected vulnerability into an automatic fix PR. `dependabot.yml`'s scheduled *version* updates run regardless of these toggles, but the *security*-driven updates specifically depend on them.
      - `npm install` reported 20 existing vulnerabilities in current dependencies at the time this was set up — none were fixed as part of this change (out of scope, and `npm audit fix --force` risks breaking changes right before a deadline), but Dependabot will now start surfacing and PR'ing them going forward.

69. **Merged 3 of the 4 Dependabot security PRs from decision #68, held one back, and enabled branch protection on `main` — carefully, to avoid repeating #67's mistake in the opposite direction.** `fast-uri` (host-confusion/SSRF, high), `postcss` (path traversal in sourceMappingURL, high — a build-time-only dependency, never shipped to users), and `brace-expansion` (ReDoS, high) were all same-major-version patch bumps with passing CI, low-risk, merged directly. `react-router`/`react-router-dom` (6.24.0 → 7.18.3) was deliberately left open — it's a major version bump, not a patch, and the two advisories it fixes (an open-redirect in `<Link>`/`useNavigate`, and an SSR-hydration issue) barely apply here: this app has no SSR and only uses `react-router-dom` to wrap `<HashRouter>` in `main.tsx`, with no dynamic redirect/navigate logic — CI passing only proves it type-checks and builds, not that routing still works at runtime. Left a comment on the PR explaining the hold rather than merging blind or silently ignoring it.
    - **Branch protection on `main` now requires the `build` check (from `ci.yml`) to pass before a PR can be merged** — but deliberately does **not** enable "require a pull request before merging," which is the specific setting that blocks direct pushes. Confirmed via GitHub's own docs before touching anything: "require status checks" and "require a pull request" are independent settings — the former only gates the PR merge button, the latter is what actually blocks `git push`. Verified live by using this very HANDOFF edit as the test push. `enforce_admins: false`, so the repo owner can still override in a genuine emergency. This was worth being careful about specifically because decision #67 already flagged that this project's whole deploy flow is `git push origin master:main` directly, with no PR involved for the owner's own commits — getting this wrong would have locked out deployment right before a deadline.

70. **Added a real test suite (Vitest) and linting (ESLint), turning `ci.yml` into an actual `lint → test → build` pipeline** — before this, the project had zero committed tests and zero linting; every prior verification claim in this document ("verified with a Node.js repro script") describes a one-off script that was run once and thrown away, never kept or re-run automatically.
    - **`vitest.config.ts`** — deliberately its own minimal config (`environment: 'node'`), not merged into `vite.config.ts`, since the tests exercise pure game-logic functions with no DOM/React/PWA-plugin involvement.
    - **19 tests across 3 files** (`src/utils/roomCode.test.ts`, `spyfallLogic.test.ts`, `faGameLogic.test.ts`), chosen for being genuinely useful rather than padding a number: `validateName`/`generateRoomCode`, Spyfall's location dedupe/cap and its full vote-resolution matrix (unanimous-correct, unanimous-wrong, split), and Fake Artist's guess/vote resolution. One test is a deliberate **regression test for the real bug fixed in decision #57** (a unanimous vote could never resolve because the accused can't vote for themselves) — it explicitly asserts the accused never casts a vote at all and the round still resolves correctly.
    - **`eslint.config.js`** (flat config, ESLint 10) — `@eslint/js` + `typescript-eslint` recommended, plus `eslint-plugin-react-hooks` **deliberately pinned to `5.2.0`, not the latest major**: `eslint-plugin-react-hooks@7.x`'s "recommended" preset ships new React-Compiler-oriented purity rules (`set-state-in-effect`, `purity`, etc.) that flagged over 100 errors on totally ordinary, deliberate patterns already used throughout this codebase (a timer effect calling `setState` — the exact pattern `resolveSpyfallVoteTimeout`'s own UI timer and a dozen others use). This app targets React 18, not the compiler, so those rules are actively wrong here, not just strict — v5.2.0 only carries the two classic, genuinely bug-catching rules (`rules-of-hooks`, `exhaustive-deps`). Installed with `--legacy-peer-deps` since v5.2.0's peer range hasn't caught up to ESLint 10 yet (functionally fine — the rules themselves don't depend on anything from ESLint 9→10).
      - `design_handoff_party_games/` (gitignored local design assets) and a stray `.claude/worktrees/...` directory (also gitignored, leftover from an earlier isolated-worktree agent run) both had to be explicitly added to `eslint.config.js`'s `ignores` — neither is real app code, but ESLint doesn't automatically respect `.gitignore`.
      - `no-empty` is configured with `allowEmptyCatch: true` — `.catch(() => {})` is a deliberate, pervasive pattern in this codebase for fire-and-forget Firebase writes, not a bug.
      - Fixed the small number of genuine issues it found: two `let`s that were never reassigned (should've been `const`), two truly dead assignments to `newZombuulFakeDead` in `gameLogic.ts` (the returned value came from a hardcoded literal a few lines later, not the variable — harmless since the literal already had the correct value, but real dead code), an unnecessary regex escape in `roomCode.ts`, and two stale `eslint-disable` comments left over from some earlier, uncommitted editor config. **Left one real warning un-fixed on purpose**: `DayScreen.tsx` has a `useEffect` with a knowingly-incomplete dependency array (`activeNomination`) — given this codebase's established "read latest state via a ref inside timer callbacks, not through the closure" pattern (see the BotC stale-closure-prevention pattern earlier in this doc), blindly adding the dependency risked changing real timing behavior right before a deadline without understanding the original intent first. It surfaces as a warning, not a CI-failing error.
    - `README.md`'s CI/CD section updated to describe the actual `lint → test → build` sequence.

71. **Decision #70 took 4 pushes to actually go green, and the real bug was three layers deeper than any of the first three fixes addressed — worth recording precisely, since "it built locally" turned out to not mean much here.**
    - **Attempt 1**: `npm ci` failed in CI with `ERESOLVE` — `eslint-plugin-react-hooks@5.2.0`'s peer range didn't include `eslint@10`. Locally this had been "fixed" with `npm install --legacy-peer-deps`, which suppresses the peer conflict *at install time* but doesn't get recorded as a resolution `npm ci` will honor — `--legacy-peer-deps` only affects how `npm install` picks versions, not `npm ci`'s stricter re-validation. **Lesson**: `npm install --legacy-peer-deps` succeeding locally is not proof `npm ci` will succeed anywhere, let alone in CI.
    - **Attempt 2**: Pinned `eslint` itself down to `9.x` (genuinely within `eslint-plugin-react-hooks`'s and `typescript-eslint`'s peer ranges — no flags needed, a real fix). Verified with `npm run lint`/`test`/`build` locally — but **not** with a fresh `rm -rf node_modules && npm ci`, which was exactly the missing step. CI still failed, this time on a *different* error: `npm ci` reported `package.json`/`package-lock.json` out of sync, missing `esbuild@0.28.2`'s platform-specific optional packages.
    - **Attempt 3**: Deleted both `node_modules` **and** `package-lock.json` and ran one full `npm install` to force a completely fresh resolution (the same fix pattern as the very first lockfile incident, decision #63's cousin). This looked complete locally (`npm ci` passed, lockfile had all the expected `@esbuild/*` platform entries) — but CI failed again with yet another error: `EBADPLATFORM` on `@esbuild/netbsd-arm64`, a platform mismatch that `npm ci` should silently skip for an *optional* dependency, but wasn't.
    - **The actual root cause**, found only by writing a script to scan the *entire* lockfile for the literal string `"extraneous": true` instead of reacting to whatever specific package the next CI failure happened to name: this local npm client (`11.12.1`, Windows) had mis-written `extraneous: true` — meaning "orphaned, not really part of the tree" — onto **an entire nested dependency subtree**: `vitest` bundles its own private copy of `esbuild` (separate from the top-level one `vite` uses), and every one of that nested copy's 23 platform packages, plus the base `esbuild` package itself, got the wrong flag. Critically this included `linux-x64` — the exact platform CI runs on — which is why each of the first three fixes appeared to work and then failed on a *different* symptom: I was patching (or accidentally fixing as a side effect of a full reinstall) one or two of the ~24 broken entries at a time without knowing the whole subtree was affected, so CI kept surfacing whichever broken entry it happened to hit next in resolution order.
    - **The real fix**: a script that scanned every package in the lockfile, and for each one flagged `extraneous`, removed that flag and — only for the actual `@esbuild/<platform>` packages, not the base `esbuild` package itself, which is a real required dependency, not an optional one — added `optional: true` to match what `esbuild`'s own `optionalDependencies` declares. Verified three ways before pushing again: a script confirming zero remaining `extraneous: true` entries anywhere in the file, a genuinely clean `rm -rf node_modules && npm ci`, and — this time — actually waiting for the GitHub Actions run on that exact commit to report `success` before saying anything was fixed.
    - **The general lesson, not just about this bug**: when a fix doesn't hold and the *next* failure looks unrelated to the last one, don't just chase the new symptom — that pattern (three different-looking failures in a row) was itself the signal that something systemic was wrong, not three unrelated bugs. Scanning for the *class* of problem (every `extraneous: true` entry) instead of the one instance the error message happened to name found the real, complete fix on the first try.

72. **Fixed "Add to Home Screen" not getting a real app icon on phones (#25).** `vite.config.ts`'s PWA manifest had always declared `icons: [{ src: '/icon-192.png', ... }, { src: '/icon-512.png', ... }]`, but those two files were never actually generated — only `public/icon.svg` (the favicon) existed. Chrome's install prompt fell back to a generic placeholder, and iOS Safari's "Add to Home Screen" is worse: it doesn't read the web manifest's `icons` array at all, it specifically needs a `<link rel="apple-touch-icon">` in `index.html`, which was also missing entirely (despite the page already having `apple-mobile-web-app-capable` and `apple-mobile-web-app-title` meta tags set up as if PWA installability had been finished).
    - Rasterized `public/icon-192.png`, `public/icon-512.png` (the manifest's two sizes) and `public/apple-touch-icon.png` (180×180, the standard iOS size) from the existing `icon.svg`, and added the `apple-touch-icon` `<link>` to `index.html`.
    - `vite-plugin-pwa`'s `includeAssets` only listed `icon.svg`; added `apple-touch-icon.png` so it's explicitly precached too (the two manifest icons were already covered by the existing `workbox.globPatterns` glob for `**/*.png`, since Vite copies `public/` into `dist/` regardless).

73. **The Direction A redesign (merged to main 2026-09-30).** Built on `direction-a-v2` from the handoffs in `design_handoff_party_games/final_A/` (see "Design System" above), after the unified design (`unified-design`). Along the way these gameplay / behaviour changes were made at the user's request (no state-shape changes):
    - **Night timeouts:** only forced-debuff roles (Butler, Gambler, and a Cannibal who gained either) get a random action when the timer runs out; everyone else simply does nothing (`isForcedNightAction` in `gameLogic.ts`).
    - **Fortune Teller red herring:** chosen from good players or the Spy only; never the Demon, another Minion, the Drunk or the Fortune Teller.
    - **Spyfall:** custom locations survive "play again" (Next round / Edit locations, `editSpyfallLocations`).
    - **What On Earth:** 12-letter translator card in a 4 × 3 grid of Bone letter cards that flip face down when used.
    - **Clocktower voting moved onto the circle** (the old per-player vote list is gone), plus the execution moment and private role guesses (see "Clocktower Screens").
    - **All roles sheet:** tap a role for its ability, hold to cross it off.
    - Vercel's generated preview URLs for this project return DEPLOYMENT_NOT_FOUND; production (`botc-controller.vercel.app`) works. For a quick preview, build locally (the CLI's pulled env file carries placeholder Firebase values, so strip `VITE_FIREBASE_*` from `.vercel/.env.preview.local` first), `vercel deploy --prebuilt`, and alias it.

74. **Clocktower Game log keeps the whole game (2026-09-30).** `nominations` is cleared every day, so the old log only knew today. `GameState.eventLog` (see the fields reference) now records every public moment, and the Game log sheet (`shared.tsx` `GameLog` / `LogEvent`) groups it Night 1, Day 1, Night 2…, newest first, with the dead listed on top. Tap a nomination to see who voted yes (you in the lamp's "you" colour). Only public information is logged (night deaths are `killedLastNightIds`, what the town was told). Tests: `src/utils/eventLog.test.ts`.

75. **Lobbies redesigned (round 8, 2026-10-02).** Built from `design_handoff_party_games/final_A/lobby2/HANDOFF_LOBBY2.md` (round 7, `final_A/lobby/`, was never built). Clocktower's lobby is a séance seen from above (`components/botc/Seance.tsx`): the room code on a spirit board (no Share button), the seating circle as a velvet table with a candle per seat that lights on arrival, the role counts as tarot cards (the Demon's face down with an ember), and the script as a deck the host taps to change. The drag-to-reseat circle is `SeatRing.tsx` (pure layout in `lobbyCircleLayout.ts`, tests in `design/lobbySquare.test.ts`). Start plays "the draught" (candles snuffed) over the role reveal on every phone, only when the reveal follows the lobby (`markLobbyShowing` / `lobbyTollPending`). Prey uses the same scene on its teal lamp. The other five each have their own object in its own colours (`design/components/LobbyObjects.tsx`: sketch pad, dossier, pub table, doors, board), with settings in a `SettingsStrip` that opens a sheet. Motion in `design/motion-lobby.css`. No game logic or state changes.
    - Changed after the handoff: **no lobby has a Share button** (`RoomCode noShare` everywhere; the code is read aloud). **The séance table shows only the players' seats** (`openSeats: 0`); a new arrival is slotted in after the last player and the seats travel round the ellipse to make room (`useArcFractions` in `SeatRing.tsx` + `ovalPointsAt` in `design/utils.ts`, rAF, 600 ms; reduced motion jumps). The CSS transitions on `.pg-circle-seat` / `.pg-candle` were removed for this.
    - **Séance sizes tuned on a phone:** `SeatRing` takes a `scale` (seat drawn at 44/36 and scaled as a whole; the geometry gets the scaled token size and label width): 1.25× up to 6 players, 1.2× up to 12, 1.15× at 13–15, −0.08 on short phones. `Candle` takes a `scale` (1.4×, 1.3× short), and `candleOffset` stands it closer to its seat. The cards are scaled 1.36× (1.18× short) with tighter gaps. The cards' tilt never showed in round 8 (`.pg-card-turn`'s animation overrode the rotate on the same element); the tilt now sits on its own wrapper.

76. **The séance, richer (round 9, 2026-10-02).** Built from `design_handoff_party_games/final_A/round9/HANDOFF_SEANCE2.md`. Clocktower's lobby only:
    - detailed velvet cloth with fringe and tassels, chairs, a different candle per player (picked from their id), a lettered spirit board with a glass-eyed planchette, illustrated cards (the Demon's scorched), a richer deck, dust, and moonlight under Bad Moon Rising;
    - bigger moments: entering, arrival (match + planchette visits the initial), leave (candle blown out; the leaver is kept 520 ms via `seat.leaving` / `withLeavers` and can't be dragged), away (guttering), count change, script change, idle loops, and a longer Start (2.3 s; the card deals at 1.9 s).
    - **Prey is unchanged:** round 8's séance moved into `components/botc/SeancePrey.tsx` under `pg-prey-…` classes; `SeanceLobby` hands Prey to it, and `RoleRevealScreen` deals Prey's card at round 8's time (`pg-after-start--prey`).
    - Fix: round 8's `motion-lobby.css` overrode `--pg-dur-light` to 520 ms app-wide; removed, so night/dawn light changes are 1.2 s again.
    - Fix after the handoff: the script change (deck shuffle, moonlight in/out) only animated when the script differed from the one the lobby opened with, so switching back snapped. `useChangedSinceMount` in `Seance.tsx` makes every change after mount animate, both ways.

77. **Screens fill the phone from the first frame (2026-10-02).** In an iPhone home-screen app (see-through status bar) the viewport came up short at launch (100dvh, innerHeight and even a fixed inset-0 box) until the page was scrolled; Home had the same problem despite being pinned. `design/appHeight.ts` (started in `main.tsx`) keeps `--pg-app-h` on <html>: on iOS standalone (`navigator.standalone`) it uses the screen's own height, elsewhere the tallest of a fixed probe, innerHeight and visualViewport. `Screen fixedHeight` is now `position: fixed; top/left/right 0; height: var(--pg-app-h)`; Home's `HOME_PIN` and `useViewport` use the same height; html/body min-height and `Sheet`'s max height use the variable too.

78. **The lobby script is shared (2026-10-03).** The host's script pick used to live in `LobbyScreen` state and only reached the game at Start, so other phones never saw the Bad Moon Rising deck or moonlight. It's now read from `gameState.script` and written with `updateGame({ script })` as soon as it's picked.
79. **Bad Moon Rising icons (2026-10-03).** From `design_handoff_party_games/final_A/bmr/HANDOFF_BMR_ICONS.md`: the 17 missing BMR glyphs are in `ROLE_GLYPHS` (`src/data/medallions.ts`), so BMR is 25 of 25 (Prey still has 19 to draw). The Gossip's speech-bubble glyph was later given to the Soothsayer (#82), so `OPTIONAL_GLYPHS` is empty. Tests: `src/data/medallions.test.ts`.

80. **Killers learn only who they attacked (2026-10-03).** Every attacking Demon (Imp, Zombuul, Shabaloth, Po, Prey's Nightmare), the Lunatic and the Godfather now get "You attacked {names}" at dawn and in their night history, never whether it worked (`attackedLine` in `gameLogic.ts`); the dawn deaths already tell everyone. Before, a failed attack said "had no effect" / "was blocked", which let a Lunatic learn it wasn't the Demon. A Lunatic who thinks it's the Pukka gets the Pukka's own "{name} is poisoned" line. Kept: the Imp's starpass line, the Nightmare's band detail, the Exorcist callout. The Assassin's "(poisoned)" line is unchanged.

81. **Pacifist, Assassin and Tinker reworked (2026-10-03).** Pacifist: saves the first Townsfolk executed (once per game, no chance roll; the old `PACIFIST_*` constants are gone, `pacifistMissedAttempts` is kept but unused). Assassin: a drunk or poisoned Assassin no longer kills (it used to kill anyway while being told "no effect" and keeping the ability); the ability is spent either way, and the dawn line is "You attacked {name}". Tinker: 40% a night from night 3 while good leads 2:1 (was 50% from night 1).

82. **The Soothsayer replaces the Cannibal (2026-10-03).** The user didn't like the Cannibal and wanted a private stand-in for the Gossip (a public statement would confirm the role in an app, so it couldn't be bluffed). The Soothsayer is the Gambler turned around: guess right and a random Townsfolk or Outsider dies (changed the same day from the guessed player dying). Balanced by: no first night, optional, one guess per player per game, normal protections, no feedback on success. The Cannibal's code is untouched (it's simply not in `BMR_TOWNSFOLK` any more).
83. **Spy always registers good, Recluse always evil, everywhere (2026-10-03).** Kept as "always" by choice (not the real game's Storyteller "might"). Added where it was missing: the Undertaker and the Ravenkeeper see the Spy as a random Townsfolk and the Recluse as a random Minion (`registeredRole` in `nightInfo.ts`); a sober Slayer's shot kills the Recluse (the game goes on); the Spy nominating the Virgin triggers it. Bug fixed: a drunk or poisoned Ravenkeeper now gets a false character (`ravenkeeperInfo`). Tests in `nightRules.test.ts`.

84. **Android Back no longer closes the app mid-game (2026-10-03, #33).** Screens are picked by game phase and never touch the browser history, so Back on Android (installed PWA) had nothing to go back to and closed the app. `useBackGuard` in `App.tsx` pushes one history entry while in a room and re-pushes it on every `popstate`, so Back is swallowed; leaving a room stays an explicit action (a silent leave on Back would be destructive). On Home, Back still exits as usual. The report's "other issues" had no detail and were not addressed.
85. **The Imp is warned that picking themselves kills them (2026-10-03, issue #38).** In `NightChoice` (`Night.tsx`), once the Imp has selected their own seat the header hint reads "Choosing yourself kills you. A Minion becomes the Imp." Before, the star-pass was only discoverable by tapping your own token, with nothing saying it was fatal, so an Imp could pick themselves by accident. Display only; the resolution rules are unchanged.

86. **A Trouble Brewing Imp killing themselves now passes the Demon to a Minion (2026-10-03, #51).** The game ended with good winning even though a Minion was alive. `resolveImpKill` promoted a random living Minion's `role` to `imp` but only the Scarlet Woman path reported who the new Demon was, so `impOwnerId` still pointed at the dead Imp and `checkWinConditions` saw "no Demon alive". `resolveImpKill` now also returns `newDemonId`; both callers (`resolveAllNightChoices` and the `'imp'` night action) set `impOwnerId` from it, and the new Imp gets the "You are now the Imp" night info, as the Scarlet Woman already did.

87. **Bad Moon Rising emblem (2026-10-04).** BMR icons step 2: `badMoonRising` / `badMoonRisingSmall` in `design/icons.tsx` (the pair to `clocktower`), shown on the Bad Moon Rising deck in the script sheet, and as a script line (emblem + name) under the title of All roles and Rules (not for Prey). Long names break at soft hyphens in the All roles grid (`SOFT_NAMES` in `shared.tsx`, Soothsayer added). Not built: the round 10 version of the sheets patch (round 10 isn't in yet; apply `final_A/bmr/code/patches/round10-TownSheets.patch` after it) and the optional BMR card back.

88. **Auto-fix PRs no longer edit HANDOFF.md, and the in-app issue list clears on merge (2026-10-04).** Every auto-fix PR appended a numbered entry at the same place in this file, so PRs open at the same time conflicted (and often picked the same number). The workflow now writes `docs/changes/issue-<N>.md` instead; fold those into this list (next number) when working locally and delete the note files. Separately, merged fixes never left the in-app issue list: `useIssues` asked api.github.com for each issue's state from the browser, but the repo is private, so GitHub answered 404 and nothing was ever marked resolved. It now asks `/api/github-issue-states` (Vercel), which uses the server's `GITHUB_ISSUES_TOKEN` and returns only open/closed.

89. **The logs are drawn in symbols (2026-10-05).** From `design_handoff_party_games/final_A/log/HANDOFF_LOG.md` (design round 10's new day screens were rejected and are not built; this sits on the current sheets). `design/logSymbols.ts` holds the action symbols; `components/botc/Logbook.tsx` draws entries as [token] [symbol] [token] with the sentence underneath. **Game log:** sticky Night/Day headings, a badge per kind, nominations open to their voters, filters (Deaths, Votes, one player) and "Words off". **Night history (My card):** a page per night, newest first. To draw it, each `NightLogEntry` now also carries a structured `e: NightEntry` (`types/game.ts`), built by `utils/nightEntries.ts` (`nightEntryFor`, `curseEntry`) when the night resolves; entries without `e` (older games, or when two players share a name) fall back to the sentence. New line in a victim's own history: "You died in the night." Two safeguards added on top of design's patches: `cleanEntry` in `gameLogic.ts` strips any undefined before the write (Firebase rejects undefined), and `normalizeNightEntry` in `useGame.ts` restores the empty lists Firebase drops (a Minion's team entry has no bluffs). The end-of-game reveal is designed as a concept only (same symbols) and still needs the per-night truth recorded.

90. **The end-of-game story (2026-10-05).** The game-over screen still opens on the role flip; each player can then tap "Full story" (`components/botc/Story.tsx`, `GameStory`) for the whole truth, night by night and oldest first: every player's private night history side by side (what they did and what their phone told them, drawn with the log symbols), who was poisoned or drunk each night, a "may be false" mark under information given to a poisoned or drunk player, and each day's public events. New state: `GameState.nightTruth` (`{ n1: { poisoned, drunk }, … }`), written by `resolveAllNightChoices` and never shown during play; cleared by `resetToLobby`. It marks information as unreliable, not as proven false (the true answer isn't recorded yet). `Logbook.tsx` now exports `useRoom`, `EventLine` and `NightLine`.
91. **Clocktower stats (2026-10-05).** Every finished game from now on (no old data; never solo test games) is saved once by the host at `stats/games/<gameId>` (`utils/stats.ts` `buildGameRecord`; `gameId` is new on `GameState`, set by `initializeGame`), and each phone records which seat it played at `stats/devices/<gameId>/<playerId>` using a permanent id in localStorage (`pg_device_id`, `utils/statsStore.ts`), so a person is followed across games and name changes. `components/botc/Stats.tsx` (`StatsView`) shows teams, good's wins by script and table size, characters and players; a rate only appears after `MIN_GAMES_FOR_RATE` (5) games. Opened from the game-over screen ("Stats") and Home → Development tools. **`database.rules.json` has a new `stats` block (write-once per game) that must be deployed with `firebase deploy --only database`** or the writes are refused. There is no auth, so like the rest of the database anyone with the URL could write a fake game.

92. **Harmonies added (2026-10-09).** See "Harmonies Flow". Decisions on design's open questions: a token with no legal space goes back in the box; one animal card a turn; Undo steps back through everything this turn in order (tokens, cubes, the card, then the dish itself), which is safe because the dish and the card row only refill at End turn; a building is a red token on exactly one mountain, trunk or building. Harmonies takes Prey's place on Home's table row (Prey is `moreOnly`, still on More games). Additions beyond the handoff: `bag`, `deck`, `hand.log` and `hand.tookFrom` on the state; `useGame.updateRoomPaths` (a raw multi-path update); presence now also covers Harmonies players; 16 more cards; `skipTurn` for the host.

93. **Harmonies in solo test mode, and the solo strip no longer covers a game's top strip (2026-10-09).** Home → Development tools → Solo test mode now lists Harmonies (1 to 4 seats): `createHarmoniesSoloGame` in `useGame`, and `SoloSwitcher` and the `App.tsx` route know about it (the screens are keyed by `myPlayerId`, so each fake player gets fresh local state). Fix for every game: since #77 pinned `Screen fixedHeight` to the top of the phone, the solo wrapper's `paddingTop` no longer moved it, so the 44 px solo strip sat on top of the game's top strip. The wrapper now also sets `--pg-solo-top`, and `Screen` starts below it and is that much shorter.

94. **Harmonies bots (2026-10-09).** Any seat but the host's can be a bot, at three levels. The bot values a board as the points it would score now plus credit for what's half built (a trunk waiting for foliage, a lone field, a base waiting for its roof, a habitat part way there: `boardValue`, `habitatProgress`), and takes whichever action leaves the best board. Easy picks a dish at random and places with a lot of noise; medium picks the dish whose tokens it can place best; hard compares the dishes by trying their tokens in every order and weighs its cards more (retuned in #97). Measured over test games, medium and hard score about 80 to 90 against about 35 to 40 for easy; an action takes a few milliseconds. Bots don't keep a lobby open or become host when the host leaves. Also fixed: opening a Harmonies room hung on "Connecting…" (the room subscription's Harmonies branch returned before `setLoading(false)`).

95. **Harmonies: a building in a habitat takes any base, and Nature's Spirits (2026-10-09).** A card that shows a building (the bat, the stork, the hedgehog, the swallow spirit) used to need the exact base drawn on it, so a building on a trunk didn't count for a card drawn with a mountain. `stackMatches` in `harmoniesLogic.ts` now accepts a building on a mountain, a trunk or another building for any such card (everything else is still exact); the bot's `habitatProgress` follows, and the card sheet says so. Nature's Spirits is the published variant's structure (two dealt, keep one, one cube worth nothing, a bonus once it's placed) with eight spirits of our own in `SPIRIT_CARDS` (each `points` per thing its `bonus` counts). **Still to do: the animal cards are ours, not the published 32** (their habitats and ladders couldn't be found online); the user will supply the official list.

96. **Harmonies uses the official cards (2026-10-09).** The user read all 32 animal cards and 10 Nature's Spirits off their copy of the game (habitat shape, stacks, where the cube goes, the ladder, each spirit's bonus); they replace the 24 animals and 8 spirits we had made up. A spirit's `bonus` is now a list of `{ count, points }` lines, counted by `spiritCount` in `harmoniesScore.ts` (bushes, trees and tall trees; water spaces; mountains by height, touching or not; fields of one, two, three or more; groups of touching buildings or water), and the card shows a short `badge`. Confirmed by the user afterwards: the hare is a line of building, bush, bush with the cube on the outer bush; the beaver's mountains count whether or not they touch another (like the mountain goat's); the black cat pays 4 for each building or group of touching buildings; the butterfly pays 5 for every field including a field of one; the lion pays 2 / 2 / 10 for fields of one / two / three or more. Still an assumption: in the other lines of three, the odd one out is at an end. Card names are guesses (the cards have none). Two ladders have five values (frog, ladybird), which the small card sizes weren't drawn for.

97. **Harmonies: the Hard bot retuned for the official cards (2026-10-09).** Each level's settings now sit in one table, `BOT_TUNING` in `harmoniesBot.ts` (`noise`, `cardWeight`, `allCubes`, `emptyValue`, `potential`, `beam`), and `botStep` takes an optional override so a setting can be measured without editing the bot. Hard changed in five ways: it values a held card by all the cubes it can still place, not just the next (`habitatState`: habitats ready now plus the best one part built); it counts each empty space as worth about 2 points, fading out as the game ends (`lateness`), so it stops ending the game early with a half-used board; it searches its three tokens with a beam of 6 instead of greedily in each order; it picks a card by how much the board is worth with that card added, with a higher bar the more cards it holds; and it takes its card before choosing a dish, so the dish serves the card. Measured over 70 solo games and 70 two-player games against Medium: solo average 83 to 92 (animals 31 to 36, trees 12 to 15, buildings 11 to 14), and wins against Medium 42-28 to 50-19. An action takes about 10 ms on a desktop. Sweeps of the empty-space value, card weight, beam width and potential all landed within noise of these settings; an empty-space value of 4.5 or a card weight above 1 made it worse against Medium. Easy and Medium play as before.

98. **Rejoining, joining late, room codes in game, and rooms that close themselves (2026-10-10).** See "Rooms: Seats, Rejoining, Joining Late, Closing". Before this a seat lived in one browser tab, so a closed app meant "This game has already started"; leaving mid-game deleted the room for everyone in Fake Artist, Skull, What On Earth, Spyfall and Two Rooms; and only Clocktower and Harmonies tracked who was connected. The user's choices: taking back a seat needs no host approval; a late joiner in What On Earth starts on the lowest current score; a host who taps Leave hands the room on at once, while one who is merely away is offered up after 2 minutes as a button, not automatically; rooms close when everyone has left, with solo test rooms handled by their own shorter idle limit. `database.rules.json` indexes `idleAt` (deploy with `firebase deploy --only database`).

99. **Harmonies: a river is measured end to end by the shortest way (2026-10-11).** Side A used to score the longest path that could be wound through touching water without reusing a space, so a loop or a wide patch scored every token in it. The user's rule from the game: a river's length is the shortest route between its two furthest ends, so loops add nothing (three water spaces in a triangle are a river of 2, a ring of six is 4). `longestRiver` in `harmoniesScore.ts` now walks breadth-first from every water space and keeps the longest of those shortest routes; the board still draws that route, and the rules sheet says "end to end". The points ladder is unchanged. The bot scores boards with the same function, so it stopped valuing loops with no change of its own; its Hard settings (#97) were measured under the old rule and haven't been re-measured.

100. **The app updates itself while open (2026-10-11).** Phones kept playing an old build: the service worker (`vite-plugin-pwa`, `registerType: 'autoUpdate'`) only looked for a new version on page load, and an installed app stays open for hours, so it took closing and opening it a couple of times. Now `src/appUpdate.tsx` registers the worker itself (`virtual:pwa-register`, `registerType: 'prompt'` in `vite.config.ts`) and asks for an update when the app comes to the front, when the phone comes back online, and every 5 minutes. When a new version has downloaded, `UpdateNotice` (mounted in `App`) covers the screen with "Your game is out of date · Updating to the latest version" for 2.5 s, then tells the waiting worker to take over, which reloads the page (a plain reload after 6 s more if that doesn't happen). A reload mid-game is safe because the room and seat are remembered (#98). Not verifiable locally: the dev server has no service worker. A phone still on a build from before this needs one last full close and reopen to pick it up.

101. **The update confirms itself (2026-10-11).** After the reload in #100, `UpdateNotice` shows a toast for 5 s: "Updated to the latest version (build abc1234)". The build the tab was on is put in sessionStorage (`pg-updated-from`) just before the reload and read once on the next load; the toast only shows if the build really changed. Added so the self-update can be seen to work, and so a phone's version is visible without opening Development tools.

102. **Closing the app pauses a game; it's kept for a week (2026-10-11).** The user plays Harmonies two-player and sometimes stops part way, both closing the app, to carry on another day. Under #98 that room was deleted once it had been empty for 30 minutes, and an older rule deleted every room 24 hours after it was created, live or not. Now `shouldCloseRoom(room, now)` in `roomSeats.ts` decides: a game in progress (any phase but `lobby` and `ended`) is kept for 7 days after the last phone drops; a lobby or a finished game still goes after 30 minutes; solo test rooms after 5. The 24-hour pass (`cleanupStaleRooms`) no longer deletes by age alone: it only removes day-old rooms with no idle stamp and nobody connected (rooms from before #98), plus anything over 30 days old. Everyone tapping Leave still closes a room at once, which is how to end a game on purpose. Spyfall has no `ended` phase, so a Spyfall room left open counts as in progress and is kept the full week. Home's Rejoin card only remembers a phone's last room; after playing something else, the paused game is reached by typing its code.

103. **Harmonies: a coloured strip on each animal card (2026-10-11).** As on the printed cards, every animal card has a strip down its left edge in the colour of the token its cube goes on (water blue, mountain grey, foliage green, field yellow, building red), so a hand can be read at a glance: three blue strips are three cards competing for water. `cardGround(card)` in `Cards.tsx` is the top token of the habitat's outlined space; the strip is 12 px on the large card and 5 px on the small ones (market, hand, finished chips), and the card's contents are narrowed by the same amount. The card's spoken label says it too. Spirit cards have no strip.

104. **Harmonies: the current player's points stay showing (2026-10-11).** In the strip of seats at the top (`PlayerStrip` in `Table.tsx`) the chip of whoever was playing swapped its score for "Playing" ("Thinking" for a bot). The user wants the score kept: the chip is already raised and ringed in the accent, which says whose turn it is. The word now only shows when running scores are off; an away seat still reads "Away".

105. **Clocktower: a role guess belongs to the player who made it (2026-10-11).** Private role guesses (hold a token by day) were stored on the phone per room, so in solo test mode, where one phone plays every seat, a guess made as one player showed on everyone's view. `useRoleGuesses(roomCode, ownerId)` in `roleGuesses.ts` now stores them per room and per player (`botc_guess_<room>_<playerId>`); `clearRoleGuesses(roomCode)` clears every player's for that room. Guesses were never written to the game, so real phones never shared them; guesses saved under the old key are dropped.

106. **7 Wonders Duel: the build has begun (2026-10-12).** A new two-player game, built from `design_handoff_party_games/final_A/sevenwonders/HANDOFF_SEVENWONDERS.md` (round 2, the "Horizon" design), base game only, one step of its §9 at a time. Unlike every other game it has its own design: its own type (Forum and Figtree), colours, components and motion, not Direction A; only its Home box and Create room use the app's lamp. **Step 1 (foundations, nothing visible):** the types (`src/types/duel.ts`), example data (`src/data/duelExamples.ts`), the structure shapes (`src/components/duel/shapes.ts`, with 5 tests), the view types, card art and glyphs, the design tokens (`skin.ts`) and `motion-sevenwonders.css` are in, and `index.html` loads Forum and Figtree. The card, Wonder and token data in the handoff were written from memory and must be checked against the rulebook when the engine is written (step 3). **Step 2 (the box on Home):** the game's entry in `games.ts` (hue 222, lapis, which the user kept: Root, designed but not built, must take another hue when it's built), its emblem and the sunrise lid (`cardBacks` `horizon`). Home shows at most five main boxes and two beside them (the user's rule), so 7 Wonders Duel took Skull's place beside Harmonies and Skull is now on More games only (`moreOnly`). `useGame` creates, joins (two seats at most), subscribes to and leaves a duel room (`duelGameState`, `createDuelGame`; the lobby state and `normalizeDuel` in `src/utils/duelLogic.ts`), and `App` shows `DuelPlaceholderScreen` until the lobby (step 4).

107. **Home: the table row's boxes match the stack (2026-10-12).** The two boxes lying on the table (Harmonies, 7 Wonders Duel) put their player count under the name; the user wanted it beside the name, by the emblem, as on the stacked boxes (Fake Artist's), at the stack's sizes: an 18 px name, a 13 px count and a 24 px emblem (`BOX_TIERS.flat`, `FLAT_NAME_STEPS` in `tabletop.ts`; `FlatText` in `TabletopScene.tsx`). The table boxes are narrower, so the name steps down from 18 to 14 px until it fits on one line with the count; if it still doesn't, the count goes under it, and failing that the name wraps and the count is dropped (as before). Clocktower's lit top box keeps its count under the name (the user's choice: its full name doesn't fit beside it at size).

108. **7 Wonders Duel step 3: the rules engine (2026-10-12).** Base game only; no screen uses it yet.
    - **Data:** `src/data/duelCards.ts`: Ages I to III (23, 23 and 20 cards), the 7 Guilds, the 12 Wonders and the 10 progress tokens, with ids matching the design's components. Built from the design harness's lists (`final_A/sevenwonders/code/dev-harness/harness7/fake.ts`) after checking each against my own reading of the rulebook. Corrections, confirmed by the user from their copy: the **Shipowners Guild** counts brown and grey cards together (a new guild `per: 'brownGrey'`, drawn as both colour marks); **the Sphinx** costs two glass, a clay and a stone; **the Rostrum chains to the Senate** (a new chain symbol, the laurel, in `art.ts`). Also confirmed: the Appian Way costs a papyrus, two clay and two stone, and Age II's 5-point blue card is the Courthouse.
    - **Engine:** `src/utils/duelLogic.ts`, pure functions that return the next state or null:
      - setup and the draft: `startDuel`, `pickWonder` (picks go A, B, B, A, then B, A, A, B; the fourth of each round is taken without choosing; A starts Age I);
      - the moves: `constructCard`, `discardCard`, `buildWonder`;
      - the choices a move can call for, via `pending`: `chooseProgress` (a science pair, or the Great Library's three), `destroyCard` (Zeus, Circus Maximus), `buildFromDiscard` (the Mausoleum), `chooseStarter` (between Ages).
    - **Prices:** `priceOf`, `cardPrice`, `wonderPrice`. Your fixed production is used first, then each one-of choice where it saves most, then Masonry or Architecture take two units off the dearest purchases, then the rest is bought at 2 plus what the opponent's brown and grey cards make (1 with a fixed-price yellow card). Chains make a card free (Urbanism pays 4), and Economy hands the opponent's trading coins to you.
    - **Military and science:** shields push the pawn and take the 2- and 5-coin tokens at 3 and 6; 9 is the capital. A pair of the same science symbol offers the board's tokens; six different symbols win.
    - **The end:** `scoreFor` counts blue, green, yellow, guilds, Wonders, tokens, military, and a point per 3 coins. A tie goes to the most blue points, else it's shared.
    - **Views for the components:** `slotViews` (face-down cards hidden, each accessible card's price for the viewer, how many cards a take turns over) and `citySummary`.
    - **New state fields** in `types/duel.ts`: `again` (Play again across a pending choice), `progressBox`, `wonderPool`, and a Wonder's `out`.
    - **Tests:** `duelLogic.test.ts`, 20 tests: the data, the draft, prices with and without trading, a chain, Masonry, a science pair, six symbols, a military token, the capital, Wonders and their choices, the seventh Wonder, the count, and 60 random games played to the end.
    - **Rules decisions I made, to confirm against the rulebook:** a Play again on an Age's last card is lost; a pair with no progress token left on the board gives nothing; coins-per cards (Lighthouse, Arena…) count themselves and Wonders built at the moment they're built; a guild's coins are paid when it's built, counted in the city with the most at that moment.
    - **Card data:** the other costs and effects haven't been checked card by card against the rulebook.
    - **Known limit:** every card's id, face-down ones too, is in the shared room state, so a determined player could read the hidden cards from the database. The same is true of other games' secrets; fine among friends.

109. **7 Wonders Duel step 4: the lobby (2026-10-12).** The design's round 2 components are in (`src/components/duel/`: `Scene`, `Faces`, `Pieces`, `Lift`, `Play`, `CityView`, `Views`, as given). `DuelLobbyScreen` uses `LobbyView`: the room code in the dawn sky, an empty site on the horizon until the other player joins (then their city and name, with Away when their phone drops), How to play (`RulesPanel`) and Leave or Close (the app's `ConfirmRoomExit`). The host's Raise the Wonders runs `startDuel` and saves with `duelPatch` (whole changed keys, and per-field player writes that never touch `connected` or `left`, so a save can't undo presence). The draft and the game still show the placeholder until steps 5 and 6.

110. **7 Wonders Duel step 5: the Wonder draft (2026-10-12).** `DuelDraftScreen` uses the design's `DraftView`: their four slots at the top, yours at the bottom, the offer between as plaques. The picker taps one (or two, when it's their double pick) and the button takes them in one write (`pickWonder` for each, saved with `duelPatch`); the other phone reads the plaques and waits. The fourth Wonder of each round goes to its owner without a choice, and the last pick of round 2 deals Age I. `DraftView` gained an `onMenu` prop (its bar's menu button had no handler). `DuelMenu` is the menu for every screen after the lobby: How to play, and Leave the room (mid-game, leaving keeps the seat, so it's Leave for the host too). Age I still shows the placeholder until step 6.

111. **7 Wonders Duel step 6: the table, still (2026-10-12).** `DuelGameScreen` draws the design's `FrontRowTable` from the state: their status and skyline, the front line (drawn from the viewer's side: the engine's pawn and tokens are flipped for the second player so "positive" is always towards the opponent), the map of the structure, the prompt, the accessible cards large with each one's price badge for you, your skyline and status. Tapping a card lifts it (`LiftView`: the price line by line, Build, Discard, A Wonder…, Put it back, and how many cards taking it turns over); "A Wonder…" opens a panel of your Wonders as `WonderPlaque`s with what each costs you now. Each move is saved with `duelPatch`. **Ahead of plan:** the choices a move can call for (a progress token, Zeus or Circus Maximus discarding a card, the Mausoleum, who starts the next Age) already open as the design's panels for the player making them, since a game can't go on without them; step 8 adds their moments and the Age change. The end still shows the stand-in (step 9).

112. **7 Wonders Duel step 7: the cities (2026-10-12).** Tapping your status plate moves the camera down to your city, tapping theirs moves it up to their city (`FrontRowTable`'s `camera`, `yourCity`, `theirCity`); tapping the same plate again, or "Back to the table", returns. Each is the design's `CityView`: point tiles (points, blue, shields, coins), each colour's cards with their effects, science n/6, what the city makes, the Wonders (yours with what each costs you now) and the progress tokens. A lifted card is only offered on the table.

113. **7 Wonders Duel in solo test mode (2026-10-12).** Development tools › Solo test mode now offers 7 Wonders (always two seats, Alice and Bob): `createDuelSoloGame` in `useGame`, the strip at the top switches between the two seats (`SoloSwitcher` reads `duelGameState`), and the duel's screens are keyed by the active seat so each gets a fresh screen. The duel's scenes already start below the strip (`SceneRoot` reads `--pg-solo-top`).

114. **7 Wonders Duel step 8: moments and the Ages (2026-10-12).** `momentsBetween(prev, next, me)` in `src/screens/duelMoments.ts` compares each state with the one before, on each phone, so both players see the same moments whoever moved (and nothing is announced on a reload): a Wonder built, a science pair, coins lost at the front, one step from a military or scientific win ("Careful"), the seventh Wonder, and a new Age with who starts it. `DuelGameScreen` shows them one at a time as the design's `Moment` (`pg-7w-announce`, 1.2 s each); a tap skips them all, and a choice panel (step 6) waits until they've shown. A new Age fades its light in over the old (`prevAge`, `pg-7w-age-in`) and deals its map (`pg-7w-deal`). Not done: the design's seeded deals for forcing each trigger on a phone (solo test mode serves instead), and the status plate's settle pulse (step 10, with the rest of the motion). Tests: `duelMoments.test.ts`.

115. **7 Wonders Duel step 9: the endings (2026-10-12).** `DuelEndScreen` uses the design's `EndView` (which gained handlers for its buttons and its menu). A civilian win counts eight rows (blue, green, yellow, guilds, Wonders, progress tokens, the front, coins) one after another for both sides, with "Tap to skip the count"; when the totals are level the line says blue cards decided it, or that it's shared. A military win shows the front at the capital, a scientific win the six symbols, and neither is counted. Then: Play again (host; `playAgain` in the engine starts a new draft with the same two seats), Both cities (each final city as the design's `CityView` over the end screen, with a switch between them; `CityView` gained a `backLabel`), and Leave. The placeholder screen is gone.

116. **7 Wonders Duel steps 10 and 11: motion, and away and reconnect (2026-10-12).** Base game finished.
    - **The lift:** a tapped card rises from its own place in the row to the middle (`pg-7w-lift`, its start measured from the table by `liftFrom`), the price lines arrive 90 ms apart (the stagger is in `motion-sevenwonders.css`, since `PriceList` takes no per-row style), then the buttons; Put it back plays the lift in reverse before the card returns.
    - **The sequence:** after any move, either player's, `sequenceBetween` (`src/screens/duelSequence.tsx`) works out what it did, and the table plays it in order, each part on the timeline its CSS class carries: the card leaves for the mover's skyline, the discard pile or their status plate (a Wonder) as a `Ghost` drawn where it was; its building rises; the coin plates bump; the pawn steps from where it was and a crossed token goes; uncovered cards turn over on the map and rise into the row. The other player's move opens with a banner ("Ana builds Walls"). A tap skips it all (`pg-7w-skip`). Moments (step 8) and choice panels wait for the sequence.
    - **Simplified from the design:** the timeline is fixed (steps that don't apply leave a gap rather than the next moving up); coins bump their plate rather than arcing one by one; the front row doesn't re-flow from old rects; the opponent's replay has no lift, only the banner and the sequence; the chain glow isn't drawn.
    - **Away and reconnect (step 11):** the table's prompt and status plate already said Away; the draft's waiting line now does too. A phone that reconnects picks up the current state and replays nothing (moments and sequences compare with a previous state, and a fresh screen has none). Rejoining, a host who leaves, and taking over from an away host all work through the shared room code (#98) unchanged. Not checked on two real phones by me.
    - **Tests:** `duelSequence.test.ts` (a build, a discard, nothing taken).

117. **7 Wonders Duel: first round of fixes from play (2026-10-13).**
    - **No bands at the top or bottom.** Every duel screen started below the notch on `SceneRoot`'s near-black ground, and the bar had a colour of its own. Now the `Backdrop` runs the sky's top colour on behind the notch and the ground's bottom colour behind the home indicator, the bar is transparent, and every scene's content also stops above the home indicator (`bottom: env(safe-area-inset-bottom)`).
    - **Higher up:** the lobby's code, horizon and their city sit about 15 to 30 px higher; on the table your status plate is 8 px higher as well as clear of the home indicator (its corners were being cut by the screen's rounded corners).
    - **The draft:** the Wonders on offer are centred vertically between the two rows of slots, and the list has room round it so a chosen Wonder's ring isn't clipped at the sides.
    - **Their city:** when the camera goes up to it, it fills the top of the screen and the bar sits behind it.
    - **Put it back** had no visible motion (switching the lift's animation to `reverse` under the same name doesn't restart it). It has its own keyframes now: the card settles back into its place in the row while the scrim, the price and the buttons fade (`LiftView` gained `closing`). Taps on the row wait until it's back.
    - **Seeing what's coming:** tapping the small map opens the whole structure large, with every face-up card that's still covered as a card you can tap to read in full (with how many cards still cover it), and how many are face down (and, in Age III, how many of those are Guilds). `FrontRowTable` gained `onMap`.

118. **7 Wonders Duel: second round of fixes (2026-10-13).** The user's larger phone showed what #117 broke: once the scene stopped above the home indicator, (1) every `Panel` (the menu, the choice panels) floated above the bottom of the screen, since it already pads for the home indicator itself, and (2) the two cities, which lie just beyond the table's top and bottom edges, showed in the gaps behind the notch and the home indicator ("Back to the table" at the top and bottom of the main screen). Now a `Panel` runs to the screen's own edges (negative safe-area insets), and `FrontRowTable` draws a city only while the camera is on it or travelling back from it. **The board** (tap the small map, which now says "See all") is its own panel, `DuelBoardPanel`: the progress tokens in play with what each does, then the Age's structure with every card in its own place (row by row, column by column, not overlapping, scrolling both ways, centred across to start), face-down backs where they are, ringed where you can take a card now; tapping a face-up card reads it in full, with how many cards still cover it.

119. **7 Wonders Duel: the table fills the screen (2026-10-13).** #117 and #118 kept the scene inside the notch and the home indicator, and everything that should reach the screen's edges broke at them on a tall phone: the dimming behind a lifted card stopped short, the cities had bands of ground beside them, and a city sliding away stayed in view in the gap and then vanished. Now `FrontRowTable` fills the whole screen and measures the notch and home indicator where the scene actually sits (`useInset`: `env(safe-area-inset-*)` read from a probe, less whatever the solo test strip already clears), and `planTable(W, H, inset)` keeps the content clear of them. Its children are laid over the table inside those insets (taps pass through except where something is drawn, `.pg-7w-over`); a new `full` prop draws edge to edge (the lifted card and its dimming, the card leaving the row). `TableGeo` / `useTableGeo` share the plan with those. Each city's place carries the plate behind the notch or the home indicator, with `CityView` filling it (`flex: 1` instead of `absolute`). **The lifted card** is as large as the phone's height allows, 180 to 280 px wide (it was 196). **The board view** fits the phone's width (the widest row across, in the table's compact cards by colour and type, ringed where you can take one) instead of scrolling sideways; a card read from it is up to 280 px wide.

120. **Phone sizes: a preview of the app on several phones (2026-10-13).** The user plays on an iPhone Pro Max and kept finding layouts that break on other sizes, mostly at the notch and the home indicator, which a browser only reports on a real iPhone. Development tools › Phone sizes (or `/#/devices`, `src/screens/DevicePreview.tsx`, routed in `main.tsx`) shows the app in phone-sized frames side by side, scaled to fit: iPhone SE, 13 mini, 15/16, 16 Pro, Pro Max and a small Android (choose which; the choice is remembered), with each phone's Dynamic Island or notch and home indicator drawn over it. Each frame loads the app with `?safe=top,bottom`, and `main.tsx` sets `--pg-safe-top` / `--pg-safe-bottom` from it; **every safe-area read in the app is now `var(--pg-safe-top, env(safe-area-inset-top, 0px))`** (and the same for bottom), so new code should read them that way too. The frames share the page's session storage, so after starting a game or a solo test in one frame, "Reload all" opens that same room in every frame.

121. **Simulate an iPhone 14 on a bigger phone (2026-10-13).** The user wanted to play on their Pro Max at a base iPhone 14's size. Development tools › Simulate iPhone 14 size is an on/off switch, remembered on the phone (`pg-simulate` in localStorage; the page reloads to apply it). `src/design/simulate.ts`: while it's on, `#root` is 390 × 844 at the top of the screen with a transform, so every `position: fixed` screen, sheet and overlay is placed inside it; `--pg-safe-top` / `--pg-safe-bottom` are the iPhone 14's 47 and 34 px; `--pg-app-h` is 844 (`appHeight.ts`); a home indicator is drawn at the frame's foot and a reminder under it. **Code that sizes from the window must use `viewW()` / `viewH()` from `simulate.ts`** (the duel table's inset, Fake Artist's and Two Rooms' card widths, Harmonies' page width, Home's viewport, the role reveal, the lamp pools). CSS media queries still see the real screen. Off inside the phone-size preview's frames (#120).

122. **Solo test mode: a floating switcher instead of the strip (2026-10-13).** The 44 px strip at the top pushed every game down (`--pg-solo-top`), so solo test mode changed the very layouts being tested. `SoloStrip` is now a 48 px hatched round button floating over the game, showing the active player's initials: tap it for a menu of the players and Leave solo test; drag it anywhere out of the way (its place is remembered, `pg-solo-pos`). `App` no longer offsets any screen in solo mode; `--pg-solo-top` is never set, so every screen reading it gets 0.

---

## Next Recommended Tasks

All of the previously-listed "high priority" and most "medium priority" items (Soldier immunity, Saint execution, Mayor win, FA reveal button, Butler vote constraint, Virgin nomination trigger, FA vote auto-advance, Exorcist feedback) are **already implemented** — see "Verified fixed" in Known Issues above. Remaining open work:

### Medium priority (UX improvements)

1. **BMR Cannibal test pass** — no known bug, but the once-per-game / poison / role-gain interaction is the most complex piece of BMR state; worth a dedicated playtest.
2. **Night order visibility for host** — the host currently sees only "N / M players submitted" during night. A display of the night order steps would help.

### Direction A follow-ups

1. **36 role glyphs still to draw** (Bad Moon Rising 17, Prey 19) — they use the frame + initial fallback; see `design_handoff_party_games/final_A/spec/icons-missing.md`.
2. **Exact per-screen measurements** from `final_A/spec/cv3-screens-*.md` weren't matched pixel for pixel; screens use flexible layouts.
3. `HOME_POOL`, `HoldToReveal` and SeatingOval's night pool modes are unused and can be deleted in the next clean-up; `tabletop.ts` has one unused-variable lint warning (`_end`).

### Low priority (polish)

1. **Animated role card entrance** — the RoleRevealScreen flip card could have a shimmer/glow on reveal.
2. **Sound effects** — dawn chime, nomination bell, death stab. PWA can use the Web Audio API.
3. **Reconnection banner** — presence tracking already exists in `useGame.ts`; just needs a UI toast when a player reconnects.
