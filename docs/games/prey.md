# Prey (a custom Clocktower script)

Decisions: #58, #61, #76. Design record: `PREY_SCRIPT_DESIGN.md`.

Third `BotcScript` value (`'prey'`), riding the **exact same** BotC engine as TB/BMR — no new
`GameType`, no new Lobby/Night/Day screen components, no new `initializeGame`/`assignRoles`
signatures. Full design record (roster history, the neuromod economy's design rationale, and the
still-undesigned tier 1/2/3 upgrade content) lives in `PREY_SCRIPT_DESIGN.md`.

**Getting in:** only from Home → All games → Prey, which creates the room with `initialScript: 'prey'`. The lobby
has no script switcher for Prey, in either direction (#61). It uses the same screens as Clocktower, on Direction A's
plain teal lamp (yellow "you", Bodoni, plain role icons), and its lobby is round 8's séance
(`components/botc/SeancePrey.tsx`, #76). 19 of its role glyphs are still to draw.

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

Tutorial: `#/tutorials/prey` (Learn to play, `docs/tutorials.md`, #567).
