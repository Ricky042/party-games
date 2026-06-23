# Party Games PWA — Claude Code Session Handoff

## Project Overview

A mobile-first PWA called **Party Games** that automates two social deduction games:

1. **Blood on the Clocktower – Trouble Brewing** (5–15 players, all 18 roles fully automated)
2. **A Fake Artist Goes to New York** (4–10 players, drawing game with an imposter)

Every player joins on their own phone. The game orchestrates night order, role abilities, information delivery, nominations, and voting — no physical Storyteller needed. Hosted on Vercel; state syncs via Firebase Realtime Database.

**Live URL:** deployed via Vercel on the `main` branch (push `master:main` to deploy)  
**Repo:** `Ricky042/botc-controller` on GitHub

---

## Critical Rules

- **NEVER commit `.env`** — it contains real Firebase API keys. `.gitignore` already excludes it.
- **Always push with** `git push origin master:main` (local branch is `master`, Vercel triggers on `main`).
- The `.env` file must exist locally with Firebase credentials for dev to work.

---

## Technologies

| Layer | Tech |
|---|---|
| Framework | React 18 + TypeScript + Vite |
| Styling | Tailwind CSS v3 (utility-first) + inline styles for design system |
| Database | Firebase Realtime Database v9 (modular SDK) |
| Deployment | Vercel (auto-deploy on push to `main`) |
| PWA | `vite-plugin-pwa` + Workbox |
| Fonts | Cinzel + Cinzel Decorative (Google Fonts, loaded in `index.html`) |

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
├── index.html                    # Google Fonts loaded here; title = "Party Games"
├── vite.config.ts                # Injects __BUILD_HASH__ + __BUILD_DATE__ at build time
├── tailwind.config.js            # Extended tokens (Cinzel fonts, gold colors, animations)
├── .env                          # Firebase keys — NEVER COMMIT
│
└── src/
    ├── App.tsx                   # Phase-based router (no React Router)
    ├── main.tsx
    ├── index.css                 # Global CSS + design system utilities
    │
    ├── types/
    │   ├── game.ts               # GameState, Player, RoleId, NightInfoPayload, etc.
    │   └── fakeArtist.ts         # FAGameState, FAPlayer, FAStroke, FAPhase
    │
    ├── data/
    │   ├── roles.ts              # All 18 BotC Trouble Brewing role definitions
    │   ├── setup.ts              # Player count → role composition table
    │   ├── nightOrder.ts         # Night order arrays (first night / other nights)
    │   └── fakeArtistWords.ts    # FA_CATEGORIES word bank
    │
    ├── firebase.ts               # Firebase app init + db export
    │
    ├── hooks/
    │   └── useGame.ts            # Master hook: Firebase subscriptions + all game actions
    │
    ├── utils/
    │   ├── gameLogic.ts          # BotC: initializeGame, startNight, resolveAllNightChoices,
    │   │                         #       endNight, addNomination, castVote, resolveVote,
    │   │                         #       endDay, slayerShoot, resolveRavenKeeper
    │   ├── nightInfo.ts          # Computes NightInfoPayload for every role each night
    │   ├── roleAssignment.ts     # Assigns roles to players; handles Drunk display role
    │   ├── faGameLogic.ts        # Fake Artist: startFAGame, startFADrawing, submitFAStroke,
    │   │                         #              submitFAGuess, skipToFAVoting, submitFAVote
    │   └── roomCode.ts           # Room code generation, localStorage persistence
    │
    ├── components/
    │   ├── shared.tsx            # Design system: StatusBar, HomeIndicator, BackNav,
    │   │                         #                GoldCTA, PlayerDisk, PLAYER_COLORS,
    │   │                         #                BG_BOTC, BG_FA, BG_NIGHT, BG_EVIL
    │   ├── NightAction.tsx       # Renders night info cards + choice pickers for all roles
    │   ├── RolePanel.tsx         # Slide-up sheet showing player's role + night history log
    │   ├── RoleListModal.tsx     # Full role reference list modal (all 18 roles)
    │   └── SoloSwitcher.tsx      # Fixed top bar in solo mode to switch active player POV
    │
    └── screens/
        ├── HomeScreen.tsx        # Hub: game cards (BotC / FA), Join Game, Solo mode
        ├── LobbyScreen.tsx       # Room code, seating diagram, drag-to-reorder, Start Game
        ├── RoleRevealScreen.tsx  # Flip-card role reveal; "I know my role" gate
        ├── NightScreen.tsx       # Night phase: timer circle, evil reveal, choices, dawn results
        ├── DayScreen.tsx         # Day phase: death banner, timer, nominations, voting
        ├── WinScreen.tsx         # Game over: winner declaration, full role reveal
        ├── FakeArtistLobbyScreen.tsx  # FA lobby: room code, player list, word picker
        ├── FakeArtistDrawScreen.tsx   # FA word reveal + drawing canvas (SVG)
        └── FakeArtistRevealScreen.tsx # FA reveal / voting / ended phases
