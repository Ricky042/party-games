# Blood on the Clocktower (Trouble Brewing, Bad Moon Rising)

Rules engine: `src/utils/botc/` (see "Code map" at the end), `src/utils/nightInfo.ts`, `src/utils/roleAssignment.ts`.
Data: `src/data/roles.ts`, `setup.ts`, `medallions.ts`. Screens: `LobbyScreen`, `RoleRevealScreen`,
`NightScreen`, `DayScreen`, `WinScreen`, with parts in `src/components/botc/`. Prey rides the same engine: see `prey.md`.

Decisions in `docs/decisions.md` that concern Clocktower: #6–37, #58, #61, #62, #73–76, #78–91, #105, #123, #124.

## Clocktower Screens (Direction A)

- **Lobby:** "the séance" seen from above (`components/botc/Seance.tsx`, decisions #75, #76): the room code on a spirit board, a candle per seat on a velvet table, the role counts as tarot cards, the script as a deck the host taps. The seating circle is `SeatRing.tsx`. The host's script pick is written to `gameState.script` at once, so every phone sees it (#78).
- **Reveal:** the card in the pool, as big as fits; hold to see (tap shows it 5 s). The face: type label (Townsfolk/Outsider/Minion/Demon), medallion, role name in Cinzel, ability, Good/Evil chip. The card slants while held.
- **My card (HUD):** face up, no holding.
- **Night / dawn:** see `night/HANDOFF_NIGHT.md`: a seating plan (everyone clockwise from your left) instead of the circle, your seat in the pool with your choice card, info on face-up Bone cards (no hiding), dawn "news". Evil teammates with no role named show their type frame.
- **Day:** the circle (`TownOval` → `SeatingOval`) with the clock face in the pool. **Voting happens on the circle**: a dashed line from nominator to nominee, the clock sweeps the 20 s vote, checks pop on voters, the tally and Vote yes / Vote no in the tray.
- **Execution moment:** when the day ends with an execution, every phone shows "{name} is executed" on the blood sky for ~2.5 s before nightfall. Derived client-side from `executedTodayId` (no state change).
- **Private role guesses:** hold another player's token by day to pick the role you think they are; its medallion replaces their initials on every screen. Stored only on that phone, per room and per player (`src/utils/roleGuesses.ts`, #105), cleared when the room returns to the lobby.
- **Evil teammates** are ringed red with a "D" or "M" badge on an evil player's own phone, day and night (`src/utils/evilTeam.ts`; a per-phone setting, default on; #123, #124). The Lunatic sees none.
- **Logs:** the Game log and each player's night history are drawn in symbols (`components/botc/Logbook.tsx`, #89); the game-over screen has "Full story" (`Story.tsx`, #90) and "Stats" (`Stats.tsx`, #91).
- **Result:** Bone cards with medallions, 4 across (5 for 13+ players).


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
- **When the timer runs out, only forced roles get a random action**: the Butler and the Gambler (and a Cannibal who gained either), via `isForcedNightAction` and `fillMissingChoices` in `gameLogic.ts`. Everyone else who didn't submit does nothing and learns nothing that night (#73). The fill happens on the host inside `resolveAllNightChoices()`, never on each client (a client-side version raced the host and lost).
- `getPlayersForChoice(gs, playerId)` is the one source for "who can this player pick tonight", used by the picker and by the random fill (#15).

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


> Every attacking Demon, the Lunatic and the Godfather learn only who they attacked, never whether it worked (#80). Where a paragraph below describes a more detailed dawn message, #80 wins.

## BotC Roles Implemented

### Trouble Brewing (all 18)

**Townsfolk (13):** Washerwoman, Librarian, Investigator, Chef, Empath, Fortune Teller, Undertaker, Monk, Ravenkeeper, Virgin, Slayer, Soldier, Mayor

**Outsiders (4):** Butler, Drunk, Recluse, Saint

**Minions (4):** Poisoner, Spy, Scarlet Woman, Baron

**Demon (1):** Imp

#### TB Special mechanics
- **Drunk** — sees a random Townsfolk role; receives that role's (potentially wrong) info
- **Recluse** — always registers as evil, and as a random Minion to the Undertaker and Ravenkeeper; a sober Slayer's shot kills them and the game goes on (#83)
- **Poisoner** — poisons one player; their info is corrupted that night
- **Monk** — protects one player from Imp kill (resets each night); fails if drunk/poisoned
- **Scarlet Woman** — becomes Imp automatically if Imp dies with 5+ players alive
- **Ravenkeeper** — if killed by Imp, chooses any player during the 20s dawn window to learn their role
- **Imp** — can kill themselves (triggers Scarlet Woman or random minion Imp transfer, and `impOwnerId` moves to the new Imp, #86; the picker warns that choosing yourself is fatal, #85); ability fails if drunk/poisoned; target list includes dead players (killing one is a no-op, used to hide the real kill)
- **Spy** — sees the Grimoire (all roles and alive status), sorted by seating order. Always registers as good, and as a random Townsfolk to the Undertaker and Ravenkeeper; nominating the Virgin triggers her (#83)
- **Fortune Teller** — has a permanent red herring player who always pings as Demon (chosen from good players or the Spy only; never the Drunk or the Fortune Teller, #73); can choose themselves as one of their two targets (they are also a valid red herring)
- **Virgin** — if nominated by a Townsfolk, that nominator dies immediately
- **Slayer** — one daytime shot; kills the Demon if chosen correctly; one-time ability consumed when used drunk (no effect)
- **Butler** — can only vote execute if their chosen Master votes first
- **Baron** — adds 2 Outsiders to the game during role assignment
- **Washerwoman** — sees two players + one Townsfolk role (one of them is that role); true roles used (not displayRole); Spy can appear as any random Townsfolk; Drunk never appears
- **Librarian** — sees two players + one Outsider role; true roles used; Drunk shows as "Drunk"; Spy can appear as any random Outsider
- **Investigator** — when drunk/poisoned: picks two random players + random minion role (fake info)

---

### Bad Moon Rising (all 25)

**Townsfolk (13):** Grandmother, Sailor, Chambermaid, Exorcist, Innkeeper, Gambler, Soothsayer, Courtier, Professor, Minstrel, Tea Lady, Pacifist, Fool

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

**Soothsayer** (custom, replaces the Cannibal in the BMR script, decision #82) — each night except the first, may choose a player and guess their character; if right (and the Soothsayer is sober), a random living Townsfolk or Outsider (never the Soothsayer itself) dies, with the usual protections (Tea Lady, Innkeeper, Fool). The guess is used up either way, and nobody can be guessed twice (`soothsayerGuessedIds`). Feedback is only "You guessed {name} is the {character}", never whether it was right. Optional: declining is letting the night timer run out (not forced on timeout). Glyph: the speech bubble design drew for the Gossip. Until #184 its prompt was only built on the first night, so it could never actually guess.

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

**Assassin** — once per game, can kill any player at night, bypassing all protections (including Goon drunk block). A drunk or poisoned Assassin doesn't kill, but the ability is spent either way (#81). Kills Goon and still flips their alignment. Target list includes dead players (no-op if picked).

**Mastermind** — if the Demon is executed, the good team does not win that day (Mastermind activates). Uses full `isDrunk(p, gs)` check when the grace day starts. If the Mastermind becomes drunk/poisoned (or dies) *during* the grace day itself (e.g. Poisoner target that night), their trap fizzles: `endDay()` re-checks `isDrunk` on the current Mastermind before applying the grace-day loss condition (`graceMastermind` — see design decision below), so an execution on the grace day no longer force-loses the game for good.

**Zombuul** — appears dead when first killed; wakes and kills if still "alive" underneath. Target list (for its own kill) includes dead players. If executed while drunk/poisoned (any `isDrunk` source, not just individually poisoned), the fake-death passive does not activate — they just die for real, since a malfunctioning passive shouldn't still save them.

**Pukka** — poisons a player each night; the previously-poisoned player is attempted to die at the start of the following night, then the poison is cleared either way (so a saved victim — e.g. protected by the Innkeeper — isn't left permanently poisoned). Target list includes dead players. If Pukka is blocked (Exorcist) or drunk, nothing resolves that night: no new poison is applied, and the previous victim isn't attempted either — the poison simply carries over to whenever Pukka next acts normally, sober.

**Shabaloth** — kills two players each night. Revival candidates are both of the *previous* night's targets, dead now, regardless of whether they died from that attack or were already dead when targeted as a decoy (including a dead minion teammate deliberately "eaten" for a chance to bring them back). Kept rare on purpose: `SHABALOTH_REGURGITATION_CHANCE` (20%) per eligible night — one roll overall, not per-candidate; a success then picks uniformly among the eligible dead targets — hard-capped at `SHABALOTH_MAX_REGURGITATIONS` (1) per game. **Minion bonus**: if a revival turns out to be a Minion, `shabalothMinionRegurgitated` flips true, which unlocks exactly one additional revival for the rest of the game at a higher `SHABALOTH_MINION_BONUS_CHANCE` (35%) — but that bonus attempt's pool is filtered to Townsfolk only (`ROLES[...].type === 'townsfolk'`), so it can't chain into reviving another Minion. A revived player regains use of a once-per-game ability already spent (Courtier/Professor/Assassin/Cannibal's currently-gained once-used ability) — first-night-only/"start knowing" abilities (Grandmother's grandchild, Godfather's outsider list) are *not* re-triggered on revival, a known limitation. Target list includes dead players — a classic way to obscure which of the two kills is real.

**Po** — can attack 0 players one night, then attack 3 players the next night. Target list includes dead players. Passing without submitting on a normal night is what charges the 3-kill night. Nothing is filled in for Po at timeout any more (#73), so a charged night left unsubmitted is not auto-filled.

**Lunatic** — mimics the demon type the real demon actually is (`roleAssignment.ts` sets `displayRole` to match). Their kills never land. Like every attacker, they are told only "You attacked {names}" at dawn, never whether it worked (`attackedLine`, #80), so they can't tell they aren't the Demon. When mimicking Po, the Lunatic's own 1-vs-3-target charge state is tracked separately (`lunaticPoSkippedLastNight`) from the real Po's (`poSkippedLastNight`) — if the Lunatic attacked on Night 1 but the real Po waited, the Lunatic still only gets 1 target on Night 2, not 3. Minions never see the Lunatic in their evil reveal — only the real Demon is told who the Lunatic is (a distinct "here's your decoy" reveal, not a teammate-role leak). Their own fake "evil reveal" now shows a set of *fake* minions (random other players, names only, no roles) sized to match the real minion count in this game, so it looks the same shape as a real demon's reveal — previously it showed zero fake minions regardless of how many real ones existed. Their fake "bluffs" are also independently random (any Townsfolk/Outsider role, not restricted to roles absent from play) rather than reusing the real demon's actual `demonBluffs` — none of this Lunatic-facing data is real information, so it's generated fresh and unconstrained.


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

Later additions (see `src/types/game.ts`): `gameId` (set by `initializeGame`, used by stats, #91), `nightTruth` (who was poisoned or drunk each night, shown only in the end-of-game story, #90), `pacifistUsed` (`pacifistMissedAttempts` is kept but unused, #81), `soothsayerGuessedIds` (#82), and Prey's `nightmareTieCandidateIds`.

## Rules to keep when changing the engine

- **Never write `undefined` to Firebase.** `field: cond ? x : undefined` makes the whole write throw, and the host's timer retries it for ever, so the game freezes at night with no error (#23). Build two object literals instead.
- **A value computed during `endDay()` must be passed on explicitly.** `{ ...gs }` only carries the state from before the execution; every `gsForNight` and every return needs the new values (#25, #37). The same goes for `startNight()`: compute before you call what reads it (#26).
- **Never look up `ROLES[player.role]` for a Cannibal**; go through `gs.cannibalRoleId` (#21). The Cannibal is defined but no longer dealt (the Soothsayer took its place, #82).
- **Use `isDrunk(player, gs)`** for every drunk or poisoned check, never `player.poisoned` alone.
- **Protection is the `protected` flag.** `attemptKill` checks it first; don't invent a second protection field (#32).
- **A Bad Moon Rising branch must not fall through to Trouble Brewing logic**: guard the fallback with `gs.script` (#29).
- **Lunatic state that lasts across nights is tracked apart from the real Demon's** (`lunaticPoSkippedLastNight`, #20).
- **`role` is the truth, `displayRole` is what the phone shows** (#10). Washerwoman and Librarian use `role`.
- **Player lists at night are in seat order** (`sortBySeat`, #22), because people match names to who is sitting where.
- **Information the real game hides stays hidden:** evil players learn who their team is, not their roles (#16); the Innkeeper and Sailor never learn who is drunk (#17, #27); the Exorcist and Gambler get no confirmation (#34, #35).

## Known gaps

1. The host sees only "N / M players submitted" at night; there's no night-order view.
2. No "Reconnected" toast, though presence is tracked.
3. The Cannibal's once-per-game / poison / role-gain logic has never had a dedicated playtest (and the role is no longer dealt).
4. The end-of-game story marks information as possibly false; it doesn't record the true answer (#90).
5. Joining late (travellers) isn't built.
6. Seen in the design previews (2026-10-26): a sent night choice card clips its label at 375 wide ("eck Priya and"); the role picker's long names (Grandmother) touch their tile's edge.

## Code map (`src/utils/botc/`)

`src/utils/gameLogic.ts` re-exports the public functions, so screens import from there as before.

| File | Holds |
|---|---|
| `setup.ts` | `initializeGame`, `resetToLobby` |
| `nightChoices.ts` | `buildNightActors`, `getPlayersForChoice`, `isForcedNightAction`, the random fill at timeout |
| `night.ts` | `startNight`, `resolveRavenKeeper`, `endNight`, `proceedToNight` |
| `resolveNight.ts` | `resolveAllNightChoicesInner` (every script's night, in night order), `resolveImpKill`, `attackedLine`, the Shabaloth and Tinker constants |
| `day.ts` | the Moonchild's curse, nominations, `castVote`, the vote, `endDayInner` (the execution), the Slayer |
| `win.ts` | `checkWinConditions`, `checkSaintExecution`, `tryScarletWoman` |
| `prey.ts` | Prey's neuromod economy |
| `moves.ts` | the public moves that also write the Game log: `resolveAllNightChoices`, `addNomination`, `resolveVote`, `endDay`, `slayerShoot`, `resolveMoonchildRevenge` |
| `shared.ts` | `shuffle`, `cleanEntry` |

Inside `resolveAllNightChoicesInner`: clear last night's poison → the Goon → the Poisoner → the Prey block → the Bad Moon Rising block → Trouble Brewing's kills and information → the result shown to each actor.

Tutorial: `#/tutorials/botc` (Learn to play, `docs/tutorials.md`, #567).
