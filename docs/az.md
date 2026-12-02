# War of Light: the self-play framework "az"

Planned 2026-12-01 by an Opus Plan agent, approved by the user the same day. A new training framework for the War of
Light bot, beside the PPO runs in `docs/ml.md` (which it does not touch): Expert Iteration with a Gumbel search as the
teacher, from random weights. Read `docs/ml.md` and `docs/sim.md` for the engine, the v4 net and the sim harness.

## The user's rulings

- **Reset fully**: random weights; no Master, earlier champion or hand-written habits in training.
- **Leave the app's bots untouched and working.** Nothing goes into the app without a new yes. The app never imports
  `src/utils/dc/az/` or `src/sim/dc/az/`.
- **Look-ahead is the teacher.**
- **The PC trains only while the user is away** (it is their only computer). Keep it awake while training (the screen
  may sleep). A Windows scheduled task at logon resumes training after a reboot: yes, but create it only once the
  idle-only operations (S9) exist.
- **Spend nothing**: the user's own PC, A: drive; a rented machine later only with a yes.
- **Mostly 4 and 5 players** (about 90% of training).
- **The TypeScript engine stays the only copy of the rules.** War of Light rule and card changes are followed
  automatically (warm start on rules changes).
- **About 1-2 s a move on a phone**, eventually.
- **The long run only if a small trial beats PPO from the same blank start.**

## The plan

**Teacher: Expert Iteration with a Gumbel search over the current decision only** (Danihelka et al. 2022).

- Root: the net's logits over the legal options, lookalikes merged; m = min(options, 8) candidates by Gumbel-top-k;
  sequential halving of n simulations over ceil(log2 m) rounds, ranked by g + logit + σ(q̂), σ(q) = (50 + maxN) · 1.0 · q.
- One simulation of candidate a: a world consistent with what the seat knows (`redactFor` in
  `src/utils/dc/ml/moment.ts`, then `guessWorld` in `src/utils/dc/ml/search.ts`), apply a, continue with the net greedy
  from each actor's own View (the seat's later decisions and the foes' answers) to the end of the current turn or D
  decisions (D = 0: one step); the leaf is the seat's win share from the value head, or the real share if the game ended.
- Candidates still in a round share worlds (common random numbers). No chance nodes (each simulation has its own world).
- Target π' = softmax(logits + σ(completedQ)) over all legal options; options not tried get the root's mixed value.
- The move played is the halving's winner; the Gumbel noise is the exploration; evaluation and the app use g = 0.
- Value: a per-seat win-share softmax, the seat first; opponents are modelled by the policy.

**Targets and bootstrapping.** Value = the final share vector on recorded rows. Side heads (never in the utility):
final VP per seat / 30 (weight 0.1), turns left / 100 (0.05), Super-Villains beaten per seat (0.05). Only searched
decisions are recorded (playout cap randomisation: p ramps 0.1 → 0.25 over the first 2 machine-hours); skip one-option
decisions and top prior > 0.97. Stalls (cap 6000 moves / 200 turns) are scored by the rules' own scoring (`scoresOf` in
`core.ts`), not 0. Opponents: 80% the current net, 20% snapshots. Commander draft on in every game. Players: 2p 5%,
3p 5%, 4p 45%, 5p 45%.

**Speed work, ranked** (S3 and later): power-throttling opt-out; pure-net seats; trim `st.log` in actor and search
states to the current turn; `checkEvery` for runGame's invariant checks; an f32x4 + FMA WASM kernel for actors;
value-only leaf encode and world reuse; encoder allocations; node flags; engine hot paths (each engine change proven
by identical seeded games). No batched GPU inference for now.

**Encoder v5** (S4, `src/utils/dc/az/encode.ts`; the v4 files are frozen): cards by features; new zones (Agent Orange's
hoard and stolen-from, trophies, weapons, destroyed); new globals (tithe, wlGot, Line-Up age, the pending prompt, the
attack thread, `turn.mem`, every `WL_RULES` constant normalised); spare slots (G = 256, K = 16); `coverage.ts` classes
every state key public | own | hidden | irrelevant with `satisfies Record<keyof ...>`, plus sensitivity tests.
**Net v5**: card MLP 304 → 256 → 256 → 96, trunk 256 + 2 residual blocks, option head with mean-of-options mixing, value
and side heads, about 2M parameters (2.34M as built, S5). Warm start on rules changes.

**Trial** (S11): AZ against PPO from the same blank start, encoder, net and seeds, 12 active machine-hours each in 1 h
blocks; raw-net head to head, 2000 deals each at 4p and 5p, both directions; pass: AZ − PPO ≥ +30 Elo with the lower
bound > 0; one 12 h extension if inconclusive. **Champion rule**: paired deals 3000/3000/300/300 at 4/5/2/3p weighted
.45/.45/.05/.05; crown if the weighted lower bound > 0 and no count below −30; an A/A test. A fixed benchmark panel
(Master, Hard, E0), an occasional exploiter and mined test positions (neither gates).