```

---

## Routing

`App.tsx` does phase-based routing with no library. The active screen is determined by:

```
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

## Design System (`src/components/shared.tsx` + `src/index.css`)

### Fonts
- `"Cinzel"` — headings, player names, CTAs, badges
- `"Cinzel Decorative"` — app title only ("PARTY GAMES")
- `Georgia, serif` — body, labels, flavor text
- `"Courier New"` — room codes, build hash

### Key color values (used as inline styles throughout)
```
#f0dca0  gold-light (headings)
#e2c97e  gold-mid (CTA text)
#c9a84c  gold (borders, accents)
#8a6a20  gold-dim
#e8d5b0  text-warm (body)
#8878a8  text-muted
#ef4444  blood red (evil, deaths)
#9fc3ee  fa-blue (Fake Artist accent)
```

### Background gradients
```ts
BG_BOTC  = 'radial-gradient(ellipse 120% 60% at 50% -8%, #1d1138 0%, #0a0614 58%)'
BG_FA    = 'radial-gradient(ellipse 120% 60% at 50% -8%, #0d1428 0%, #060810 58%)'
BG_NIGHT = 'radial-gradient(ellipse 120% 80% at 50% -10%, #0e1028 0%, #060810 55%)'
BG_EVIL  = '#060108'  // Win screen + RoleReveal (evil)
```

### Shared components
- `<HomeIndicator />` — iOS home bar at bottom of every screen
- `<BackNav label rightLabel onBack />` — top nav row with ← arrow
- `<GoldCTA label onClick disabled />` — gold gradient primary button (h:52, r:14)
- `<PlayerDisk color initial size />` — colored circle with Cinzel initial
- `PLAYER_COLORS` — array of 15 hex colors, indexed by seat position

### CSS utilities
- `.starfield::before` — animated star particle background
- `.text-gold-gradient` — gold gradient text fill
- `.input-ds` — dark input field with gold border
- `.screen`, `.night-overlay` — legacy class overrides (still used by some components)

### Tailwind animations (defined in `tailwind.config.js`)
- `animate-twinkle` — starfield fade
- `animate-glow-gold` — gold play button pulse
- `animate-timer-pulse` — night/day countdown glow
- `animate-red-radiate` — win/role reveal red bloom
- `animate-pulse` (Tailwind built-in) — used for sleep screen and current draw dot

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
  → Night 1 order: Poisoner → Washerwoman → Librarian → Investigator
                   → Chef → Empath → Fortune Teller → Butler → Spy
  → Other nights:  Poisoner → Monk → Scarlet Woman → Imp
                   → Ravenkeeper (if killed) → Empath → Fortune Teller
                   → Undertaker → Butler → Spy → Dawn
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

---

## BotC Roles Implemented (all 18 Trouble Brewing)

**Townsfolk (13):** Washerwoman, Librarian, Investigator, Chef, Empath, Fortune Teller, Undertaker, Monk, Ravenkeeper, Virgin, Slayer, Soldier, Mayor

**Outsiders (4):** Butler, Drunk, Recluse, Saint

**Minions (4):** Poisoner, Spy, Scarlet Woman, Baron

**Demon (1):** Imp

### Special mechanics implemented
- **Drunk** — sees a random Townsfolk role; receives that role's (potentially wrong) info
- **Recluse** — randomly registers as evil (50% per check) for Empath/FT/Investigator/etc.
- **Poisoner** — poisons one player; their info is corrupted that night
- **Monk** — protects one player from Imp kill (resets each night)
- **Scarlet Woman** — becomes Imp automatically if Imp dies with 5+ players alive
- **Ravenkeeper** — if killed by Imp, chooses any player during the 20s dawn window to learn their role
- **Imp** — can kill themselves (triggers Scarlet Woman or random minion Imp transfer)
- **Spy** — sees the Grimoire (all roles and alive status)
- **Fortune Teller** — has a permanent red herring player who always pings as Demon
- **Virgin** — if nominated by a Townsfolk, that nominator dies immediately
- **Slayer** — one daytime shot; kills the Demon if chosen correctly
- **Butler** — can only vote execute if their chosen Master votes first
- **Baron** — adds 2 Outsiders to the game during role assignment
- **Mayor** — win condition: 3 players alive, no execution (not yet enforced as win check)
- **Saint** — if executed, good team loses (not yet enforced as win check)
- **Soldier** — immune to Imp attack (partially implemented)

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

