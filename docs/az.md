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
final VP per seat / 30 (weight 0.1), turns left / 20 (0.05), Super-Villains beaten per seat (0.05). Only searched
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
and side heads, about 2M parameters. Warm start on rules changes.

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
| S4 | encoder v5 + coverage | |
| S5 | net v5 in TS and PyTorch with parity, then the f32 kernel | |
| S6 | walker / actor / WLS2 shards | |
| S7 | trainer (az and ppo modes) | |
| S8 | loop + status + commands | |
| S9 | idle control | |
| S10 | gates + benchmark | |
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

No refused simulation in any run. Stalls: none, except 2 searched 5p games on seed 7101 (scored by the rules' scoring).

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
