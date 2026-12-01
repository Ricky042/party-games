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

`manifest.json` (encoder version and sizes, `CARD_HASH`, `rulesHash()`, net version, sizes, layout, parameter count, and
`cardsSha256`), `weights.bin` (float32, little-endian, in the layout's order), `cards.bin` (the card table, so the card
data keeps one copy).

- `readModel` refuses another encoder or net layout. A different card count or hash, or different rules, is reported in
  `changed`, not refused: no weight's shape depends on the number of cards.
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
- The side head's "Super-Villains beaten" target is the raw count (VP / 30, turns / 20, beaten / 1: `SIDE_SCALE`).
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
| `side` [11] | final VP / 30 per seat, turns left / 20, Super-Villains beaten per seat (`SIDE_AT`, `SIDE_SCALE`) |
| `pi`, `prior`, `q`, `visits` | over the encoding's options: the target, the net's odds, q̂ (0 if not visited), visits |
| `chosen`, `sims`, `rootValue` | the option played, simulations run, the value head before the search |
| `game`, `at`, `move`, `turn`, `players`, `seat`, `ask`, `capped` | where it was taken (turn 0 is the draft; `ask` 1 is an answer step; `capped` 0 no, 1 moves, 2 turns) |

### WLS2

`"WLS2"`, a u32 header length, a JSON header (format, rows, `netManifest()`: versions, sizes, card and rules hashes; the
writer's `info`: run, worker, seed, n, depth, the SHA-256 of the weights and of each snapshot used; the column table),
then the columns, 16-byte aligned, as one zlib stream. `glob`, `seat`, `tokX` and `optNum` are mostly zero and are
packed bit for bit as a mask and the numbers it names. Written to `.tmp`, flushed and renamed.

`ml/wolaz/shards.py`: `Shard(path)`, `check(header, meta)`, `batches(paths, size, meta, rng)` giving (rows for
`model.collate`, targets). `check` refuses another net, encoder, size, card count or card hash; different rules alone
are accepted (the manifest says which). `python -m wolaz.shards <shard...> [--model dir]` prints hashes, and with a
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
- **The runner doesn't ramp p.** The loop (S8) passes `--p` and restarts it to change it.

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
- Python accepts rows made under other rules and refuses another card table.
- The side target "turns left" counts to the last turn played, however the game ended; in a capped game that is the
  distance to the cap's round.
- A decision made in the move that isn't kept (the last turn's end, or an answer to what it set off) is still a row,
  with that game's targets.

### Required in S7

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