## Known Issues / Incomplete Logic

1. **Mayor win condition not enforced** — Mayor ability says good team wins if 3 players remain alive with no execution, but `endDay()` doesn't check this. Needs adding to win condition logic in `gameLogic.ts`.

2. **Saint execution not enforced** — Saint's ability (good loses if Saint is executed) is defined in `roles.ts` but not checked in `endDay()`.

3. **Soldier immunity incomplete** — Soldier is protected from Imp attack in role definition but the Imp kill logic in `resolveAllNightChoices` doesn't currently check `player.role === 'soldier'`.

4. **Butler vote enforcement** — Butler can only vote if their Master votes first. The `castVote()` function does not currently validate this constraint.

5. **Virgin nomination trigger** — If a Townsfolk nominates the Virgin, the nominator should die immediately. `addNomination()` does not implement this.

6. **FA: "Reveal Fake Artist" button logic** — In `FakeArtistRevealScreen.tsx` (voting phase), the GoldCTA "Reveal Fake Artist" incorrectly calls `skipToFAVoting()` again instead of a separate `revealFakeArtist()` function. The voting → ended transition should happen automatically when all players have voted, or via a dedicated host action.

7. **Home screen Create Game flow** — Tapping a game card goes to the "create" sub-view, but the bottom CTA is only "Join Game". Users can only create a game by tapping a game card (which is intentional UX). There is no standalone "Create" button at the bottom anymore.

8. **Solo mode** — Uses `SoloSwitcher` component (fixed top bar) to switch between player POVs. The solo player count slider (5–15) sets how many fake players are created. All logic runs normally — you simulate being each player in turn.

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

6. **Evil info stored at `nightInfoMap['evil_${playerId}']`** — Separates the evil team reveal (shown immediately) from the player's active night choice info (shown after submitting, or at dawn).

7. **Night always runs full 30s** — The early-resolve-on-all-submitted logic was intentionally removed. Players can change their mind up to the last second. Host can still manually resolve early via "Resolve Now".

8. **Ravenkeeper acts during the 20s dawn window** — Not on a separate blocking screen. Other players see their results simultaneously while the RK picks their target.

9. **Evil team reveal only on Night 1** — The minion/demon identity reveal is suppressed on subsequent nights. Checked with `isFirstNight` in `nightInfo.ts`.

10. **`displayRole` vs `role`** — `role` is the player's true role (used for game logic). `displayRole` is what shows on their phone (Drunk sees a fake Townsfolk role). Always use `displayRole` for UI, `role` for mechanics.

---

## Next Recommended Tasks

### High priority (broken/missing mechanics)
1. **Fix Soldier immunity** — in `resolveAllNightChoices` (gameLogic.ts ~line 305), the Imp kill block should check `if (target.role === 'soldier') { /* no kill */ }` before marking them dead.
2. **Fix Saint execution** — in `endDay()`, after confirming execution, check if `executedPlayer.role === 'saint'` and set `winner: 'evil'`.
3. **Enforce Mayor win** — in `endDay()`, before executing if `blockNom` is null, check if `alivePlayers.length <= 3 && mayorAlive` and set `winner: 'good'`.
4. **Fix FA reveal button** — in `FakeArtistRevealScreen.tsx` voting phase, the "Reveal Fake Artist" GoldCTA should call a proper `endFAVoting()` function in `faGameLogic.ts`, not re-call `skipToFAVoting`.

### Medium priority (UX improvements)
5. **Butler vote constraint** — in `castVote()`, check if voter is Butler and their `butlerMasterId` has already voted yes before allowing their vote.
6. **Virgin nomination trigger** — in `addNomination()`, check if nominated is Virgin and nominator is Townsfolk, then mark nominator as dead.
7. **Night order visibility for host** — the host currently sees only "N / M players submitted" during night. A display of the night order steps (who's done, who's pending) would help the host track progress.
8. **Nomination history** — completed nominations are shown but could be collapsed to a summary count to reduce scroll length on day screen.

### Low priority (polish)
9. **Animated role card entrance** — the RoleRevealScreen flip card could have a shimmer/glow on reveal.
10. **Sound effects** — dawn chime, nomination bell, death stab. PWA can use the Web Audio API.
11. **Reconnection banner** — if a player disconnects and reconnects, show a brief "Reconnected" toast.
12. **FA: vote auto-advance** — when all players have voted, automatically move to ended phase rather than waiting for host to tap "Reveal Fake Artist".