**Operations** (S8, S9): `ml/wolaz/`, `tools/az/az.cmd start|stop|pause|resume|now|status`; idle-only (10 min without
input; suspend the processes within about 2 s of input; hard stop after 20 min of presence), keep-awake while running,
the power-throttling opt-out on every child; run root `A:\claude-work\az\runs\`, status `A:\claude-work\az\STATUS.md`,
25 GB cap; training from its own worktree `A:\claude-work\wol-az` with its own `npm ci` (never junction
`node_modules`); it holds the mutexes `Global\WolAz` and `Global\WolLeague` so the old ppo5 run and its caretaker stay
out; it never touches `sim-out/ml/PAUSE` or the old run. Disk and crash safety reuse `wolml.saves` / `wolml.procs`
read-only.

## Build order

| Step | What | State |
| --- | --- | --- |
| S0 | `vite.config.ts` ignores `**/sim-out/**` only (never `**/ml/**`: app code lives in folders named ml) | done |
| S1 | `src/sim/dc/az/bench.ts`: M1 microbenchmarks, M3 throughput | done (below) |
| S2 | `src/utils/dc/az/search.ts` (Gumbel, paired worlds, π'), brain, walker; M2, M4, M5; gate G1 | done (below) |
| S3 | speed: log trim, checkEvery, node flags | done (below) |
| S4 | encoder v5 + coverage | done (below) |
| S5 | net v5 in TS and PyTorch with parity, then the f32 kernel | done (below) |
| S6 | walker / actor / WLS2 shards | done (below) |
| S7 | trainer (az and ppo modes) | done (below) |
| S8 | loop + status + commands | done (below) |
| S9 | idle control | done (below) |
| S10 | gates + benchmark | done (below) |
| S11 | trial | |
| S12+ | the long run | |

**Gate G1** (after S2): search beats raw E0 by ≥ +40 Elo pooled over 4p and 5p with the lower bound > 0 at n ≤ 32, and a
searched decision costs ≤ 25 ms on one worker. A pass is confirmed on fresh seeds.

## S1 and S2 as built (2026-12-01)

Files (sim and training only; nothing in `src/utils/dc/ml/`, `src/data/ml/`, `ml/wolml/` or `tools/ml/` changed):

- `src/utils/dc/az/brain.ts`: the `Brain` interface (read a decision from the seat's sight, merge lookalikes, logits,
  value with the seat first) and `netBrain`, the adapter for the v4 net (E0 now; v5 gets its own adapter).
- `src/utils/dc/az/walker.ts`: netBot's walker copied (not shared), handing the chooser the whole point (room, seat,
  ask with the picks so far, raw choices); `greedyChooser` (netBot's greedy pick exactly); `stepRoom` (one step of the
  room in runGame's order, every actor from its own sight).
- `src/utils/dc/az/search.ts`: `gumbelSearch`, `simulate`, `playOn`, `leafValue`, `searchBot`. A part-made answer's
  candidate is finished greedily before the answer is applied. A candidate the guessed world refuses scores the root's
  value (never seen in the measurements). While an answer waits on someone else, a turn move is the net's own (runGame
  asks for it and may throw it away).
- `src/utils/dc/az/worlds.ts`: `worldFor`, the search's worlds (below, "A leak found in review").
- `src/utils/dc/az/search.test.ts`: the walker plays raw E0 move for move; hidden-card and hidden-prompt invariance;
  seeded determinism; π' is a distribution; a winning move found on a random net; whole searched games with no refused move or answer.
  `AZ_SLOW=1` adds 5p and the Firebase round trip.
- `src/sim/dc/az/bench.ts`: M1-M5, bundled to `A:\claude-work\az\bundle\bench.mjs` (commands in its header). Output under
  `A:\claude-work\az\` (`bench/`, `m4/<run>/` with `results.jsonl`, resumable, and `summary.md`).

### Measurements (i7-12700F, 2026-12-01; files in `A:\claude-work\az\bench\` and `A:\claude-work\az\m4\`)

**M1, one worker, µs a call** (E0 greedy games, 15 states a stage; FastNet on WASM):

| players | stage | state KB | clone | legalMoves | options | read (viewOf + publicOf + decision) | context | logits | value | guessWorld | apply play | apply buy | apply end | apply answer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | early | 14.0 | 22 | 13 | 6.1 | 84 | 20 | 54 | 26 | 57 | 34 | 23 | 38 | 81 |
| 4 | mid | 14.9 | 24 | 15 | 9.1 | 151 | 26 | 45 | 27 | 56 | 44 | 25 | 54 | 108 |
| 4 | late | 15.1 | 24 | 22 | 8.5 | 177 | 27 | 48 | 33 | 58 | 41 | 26 | 55 | 82 |
| 5 | early | 14.4 | 24 | 9 | 7.3 | 93 | 21 | 38 | 24 | 47 | 35 | 24 | 49 | 57 |
| 5 | mid | 15.5 | 28 | 15 | 7.8 | 152 | 27 | 60 | 29 | 52 | 41 | 27 | 52 | 95 |
| 5 | late | 15.8 | 25 | 18 | 9.3 | 197 | 33 | 52 | 35 | 47 | 41 | 24 | 42 | 73 |

viewOf and publicOf are 3-5 µs each, so **the v4 encoder (`decision`) is the biggest single cost**, more than the whole
forward pass. The state's log is already capped at 120 entries by the engine, so clone is cheap (about 25 µs).

**M2, one worker, a searched turn move at n = 16** (5p; 4p within 10%, except D = 0 at 4.1 ms): decisions left in the
turn 11-13.

| depth | ms a decision (mean) | p90 | ms a simulation |
| --- | --- | --- | --- |
| 0 (one step) | 6.8 | 10 | 0.44 |
| 1 | 14.6 | 21 | 0.95 |
| 2 | 21.7 | 31 | 1.41 |
| 3 | 27.7 | 41 | 1.80 |
| turn's end | 91 | 235 | 5.9 |

**M5, standard error of the q̂ difference of the two likeliest moves** (median over 60 positions, to the turn's end):
paired worlds 0.0004-0.0009 at 4-64 worlds; different worlds 0.006 (4), 0.005 (8), 0.004 (16), 0.0027 (32). Common
random numbers cut it 5-12×.

**M3, pure-net self-play (E0 sampling, 4p and 5p in turn), 40 s each:**

| workers | throttling opt-out | games/s | games/h | per worker | CPU share a worker |
| --- | --- | --- | --- | --- | --- |
| 1 | off | 1.34 | 4,811 | 1.34 | 1.12 |
| 1 | on | 2.30 | 8,273 | 2.30 | 1.15 |
| 8 | off | 3.33 | 11,994 | 0.37-0.46 | 0.53-0.55 |
| 8 | on | 12.51 | 45,038 | 1.51-1.63 | 1.15-1.19 |
| 12 | on | 13.72 | 49,396 | 1.07-1.22 | 1.14-1.18 |
| 16 | off | 3.05 | 10,995 | 0.16-0.23 | 0.28-0.32 |
| 16 | on | **13.91** | **50,086** | 0.80-0.92 | 1.08-1.11 |
| 18 | on | 13.84 | 49,822 | 0.71-0.83 | 1.02-1.05 |
| 20 | on | 13.57 | 48,858 | 0.62-0.74 | 0.92-0.98 |

**Without the opt-out, Windows throttles every worker started from a background shell** (EcoQoS): about 3 games/s
whatever the count, each worker getting a quarter to a half of a core. With it (`SetProcessInformation`,
ProcessPowerThrottling, execution speed off, applied to each child by PID from PowerShell; no npm dependency), 16
workers are best and 12 already reach 99% of that. Per-worker spread stays narrow (within about 15%), so no worker is
stuck on efficiency cores. The old ppo runs' actors were probably throttled the same way (not checked).

**M4, E0 + search (g = 0) at one seat against raw E0 at the others.** Each deal is also played all raw; the paired
difference at the same seat gives the Elo (`eloOf` as in `evalStats.ts`). An A/A check (the az walker with the greedy
chooser) reads exactly 0 on every deal; on the same games the unpaired estimate swung −79 / −141 over 40 deals.

| run | deals 4p / 5p | 4p Elo [95%] | 5p Elo [95%] | pooled | ms a searched decision (16 workers busy) |
| --- | --- | --- | --- | --- | --- |
| n 16, D 0, seed 7001 | 2000 / 2000 | 19 [−2, 38] | 15 [−9, 36] | 17 [1, 32] | 10-11 |
| n 32, D 0, seed 7001 | 1000 / 1000 | 17 [−13, 44] | 19 [−14, 49] | 18 [−3, 39] | 17-19 |
| n 16, D 2, seed 7001 | 2000 / 2000 | 49 [30, 68] | 47 [26, 66] | 48 [34, 62] | 31-34 |
| **n 16, D 2, seed 7101 (fresh)** | 2000 / 2000 | 40 [19, 59] | 43 [23, 63] | **41 [27, 56]** | 26-29 |

No refused simulation in any run. Stalls: none, except 2 searched 5p games on seed 7101, which counted as a share of 0
for every seat (`sharesOf` found no scores on a cut-off game; fixed in S6). Under 1 Elo either way.

**Gate G1: passed, narrowly**, at n = 16 and D = 2: +41 Elo [27, 56] on fresh seeds (+48 on the seed D was picked on),
at 21.7 ms a searched decision on one worker. More simulations did not help at D = 0; looking two decisions past the
candidate did. The pass is just over the line: the fresh-seed interval runs from 27 to 56, so the true gain may be
under 40.

**Throughput estimate at p = 0.25, n = 16, D = 2** (16 workers, opt-out on): a game of raw play costs a worker about
1.15 s (M3); every seat makes about 760 searchable decisions a game (4p 4 × 181, 5p 5 × 160, from M4), so p = 0.25
searches about 190 of them, at about 30 ms each with 16 workers busy (M4), 5.7 s. About 6.9 s a game per worker:
**about 8,400 games and 1.6 million policy targets a machine-hour**. At D = 0 it would be about 17,700 games and
3.4 million targets, from a weaker teacher. A blank net plays longer games and is never "sure" (no skipping), so the
first hours will be slower than this.

**A leak found in review, after those runs** (fixed in `src/utils/dc/az/worlds.ts`): `guessWorld` leaves a room's
prompts as they are, so a seat searching its own answer while others were also asked (an Attack on several targets) saw
their real Defense cards in every simulation. `worldFor` now renames the other seats' prompts to the world's cards and
takes back their unsettled answers; every search world goes through it. About 13% of search points had another seat's
prompt or answer in the room (200 E0 games). The runs in the table and the pass above had the leak.

**G1 measured again with the fix** (n 16, D 2, the same 4,000 deals as seed 7101, 16 workers,
`m4\n16-d2-s7101-fixed`): 4p 41 [21, 60], 5p 43 [23, 63], **pooled +42 Elo [28, 56]**: passed, still narrowly. The
leak was worth nothing measurable: 149 (4p) and 202 (5p) of 2,000 games played differently, and the search seat's mean
share went 0.307 to 0.309 (4p) and stayed 0.248 (5p). A searched decision took 31-34 ms with 16 workers busy, against
26-29 before; the one-worker cost (21.7 ms) was not measured again.

**Found while measuring (for the next steps):**

- Searching to the turn's end costs about 4× the 25 ms budget on the v4 encoder (11-13 decisions left in a turn, each
  an encode and a forward pass). D = 2 is the setting that fits. S3-S5's speed work (encoder allocations, value-only
  leaf encode, the f32 kernel) is what would make deeper searches affordable.
- runGame asks the turn's bot for its move even when an answer then goes first and the move is thrown away. The search
  bot therefore doesn't search a turn move while an answer is waiting on someone else (the net's own move); the S6 actor
  should not use runGame's loop as it is.
- σ is used on raw win shares, as planned (no min-max rescaling of q as mctx does). Differences in q̂ are a few
  hundredths, so σ moves logits by about 1-3: a mild target. Worth trying rescaled q in the trial if π' turns out too
  close to the prior.
- Hidden information: the invariance tests cover what `redactFor` and `guessWorld` redeal (foes' hands and decks, own
  deck under the known top, main deck, hidden Super-Villains, the engine's seed) and other seats' prompts and answers.
  Not re-dealt: card lists inside a prompt's continuation data and the queue. Anything else hidden in the state is for
  S4's `coverage.ts` to find.

## S3 as built: speed (2026-12-01)

No game changes: seeded games hash the same before and after. Self-play is about 21% faster and a searched decision
about 12% cheaper.

Changes:

- `src/utils/dc/trimLog.ts`: `trimLog` cuts a room's log to the current turn. `logCount` stays (the dice come from it).
  Nothing in the engine's rules or the v4 encoder reads an older entry, and trimming takes about 40% off a room (15.0
  to 8.9 KB; a clone 24 to 12 µs). The app's screens do read further back, so it is for simulations only (it sits
  outside `az/` because the sim harness imports it and the app's dev lab imports the harness).
- `worlds.ts`: every search world is trimmed. `runGame`: `trimLog` (off by default; the record's log stays whole) and
  `checkEvery` (checkState every k-th move and on a game's last by the rules, not on a game cut off by a cap or stall;
  default 1, 0 never). The S6 actor should use both.
- `src/data/dcCards.ts` (the app's too): `dcCard` looks a `wl` id up in War of Light first (one Map read, not four).
- `bench.ts`: m1 and m2 now opt their own process out of throttling; m3 plays with the log trimmed and `checkEvery` 50
  (`--no-trim --check-every 1` for the old way); new `prof selfplay|search` for CPU profiles.

Proof: `golden.test.ts` hashes every state of seeded games (what Firebase is sent and reads back, every Undo on offer)
for War of Light and the other DC sets at 2-5 players, pure-net games and searched decisions, into `golden.json`,
recorded on the old code and identical on the new. It runs only when asked, since any rules or card change moves the
hashes: `AZ_GOLDEN=record npx vitest run src/sim/dc/az/golden.test.ts` on the code as it is, then `AZ_GOLDEN=1` after
the change. It plays with runGame's defaults, so trimmed self-play (`trimLog`, `checkEvery` 50) is proven by
`trim.test.ts` instead, which always runs: War of Light games play the same trimmed as whole, the 4 and 5 player
champion games to their end.

**Self-play (M3: E0 sampling, 4p and 5p, opt-out on, 40 s):**

| workers | games/s before | after | per worker at 16 |
| --- | --- | --- | --- |
| 1 | 2.29 | 2.79 (+22%) | |
| 16 | 13.74, 13.83 | 16.77, 16.69 (+21%; about 60,000 games/h) | 0.86 to 1.05 |

**A searched turn move (M2: one worker, n = 16, mean ms):**

| depth | 4p before | after | 5p before | after |
| --- | --- | --- | --- | --- |
| 0 | 4.04 | 3.59 | 3.86 | 3.42 |
| 2 | 12.06 | 10.74 (p90 15.6) | 11.87 | 10.38 (p90 16.1) |

The "before" here is the S2 code measured again with the process opted out, and D = 2 reads 12 ms, not the 21.7 ms in
the S2 table: that M2 run was not opted out and was most likely throttled part way. G1's 25 ms budget has more room
than it showed. The M4 costs (26-34 ms with 16 workers busy) were opted out and were not measured again.

Where the gain comes from (one process, 25 s runs): self-play 2.21 games/s before, 2.34 with the card lookup alone,
about 2.5 with it and either the log trim or `checkEvery` 50, 2.71 with all three; searched decisions 11.8 ms before,
10.9 with the log trim, 10.4 with the lookup too.

Tried and dropped:

- Node flags: `--maglev` changed nothing; `--max-semi-space-size=64` gave about 4% on one process and 1% (noise) at 16
  workers. None is used.
- `copyJson` rewrites: spread was slower, for-in and slice within noise. Taking strings without a call made a clone
  4-8% faster, about 0.5% overall: not worth an engine change.
- An indexed loop in `vpOf` (about 0.2% overall) and a binary insertion sort for the view's `owned` (about 1%, in the
  app bots' view).

Left for later steps: the v4 encoder is still the biggest cost (S4 replaces it); the view's `vp` (`scoresOf`) was about
a tenth of both profiles before S3, so encoder v5 should ask for it no more than it needs.

## S4 as built: encoder v5 and the coverage registry (2026-12-01)

Files, all under `src/utils/dc/az/` (sim and training only; the app imports none of it):

- `cards.ts`: the card table. Every War of Light card (main deck, Black Lantern backs, Super-Villains, commanders) and
  the starters (punch, vulnerability, weakness, the WL VP token), de-duplicated; a hero maps to its commander's row. A
  row is `CARD_DIM` = 304 numbers: 64 plain (57 used) and 240 hash buckets.
  - Plain: the type one-hot, cost, VP (and VP-is-null), copies, colours, attack, defense, ongoing, Super-Villain, Black
    Lantern back or front, has a `wl` tree, commander, stays in play, Rise, unavoidable, Undying, Dredge, the
    Devour/Delirium/mill/Undying number keys, the VP kinds, double, `use` and `use.any`, the counts of `on`, `pile`,
    `fx`, `madness`, `defend` and `fa`, and the Black Lantern back side's cost, VP and Undying.
  - Buckets: the card's `wl` tree walked into signed FNV buckets at two grains (each full path, and each op with its
    field) plus the section keys; the back side hashed apart (prefix `bl`). A card with no `wl` tree, each
    Super-Villain and each commander also gets a bucket from its id. `label` and `role` are left out (prose).
  - So a card is its data: a changed card moves its row at once, and a new card means something from its first game.
- `encode.ts`: `encode(st, pid, ask, choices) → { keep, enc }` (the brain's `read`), `encBytes`, `manifest()`.
- `coverage.ts`: every key of `DcState`, `DcPlayer`, `DcTurn`, `DcPrompt`, `DcAnswer`, `DcPending`, the continuation,
  `DcThread`, the borrowed entry, every `DcOp` key, `DcCard` and the `wl` tree, classed `public`, `own`, `hidden` or
  `irrelevant`, each table checked with `satisfies Record<keyof T, Cls>`. A new engine field fails the type-check until
  it is classed. `encode.test.ts` then changes every public and own key (its `MUT` table must name every one) and
  checks the encoding moves, and changes the irrelevant ones and checks it doesn't.
- `testkit.ts` (tests only): the seeded decision points of E0 games at 2-5 players, and `rehide`, which deals again
  everything a seat can't see.

### The input (v5)

Sizes: `G` 256 globals, `SEATS` 5 × `S` 40 per-seat facts, card tokens (up to 1024) with `E` 13 extras in `Z` 64
zones, options (up to 512) with `K` 16 numbers and `NK` 48 kinds. Every block has spare slots for later cards and
rules. `manifest()` gives the version (5), the sizes, the card count, `CARD_HASH` (the table's rows) and `rulesHash()`
(WL_RULES as they stand); a model is trained against one manifest.

```text
Enc = {
  glob    Float32[G]                globals (blocks below)
  seat    Float32[SEATS × S]        the deciding seat first, then clockwise; empty seats all 0
  tokCard Uint16[nTok]              a card-table row per token
  tokZone Uint8[nTok]               its zone
  tokX    Float32[nTok × E]         its extras
  optKind Uint8[nOpt]               the option's kind
  optCard Uint16[nOpt × 2]          up to two cards it names (0 none)
  optTok  Int16[nOpt × 2]           the tokens they are (the first of a run of lookalikes), or -1
  optNum  Float32[nOpt × K]         its numbers
}
keep: the index of each option shown (lookalikes merged: the same kind, cards, tokens and numbers)
```

Tokens are sorted by (zone, card, extras), so no hidden order can show through their order.

**Globals (offset/size):** game 0/20 (players, round, the end's clock, draft, Super-Villain stack, main deck and
Line-Up sizes, open slots, destroyed) · turn 20/44 (Power, the turn's counts and flags, `wlGot`, banked Power, the base
set's flags too) · `turn.mem` 64/17 · superVillain 81/42 (which one, and his passive's counters: the tithe, tallies,
Anti-Monitor's health, Krona's clock) · supply 123/7 · prompt 130/56 (the seat's own prompt: kind, min, max, counts,
asker, verb and prompting card, what is picked so far) · cont.data 186/16 (a hash of `{by, data}` of every pending the
seat is in, 48 leaves each; `answers`, `logN` and `atk` skipped) · threads 202/25 (the main and bg pendings, the
queues' lengths and a hash of their ops, 64 leaves) · rules 227/20 (each WL_RULES number over its v5 value,
`RULE_SCALE`; a new rule fails the type-check until it has one). 247 of 256 used. The named blocks are `LAYOUT`.

**Per seat (38 of 40 used, `SEAT`):** present, kicked, isTurn, first, moreTurn, VP, VP gap to the seat, hand, deck,
discard, Crypt (size and cost), Delirium types and pile types, Delirium less, locations, cards owned, WL VP, trophies,
beat, pass VP, banked Power, commander tax, commander KO'd, hero down, commander in play, call cost, damage, last Power,
known top (the deciding seat's only), Super-Villain extra, draft position, has a hero, waiting, waiting to defend,
answered, targeted, commander stolen.

**Zones.** Per seat s (0 the deciding seat, 9 each at s × 9): 0 hand (a foe's hand and deck as one pool: the cards are
hidden, the counts are not), 1 deck under the known top, 2 known top (with its order), 3 discard (the top card
flagged), 4 Crypt, 5 in play, 6 trophies, 7 the hero's commander card (control flag when in play), 8 played this turn.
Shared: 45 Line-Up (age rank), 46 main deck (a multiset), 47 destroyed, 48 the Super-Villain on top, 49 the unseen
Super-Villains (one pool), 50 Agent Orange's hoard (from which seat), 51 borrowed, 52 the seat's prompt's asker card,
53 shown cards, 54 cards in the seat's prompt it can't otherwise place and the draft pool, 55 and 56 cards in the main
and bg queues, 57 the asker cards of other seats' prompts, 58 the answers the seat asked for and was shown (each
foe's first card, from which seat: below).

**Extras (`X`):** evolve (a Black Lantern back's counter), weapon, dark, order, top, inPrompt, picked, gained, mem
(the turn's memory names this card: its count, up to 3, over 3; visible cards only), from (whom it was stolen from, or
whose), control, returns, lent (a borrowed instance, marked on every token it has, from `turn.borrowed` and
`turn.wlBorrowed`).

**Engine keys.** `turn.mem` keys, and any Firebase key, write an instance's `#` as `_` (bn.ts `memKey`: `u:wlOdym_0`,
`t:wlcAtom_p1:0`). `memInst` reads one back (a card id, `_`, the rest), so the memory marks the card's token and its
hash names the card as every hash does: a card the seat can place by its id, a commander by its id and its seat from
the deciding one (`wlcAtom@s2`), a seat as `s<place>`, anything else as `?`. Object keys inside step data and the
queues go through the same reading (none seen in seeded games carries one, but a key may name a seat).

**What the asker is shown.** The app lays out for the seat that asked (the pending's `cont.by`, while it isn't asked
itself) each foe's answer as it comes: "Blocked it with X", "Discarded X", "Put X on top" (DcGameScreen's answer band,
its first card only). The encoder reads that card for the asker (zone 58, `from` its seat) and for no one else;
`coverage.ts` classes `DcAnswer.cards` as `own` for this. The option an answer picked and any card after the first
stay hidden.

**Option kinds (`KIND`):** play; buy (Line-Up, Super-Villain, kick, own Crypt, a foe's Crypt, other); Riddler; cycle;
end; answer move; pick; stop; the option prompts' kinds (card, hero, number, all, trophy, weapon, seat, and 8 hashed
slots for others); Undying; call; use; the passive's feed, strike and other; Rise and Rise-with-pay; Dredge; 6 hashed
slots for other abilities. **Numbers (`NUM`):** price, has price, Power after, stop, value, index, pick, evolve,
weapon, dark, order, owner, pay (3 of 16 spare).

### The worlds fix

`hidePrompts` (worlds.ts) handed a search world another seat's real cards where the seat can't see them: the
continuation data of a foe's step (a foe's surveil holds the top of its deck as `top` and `rest`), answers given
without a prompt, and the main and bg queues. It now maps each foe's real hand[j] and deck[j] to the world's hand[j]
and deck[j] (skipping cards shown in the seat's own prompts) and renames them inside arrays in all those places. Single
fields such as `data.src` are public and keep their names. On 18 decision points that carry such cards, the old code
built a different world for a different deal of the hidden cards at 14, the new one at none. `worlds.test.ts` checks
it; the S2 search tests still pass.

Renaming by place is right for a prompt that lists a whole hidden hand, the top of a deck or public cards, and wrong
for one whose rule lists part of a hand: a world could offer a card the rule never allows. `ruledCards` rebuilds those
from the world's own hand by the rule. In War of Light they are a foe's `destroyHighest` (Krona's First Appearance: the
cards of the highest cost) and an Ongoing ability paid by discarding a card of one type (`use`, `cost.type`; no card
has a type there yet). A scan of every foe prompt in 16 seeded games at 2-5 players found no other kind; Blackest
Night's Mount Justice, Iceberg Lounge and Nekron filter the same way but aren't War of Light cards, and would be renamed
by place (the least wrong fallback: the same number of cards from the same places). `rehide` (testkit.ts) rebuilds
them the same way, so the rooms it deals are legal.

An answer the seat asked for and was shown (above) now stays in its worlds, not taken back: its card is put in the
world at the place it held in the real hand (or deck), swapped with whatever the world dealt there, so the piles hold
the same cards and the answer names a card where it is. Its prompt keeps that card on offer even where the world's hand
would rule it out (Krona's highest, when the world dealt a costlier card: the least wrong of the choices). Answers to
anyone else are taken back as before.

### Speed

On the 4,445 decision points of one E0 game at each of 2-5 players: v5 125 µs a decision, v4 128 µs, on the same
states. `scoresOf` (VP) is about 22 µs of it. The scratch arrays are allocated once; a call allocates only its compact
output.

### Judgement calls

- **The log is not read.** Everything the rules need of the past is in the turn, `turn.mem` or the players; the log
  repeats it as prose, and actors and worlds trim it anyway.
- **What a seat once saw and the engine forgets is not expressed.** A card seen in a foe's hand, then shuffled away, is
  hidden again, as `guessWorld` treats it. Remembering it would need a memory the net doesn't have.
- **Prompt text and option labels are not read** (prose); the prompt's kind, verb, card, counts and cards are.
- **Other seats' prompts:** only the asker's card and that they are waiting; not their min, max or cards.
- **Order is not encoded** for a discard pile under its top, a Crypt, cards in play, locations, a hand, the main deck
  (a multiset) or a foe's hand and deck (one pool): no rule reads it. The known top keeps its order.
- **Line-Up:** each card's age, not its slot.
- **The unseen Super-Villains** are one pool; the one on top is its own zone.
- **Hidden cards inside hashes** (cont.data, queues) appear as `?`, and seats as `s<relative seat>`, so the hash is the
  same for any deal of what is hidden. Base-set card ids inside data are not guarded (War of Light never carries them).
- **Single data fields keep their names** in worlds (public: `data.src` is the card being played).
- **The base set's turn flags are encoded anyway**: cheap, and the state classes them public.
- **Options of an unknown option prompt** (the hashed `optOther` kinds) carry their index, so two never merge.
- **`role` and `label` are irrelevant**; `seed` is hidden; `pending.answers` is public as who has answered, the
  answers themselves hidden but for the first card the asker is shown.
- **Lookalikes merge** only when the two options lead to rooms that are the same with their two cards swapped (the test
  plays both and compares, ignoring the orders above and reading `topKnown` through `knownTopOf`).
- **E is 13** (no spare extra): a new extra means v6.

### Known limits and engine notes

- Over 1024 tokens or 512 options, the rest are dropped silently; to watch in S6.
- `bn.ts` surveil sets the known top from `knownTopOf(st, by).filter(...)`, which stops at a gap, so the seat "forgets"
  cards it saw and its own prompt can name deck cards its known top doesn't list. An engine bug: reported, not fixed.
- `topKnown` keeps stale entries after its cards leave the deck; harmless, since everything reads it through
  `knownTopOf`.
- **Deck tops everyone saw are hidden again.** A card put on top of a foe's deck in the open (`bounceOngoing`: an
  Ongoing card or Location from play; `topdeckStarter`: a Punch or Vulnerability from its discard pile) is known to
  every seat until it is drawn, but the state keeps no public record of it: `topKnown` is the owner's own knowledge (and
  `redactFor` drops a foe's), and only the log tells the rest. So the encoder pools it with the foe's hidden hand and
  deck, and `guessWorld` deals it anywhere in them. Expressing it needs a public "known top" in the engine or a reading
  of the log; neither is cheap and certain here.

## S5 as built: net v5 and its kernel (2026-12-01)

Files (sim and training only; the app imports none of them; the v4 files are untouched):

- `src/utils/dc/az/net.ts`: the reference forward pass in plain TypeScript, the weights layout (`SHAPES`: names, shapes,
  order), `randomWeights(seed)`, `netManifest()` and `azBrain(net)` (the `Brain` that `gumbelSearch`, `searchBot` and the
  walker take; it keeps the last decision's context). Its header gives the forward pass.
- `kernel.ts`, `fastNet.ts`: the same net in float32 on a WebAssembly SIMD kernel written as bytes, as v4's is.
  `azNetWith(weights, 'auto' | 'fma' | 'simd' | 'plain')`.
- `ml/wolaz/model.py`: the same net in PyTorch, batched by offsets (no padding), reading and writing the same weights
  file, with the loss helpers for S7. `parity.py`: the comparison.
- `src/sim/dc/az/model.ts`: a model on disk (below).

### A model on disk

`manifest.json` (`azManifest()`: encoder version and sizes, `CARD_HASH`, `rulesHash()`, net version, sizes, layout,
parameter count and the side targets' scales; since S7 the turn and move caps and the engine's fingerprint; and
`cardsSha256`), `weights.bin` (float32, little-endian, in the layout's order), `cards.bin` (the card table, so the card
data keeps one copy).

- `readModel` refuses another encoder or net layout. Everything else that has moved is reported in `changed`, not
  refused, so a warm start can follow it (no weight's shape depends on the number of cards): `cards`, `rules`, `scale`,
  and, against what the caller says it will run with, `engine` and `caps`.
- **`warmStart(dir)` must run before a saved model is trained on again** (S7 / S8 call it before Python loads the
  directory): it writes `cards.bin` and the manifest again from the code, and leaves the weights.
- Python refuses a `cards.bin` whose SHA-256 is not the manifest's. That catches a half-written or foreign table; an old
  directory that agrees with itself still loads, which is why the warm start comes first.

### The net

| Part | Parameters |
| --- | --- |
| Card MLP 304 → 256 → 256 → 96 | 168,544 |
| Token layer: 96 → 96 over the card, 13 → 96 over the extras | 10,560 |
| One 256 × 96 matrix per zone (64) | 1,572,864 |
| Rest of the trunk: globals, seats, one layer, 2 residual blocks, the norms | 448,000 |
| Option head (128, then 64) | 101,889 |
| Value head | 33,541 |
| Side head | 1,419 |
| **Total** | **2,336,817** |

The plan said about 2M; the net was not shrunk. Two thirds is the zone matrices.

**A token** is `u = e[card] + relu(U · e[card] + X · x + bu)`, `x` its extras. The relu is needed: tokens are summed by
zone, and with a linear `u` two cards of a zone could trade any extra (known-top order, which discard is on top, a
Line-Up age, whom a card was taken from, weapon, picked, mem, evolve, lent) and the net would see the same room.
`net.test.ts` swaps each of the 13 extras between two cards of a zone in real rooms and requires the context to move
(the test asks 1e-4; the least seen over a sample of real swaps was 9e-4, and without the relu under 1e-15). A token with
no extras depends on its card alone, so it caches.

Judgement calls:

- One token layer shared by all zones (not one a zone).
- The option head also reads the zone and extras of the option's tokens (`Z1`, `Z2`, `T1`, `T2`): the option's numbers
  don't say where its card is.
- The side head's "Super-Villains beaten" target is the raw count (VP / 30, turns / 100, beaten / 1: `SIDE_SCALE`; turns was / 20 until S7).
- In PyTorch a seat that isn't in the game has the value logit -1e4 (`ABSENT`: its share is exactly 0, and a plain
  cross-entropy stays finite, in half precision too) and side outputs 0, with no gradient. `value_loss` and `side_loss`
  leave those seats out; the side loss is each head's mean over the seats present.
- Initial weights are made in TypeScript only; Python reads them.
- A fresh net: He starts inside; residual blocks end in zeros; small last layers. On 694 seeded decisions over three
  seeds, mean policy entropy is at least 0.9998 of uniform, every win share within 0.031 of 1 / players, and the tokens,
  globals and seats reach the trunk at a similar size (RMS 0.72-0.76, 0.73-0.77, 0.57-0.64).

### Parity and accuracy

- TypeScript against PyTorch, 787 decisions (seeded games at 2-5 players, and made-up ones up to 1024 tokens and 512
  options), large random weights, largest absolute error in logits / win share / side: CPU float32 1.5e-5 / 1.0e-6 /
  4.3e-6; CPU float64 2.7e-14 / 2.7e-15 / 1.1e-14; RTX 3080 float32 about 1e-5 / 1e-6 / 5e-6. Limit 1e-4. Every
  parameter gets a gradient, absent seats are checked, and Python writes the weights file back byte for byte.
- The Python side runs only when asked (it needs torch): PowerShell `$env:AZ_PARITY='1'; npx vitest run
  src/sim/dc/az/parity.test.ts`. **Run it after any change to the forward pass, the losses or the model files**: the
  routine tests don't.
- Kernel against the reference (both builds, real and longest lists, large random weights), largest absolute error:
  logits 9.9e-6 (on logits up to about 14), context 5.9e-6, win share 1.6e-6, side 5.5e-6. Limit 1e-3
  (`fastNet.test.ts`, in the routine tests).

### The kernel

- Cached per net: each card's embedding, its two option products, its part of the token layer and its token with no
  extras, and each zone matrix times that token: such a token costs one vector add. A token with extras is worked out as
  it comes and summed with its zone's others, one matrix-vector product per such zone (about 22 tokens in 11 zones a
  decision, mean). About 22 MB of wasm memory a net, never growing; **new weights need a new net** (60 ms to build, and
  the caches fill as cards turn up).
- No reference fallback in float32: without the kernel, `auto` goes `fma` → `simd` → the plain net.
- **FMA is not worth anything here.** Node 22.14 runs relaxed SIMD's `f32x4.relaxed_madd` with no flag and it does fuse
  on this CPU, but it is no faster (matrix-vector 33-41 against 32-40 GFLOP/s; context 67 against 64 µs). Both builds
  are kept. The floor is the matrix-vector products (a 256 × 256 one is about 4 µs at 128-bit width); browsers and
  phones are untested.
- The kernel takes up to 512 options (the encoder's own limit). There is no cheaper value-only encode yet.

### Measurements (i7-12700F, one worker, power throttling off; `A:\claude-work\az\bench\s5*.json`)

Per call, 299 seeded states at 4 and 5 players (248 tokens and 7.8 options on average):

| µs | context | logits | value | side |
| --- | --- | --- | --- | --- |
| v5 reference (`net.ts`) | 1766 | 335 | 53 | 51 |
| v5 kernel, fma | 67 | 8.9 | 4.4 | 5.9 |
| v5 kernel, simd | 64 | 8.5 | 3.8 | 5.0 |
| v4 E0, for scale | 27 | 16 | 2.8 | |

The token layer added about 17 µs to the kernel's context (it was 48-50 with a linear token). The v5 encoder is 165 µs
(134 for a leaf with no options) against v4's 127: the encoder, not the net, is most of a decision.

A searched decision, n = 16 (`m2 --brain v5`), mean ms (90th percentile) at 4p / 5p:

| | D = 0 | D = 2 |
| --- | --- | --- |
| v5 blank, kernel | 5.6 / 4.8 | **12.9 (18.4) / 12.3 (16.5)** |
| v4 E0, same positions | 3.7 / 3.4 | 10.9 / 10.5 |
| v5 blank, reference | | 91.7 / 89.7 (24 positions each) |

**It fits the budget** (about 25 ms at D = 2) with about half to spare. A blank net's turn length hangs on its random
start (9 decisions left here, E0 11-12), which D = 2 mostly hides; a deeper search would need measuring again on a
trained net.

Pure-net self-play (`m3 --brain v5`, 4 and 5 players, one 40 s run each, moves drawn from the policy):

| | games/s, 1 / 16 workers | moves/s, 1 / 16 | moves a game | games at the 6000-move cap |
| --- | --- | --- | --- | --- |
| v5 blank | 0.56 / 2.18 | 3,243 / 12,873 | about 5,900 | 115 of 119 |
| v4 E0 | 2.79 / 16.6 | 3,454 / 20,788 | about 1,250 | 0 of 781 |

So the first self-play games are long and nearly all end at the cap, scored by the rules' own scoring.

**For S6:** v5 gains little from 16 workers (4.0 times one worker, v4 6.0 times), and less than with a linear token
(2.70 games/s at 16). The likely reason, unchecked, is memory: each decision now reads about 11 zone matrices (about
1 MB). The extras take few values, so caching the products by zone, card and extras is the first thing to try.

## S6 as built: the self-play actor and its shards (2026-12-01)

Files (sim and training only; the app imports none of them; the v4 files are untouched):

- `src/sim/dc/az/actor.ts`: one game and its training rows. `playGame(brains, options)` over `playRoom(options)`, which
  plays a room with every choice coming from a function (so a test replays the choices with no net).
- `src/sim/dc/az/shard.ts` and `ml/wolaz/shards.py`: WLS2, the shard of rows (writer and reader; the Python reader).
- `src/sim/dc/az/run.ts`: the runner and its worker processes. `runfiles.ts`: what a run keeps straight from one start
  to the next (game numbers, snapshot names). `throttle.ts`: the power-throttling opt-out, moved out of `bench.ts`,
  which now uses it. `testrows.ts`: what the tests compare rows by.
- `actor.test.ts`, `run.test.ts` (it bundles and runs the runner), `shard.test.ts` (its Python half only with
  `AZ_PARITY=1`).
- Changed: `fastNet.ts` keeps zone products (below); `encode.ts` counts what it cuts (`Enc.cut`, `encodeCounts`);
  `search.ts` hands back the root's encoding (`SearchResult.enc`).

### A game

- runGame's rules and order in a loop of its own: settle once every answer is in; a waiting answer goes before the
  turn's move on a coin; answers step by step through the walker's `finishAnswer`. A seat is asked only for a choice
  that is used. The commander draft is on, the log trimmed, the invariants checked every 50 moves and at a rules end.
- Players by game number, a fixed pattern over each 20 games: 2p 1, 3p 1, 4p 9, 5p 9.
- Each seat is a snapshot with probability 0.2 (drawn on its own); if all came up snapshots, one is made the current
  net. So snapshots hold slightly under 20% of seats (18% at 2p). Snapshot seats sample their policy and record nothing.
- A current-net choice with two or more options is searched with probability p (`gumbelSearch`, n 16, depth 2, noise
  on; the halving's winner is played), else sampled from the policy. Only searched decisions become rows. The search
  skips a one-option decision and a top prior over 0.97 (those are then drawn from the target it returns).
- **Caps, 200 turns or 6,000 moves, cut only where a round ends** (equal turns, as `wolGameOver` rules it): once a cap
  is reached the move that would begin the first seat's next turn isn't kept, and the room before it is scored. So 3
  players play 201 turns at the cap of 200. The move cap is treated the same; a game that reaches no round's end in
  1,000 more moves (`MOVE_SLACK`) is cut where it stands.
- A cut room is scored by `scoredAt`: on a copy, the turn's borrowed cards go back to their owners, then `endGame`
  (cards in play count, the rules' tie-break). Nothing else of that last turn's end is run (the move that would have run
  it is the one not kept): no tithe, no Super-Villain's end-of-turn passive, no Line-Up refill.
- An answer that can't be made or is refused gets a random or default stand-in, and the rows of its steps are dropped. A
  game that fails (the engine throws, refuses a legal move, breaks an invariant) keeps no rows.
- Three generators a game, all from (seed, game): the room's flow, the choices (search or not, sampling, noise), the
  seats. The same seed and nets give the same game and rows.

### A row

The encoding exactly as `encode.ts` made it at the root (a part-made answer is its own decision), and:

| Field | What |
| --- | --- |
| `value` [5] | final share of the win, the deciding seat first then clockwise (ties split; absent seats 0) |
| `side` [11] | final VP / 30 per seat, turns left / 100, Super-Villains beaten per seat (`SIDE_AT`, `SIDE_SCALE`) |
| `pi`, `prior`, `q`, `visits` | over the encoding's options: the target, the net's odds, q̂ (0 if not visited), visits |
| `chosen`, `sims`, `rootValue` | the option played, simulations run, the value head before the search |
| `game`, `at`, `move`, `turn`, `players`, `seat`, `ask`, `capped` | where it was taken (turn 0 is the draft; `ask` 1 is an answer step; `capped` 0 no, 1 moves, 2 turns) |

### WLS2

`"WLS2"`, a u32 header length, a JSON header (format, rows, `azManifest()`: versions, sizes, card and rules hashes, side
scales, caps, the engine's fingerprint; the
writer's `info`: run, worker, seed, n, depth, the SHA-256 of the weights and of each snapshot used; the column table),
then the columns, 16-byte aligned, as one zlib stream. `glob`, `seat`, `tokX` and `optNum` are mostly zero and are
packed bit for bit as a mask and the numbers it names. Written to `.tmp`, flushed and renamed.

`ml/wolaz/shards.py`: `Shard(path)`, `check(header, meta)`, `batches(paths, size, meta, rng)` giving (rows for
`model.collate`, targets). `check` refuses another net, encoder, size, card count or card hash, side scale, turn cap or
move cap, and a manifest that doesn't say; other rules or another engine pass it (the trainer leaves those out). `python -m wolaz.shards <shard...> [--model dir]` prints hashes, and with a
model the losses.

### Running it

Bundle and run (all options are in `run.ts`'s header):

```sh
npx esbuild src/sim/dc/az/run.ts --bundle --platform=node --format=esm --outfile=A:/claude-work/az/bundle/actors.mjs --log-level=warning
node A:/claude-work/az/bundle/actors.mjs --out A:/claude-work/az/runs/<name> --p 0.1 [--model <dir>] [--snapshots <dir,dir>]
```

- Under `--out`: `shards/`, `status.json` (counts and rates, every 5 s), `games.jsonl`, `errors.jsonl`,
  `next-game.json`. It refuses a path in `sim-out/`, and to start while a `STOP` file is there.
- **A start in a directory used before goes on from its game numbers**, so the same seed never plays a game twice.
  Numbers are taken from `next-game.json` 100 at a time and written before any is dealt, so even a killed run's restart
  is safe (with a gap in the numbers). A directory with games and no such file is refused (the two S6 runs below are
  such). `--games` counts this start's games.
- Snapshots are named after their folders, numbered (`old~2`) when two share a name.
- `STOP` (or Ctrl+C): each worker finishes its game, writes what it holds and exits.
- A worker that dies, or spends over `--game-mins` (15) on a game, is counted and replaced (not after 3 deaths with no
  game between). Its game and unwritten rows are lost: at most `--shard-rows` (4,096) rows or `--flush-secs` (60) of
  them, plus the game being played (time is checked when a game ends).
- Time is counted in ticks of at most 2 s, so a suspended run isn't charged for the pause.
- **The runner doesn't ramp p.** The loop (S8) sets it in the control file (`--control`), no restart.

### Zone products, kept

S5's question. A zone with at most 8 tokens that carry extras is keyed by zone, count and each token's card and extras'
bits, and its 256 numbers are kept (direct-mapped, 4,096 slots, 4 MB a net). The product is added to the trunk in one
piece either way, so the numbers are identical (`fastNet.test.ts`, bit for bit, with 4,096, 2 and 0 slots). 91% of
lookups hit; the kernel's context went from 79 to 62 µs over a game's decisions. Self-play (`m3 --brain v5`):

| workers | games/s before | after | moves/s before | after |
| --- | --- | --- | --- | --- |
| 1 | 0.56 | 0.59 | 3,205 | 3,405 |
| 16 | 2.18 | 2.60 | about 12,900 | about 15,450 |

Kept: +19% at 16 workers. 1,024, 4,096 and 16,384 slots measure the same there. **It does not cure the scaling**: 0.16
games/s a worker at 16 against 0.59 alone, so something else (still unchecked, probably the encoder's and the engine's
memory traffic) limits it.

### First real run

Measured before the caps were moved to a round's end (that changes 3-player games by one turn, and which room is
scored; not the speed in any way expected to matter, and not measured again).

16 workers, a blank net, p 0.1, n 16, depth 2, seed 602, 182 s (`A:\claude-work\az\runs\s6-p10b`); one worker was
killed by hand at 100 s and the run stopped by file at 180 s. The vite dev server and the other things already running
on the PC were left on. An earlier run of the same length (seed 601, before compression) gave the same rates.

| | measured |
| --- | --- |
| games an hour | 26,500 (7.35/s; 1,335 games) |
| searched rows an hour | 1.97 million (99,121; 22 more drawn but skipped) |
| capped games | **all of them**, every one at the turn cap |
| bytes a row | 168 (1,887 before the zlib stream) |
| moves / searched / seconds a game | 747 / 74 / 2.16 (2p 1,011 / 104 / 3.1; 5p 708 / 70 / 2.07) |
| refused answers or simulations, give-ups, errors | 0 |
| cut at 1,024 tokens / 512 options | 0 of 4.4 million encodings (rows: at most 262 tokens, 40 options) |

- The killed worker was replaced, with its game and 1,169 unwritten rows lost. `STOP` to exit took 2.3 s; no worker or
  `.tmp` was left. Python read all 48 shards (97,952 rows; 1024-row batches at about 62,000 rows/s on one process).
- A short run with `--model` and two `--snapshots` (40 games, 4 workers) played cleanly; 17% of seats were snapshots.

**Against the plan's estimate.** At p 0.25 it said 8,400 games and 1.6 million targets an hour; the same sum at p 0.1
is about 16,800 games and 1.28 million. Measured is well above, with the searches a game as expected (76). The games
are why: a blank net's games hit the 200-turn cap after about 750 moves (early turns are short), where the sum assumed
longer-costing games, and a searched decision takes about 19 ms with 16 workers busy (worked back from the seconds a
game), not 30. By the same working, p 0.25 would give about 13,000 games and 2.5 million rows an hour (not measured).
This will move as the net learns: turns and games change length. At 168 bytes a row the 25 GB cap holds about 150
million rows.

S5's "5,900 moves a game" came from `m3`, which has no turn cap: without it these games run to 600-1,000 turns. So the
turn cap, not the move cap, is what ends the first games, and **every value target of a blank net's games is the scoring
of a game cut off at the turn cap**.

### Choices made in S6

- A fixed pattern for the player counts, not a random draw: the mix is exact over any 20 games.
- zlib on the whole body (about an eleventh of the size, no measured cost in games a second).
- `check` accepts rows made under other rules (or another engine) and refuses another card table.
- The side target "turns left" counts to the last turn played, however the game ended; in a capped game that is the
  distance to the cap's round.
- A decision made in the move that isn't kept (the last turn's end, or an answer to what it set off) is still a row,
  with that game's targets.

### Required in S7

Done: S7's window draws rows evenly from all of it.

**Mix rows across many shards before training.** `batches()` shuffles the order of the shards and the rows inside one
shard, so nearly every batch comes from a single shard: one worker's few thousand rows from some 55 games, with shared
targets inside each game. The trainer needs a shuffle buffer over many shards (or its own sampling over them).

### Limits and what is unverified

- The runner's test covers a restart's numbering and the snapshot names; crash replacement and `STOP` were checked by
  hand.
- Not tried: a suspended run (S9), Ctrl+C, the hung-worker limit, a long run. Atomic writing is tested by its result (a
  stale `.tmp` is written over, a cut or damaged file is refused), not by killing a writer in mid-write.
- Memory: each net a worker loads is 26 MB of wasm and more, kept until the worker exits, so many snapshots will cost.
- Nothing has trained on these rows yet (S7): Python collates them and computes finite losses.

## S7 as built: the trainer (2026-12-01)

Files (sim and training only; the app imports none of them; the v4 files and `ml/wolml/` are untouched):

- `ml/wolaz/train.py`: `Trainer` (a command and a class), `Config` (every option and its default).
- `ml/wolaz/replay.py`: the window of rows. `losses.py`: AZ's and PPO's losses and PPO's advantages.
- `ml/wolaz/checks.py`: the trainer's checks, run by `src/sim/dc/az/train.test.ts` (only with `AZ_PARITY=1`; about
  90 s; it makes toy shards with the actors, checks them in Python and loads the exported models in TypeScript).
- `src/sim/dc/az/modeltool.ts`: `fresh` (a model with random weights) and `warm` (`warmStart` as a command).
- `src/sim/dc/az/fingerprint.ts`: the engine's fingerprint (below), with `fingerprint.test.ts`.
- Changed: `actor.ts`, `run.ts`, `shard.ts`, `testrows.ts` (`--record all`, sampled rows); `model.ts`, `net.ts` (the
  manifest, the turns scale); `shards.py` (`read_columns`, sampled shards, the units check); `model.py` (`Meta.of`,
  `cards_of`).

### Running it

```sh
npx esbuild src/sim/dc/az/modeltool.ts --bundle --platform=node --format=esm --outfile=A:/claude-work/az/bundle/model.mjs --log-level=warning
node A:/claude-work/az/bundle/model.mjs fresh --out A:/claude-work/az/runs/<name>/model0 --seed 1
node A:/claude-work/az/bundle/actors.mjs --out A:/claude-work/az/runs/<name> --p 0.1 --model A:/claude-work/az/runs/<name>/model0
cd ml    # then, with A:/claude-work/ml-venv/Scripts/python.exe
python -m wolaz.train --run A:/claude-work/az/runs/<name> --model A:/claude-work/az/runs/<name>/model0 --mode az
python -m wolaz.train --run A:/claude-work/az/runs/<name>    # every later time
```

PPO: the actors take `--p 0 --record all`, the trainer `--mode ppo`. A run is one mode.

The trainer's folder is `<run>/train` (`--state`): `ckpt/`, `models/step-<n>/` (each a model directory the actors load
with `--model`), `metrics.jsonl`, and the folder's lock (one trainer a folder). It refuses `sim-out/`. A call takes up
the new shards, trains as far as the data allows (`--steps`, `--iterations`, `--seconds` limit it), checkpoints,
exports and prints one line of JSON.

**After a card, rules, engine, cap or side-scale change**: `model.mjs warm --model <the newest export>` (with
`--turn-cap` / `--move-cap` if the actors run with other caps than the code's), then the trainer once with `--model` set
to it. Weights, optimiser and counters stay; the card table and manifest are replaced; rows made under anything else
leave the window and what the budget still owed for them is forgotten. Shards that don't match the trainer's manifest are
counted and skipped for good (`other_rules`: rules or engine; `refused`: cards, caps, scale), so warm start before the
actors go on.

### The engine's fingerprint

`rulesHash` covers only the `WL_RULES` numbers and `CARD_HASH` the card table, so a fix to how a card behaves would pass
both. `engineFingerprint()` plays 20 seeded War of Light games (2 to 5 players, cut at 100 turns, a seeded random
chooser, no net) and hashes every room they pass through (without `log`, `text`, `label`, `note` and `verb`), each
decision's number of choices and pick, and each game's moves, winners and scores: 16 hex characters, `engineHash` in
`status.json`, shard headers and model manifests. An actor run and `modeltool` work it out once at the start: 2.5 s in a
bundle (about 25 s inside a loaded vitest, so most tests pass a fixed one). It was the same on repeat runs, in both
bundles and from a copy of the sources at another path.

- **The chooser is not uniform.** In every other game, and for about 3 decisions in 4 of the rest, it plays a card while
  it can; otherwise anything but ending the turn. Drawn evenly from everything, the games reached at most 161 of 198
  cards (80 games of 150 turns, 8.9 s), 96 with 40 games of 80 turns, and no Super-Villain at 80 turns.
- **Reach**: 196 of 198 cards do something (not `wlVp`, which is never played, nor the Relic's own card), in about
  25,000 rooms. The nine Super-Villains that don't start a game are put on top in games 0-8 and next in line in games
  9-17. Rooms (games) with each on top: Nekron 13,495 (17), Volthoom 1,945 (5), Parallax 2,022 (3), Relic 1,516 (3),
  Atrocitus 1,392 (3), Superboy-Prime 1,293 (2), Butcher 1,275 (4), Krona 1,159 (2), Agent Orange 932 (2), Anti-Monitor
  203 (2).
- **Shown on a scratch copy** (the repo's engine untouched): rewording a prompt left it the same; seven behaviour changes
  each moved it (the Butcher's price, where Agent Orange's hoard goes, who gets the Anti-Monitor's assist, Atrocitus'
  Power, Superboy-Prime's tie pick, a play-the-top-card effect allowing a Weakness, a capped Power bonus).
- **Limit: what these games never do goes unseen.** Earlier choosers missed some of the seven, so a fix to a rare branch
  can still pass. After such a fix, compare the hash `modeltool` prints; if it did not move, the older rows stay in
  training unless the run is started afresh.
- It also moves with anything that moves a game: the order of legal moves or of a room's fields, an extra log entry, the
  setup, `playRoom`. A refactor of that kind costs a warm start and the rows made before it.

### For the S8 loop

`Trainer(run, state=None, model=None, mode=None, options=None, device="auto", log=print)`, then `cycle(max_steps,
seconds, should_stop, max_iterations)` (= `ingest()`, `train(...)`, `export()`), `waiting()`, `measure()`, `save()`,
`finished()`, `close()`.

- A start from a checkpoint reads the window's shards again: 4.3 s for 183,000 rows (about a minute for 3M,
  extrapolated). A checkpoint is 28 MB and saves in 0.1 s.
- A PPO call does one iteration for each whole 900,000 rows waiting; after a backlog that is often one, because at most
  1,200,000 wait. Call it in a loop.
- One PPO iteration, actors and learner taking turns: 54-57 s of self-play (16 workers) and about 50 s of training, so
  about 2 minutes. Running them side by side was not measured.

### Required in S8

- **The PPO arm's actors must be on the newest export**: restart them on each export (`--model` is read at the start
  only), and the loop checks `lagged_share`. Taking turns it was 0.07-0.08 (the shards flushed at the stop, which wait
  for the next iteration); a value far above that means actors on an old export, or a learner that is behind.
- **Delete finished shards** (what `finished()` lists). Nothing else removes them, and PPO writes about 4-5 GB for each
  hour of self-play.
- **Keep only the last N exports** (about 9.4 MB each; PPO makes one an iteration), and any that actors still use as
  snapshots.
- **Warm start before actors continue after a rules, card or engine change** (above). Otherwise their rows are skipped
  for good.

### Defaults

| Option | AZ | PPO | Why |
| --- | --- | --- | --- |
| batch | 1024 | 4096 | the plan; `ppo.py` |
| lr | 6e-4 | 1e-4 | AZ: held-out trial below. PPO: held-out trial below (also `ppo.py`'s) |
| warmup (steps) | 100 | 0 | 100 held out better than 500 (0.916 against 0.934) |
| weight_decay | 1e-4 | 1e-5 | the plan; `ppo.py`. Matrices and the policy's last vector only, no gains or biases |
| clip (gradient norm) | 5.0 | 0.5 | AZ: a safety net (clip 1, 5 and none measured the same: 0.916-0.927). PPO: `ppo.py`; at lr 1e-4 it clipped every step (mean norm 11-17); no other value tried |
| value, vp, turns, beaten | 1, 0.1, 0.05, 0.05 | 0.5, 0.1, 0.05, 0.05 | the plan; `ppo.py`'s value weight |
| ratio | 4 | | each new row trained on 4 times |
| window, window_base, alpha, beta | 3,000,000, 250,000, 0.75, 0.4 | | holds every row to 250,000, then grows ever more slowly (KataGo's rule): 2.2M at 10M rows made, the cap from about 15M |
| min_window, min_shards | 50,000, 8 | | about 100 s of self-play, so the first hour trains |
| iteration, pending, epochs | | 900,000, 1,200,000, 1 | the PPO trial below (`ppo.py`: 300,000 and 3 epochs); pending bounds how old a trained row can be, and the rows' RAM |
| eps, ent, lam_turn, lam_step, kl_stop, is_clip | | 0.2, 0.002, 0.85, 1.0, 0.015, 2.0 | `ppo.py` |
| memory | 0.6 | 0.6 | share of the GPU PyTorch may take |
| ckpt_secs, backup_every, keep | 600, 6, 4 | | a checkpoint every 10 minutes and at each call's end; every 6th kept as a copy |

AZ learning-rate trial (made with turns left / 20): 70,000 rows of blank-net games, one pass of the budget, value
cross-entropy on 158 held-out games (trivial 1.403): 3e-4 0.912, 6e-4 0.916, 1e-3 0.966, 2e-3 1.032. Faster rates
overfit; 3e-4 and 6e-4 are level at this size and 6e-4 was kept for the longer run's sake (not tested there).

### The window and the budget (AZ)

- Rows are held packed in RAM (masks and the numbers they name), about 1.0-1.2 KB a row against 14 KB laid out: **1.23
  GB per million rows** measured on real rows (101 MB for 82,170), so about 3.7 GB full (extrapolated). The trainer
  process was 1.45 GB resident (peak 1.5 GB, 2.9 GB private) with 82,170 rows.
- A batch is drawn evenly over every row in the window, so it comes from many shards (S6's requirement). It is gathered
  on a second thread and laid out on the device, bit for bit as `model.collate` would.
- The oldest rows leave one by one; a shard's file is free once its last row has left and a checkpoint says so. A long
  backlog is trimmed as it is read.
- Budget: 4 trained rows for each row taken up, never more than 4 times what the window holds. No training below
  `min_window` rows in `min_shards` shards.
- Draws come from (seed, step), so the counters in the checkpoint are the whole random state.

### Value-head fix (2026-12-02)

**The flaw.** The value head memorised whole games. A game gives 75 to 1,200 rows that share one target, and the net
learns to recognise the game. On games it had not trained on, the value cross-entropy went worse than a blind guess
(AZ 2.1-2.3 against blind 1.42; PPO 1.6-1.9 against 1.45) while the trainer's own value loss was about 0.05. A plain
"whoever leads on points" rule scores about 0.8-0.9 on the same games. Analysis and scripts: `A:\claude-work\az\diag\`
(`lib.py`, `a1`..`a7_*.py`, logs `a4*`, `a7*`).

**The fix** (`losses.py`: `row_keep`, `smoothed`, `heads`; options in `train.py`'s `Config`):

| Option | AZ | PPO | Meaning |
| --- | --- | --- | --- |
| `value_rows` | 1/32 | 1/16 | the share of each batch's rows the value loss counts (1 = all rows, the old way) |
| `value_smooth` | 0.1 | 0.1 | value target = 0.9 x target + 0.1 x equal share over the seats present (0 = the old way); absent seats stay exactly 0 and masked |
| `side_subset` | 0 | 0 | 1 = the side heads (VP, turns left, Super-Villains beaten) count the same rows; 0 = all rows |

- **Where the numbers come from.** AZ: `diag/a4*` (1/32 with smoothing 0.1; also tried 1/8, 1/128; value weight, weight
  decay, dropout, detach and a lower rate did not help). PPO: `diag/a7*` (1/16 with 0.1: held-out 0.876; 1/64 alone:
  0.880; 1/16 alone 1.07; smoothing 0.2 alone 1.03; base 1.90). 1/16 for PPO is the tested combination; its held-out
  error rose from 0.80 at a quarter of the pass to 0.88 at the end, so a smaller share (1/64) may be worth a trial.
- **Which rows.** Drawn per batch from (`seed`, step, 2) for AZ and (`seed`, iteration, epoch, batch, 2) for PPO: the
  counters in the checkpoint are the whole state, so a resumed run draws the same rows (`check_resume_az` compares it
  bit for bit with the subset on). At least one row is always kept.
- **Side heads, tested offline** (new `diag2/t1.py` on the saved AZ shards from the blank net, 1,600 steps, held-out
  games, error of VP / turns left / Super-Villains beaten): all rows 0.460 / 0.0387 / 0.285; the same subset as the value
  0.514 / 0.0396 / 0.309; the old code 0.501 / 0.0489 / 0.304. The subset is worse for the side heads, so they keep all
  rows (`side_subset` 0). Held-out value error in the same runs: 0.812 (side on all rows), 0.814 (side on the subset),
  old code 2.235; blind 1.424; VP-lead 0.813 (here, one fitted number per player count).
- **PPO's critic is not broken.** Advantages use the value head's output (`v0`, the softmax's share for the acting seat,
  worked out before any update), never the loss. What changes is the head: it should now generalise (explained variance
  on new games), and smoothing pulls its shares 10% towards 1/players, which shrinks the GAE baseline's spread slightly
  (the advantages are normalised per player count afterwards). Not yet seen over a real PPO run.
- **Metrics.** `fresh` (new games measured before learning) keeps `value_ce` and `value_ce_trivial` (the blind guess)
  and gains `value_ce_vplead`: softmax(beta x VP) with the best single beta per player count fitted on those same rows
  (a weaker rule than the diag's per-phase one, so easier to
  beat and the alarm rarer; fitted in-sample, one number each). `status.md` shows it. Alarm (`loop.py`): the net's fresh error at or above
  the VP-lead rule's, with at least 100 games and step 200, on two fresh readings in a row ("behind_vp" in the arm's
  state); the old "no better than chance" alarm is unchanged.
- **A restart needs nothing new.** Weights layout, manifest and shards are unchanged. A checkpoint made before this has
  no such options and takes the new defaults on its next call; they are saved with the checkpoint after that. Old
  behaviour: `--value-rows 1 --value-smooth 0`.
- **`checks.py`**: `check_value_rows` (random, reproducible, never empty, masks absent seats, smoothing leaves them 0,
  shapes, the old way equals `value_loss`, a left-out row gives no value gradient, the VP-lead rule). `check_az`'s
  first trainer uses `value_rows 1, value_smooth 0`: a toy batch of 64 has 2 rows at 1/32, too few for 60 steps to lower
  the window's value error.

### PPO, the comparison arm

- **Data** (`--record all`, refused unless p is 0): every choice among two or more that a current-net seat sampled
  leaves a row with `logp` (the log odds of the move made) instead of `pi`, `prior`, `q`, `visits`; `rootValue` is the
  value head's share there. Snapshot seats record nothing, stand-in answers drop their rows, a game lies whole in one
  shard. AZ's rows are unchanged byte for byte (8 seeded games compared), and the games played are the same.
- **Advantages** are made in the trainer from whole games (GAE per seat as `ppo.py`: decay 1 within a turn, 0.85 from one
  turn to the next; the only reward is the final share; normalised per player count).
- **The value head** is a softmax over the seats present, the acting seat first. Cross-entropy to the final share vector
  is least when it says each seat's expected share, so its first number is a proper baseline. A capped game is scored
  by the rules (shares sum to 1); old PPO gave a stall 0.
- **The loss** is `ppo.py`'s clipped policy term and entropy bonus, with this net's value and side losses. Left out: the
  anchor, the value warm-up and its own optimiser, forced and look-ahead rows.
- **Older weights**: each iteration first works out every row's log odds under its own weights. Rows those weights played
  (told by the SHA-256 in the shard) must agree with the actor's (max 5e-3, mean 1e-4, else the trainer stops); the
  others learn at `min(odds now / odds then, 2)`.
- An iteration that is stopped half way is undone.

### Checkpoints

Weights, optimiser, step, iteration, budget, totals, the window's (or waiting) shard list with each shard's first dead
rows, the shards seen, the options, the manifest and the card table; written whole or not at all (`wolml.saves`). On the
CPU a resumed run's weights equal an uninterrupted run's bit for bit, **only with deterministic algorithms or one
thread**; the GPU is not bit for bit (`index_add`). An older backup may name shards since deleted: their rows are left
out with a message.

### Metrics

One line of `metrics.jsonl` a call (AZ) or iteration (PPO): losses by head (AZ: mean, first and last 20 steps), policy
entropy, target entropy, KL to the target and agreement (AZ) or approximate KL, clip fraction and ratios (PPO), gradient
norm, `fresh` (new rows measured before they are trained on: value cross-entropy and share squared error beside the
trivial answer of an equal share each, and AZ's KL), rows a second, data wait, window or waiting size, the ratio used,
shards a batch, lagged share and the actor's log-odds error (PPO), GPU memory.

### GPU

float32 throughout, no mixed precision (the speed was enough, and the absent seats' -1e4 never meets half precision).
Peak memory: AZ 426 MB (798 MB reserved). PPO 1.6 GB, but PyTorch's cache grows to the 6.1 GB cap (batches of varying
option counts); it frees it itself, nothing failed, and the cache is emptied after each call.

### Smoke runs (RTX 3080, 16 actor workers, blank start; `A:\claude-work\az\runs\s7-az`, `s7-ppo`)

| | AZ (p 0.1, n 16, depth 2) | PPO (p 0, record all) |
| --- | --- | --- |
| rows made | 1.6-1.8 million an hour | 56-59 million an hour (about 16,000 a second) |
| bytes a row on disk | 170-173 | 72-91 |
| bytes a row in RAM | 1,230 | 1,120-1,220 |
| training rows a second, actors stopped | 12,700-13,500 | about 18,000, each row once |
| with the actors running | 9,700 | not measured |
| rows a second needed | about 2,200 | about 16,000 |
| keeps up | **yes**, 4-6 times over | only just, taking turns with the actors; side by side not measured |

PPO's actor log odds against PyTorch on 300,917 real rows: largest gap 4.8e-7, first batch's ratio 1.0000000 (largest
1.0000002), clip fraction 0. Exported models of both modes loaded in the actors and played with 0 errors.

**The learning signal** (value cross-entropy on games not trained on; the trivial answer in brackets). All these games
are cut off at the turn cap (200), blank net or not, so the value predicts that scoring.

- AZ (turns left / 20): 0.926 (1.403) after 274 steps with the defaults; the next games, before training on them, 0.877
  (1.415); a third run's 0.730 (1.423). The policy has hardly moved: a blank net's search targets are close to its own
  odds.

### PPO's settings (`A:\claude-work\az\runs\s7b`, 2026-12-02)

The first defaults (`ppo.py`'s 300,000 rows and 3 epochs, at lr 3e-4) ended worse than trivial, and their learner
took 45 s for the rows 16 actors make in about 25 s. Each arm below made three iterations from the same blank export. "Own" arms ran as the loop
will: self-play on the newest export, one iteration, export. The others trained on another arm's shards (so off-policy
for them). Value cross-entropy after the third iteration on three sets of 170 games none had trained on (trivial 1.41):
the blank net's, and the games of the final nets of A and B.

| settings (rows x epochs, lr) | data | blank | A's final | B's final |
| --- | --- | --- | --- | --- |
| A: 900k x 1, 3e-4 | own | 2.34 | 2.00 | 1.92 |
| B: 300k x 3, 3e-4 (the first defaults) | own | 2.82 | 2.35 | 2.12 |
| 900k x 1, 1e-3 | A's | 2.93 | 2.33 | 2.18 |
| 900k x 1, 3e-4, `--policy 0` | A's | 2.25 | 1.99 | 1.83 |
| 900k x 1, 1e-4 | A's | 1.21 | 1.23 | 1.13 |
| 300k x 3, 3e-4, value loss in the first epoch only | B's | 1.04 | 0.93 | 0.91 |
| **C: 900k x 1, 1e-4 (the defaults)** | own | **1.08** | **1.09** | **0.98** |

Each iteration's new games, measured before it trained on them:

| | iteration 1 (blank net) | 2 | 3 |
| --- | --- | --- | --- |
| A | 1.42 | 0.90 | 1.21 |
| B | 1.42 | 1.10 | 1.84 |
| C | 1.42 | 0.94 | 0.90 |

- On 170 new games of each own arm's final net (cross-entropy / share squared error; trivial about 1.41 / 0.19-0.20): A
  2.00 / 0.205, B 2.12 / 0.187, **C 1.05 / 0.128**.
- **The policy loss is not the cause**: with it off the value head went the same way. The value head learns the games'
  results too fast: an iteration holds only 800-1,300 games, and every row of a game has one target. A lower rate kept
  it under trivial for all three iterations; so did fewer value steps.
- At lr 1e-4 the policy moved nearly as far an iteration as at 3e-4 (approximate KL 0.001, 0.007, 0.007 for C against
  0.002, 0.009, 0.008 for A).
- Clipping at 0.5 fired on every step of C (mean norm 11.8, 16.7, 10.7) and on 94-100% of A's.
- With turns left / 100 the first batch of a blank net weighs 0.07 for the turns head (loss 1.39) against 0.71 for the
  value.
- The value-in-the-first-epoch variant scored a little better still, but on B's data, and its learner takes 45 s for the
  300,000 rows the actors make in about 25 s. It is not built (it was a temporary option).
- RAM: a waiting row is 1.2-1.3 KB, so the 1,200,000 pending cap is about 1.6 GB and an iteration holds about 1.2 GB
  more. The trainer peaked at 4.0 GB resident (3.3 GB private) with a held-out set loaded too; GPU 1.6 GB.
- Actor and trainer log odds agreed on every current row of every iteration of A and C (826,000-902,000 rows each;
  largest gap 7.2e-7).

**Before S11**: three iterations only, and no arm's playing strength was measured. Watch `fresh` value cross-entropy in
the trial: if it climbs back over the trivial answer, the PPO arm's baseline is weak and the comparison tilts to AZ.

### Limits and what is unverified

- Nothing long has run: a training call lasted about two minutes at most, the largest AZ window was 183,000 rows.
- A kill is tested by an exception inside the process (before, between and after checkpoints, and a damaged newest
  file), not by killing the process or cutting power.
- The PPO learner's speed beside running actors, mixed precision and the S8 loop are untried.
- AZ's smoke runs and learning-rate trial were made before the turns scale changed to / 100 and were not repeated.
- The trainer doesn't check that an option's token numbers lie inside the row's tokens (it trusts the actors' files).

## S8 as built: the loop, its status page and commands (2026-12-02)

`ml/wolaz/`: `cli.py` (the commands), `boot.py` (a small supervisor), `loop.py` (the loop), `plan.py` (settings, state
and choices; pure), `control.py` (may it run), `learner.py` (the trainer as a process), `builds.py` (what it runs
from), `status.py` (the page), `machine.py` (the job's processes, memory), `loopchecks.py`; S9 adds `idle.py`,
`winctl.py` and `logon.py`. `tools/az/az.cmd`. The runner (`run.ts`, `runfiles.ts`) now takes a control file. Test:
`src/sim/dc/az/loop.test.ts` (the control file's parser always; with `AZ_PARITY=1` `loopchecks.py`: the plan, process
trees, idle control on a fake input source, the builder on a scratch repository and a short trial with its commands,
about 7 minutes, on locks of its own).

### Commands

```
tools\az\az.cmd start [--run <name> --mode az|ppo|trial] [--hours h] [--block-minutes m] [--seed n] [--set key=value ...]
                      [--new-build]      a trial only: move it to the code as it is now
tools\az\az.cmd stop | pause | resume | status
tools\az\az.cmd extend <hours>          then start
tools\az\az.cmd now <hours>             train even while the computer is in use (0 ends it)
tools\az\az.cmd autostart on|off|status go on after a restart (a task of this user's; --name for another)
```

- `start` without `--run` goes on with the current run; a new run needs `--run` and `--mode`. It builds, leaves
  `boot.py` running hidden (`Start-Process`) and returns when the loop has reported in. It is refused while training is
  already up, while anyone else holds `Global\WolLeague`, and with under 20 GB free.
- `stop`: players finish their games, the learner checkpoints, everything ends. `pause`: the same, but the loop stays up
  (holding both locks) until `resume`. A pause survives a restart. With idle control (S9), both end quickly instead
  while someone is at the computer or the processes are held.
- `stop --kill` (said by `stop` when its `--wait`, 600 s, runs out): the loop's process is ended at once, after its
  command line shows it is this run home's loop with the token in `loop.json`; its job takes the children. Nothing is
  saved on the way: it goes on from what a kill at any moment leaves (below).
- The S11 trial: `start --run trial1 --mode trial` (12 h an arm, 1 h blocks); more: `extend 12`, `start`.
- `--source <dir>` builds from a folder as it lies (code not yet committed), for that start only: it isn't kept, so a
  restart, a logon and the looks between blocks build from the training worktree, and a run that follows main returns to
  main at its first look (`--set follow=false` holds it to the folder's build; a trial is pinned anyway). `--home` (or
  `AZ_HOME`) moves the run home; `<home>\config.json` can name other locks (the checks do).

### The run home (`A:\claude-work\az\`)

```
STATUS.md, status.json     the page, every 60 s and at each change of what it is doing
config.json current.json control.json loop.json boot.log, logon.py (autostart), boot-gave-up (the loop kept crashing)
builds\<id>\               actors.mjs, model.mjs, ml\wolaz, ml\wolml, build.json; current.json, failed.json,
                           moved.json (what main has done since a trial's build), worktree.json, fetch.log
runs\<name>\               run.json (settings; read again when it changes), state.json (every 5 s), model0\, logs\
                           frozen.json (a trial's build)
  <arm>\                   shards\ archive\ train\ (ckpt, models, metrics.jsonl) milestones\h000.. snapshots\s000..
                           warm\ control.json status.json games.jsonl errors.jsonl actors.log learner.log
```

### How it runs

- One process, half-second ticks, never waiting on a child. A block: the nets made or warmed, the learner, then the
  players; running; finishing (the players end their games and write their rows; AZ makes a last call of at most 120 s,
  PPO an iteration if the rows are there). Both processes end, so a trial's other arm gets the GPU and RAM.
- **A new net reaches the players through their control file** (`<arm>\control.json`: rev, model, snapshots, p,
  workers). Each worker is replaced as its game ends. A new process, because a net's wasm memory (26 MB) is never given
  back by the one that loaded it; and no game under way is lost, which restarting the runner would. A net the runner
  can't read is refused and the old one kept (its status and the page say so). `p` changes without replacing anyone.
- **AZ:** shards taken in every 30 s; a training call every 300 s of play (sooner past 1M rows owed, or for a
  milestone), cut at 600 s of work (each gap between two steps counts at most 2 s, so a hold in the middle doesn't use
  up the call), ending in a checkpoint and an export. p goes from 0.1 to 0.25 over the arm's first 2 active hours.
- **PPO takes turns:** when 900,000 rows wait, the players are held (they finish, write and wait; `ppo_train_workers`,
  0, go on), the learner makes one iteration, and they move to the new net. Shards are looked for every 3 s. The page
  raises an alarm when over 25% of an iteration's rows came from an older net.
- **Older nets:** the blank net starts each arm's pool; every active hour the export of the moment joins it; those over
  24 active hours old leave; each change of net draws 3 (by seed, arm and the change's number) for the 20% of seats
  that play them. Memory: about 26 MB a net a worker (some 1.2 GB for 3 across 16 workers); disk: 9.4 MB a net, so at
  most about 240 MB an arm.
- **Trial:** both arms start from one blank net (seeded with the run's seed) and the same actor seed, and take turns:
  whoever has had fewer whole blocks, a tie to AZ. A PPO arm's leftover rows wait for its next block.
- **Active time** counts only ticks (at most 2 s each) while playing with both processes up, so a held or paused run
  isn't charged. Starting and finishing are not counted (finishing is kept apart as `finish`).
- **Players are never quietly missing.** A worker that dies three times is not replaced by the runner, which now says so
  in its status (`lost`). The loop raises it, counts it as a crash, ends the runner gracefully and starts it again with
  all its workers; the arm is charged only the share of its players there was, so a trial's arms get equal work.
- **Speed watch:** players doing under 0.6 of their arm's best decisions and simulations a worker a second (over 2
  minutes, after 2 minutes of warming up) are opted out of power throttling again, spread over every processor, and said
  on the page. `slow_share` 0 turns it off.
- **Milestones:** `<arm>\milestones\hNNN` is the first export at or after active hour NNN (after a block's last
  training), with `milestone.json` (hours, step, games, build); `h000` is the blank net. All are kept. For S10:
  `--az-milestones 11=<home>\runs\<name>\az\milestones\h011,12=...`.
- **Disk:** after each training call the learner deletes the shards no checkpoint needs, keeping about one in 50 in
  `archive\` (up to 500 MB an arm); the 3 newest exports stay, and any in use. Free space is looked at every 15 s
  (under 20 GB: stops, needs you) and the run's size every 5 minutes (over 25 GB: the archives go first, then it
  stops). Logs over 50 MB are rotated at each hour of play (one older copy is kept).
- **Crashes:** a child that ends by itself is started again, at most 3 times an hour each, then the page says "Needs
  you" and the loop ends. `boot.py` does the same for the loop and leaves `boot-gave-up`. Silent players (180 s) or
  learner (900 s, while it has work) are ended and counted. `start` forgets the counts.
- **Each child is a tree:** it is started suspended, put in the loop's job and in a job of its own inside that, and only
  then let go. Ending the runner ends its workers with it, whether the loop kills it or it ends by itself.
- **A kill at any moment:** children are in the loop's job object and end with it. `state.json`, models, milestones and
  the checkpoint appear whole or not at all. The learner's budget and what it has seen are in its checkpoint, so rows
  taken after the last one are taken again, once. Lost: games under way, rows not yet written (at most 60 s or 4,096
  rows a worker) and training since the last checkpoint (at most 600 s).
- **Machine:** `Global\WolAz` and `Global\WolLeague` held while up; every child is opted out of power throttling by
  the loop (the runner's own opt-out is off, `--no-opt-out`).

### Builds and rule changes

- The loop never runs from the repository: a build is a folder named by a hash of its files, made aside, checked, and
  only then named current. The newest 3 are kept.
- The check: the Python imports; a blank net is made; each arm's net warm starts under the new code; 8 games searched
  and 8 with every decision recorded, a real training step of each through the learner process, games on both exports;
  the test `src/utils/dc/az/encode.test.ts`.
- At start, when the loop begins and between blocks (a one-arm run: each hour, still playing) it fetches `origin main`,
  takes `origin/main` when main is its ancestor, and builds only if files the build is made from changed there (the
  bundles' inputs, `ml/wolaz`, `ml/wolml`, `package-lock.json`). `npm ci` runs in the worktree when the lock file
  changes (a linked `node_modules` is refused).
- **A trial doesn't follow main.** It is pinned to one build when it first starts (`frozen.json`; pruning keeps it) and
  runs it to the end, so that no rules change lands on one arm's replay window harder than on the other's. The looks
  between blocks only note whether main has moved; the page says the rules are frozen and whether main has changed what
  they are made from. `az start --new-build` moves a trial on purpose. Long runs keep following.
- A new build: the loop ends with exit code 75, `boot.py` starts the new build's loop, and the learner and the pool are
  warm started (old-rules rows are dropped). A failed build changes nothing and shows under Alarms; that commit is tried
  again after 6 hours or at `az start`.
- **Only a verdict is held against a commit.** A look that was cancelled (a hold, a pause, a stop) records nothing and
  is made again. A step that timed out or could not run (no memory, a file in use, no network) is recorded without the
  commit, so the next look tries again. A look over an hour is told to stop.
- **The builder is never held and git is never cut off.** A hold, pause or stop tells it to stop (`--cancel` file): it
  kills its own build steps between and within them, but lets a git command finish. The fetch in the user's repository
  runs outside training's job, is waited for at most 90 s and is never killed. Only a builder that ignores the word for
  10 minutes is ended.
- **The training worktree** `A:\claude-work\wol-az` is the builder's alone and it repairs it: a half-made or damaged one
  is set aside (`wol-az.broken-<time>-<n>`) and made again, a stale `index.lock` or `HEAD.lock` is removed, and the
  checkout is forced. It refuses to touch a link, the repository itself, another repository's worktree, one it did not
  make, or one on a branch, and forces no checkout over a folder without its own mark inside (`.az-worktree`; a folder
  holding nothing but `.git` is a making that was cut off, and is finished).
- `boot.py` itself stays the version it was at `az start` or at the logon.

### Defaults

`run.json`, from `plan.py`'s `DEFAULTS` (`az start --set key=value`; `learner_options.<az|ppo>.<option>` reaches the
trainer's): 16 workers, n 16, depth 2, caps 200 turns and 6000 moves, 4,096-row shards flushed every 60 s, 4 learner
threads, and the intervals above.

### Measured (2026-12-02, RTX 3080, other work on the PC at times)

| what | measured |
| --- | --- |
| building and checking, idle | 1 to 2 min (Python 2-6 s, nets 3-6 s, AZ 17-28 s, PPO 12-34 s, the test 33-74 s) |
| first start from a worktree | `npm ci` 30 s; 3.5 min in all |
| players take up a new net (4 workers) | 5.3 s; held at 0 workers in 2.0 s, every row written |
| AZ, 16 workers, 4 min (3 min blocks, an export each 45 s) | 21,000 games an hour; 1,503 games, 102,000 rows, step 368; fresh value error 1.048 (trivial 1.400) |
| PPO at its real sizes, 6 min | an iteration every 117 s (about 66 s of play, 50 s of learning); lagged share 0, 0.07, 0.13; 40,000 games an hour; fresh value error 0.83 (trivial 1.41) |
| memory | training 3.8 GB (AZ) and 5.5-6.3 GB (PPO, with 1.25 GB of waiting rows); GPU 1.6 GB (PPO); workers 120-320 MB |
| worker memory over changes of net | a new process each time: no growth beyond about 25 MB for each older net added |
| trial, 4 min an arm in 2 min blocks | the arms took turns; a block ends in 3-10 s, the next arm plays 9 s later; 150-175 MB of disk an arm |
| loop killed in mid training | every process gone within 3 s; resumed at the same step, the 32 shards since taken once more, 3.998 trainings a row (budget 4) |
| pause, stop (training on the whole time) | 3.5-9 s, 5-12 s |
| a card change committed while training (one arm) | named after 4.5 min (the check shares the PC with the players), 16 s to end, training under the new rules 28 s later; the old window's rows left |
| a broken commit | on the status page 24 s later; the old build trained on |

A PPO iteration of 150,000 rows (the trial smoke's) lagged 0.23-0.63: what 16 workers have in hand is too much of so
small an iteration.

### Limits and what is unverified

- The longest run lasted under 20 minutes: no real hour-long block, no pool beyond 4 older nets, no 600 s checkpoint,
  no log rotation and no p ramp past its start has been seen.
- Not exercised: both silence watchdogs, the speed watch on really slow players, running out of disk during a run (the
  refusal at start and the run's cap were), a changed lock file, a power cut.
- The real worktree `A:\claude-work\wol-az` has not been made: `start` without `--source` works once the loop is
  committed on main, and is refused until then. The worktree path and its repairs were tried on scratch repositories.
- A new net takes about 3.5 s to warm start, each: with 24 older nets a code change costs about 90 s an arm.
- In a one-arm run the check slows both itself and the players for its minutes. A trial checks between blocks.
- The check runs one test file; a rules change that breaks something it and the 16 games don't reach is taken up.
- Milestones are never deleted (9.4 MB an hour an arm).
- A loop that is paused or waiting still holds `Global\WolLeague`: `stop` it to let the old league run.
- `wolml.procs.spawn` (frozen) is refused by Windows when a child has already ended, and lets a child's own early
  children out of the job; `machine.spawn` starts them suspended instead.

## S9 as built: idle control (2026-12-02)

`ml/wolaz/idle.py` (the rules: `Brain`, which knows nothing of Windows; the sensors; the controller), `winctl.py` (the
Windows calls, through ctypes and `nvidia-smi`, nothing new to install), `logon.py` (what the logon task runs). On
unless a run says `idle=false`.

### When it trains

| state | processes | moves on when |
| --- | --- | --- |
| waiting | none | no key, mouse or controller input, nothing full screen and nothing keeping the screen on for 10 min; other programs under 15% of the GPU and 25% of the CPU over the last minute; 12 GB of memory free |
| running | training | any input, a full-screen program, the screen kept on, or under 4 GB free for 10 s: held |
| held | suspended, memory and GPU memory kept | free again (the same 10 min, then the other programs measured): going on. Still held 20 min after the hold began, whatever for: ended. Memory still short after 5 min: ended |

- **What is asked, four times a second:** `GetLastInputInfo` (keys and mouse), XInput (a button, a trigger past 30 of
  255, a stick past 9000), `SHQueryUserNotificationState` (full screen, full-screen Direct3D, presenting),
  `CallNtPowerInformation` (some program asks for the screen to stay on: films, video, calls), free memory. While it
  matters, every 2 s: `nvidia-smi`'s GPU use and `GetSystemTimes` less training's own time. What can't be asked counts
  as in use.
- **Holding** is `NtSuspendProcess` on every process in the loop's job but the builder's, from the controller's own
  thread, so a hold never waits for the loop. It lists the job again until nothing new has appeared (a child started in
  the same instant), keeps a handle on each, and suspends and resumes each once. If that thread hasn't looked for 5 s,
  training is held. Going on opts every process out of power throttling again. The loop's watchdogs and time limits
  count ticks of at most 2 s, so hours held don't look like a silent child or a slow step.
- **The 20 minutes** (`presence_secs`) count from the start of the hold, whatever keeps it held: someone there, other
  programs' GPU or CPU use after they left (a long render, a windowed game on a controller that isn't seen), memory.
  Those programs get the RAM and GPU memory back. A short visit with nothing left running never ends anything: it is
  held, and goes on 10 min after the last touch. Keep `presence_secs` well above `idle_secs`, or every touch ends it.
- **Ending** (the hard stop): the players and any tool are killed while still held, so nothing wakes to use the computer;
  the learner is woken, given 15 s to checkpoint, and ended. **Lost:** the games under way, rows not yet written (at
  most 60 s or 4,096 rows a worker), a PPO iteration under way, and AZ training since the last checkpoint only if the
  learner misses its 15 s. A builder or tool step is done again.
- **Memory:** it goes on from a short-memory hold at 6 GB and starts again only with 12 GB (training itself takes up to
  about 6.5), so its own use doesn't set it off in a loop. Each time memory ends it, it rests 5, 10, 20 ... up to 60
  min; 30 min of training forgets them.
- **`az pause` and `az stop`** come first. With nobody at the computer they are graceful (the games finish). With
  someone there (as for holding: the last 10 min, so a command typed at this PC counts) or the processes held, they are
  quick: the end begins held, the players are killed where they stand and the learner gets its 15 s. Someone arriving
  during a graceful end makes it quick the same way. Held that once, so the learner can save. A pause holds until
  `az resume`, across restarts. With `idle=false` they are always graceful.
- **`az now <hours>`** leaves out input, full screen, the screen kept on and other programs' use, not memory. `az now 0`
  ends it.
- **Keep-awake:** `SetThreadExecutionState` (system required; the screen may sleep) while it is told to train; cleared
  on a hold, a pause, a stop, ending and waiting. The loop log notes each change with what had been asked before.
- **After a restart:** `az autostart on` copies `logon.py` into the run home and registers a task of this user's
  ("WolAz training": a minute after signing in, only while signed in, no administrator, no time limit, one at a time).
  `logon.py` starts `boot.py --logon` from the build in use, so the task depends on nothing in the repository. It starts
  nothing if training was stopped, gave up, can't be read or is already up, clears nothing and builds nothing; the loop
  it starts waits for the computer to be free like any other. The task runs the plain Python's `pythonw.exe`: the
  virtual environment's hands over to a console program and a terminal window opened.

### Settings (`run.json`)

`idle` (true), `idle_secs` 600, `load_secs` 60, `gpu_busy_pct` 15, `cpu_busy_pct` 25, `presence_secs` 1200,
`hard_learner_secs` 15, `ram_floor_gb` 4, `ram_low_secs` 10, `ram_resume_gb` 6, `ram_release_secs` 300, `ram_start_gb`
12, `keep_awake` (true). `config.json` `fake_sensors`: a file read in place of the computer (the checks).

### Measured (2026-12-02; 16 workers, AZ, RTX 3080; input from a fake source, thresholds of 20-40 s)

| what | measured |
| --- | --- |
| input to every thread of all 19 processes held (4 holds, 306-320 threads) | 0.13-0.20 s; no processor cycles used afterwards, no new process; one learner thread waits inside the kernel, where the suspension takes it on the way out |
| going on (`load_secs` 5) | 4.4 s after the computer looked free; every process opted out of throttling |
| ending after `presence_secs` 40 | 40.3 s after the hold; all 19 gone 0.56 s later; 3.7 GB of memory freed, GPU memory 2.1 GB to 1.77 (1.75 before the run); resumed at the step it had |
| `az pause`; `az stop` while held (when both still ended gracefully) | nothing left after 3.8 s; 5.2 s |
| `az now` with someone there; `az now 0` | players up 9.6 s later; held 0.6 s later |
| memory read as 3, 5 and 9 GB | held after 3.4 s (`ram_low_secs` 3); stays held; going on 0.2 s later |
| the real computer, idle (`idle_secs` 30, `load_secs` 10) | training 8 s after the loop started, not set off by its own load; stop 6.9 s |
| the logon task under a test name, then removed | stopped: started nothing; paused: the loop up and waiting; resumed: players 16 s later; no window at any point |

### What it misses, and what is unverified

- A controller that isn't XInput (unless Steam or Windows shows it as one) is not seen: a game with one, in a window and
  asking nothing of the screen, is caught only by its GPU or CPU use, and only before training starts. Reading or
  watching with no input, no full screen and no request to keep the screen on, and listening to music, look free.
- Once training runs, other programs' GPU and CPU use is not looked at (it can't be told from training's own on the
  GPU): only input, full screen, the screen kept on and memory hold it.
- A program that always asks for the screen to stay on (some players, a browser tab left playing) keeps training from
  starting; the status page says why.
- Windows' "an app asks not to be disturbed" state is deliberately not counted.
- If Windows were set to sleep after less than 10 minutes, training would never start (this PC: never sleeps).
- Not tried: real keys, mouse, controller or full-screen program (nothing was pressed on the desktop; the sensors read
  an idle computer correctly), a real sign-in or restart (the task was started by hand), a hold lasting hours, the PC
  put to sleep by hand while training, a hard stop while the learner was in the middle of a long call.

## S10 as built: gates and benchmark (2026-12-02)

`src/sim/dc/az/`: `gateStats.ts` (statistics and verdicts, pure), `match.ts` (one evaluation game), `sides.ts` (who
can sit, the frozen panel, the gate's seed), `ledger.ts` (the panel's readings), `gate.ts` (the command line),
`gate.test.ts`, `gateStats.test.ts`. Nothing here crowns, promotes or ships anything. **Where this section's gate and
trial rules differ from "The plan" above (the floor, the trial's primary reading, `stalled`), these are the rules**
(changed in review, before any verdict was given).

```sh
npx esbuild src/sim/dc/az/gate.ts --bundle --platform=node --format=esm --outfile=A:/claude-work/az/bundle/gate.mjs --log-level=warning
node A:/claude-work/az/bundle/gate.mjs gate  --candidate <model dir> --champion <model dir> --out <dir>
node A:/claude-work/az/bundle/gate.mjs aa    --model <side> --out <dir>
node A:/claude-work/az/bundle/gate.mjs aa    --model <net> --design ref [--seeds 20] --out <dir>
node A:/claude-work/az/bundle/gate.mjs panel --model <side> --out <dir> [--opponents hard,e0] [--anchors]
node A:/claude-work/az/bundle/gate.mjs trial --az <model dir> --ppo <model dir> --out <dir>
     [--best-deals 2000] [--search-n 32 --search-deals 200 --search-depth 2]
node A:/claude-work/az/bundle/gate.mjs trial ... --out <new dir> --extended
     --az-milestones 18=<dir>,19=<dir>,...,24=<dir> --ppo-milestones 18=<dir>,...    [--slope-opponents hard,medium,e0]
node A:/claude-work/az/bundle/gate.mjs h2h   --a <side> --b <side> --out <dir> [--design mirror|ref|solo]
```

- A side is a model directory, `blank:<seed>`, `e0`, `medium`, `hard` or `master`; `--<name>-n` searches at play
  (g = 0, depth 2), `--<name>-sample` draws from the net's odds (not in `trial`, which sets that itself).
- Every command: 16 workers opted out of throttling, `--seed`, `--deals`, caps as in training. `<out>` gets
  `config.json`, `results.jsonl` (a line a game, with the rules hash and engine fingerprint), `summary.json`,
  `summary.md`, and `verdict.json` (gate, trial). The same command again carries on (more deals may be asked); another
  side, seed, cap, rule or engine in one directory is refused; `STOP` in `<out>` stops it at the chunks in hand (4
  deals; 1 for a searched matchup). Exit code 0 whatever the verdict: read `verdict.json`.

### The games and the statistics

- A deal is (seed, player count, number): same cards, the guest at seat `number % players`, the actor's loop, caps and
  cut-off scoring (`scoredAt`). Medium, Hard and Master plan their own turn as in `runGame`. A table of nets is
  `playRoom`'s game move for move and a table of bots is `runGame`'s (tested). A sampling seat's dice are the deal's,
  the seat's and its salt's, whichever side sits there. A deal with a failed game is left out; over 1 failed game in
  1,000 in a matchup gives no verdict.
- **Seeds:** each command has its own. The gate's is mixed with the candidate's id (the hash of its weights), so each
  candidate plays other deals, a gate carried on plays its own, and each candidate takes its own `--out`. The panel's
  and the trial's are fixed. `--seed` overrides.
- Elo is `evalStats.ts`'s `eloOf`: one guest seat against `players - 1` equal seats of the table (2p: ordinary Elo;
  at 4p +30 is a share of .284 against .25, at 5p .229 against .2). It compares those two at those tables; it needn't
  add up across opponents. Intervals are 95%, normal, by the delta method; counts are pooled by weight with errors
  summed as independent (.45/.45/.05/.05; the trial .5/.5). A share of nothing or everything is held half a win in
  and marked "a bound". Made-up games of known strength are found again and covered 92-98% (tested).
- **Cut-off rates** are recorded for each count and direction (each variant of the design) in the summary and
  `verdict.json`. Over 25% in any one of them gives `stalled` in the gate and in the trial's primary reading.

| design | games a deal | estimate |
| --- | --- | --- |
| solo (panel, slope) | guest | the guest's share against 1/p |
| ref (gate) | candidate at the seat; champion at every seat | candidate - c x (champion at that seat - 1/p), c = cov/var held in [0, 1] (1 when the two played alike) |
| mirror (trial, h2h, A/A) | A at B's table; B at A's | (Elo of A's guest - Elo of B's guest) / 2, with the two games' covariance |

- **The gate's pairing is not the plain paired difference**: that is wider than the candidate alone unless the two
  games correlate over 0.5, and they don't (the saved M4 pairs: 0.23-0.33; E0 sampling in the A/A below: 0.2). At
  0.3 the plain difference is 18% wider than not pairing (so M4's intervals were), the fitted coefficient about 5%
  narrower. Both are in the summary. The champion's own games are half the gate's cost for that 5%.

### The champion gate

On 3000/3000/300/300 deals at 4p/5p/2p/3p, `crown` needs all of:

1. the weighted lower bound > 0;
2. no count under -30: **the lower bound at 4p and 5p, the estimate at 2p and 3p**. At 300 deals a 2p or 3p interval
   is about +/-38 to 40, so a floor on its lower bound asked the candidate to be shown ahead there: a candidate truly
   ahead everywhere by 10 / 20 / 30 Elo would have been crowned about 15% / 51% / 74% of the time. With the floor on
   the estimate: about 52% / 97% / over 99% (and 2% for one exactly level);
3. at least 30 deals at 4p, and 30 at 5p, whose two games gave the seat different shares;
4. no direction at any count over 25% cut off.

Otherwise `keep`; `stalled` (4) comes before `crown` or `keep`; `incomplete` or `invalid` before all, with `would` =
what the rule says on the games there are.

### The trial

- **Primary reading:** mirror, 2,000 deals each at 4p and 5p, **both arms sampling their own policy at temperature 1
  with common dice** (a seat's dice are the same in both directions). Best moves are not primary because a young,
  flat policy's argmax loops, and it judges AZ without the value head and search it trains for.
- **Secondary readings**, both required, which can withhold a verdict and never give one: the arms' best moves (2,000
  deals a count), and both arms searching at play, n = 32, depth 2 (200 deals a count).
- `pass`: AZ - PPO >= +30 with the lower bound > 0, and no secondary reading with its upper bound under 0. `fail`: the
  upper bound under 0 ("PPO clearly ahead"), and no secondary reading with its lower bound over 0. Else
  `inconclusive` (a withheld pass or fail says why): extend by 12 h, once.
- `stalled` (the primary reading over the cut-off limit): the first time as inconclusive (extend); again with
  `--extended` it stays `stalled`, no arm is taken and a person decides. A secondary reading over the cut-off limit
  never stalls the trial and withholds nothing.
- With `--extended`, a still-inconclusive head to head goes to the steeper least-squares slope over the milestones of
  each arm's last 6 h: each milestone **sampling** as in the primary reading, solo at 1,500 deals at 4p and 5p, on the
  same deals for both arms, against the first of Hard, Medium, E0 that has at least 20 wins' and 20 losses' worth of
  share at every milestone; none: no arm. A tie goes to PPO. **Medium is the fallback for a young arm** rather than an
  arm's earliest milestone: it is neither arm's, the same for both, and cheap; a milestone opponent belongs to one arm
  (or gives each its own scale) and young nets' tables run to the cap. Master is left out by default (hours of play,
  and it stands between Hard and E0).
- Too few milestones, a STOP or missing games in the slope: `incomplete`. Over the error limit there: `invalid`.
  `--min-deals` is for trying the command out.

### The frozen benchmark

- `A:\claude-work\az\panel\frozen\`: copies of `wolChampion.bin` (sha256 starts `1107ffd58126a27f`; a first freeze of
  other weights is refused), `wolMaster.json` and the tuned `wol.json`, made on first use and read from there. E0 is
  the v4 net's best choice with none of the app's habits or thinking. Medium is the planner on the code's own weights.
- The bots' code isn't frozen: each side's name carries a mark, the hash of the first 40 turns of one all-that-bot
  game at 2-5 players. A change that shows only later goes unseen.
- A complete panel (every deal, no matchup over the error limit, not stopped) appends a line to `panel\rows.jsonl`
  (never rewritten, so two finishing at once lose nothing; a model's latest line under a key is its reading). The
  summary lists only readings with the same rules, cards, engine, seed, caps, deals and bot marks. "Master at 0" is the
  `vs-master` reading; `--anchors` puts Hard and E0 on that scale.

### Measured (16 workers; files in `A:\claude-work\az\runs\s10\`)

**A/A of the gate's statistic** (`aa-ref-e0`: E0 sampling against itself with other dice, ref design, 20 seeds of 100
deals at 4p and 5p, 8,000 games, 13-15 games/s, none cut off):

| estimator | intervals holding 0: 4p, 5p, weighted | mean Elo weighted (standard error) | spread of the estimates / what the intervals claim: 4p, 5p, weighted |
| --- | --- | --- | --- |
| the gate's | 19, 20, 20 of 20 | -9.4 (4.9) | 33/39, 34/44, 22/30 |
| plain paired difference | 19, 20, 20 | -9.4 (8.2) | 50/53, 58/62, 37/41 |
| guest alone | 19, 20, 20 | -9.1 (4.9) | 35/41, 33/45, 22/30 |

Coverage holds (59 of 60 for the gate's), with intervals if anything wide. The mean sits 1.9 standard errors under 0;
about 3 Elo of it is the Elo curve's own bias at 100 deals (gone at 3,000), the rest read as chance (the paired
difference agrees with 0). c came to about 0.2 and 24-30 deals in 100 differed.

| run | result |
| --- | --- |
| `aa-e0`: mirror A/A, E0, 500 deals at 4p and 5p | same choices: exactly 0 [0, 0]; sampling with dice of each side's own: +8 [-9, +25]; none cut off |
| `gate-tenth-v2`: S7's PPO 657 against AZ 620, 1,320 games | `incomplete`, and `stalled` on what it has (70-100% cut off in six of eight directions; 0% and 97% at 2p); 27 games/s, 603 moves a game |
| `trial-s7`: the same two, 48 / 48 / 8 deals | `stalled`: cut off 100% (sampling), 90-100% (best), 88-100% (search) |
| `time-sampled`, `time-best`: 640 games each | 15.4 and 6.5 games/s; 1,109 and 1,585 moves; 100% and 99% cut off |
| `time-search-t40`, `time-search`: both seats' nets searching | 59.5 ms a move with the PC quiet (games cut at 40 turns); 115-120 ms while training ran (187 s a whole game) |
| `time-slope-medium`, `-hard`: PPO 657 sampling, solo | 22.8 games/s, 0-3% cut off; it won no game against either |

- S7's smoke nets (three iterations) run to the turn cap against each other however they choose, so a trial between
  nets like these is `stalled`. AZ 620 never beats PPO 657 on best choices. Nothing to read into the arms.

| evaluation, nothing else running (extrapolated) | games | time | plan's figure |
| --- | --- | --- | --- |
| champion gate | 13,200 | 8 min (600 moves a game) to 15 (1,100) | 3 min |
| trial: primary reading | 8,000 | 9 min (1,100 moves, all cut off) | 3 min |
| trial: best-move reading | 8,000 | 12-20 min | |
| trial: search reading (200 deals) | 800 | about 80 min (1,600 moves); `--search-deals 100` halves it | |
| **trial, all three** | 16,800 | **about 1.7-1.9 h** on nets that run to the cap; about half that if games end at 700 moves | 3 min |
| panel | 10,500 | about 55 min, 50 of them Master's 3,500 games | 5 min |
| panel `--opponents hard,e0` | 7,000 | about 5 min | |
| `--anchors` (once a rules/engine/bot change) | 7,000 | about 35 min | |
| trial slope, each opponent tried | 42,000 | about 30 min (Master: about 10 h) | |

### Limits and what is unverified

- No evaluation has run at its full size; the times are scaled up from the runs above.
- The slope has run through the command only on a few deals (its fit is tested on made-up points); nothing yet writes
  the hourly milestones in the form it takes (`<hour>=<model dir>`).
- Search timing is from nets of three iterations; a stronger net's games and searches may differ.
- Interval coverage on real games rests on 20 readings of 100 deals.
- Give `gate.ts` model directories that no longer change: a worker refuses weights that differ from the run's.
- `panel --anchors` recomputes the anchors in every directory it is asked in.

## Tray light

`tools\az\tray.cmd` puts a small dot near the clock: green while training runs, amber while waiting for the PC to be free
or paused, red when it needs you, grey when off. Hover for the hours trained; left-click opens the status page; right-click
has pause, resume and close (closing it never stops training). It reads `status.json` every 5 s and pops a short message
when training starts or stops. It is not started by the logon task; run `tray.cmd` again after a restart.
