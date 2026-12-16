# War of Light: the machine-learning bot

Decision #474 (2026-11-27). The user wants "the most optimal machine learning bot possible" for War of Light. The big rules
changes are in, but card numbers will still be patched, so the bot is built to survive patches. Not the old league
(`climb`/`lineages` in `docs/sim.md`, which tune heuristic weights); this reuses the sim (`runGame`, `pool.ts`, Master as
teacher and rough check). Plan by an Opus Plan agent, 2026-11-27.

**New training is the self-play framework "az" (`docs/az.md`, #531, 2026-12-01).** It starts from random weights and
takes over from the PPO run `ppo5`, which is paused. This doc stays the record of the PPO runs and of the bot in the app.

**Status (2026-12-01):** step 0 and stages (a), (d) and (b) done, gates passed (stage a's speed gate missed and
accepted); DAgger skipped. The cloned net is run `bc3`. Stage (c), the PPO league: `ppo1`, `ppo2` and `ppo3` came first,
then `ppo4`, on equal turns (#505), stopped at iteration 83 on 2026-11-29, then `ppo5`, paused since 2026-11-30 at
iteration 570 (it was trained on the old Super-Villains, before #529). No run is training. `ppo4`'s `c000`, "E0" to
the user, is in the live app as War of Light's "Champion" bot (#483, #508); the dev server plays the newest champion
(see "Playing the champion"). It thinks about the order it plays its turn in (see "Thinking about play order") and
follows a few plain rules on top of the net (see "Passive blind spots and rules"). The same net advises players on their
own turn (#484, see "Champion hints"). The base set has its own Champion net, B11, which also drives the base set's hints
and grades (#550, #553; "The base set's net"). Next: below, "Next steps".

**Master is not the target** (the user, 2026-11-27): "we might be putting too much weight on how good master was, like
it was okay, it was just good compared to a poor bot in expert. I would win 80% of games against master quite easily i
think", and later "when i say 80% win it was in 4 and 5 player lobbies". So 4 and 5 players matter most. Master is a head
start and a rough check, and it can no longer measure 4 and 5 player progress (see "The yardstick now"). The real test
is the user playing the net.

On 2026-11-28: "i want them to improve in all areas but to be fair i usually play against like 3 other bots + myself so 4
to 5 player games".

## Design

- **The net is just another `Bot`** (`move`, `answer`), so `runGame`, the pool, the eval and `drive.ts` work unchanged.
  The engine's `legalMoves` and `applyMove` stay the only judge of what is legal.
- **One decision shape:** a context plus a list of option tokens, softmax over the legal ones only. A `choose` prompt is a
  sequence of "pick one more card, or STOP" (STOP legal only when the count fits); `option` prompts have one token per
  option; `defend` is a pick from the Defenses or STOP.
- **Cards by features, never by id** (`features.ts`): type, cost, VP, colour, keyword flags, and a walk of each card's
  `WlOp` trees (op kinds, foe ops, conditions, triggers). A patched card means something at once. Engine-coded rules that
  are not in the data (Super-Villain passives, commanders) get small vocabularies with an "other" bucket.
- **Hidden information:** the encoder reads only the seat's `View` plus public facts (`Public`, built by `publicOf(st,
  pid)`: prices, the Super-Villain passives' counters, the turn's counts); a test checks that two deals the seat cannot
  tell apart encode the same.
- **The encoder sees what matters:** a rule that changes what a player should do must show up in it, and two different
  choices must never encode the same (tests in `src/utils/dc/ml/ml.test.ts`).
- **Network** (~0.8M parameters): a card MLP whose table is computed once per weight load, per-zone sums plus globals into a
  256-wide context, an option scorer, and a value head with one win share per seat (works for 2 to 5 players). ReLU and
  LayerNorm only, ties to the lowest index, search budgets in nodes, so every phone agrees. The play-order search is the
  exception: it stops on time. For the Champion bot only the host's phone runs it; for the hints (#484) each player's
  phone runs it for its own advice.
- **Inference is in-process, from TypeScript.** The phone runs `net.ts`; training and eval run the same sums faster,
  to the same bits ("Speed"). The Python trainer (PyTorch on the RTX 3080) only trains and publishes weights; nothing
  crosses TS↔Python per decision. Actors write columnar shards.
- **Installs stay on A:** venv `A:\claude-work\ml-venv`, uv cache `A:\claude-work\uv-cache`, CPython 3.12 from
  `A:\claude-work\python`. Runs live in `sim-out/ml/<run>/` (`STOP`, `status.json`, `progress.md`, weights, snapshots).
  The league bundles committed code only (`git archive HEAD src`) unless given `--bundle`.

## Stages and their gates

| Stage | What | Gate | Time |
| --- | --- | --- | --- |
| 0 | Engine speed | same games, faster | done |
| a | Env, features, encoder, TS net, actors, shards, Python env | hidden-info test; 10k random-net games with no refusals; TS vs PyTorch within 1e-4; ≥ 50 games/s with the net | done (28 games/s, accepted) |
| d | Eval harness (before b) | Master vs Master reads 0 ± CI | done |
| b | Behaviour cloning from Master (DAgger skipped) | ≥ 85% move agreement; ≥ 30% 3p win share vs two Masters | done (85.3%; 32.3%) |
| c | PPO self-play league (mostly itself and its snapshots, KL to the cloned net early) | each champion passes the champion rule; then clearly past Master, and the user plays it | built; `ppo1` to `ppo5` run, none running now (`ppo5` paused); 2–5 days |
| e | Search at play time (determinised PUCT, value-head leaves) | ≥ +30 Elo over the net alone, ≤ 100 ms a decision | only play order built (#482); the rest 2–3 days |
| f | Weights export, `nn:` sim bot, lab | 2p–5p eval passes; ≤ 5 ms a forward pass at phone speed | export and the app level done (#483); phone speed untried |
| g | Patch workflow: card and rules hashes in each model's manifest, warm-start retrain script | a stale model is flagged | ½ day; 4–12 h per patch |

**Playing it:** over the home network and in the app (both built, see "Playing the champion"). **A champion goes into
the app only with the user's yes** (decision 362): an opt-in level, weights fetched when needed, no new npm dependency.

**If throughput disappoints:** the net decides only the strategic choices (buys, calls, cycles, answers) and Master's turn
search orders the plays (about 3× faster); train 3–4 players first; a narrower net.

## Step 0: engine speed (2026-11-27)

A CPU profile of 60 Hard-bot games showed `clone` in `src/utils/dc/core.ts` (`JSON.parse(JSON.stringify())`, run on every
move) taking 36% of all time, and `baseId` (`split('#')`) 5%. Both are now hand-written with the same meaning
(`core.test.ts`); 110 full game records at 2 to 5 players hash the same before and after. One core, War of Light, 3
players: random bot 4,900 → 9,300 moves/s, Hard 3,100 → 5,000 moves/s. Master's own thinking dominates its time
(~0.7 games/s). Bench: `sim-out/bench/bench.ts` (gitignored).

## Stage (a) so far (2026-11-27)

- `src/utils/dc/ml/features.ts`: 48 plain columns plus 256 signed hash buckets over every leaf of a card's `wl` tree
  (full path and op-plus-field). Ids are hashed in only where the engine's own code holds the card's behaviour
  (Super-Villains, commanders, cards with no `wl`). `FEATURE_VERSION` 3 (see "The encoder's blind spots").
- `encode.ts`: 144 globals, 34 zones (mine 8, each foe 5, shared 6), options of 32 kinds (13 fixed, 10 hashed ability
  prefixes; trophy, weapon, all and a number each their own; 5 hashed buckets for any other option id) with 12 numbers
  (price, Power after, STOP, where a picked card lies and whose it is, Evolve counters, dark colour). An option id that is
  a card or hero is that card. `CARD_IDS` is the fixed card order the shards store; a hero maps to its commander's card.
  Cards are sorted in each decision, so a hidden order can't change a sum.
- `net.ts`: 779,590 weights (`SHAPES` is the contract with `ml/wolml/model.py`); per-card work cached. Training and
  eval run it through `fastNet.ts` ("Speed").
- `netBot.ts`: the net as a `Bot`; `sample` for training, else the best option. Run with `answerFirst: 0`, so a
  move `plan` returns is always the one made.
- Tests (`ml.test.ts`): every card's features; the hidden-information check (a redeal the seat can't tell from the real one
  encodes the same, over 30 rooms × every seat); fresh-net games at 2 to 5 players with nothing refused; the best-move bot
  repeats a game exactly.
- Parity: `npx tsx src/sim/dc/ml/dump.ts --out sim-out/ml/parity`, then from `ml/` (after `. ./env.sh`)
  `A:/claude-work/ml-venv/Scripts/python.exe -m wolml.parity ../sim-out/ml/parity`. Exact: 2,327 decisions, 15,082 options,
  0 logit error in double precision.
- Python: `ml/pyproject.toml` + `uv.lock` (torch 2.6 cu124); `. ml/env.sh` then `uv sync` from `ml/` builds the venv on A:.
- Gate (a) passed: 10,000 fresh-net games had no issues but `moveCap` (512) and `noBuy` (91), both expected from a
  random net. Repeated on the new encoding: 1,000 games, only `moveCap` (46) and `noBuy` (10), no fallbacks.
- Speed with a trained net (3 players, 18 workers, self-play): 28 games/s, ~16,800 decisions/s, 48.5 turns a game, no
  stalls. Below the planned 50 games/s; accepted.

## Stage (a) finished, (d) and (b) built (2026-11-27, decision 476)

- **Command line:** bundle once, then run the bundle (its workers fork it):
  `npx esbuild src/sim/dc/ml/cli.ts --bundle --platform=node --format=esm --outfile=sim-out/bundle/ml.mjs --log-level=warning`.
- **Actors** (`src/sim/dc/ml/actors.ts`): `node sim-out/bundle/ml.mjs actors --run <name> --mode self|bc|dagger --games N
  --players 2,3,4 --workers 18 [--weights <file> | --net-seed 1] [--beta 0.5] [--temp 1] [--no-write] [--seed S]
  [--chunk 10]`. `self`: the net at every seat sampling its odds; `bc`: Master at every seat, each decision labelled;
  `dagger`: the net acts on 1 − beta of the decisions, Master labels all. `--games` is per player count. Writes
  `sim-out/ml/<run>/` (`meta.json`, `cards.bin`, `traj/*.wls`, `status.json`, `progress.md`); a `STOP` file there stops
  new chunks going out, and the run ends when those being played do. Runs don't resume: rerun with a new `--seed` and
  `--run` and train on both folders. All games use
  `answerFirst: 0` and dealt heroes (no draft). `actors --plan <plan.json>` plays one league iteration: self-play with
  a line-up per task (`learner` or a sim bot name per seat).
- **Shards** (`shard.ts`, read by `ml/wolml/shards.py`): one `.wls` file per chunk, "WLS1" + JSON header + 16-byte-aligned
  columns (per decision glob, players, counts, label, logp, value targets me-first, game, seat, turn, end; per card zone
  and card; per option kind, cards, numbers). About 1 KB a decision. A game with an engine error or a refused learner
  answer is dropped; a stalled game is kept in `self` mode with every share 0 (so stalling can't hide a loss) and
  dropped otherwise.
  `python -m wolml.check_shards <run> <weights.bin>` recomputes the recorded log odds in PyTorch: 2e-7 error.
- **Teacher** (`teacher.ts`): Master through the same walker the net uses (`walker`, `walkAnswer`, `moveItems` in
  `netBot.ts`), so a label is exactly the net's decision. A teacher game is Master's game move for move (test); 0 decisions
  dropped so far.
- **Sim bot names** (`src/sim/dc/bots.ts`): `master[:as=X]` and
  `net:<weights.bin>[,sample=1,t=1,think=1,rules=<feed|punch>+dodge+plague+hold,as=X]` (`think`: the play-order search;
  `rules`: see "Passive blind spots and rules").
- **Eval** (`evalStats.ts`, pure and tested): `node sim-out/bundle/ml.mjs eval --cand <bot> [--vs master] [--players 2,3,4]
  [--games 300,600,300] [--workers 18] [--seed 9001] [--out f.json] [--detail 2] [--rows rows.jsonl]
  [--sprt 30 [--max-games 3000]]`: the candidate at one seat a game (rotating), the rest the field; per count share,
  edge ± 95% and Elo (share per seat over an opponent seat's, so 0 means fair at every count), and a pooled Elo.
  `--sprt` plays batches until the sequential test of that many Elo decides. **Gate passed:** Master vs Master, 1,200
  games: 2p +5 [−35, 44], 3p +9 [−21, 37], 4p −8 [−57, 35]; 474 s on 8 workers.
- **Style** (`style.ts`): `node sim-out/bundle/ml.mjs style --rows <rows.jsonl> --cand <name> [--vs master]
  [--prev style.json] --out <dir>`: how the candidate played in an eval run with `--detail 2`, beside the field.
- **BC trainer** (`ml/wolml/bc.py`): from `ml/` after `. ./env.sh`: `A:/claude-work/ml-venv/Scripts/python.exe -m wolml.bc
  --data ../sim-out/ml/<run> --out ../sim-out/ml/<run>/net [--epochs 6] [--batch 2048] [--lr 1e-3] [--value 0.1]
  [--init w.bin]`. Policy cross-entropy over each decision's options plus `--value` × value cross-entropy; 4% of games
  held out; agreement = the net's best option is Master's. Writes `weights.bin` + `manifest.json` (feature version, card
  hash); refuses runs of mixed feature versions or card features. Trained weights pass the TS↔PyTorch parity exactly
  (`dump.ts --weights`).
- **Speeds seen:** Master labelling ~3 games/s on 18 workers (~590 decisions and ~48 turns a game, 2 to 4 players).

## The encoder's blind spots (2026-11-27, decision 477)

- Different choices got the same option token, so only the first could ever be taken: trophy and weapon hashed to one
  bucket, the same card in hand and in the discard pile or in two players' Crypts looked alike, and so did hero draft ids.
- A review then found facts the net never saw: Krona's clock, Relic's dark colours, Parallax's possession and the last
  Power, The Anti-Monitor's health and damage, the Super-Villain's price when unaffordable, Tantrum's Power made, Evolve
  counters, the commander's call cost and Volthoom's commander, a foe's played cards and bank.
- All fixed in `FEATURE_VERSION` 3. Data and weights from earlier versions are stale (run `bc1`: 9,000 games, 5.24M
  decisions, not to be used).

## Behaviour cloning, gate passed (2026-11-27)

- Data `bc3`: Master at every seat, 6,720 games (2,240 each at 2, 3 and 4 players), 3.95M decisions, none dropped,
  seed 103.
- Trained with `--batch 1024 --lr 2e-3 --epochs 8 --value 0.1`: 85.3% held-out agreement (gate 85%). The value weight's
  default is now 0.1: at 0.5 it memorised games. Held-out value loss still rises with the epochs.
- Weights: `sim-out/ml/bc3/net/weights.bin`.
- Eval, one seat the net and the rest Master (400, 600 and 400 games at 2, 3 and 4 players): share 0.496 / 0.323 / 0.236
  (fair 0.500 / 0.333 / 0.250), pooled −8 Elo [−28, +12], no issues. The 30% 3p gate passed.
- DAgger skipped (see the user's ruling at the top).

## Stage (c): the PPO league, as built (2026-11-27, decision 478)

- From `ml/` after `. ./env.sh`: `A:/claude-work/ml-venv/Scripts/python.exe -m wolml.league --run ppo1 --init
  ../sim-out/ml/bc3/net/weights.bin --hours 10 [--anchor w.bin] [--max-iters N] [--bundle ml.mjs]`. Commit first: it
  bundles `HEAD` unless `--bundle` is given.
- One iteration: write a plan (who sits in each game), play it with the Node actors, train on the shards, write the next
  weights. The next iteration's games are played while this one's are learned from ("Playing ahead", #527). Settings in `sim-out/ml/<run>/league.json`, read again every iteration. The same command resumes a killed run;
  a `STOP` file ends it between iterations. Child processes die with the league (`procs.py`).
  Today a run is started, paused and resumed with `tools/ml` (see "Leaving a run").
- Defaults: 300,000 decisions an iteration; games at 2, 3, 4 and 5 players 15%, 20%, 40% and 25% (`ppo1` used 25, 35,
  25 and 15); the first seat is the learner, the others learner 40%, snapshots 34%, the rivals 18% ("Rivals", #517) and
  the old hand-written league's `vp6`, `attack5`, `dredge10` and `yellow7` 2% each (Master and Hard no longer sit by
  default; a bot whose model file isn't under the root gets no seats, with a log line); 3 warm-up iterations train only
  the value head; the pull towards the anchor (the starting net) eases from 0.05 to 0.005 by iteration 150; a snapshot
  every 10 iterations, a test every 25.
- Learning (`ppo.py`): the only reward is the seat's win share at the end; advantages (GAE) run unbroken through a turn
  and decay from one of the seat's turns to the next. The recorded odds are checked against those of the weights that
  played.
- Graphics memory: the league holds PyTorch to 0.6 of the card (`GPU_SHARE`) and empties its cache after each
  iteration. Without that the cache grew until it filled the RTX 3080 (10 GB), Windows paged it to system memory and
  training froze (iteration 162 of `ppo1`). A step needs about 1.2 GB; training time per iteration is unchanged (about
  19 s).
- **Champion rule** (`c000` is the starting net):
  - Beats the champion head to head: sequential test at Elo 30 not rejected, pooled lower bound above 0.
  - Head to head and against old champions, every count from 2 to 5 players is tested, 4 and 5 weighted most (`eval.h2h`:
    30, 40, 80 and 50 games a batch; `eval.hof`: 75, 125, 250 and 150). Master plays 200, 300, 500 and 400
    (`eval.master_games`). Through `ppo1` the head to head and old-champion tests were fixed at 2 to 4 players (3 players
    weighted most), so 5 players never counted toward crowning.
  - More than 0.5% of games with a problem (`max_issues`) in any test (head to head, against Master or against an old
    champion) refuses it.
  - Master (2 to 5 players) only catches a collapse: no more than 100 Elo under the champion, 120 under the best any
    champion read, or 150 at one player count.
  - Not worse than the champion against a field ("The field test", #516), run after the head to head and before
    Master. The old-champion tests (`c000` and the one before, lower bound above −20) are off (`eval.hof_enabled`).
  - The deals change with the iteration, and a restart can't crown twice.
- Each champion gets `champions/cNNN/` with weights, `report.md` (with how it plays, including its average final score at each player count against Master, #575) and `style.json`.
- The run stops if more than 0.5% of games break, or more than 2% stall three iterations running; falling entropy,
  longer games or a weak value head are logged as alarms.
- Watching a run: a frozen run never reads as failed, so the watcher must also catch a stall (`status.json` not updated
  for over 12 minutes), not only a failed state.
- Check: bundle, then `python -m wolml.test_ppo` from `ml/`.

## Sign test `sign1`, passed (2026-11-27)

Start from the cloned net `bc3`, the learner against Hard only, 23 iterations. The learner's share rose from 0.54 to
0.645 and Hard's fell from 0.20 to 0.154. First-batch ratio 1.00001, clip fraction 0, no errors.

## The long run `ppo1` (2026-11-27, decision 479)

- Started about 20:30 from `bc3` for 12 hours, detached; ended 08:30 on 2026-11-28: 704 iterations, 491,090 games,
  10.5 hours of running. Paused and restarted at 23:35 at iteration 162 for the graphics-memory and problem-games fixes
  (about 17 minutes lost, no learning lost). The final champion is `c010` (06:31).
- Output in `sim-out/ml/ppo1`. A `STOP` file there ends it between iterations. Resume from `ml/` with `python -m
  wolml.league --run ppo1 --hours <n>` (no `--init` once its state exists; take the `STOP` file away first).
- Iterations 50 to 150 (five tests) were all refused for only 1 to 3 never-ending games (6,000 moves) each: the Master
  check allowed none. It now allows the same 0.5% as the other tests.
- Champions against the live Master (`src/utils/dc/bots/tuned/wolMaster.json`, the first league's dredge `c004`), one
  seat against Masters. Win share; an even share is in the header:

| Champion | Iteration | 2p (.50) | 3p (.33) | 4p (.25) | 5p (.20) | All counts, Elo |
| --- | --- | --- | --- | --- | --- | --- |
| `c000`, the cloned net | 0 | .507 | .323 | .238 | .180 | -7 |
| `c001` | 25 | .673 | .458 | .388 | .360 | +109 |
| `c002` (2.6 hours) | 175 | .903 | .823 | .747 | .650 | +381 [+356, +406] |
| `c003` | 200 | .927 | .836 | .753 | .680 | +404 [+376, +431] |
| `c004` (3.5 hours) | 225 | .922 | .841 | .785 | .650 | +409 [+381, +436] |
| `c005` | 250 | .950 | .848 | .777 | .693 | +433 [+402, +464] |
| `c006` | 300 | .960 | .849 | .772 | .730 | +445 [+412, +478] |
| `c007` | 325 | .963 | .886 | .818 | .683 | +480 [+444, +516] |
| `c008` | 400 | .958 | .882 | .782 | .693 | +464 [+430, +497] |
| `c009` | 475 | .968 | .887 | .792 | .820 | +495 [+458, +532] |
| `c010` (8.6 hours) | 575 | .967 | .899 | .773 | .670 | +483 [+445, +520] |

- The 5 player cells in these reports are only 150 games. `c009`'s .820, checked on 1,000 games, was .677 (4 players
  .775).
- Head to head: `c002` beats `c001` by 275 Elo, `c003` beats `c002` by 40, and each champion from `c004` to `c010` beats
  the one before by 23 to 32.
- How `c002` to `c004` play beside Master: more Power a turn (about 13 v 8), beat more Super-Villains (3.3 v 1.9) and
  keep 97% as trophies (v 52%), buy about twice the Victory Points and cost 5 to 6 cards, own more cards and fewer
  Weaknesses, and call the commander in more games.
- The old first-league champions (never on `main`), one seat against Masters, 4p / 5p share: vp `c006` .453 / .350
  (+147 Elo), attack `c005` .444 / .338 (+140), dredge `c010` .431 / .307 (+124), yellow `c007` .405 / .283 (+105),
  league4 madness `c000` .165 / .115 (-101). `c003`, one seat against the best of them (vp `c006`): 4p .594, 5p .492
  (+247 [+221, +274]).

### The yardstick now (2026-11-28)

- Against Masters the 4 and 5 player shares are flat from `c004` to `c010`, but the net kept improving: `c010`, one seat
  against `c004`s, wins .407 at 4 players (even .25) and .316 at 5 (even .20), +116 Elo [+98, +134].
- Against the old league's vp `c006`, `c010` wins .701 and .567 (4 and 5 players, +313 Elo), where `c003` won .594 and
  .492 (+247).
- So new champions are read against vp `c006` and against `c010`, at 4 and 5 players, on 1,000 games.

### How `c010` plays by player count (self-play, per seat)

| | 2p | 3p | 4p | 5p |
| --- | --- | --- | --- | --- |
| Turns a game | 16.0 | 14.5 | 13.5 | 12.6 |
| Cards drawn a turn | 4.3 | 3.1 | 2.5 | 1.9 |
| Cards bought a turn | 2.05 | 1.86 | 1.71 | 1.52 |
| Super-Villains | 4.0 | 2.6 | 2.0 | 1.5 |
| Victory Points bought | 17.1 | 10.3 | 6.6 | 4.7 |

- The opening and the colour mix are the same at every count. At 5 players it buys more cheap red and black cards (Vice,
  Wrath of the Red, Ratchet, Black Lantern Ring); at 2 players more Despotellis, more yellow and violet, and some more
  cards of cost 5 to 6.
- Mill-engine decks win 1.31 times an even share at 2 players and 0.86 times at 5 (a correlation).

## The second run `ppo2` (2026-11-28, decision 480)

- Started about 08:32 from `ppo1`'s `c010`, with no time limit. A `STOP` file in `sim-out/ml/ppo2` ends it; resume from
  `ml/` with `python -m wolml.league --run ppo2` (take the `STOP` file away first).
- It uses the new player counts and test sizes above. Its own `sim-out/ml/ppo2/league.json` also changes three things:
  the 10% of seats that were Master and Hard go to old league champions at 2.5% each (vp `c006`, attack `c005`, dredge
  `c010`, yellow `c007`); the learning rates are halved (`lr` 5e-5, `value_lr` 1.5e-4); the pull towards the anchor stays
  at 0.005.
- Champions against the live Master, one seat against Masters (win share; an even share is in the header). Reports in
  `sim-out/ml/ppo2/champions/`:

| Champion | 2p (.50) | 3p (.33) | 4p (.25) | 5p (.20) | All counts, Elo | Head to head with the one before |
| --- | --- | --- | --- | --- | --- | --- |
| `c000`, `ppo1`'s `c010` | .930 | .922 | .813 | .693 | +450 | |
| `c001` (09:11) | .945 | .913 | .826 | .740 | +470 | +34 [+10, +58], 1,000 games |
| `c002` (09:51) | .970 | .913 | .853 | .739 | +497 | +28 [+8, +49], 1,400 games |
| `c003` (10:52) | .975 | .917 | .810 | .750 | +487 | +46 [+15, +76], 600 games |
| `c004` (11:27, iteration 125) | .980 | .913 | .818 | .743 | +493 | +14 [0, +28], 3,000 games |
| `c005` (12:59, iteration 200) | .970 | .893 | .830 | .728 | +475 | +15 [+1, +29], 3,000 games |
| `c006` (15:19, iteration 325) | .980 | .937 | .837 | .749 | +515 | +22 [+7, +36], 2,600 games |

- `c002` against the old league's vp `c006` (1,000 games each, one champion seat, vp `c006` elsewhere): 4p .746, 5p
  .612, pooled +349 Elo [+332, +365]. `ppo2`'s start read .701, .567 and +313. This is the plain net, thinking nothing
  ahead.
- `c003` reads the same against vp `c006`: 4p .748, 5p .616, pooled +351 Elo [+334, +368]. Its gain over `c002` shows
  only head to head.
- `c004`, in the app until #508, is about equal to `c003` head to head. Against vp `c006` (1,000 games each): 4p .748, 5p
  .629, pooled +356 Elo [+340, +373].
- `c006` beats `c004` by +28 Elo [-4, +61] over 600 games, so level is not ruled out. Against vp `c006` (1,000 games
  each): 4p .754, 5p .646, pooled +366 Elo [+349, +382]. It plays much as `c004` does.
- The gap may flatter the champion: vp `c006` learned its values before all the Super-Villain passives were in (#473),
  and `ppo2` meets it in 2.5% of seats.
- Run that eval with a current bundle (`sim-out/ml/ppo2/bundle/ml.mjs`, or rebuild): the old `sim-out/bundle/ml.mjs`
  refuses today's weights.

## The third run `ppo3` (2026-11-29, decision 493)

- The user: "okay yes please adjust to the new rules please and begin training". Started 00:27 from `ppo2`'s `c006`, on the
  rules of #489 and #490 (bundle of `efec8d41`), with no time limit and a copy of `ppo2`'s `league.json`. A `STOP` file
  in `sim-out/ml/ppo3` ends it; resume from `ml/` with `python -m wolml.league --run ppo3` (take the `STOP` file away
  first).
- **A rules change means a new run.** A run bundles the code once, at its start, so resuming an old run plays the old
  rules. Start the next one with `--init` the newest champion's weights.
- Its `c000` is `c006` playing the new rules: +517 Elo against the live Master over 1,400 games (4p .855, 5p .765). On
  the old rules it read +515.
- Stopped at 21:48 on 2026-11-29, iteration 590, for equal turns (#505).
- Champions: `c001` (+522 against the live Master; +30 [+6, +54] over `c000`, 1,000 games) and `c002` (iteration
  325; +537; +57 [+20, +95] over `c001`, 400 games) and `c003` (iteration 575; +524; +28 [+8, +49] over `c002`, 1,400
  games). Reports in `sim-out/ml/ppo3/champions/`.
- `c002` beats `c004` (then in the app) by +58 Elo [+47, +69] over 4,500 games at 2 to 5 players. It did not go into the
  app: the user, 2026-11-29: "no don't add to live just keep training please".

## The fourth run `ppo4` (2026-11-29, decision 507)

- The user: "please switch to the new rules please". Started 21:49 from `ppo3`'s `c003`, on equal turns and the Entity's
  Champion at 5 (#505; bundle of `17205813`), with no time limit and a copy of `ppo3`'s `league.json`. A `STOP` file in
  `sim-out/ml/ppo4` ends it; resume from `ml/` with `python -m wolml.league --run ppo4` (take the `STOP` file away first).
- Stopped on the evening of 2026-11-29 at iteration 83, at the user's request ("stop the current training"). No champion
  beyond `c000`: the tests at iterations 25, 50 and 75 were refused (head to head -0, +6 and +8 Elo, lower bounds -23,
  -18 and -6).
- Start a run detached with PowerShell's `Start-Process -WindowStyle Hidden` (`cmd.exe /c` the command, `pid.txt` holds
  its id), never `Win32_Process.Create`: started that way, Windows keeps the game workers on the 4 efficiency cores
  (about 3 of 20 threads, iterations four times as long).
- Its `c000` is `ppo3`'s `c003` playing the new rules: +543 Elo against the live Master over 1,400 games.
  Readings from earlier runs were made without equal turns, so they don't compare exactly.
- To the user its champions are **E0, E1, …** (E for equal turns): they said its numbers sounded behind `c004`, then
  in the app. Files and logs keep `c000`, `c001`.
- **E0 is in the app** (#508), in place of `ppo2`'s `c004`. Its weights are `ppo3`'s `c003`, so none of its training
  was on equal turns. Under the rules before equal turns (#505) they beat `c004` head to head by +63 Elo [+53, +74]
  (win share 63% at 2 players, 42% at 3, 30% at 4, 27% at 5). On equal turns they read +543 [+411, +675] Elo against
  the live Master over 1,400 games; they were not measured head to head against `c004` there. Same network size, so the
  same speed. Not seen on a phone.
- `ppo4`'s net had no input saying the last round has started (`wlFinal`, `wlFirst`), only the Super-Villains left,
  the main deck's size and the turn count. Feature version 4 adds it (below, #512); no net has trained on it yet.

## Leaving a run (2026-11-30, decision 511)

- **Code and run are apart.** A league bundles the code committed in the repo it is started from into
  `<root>/sim-out/ml/<run>/bundle/ml.mjs` (built under another name and moved into place;
  the unpacked code is in that repo's `sim-out/ml-code/<run>/`). `--root <dir>` says where `sim-out/ml/<run>` lives and
  where Node runs (default: the repo), so a worktree's code can train into another checkout's `sim-out`.
- **Start or resume** only with `tools/ml/start-run.ps1 -Root <dir> -Run <name>` (`-Letter F -Init <weights.bin>
  [-Config <json>]` for a new run, `-Resume [-Rebundle]` for an old one). It runs hidden at normal priority, logs to
  `league.log` and `league.err`, writes `pid.txt` and `sim-out/ml/current.json`, and refuses a second league.
- **One league at a time**, however it is started: `League` holds a machine-wide lock (the mutex `Global\WolLeague`) and
  one on the run's folder (`league.lock`), both gone when its process ends (decision 515). A smoke run can't run beside
  a real one. A league started from older code holds neither.
- **Pause** with `tools\ml\pause.cmd` (ends after the iteration or test part under way), `tools\ml\pause.cmd now`
  (kills the league and its workers), `tools\ml\resume.cmd` to carry on; `-Root <dir>` for a run started from another
  folder. The pause is the file `sim-out/ml/PAUSE` (any run under that root) and the run's `STOP`.
- **A damaged checkpoint** falls back to the newest backup (`ckpt/i<n>.pt`, every 50 iterations, 4 kept). Only an
  unpickling, zip or format error counts: any other (locked file, short memory) is tried 5 times and then ends the run
  with nothing changed. The damaged file is kept as `<name>.bad-<time>`.
- **Going back** removes the later weights, snapshots, games and tests, moves the lost rows of `metrics.jsonl` to
  `metrics.lost.jsonl` and re-adds the totals from the rows that stay. Champions stay: a champion from a lost iteration
  is still the one to beat, and a test is skipped only when the champion's weights are the candidate's.
- **After a kill** (#518): an iteration writes its metrics row, then its checkpoint, then the totals, and every resume
  moves aside a row that has no checkpoint and adds the totals up from the rows. Each report writes what it files
  (a yardstick or habits row, a rival's record) last; `yardstick.md` is written again on resume.
- Files are written whole or not at all (`saves.py`).
- **Space:** snapshots older than 300 iterations thin to one in 100; logs rotate at 50 MB; a test's candidate weights
  are deleted unless crowned. Settings: `saves` in `league.json`.
- `--rebundle` takes the committed code again on resume. It refuses if the network's shape, the feature version or the
  cards differ.
- **Changing a run's settings** (#525): from `ml/`, `python -m wolml.patch --run-dir <root>/sim-out/ml/<run> --patch
  <json> [--dry-run]` merges the json into `league.json` table by table (a list or a value is replaced, nothing is
  removed), prints each change and keeps `league.json.before-<patch>-<time>`; applied twice it changes nothing. A result
  the league couldn't read is refused. The file is read every iteration: pause first when the change needs new code.
- `--config <json>` starts a new run's `league.json` over the defaults (a table such as `eval` merges one level deep, a
  mix is replaced whole); `--letter F` names its champions F0, F1. The smoke config is `ml/wolml/configs/smoke.json`
  (a few minutes, `--max-iters 3`).
- Check: `python -m wolml.test_league` from `ml/` (no GPU needed).

## Feature version 4: the last round and the commander (2026-11-30, decision 512)

- New inputs, in places version 3 always left at zero. Globals from 136 (`V3_GLOBALS`): the last round has started
  (`wlFinal`); this seat still gets a turn after the one being played (never true for the turn's own seat); the share of
  its cards, starters and commanders aside, that suit the commander it calls; seats still to play after this turn, over
  4 (before the last round too). Option number 10 (`V3_NUMS`): the card played, bought or picked suits that commander.
- "Suits" is read from the data (`features.ts`): `cardKeywords` (a card's own effects, not what it does to foes)
  meets `commanderKeys` (from the commander's trigger, passive or ability). Wonder Woman rewards card types, so nothing
  suits her.
- **Weight surgery:** `python -m wolml.surgery --in <v3.bin> --out <v4.bin> --meta <dir>` zeroes `Wg[:,136:]` and
  `Bn[:,10:]`, which held their starting values, and nothing else. The net then plays as before (`ml.test.ts`: the same
  logits and win shares as with the new inputs blanked, and the same games). Every version 3 net used with this code
  (a run's `--init`, anything it plays against) must go through it first.
- The app's E0 is patched this way (`wolChampion.json` says `surgery`); `wolDraft.json` carries the new `weightsSha`
  without being measured again, since play is the same. `ship-champion.mjs <run> <champion> --weights <patched.bin>`.
- `ml.test.ts` also pins three games as the version 3 code played them; it skips itself once the cards or rules change.

## Who chose, and styles (2026-11-30, decision 513)

- Shards carry `src` per decision (0 the net's own sample or the teacher, 1 a practice forcer, 2 look-ahead) and
  `optBias` per option (what was added to its score). Older shards read as zeros.
- **PPO** (`ppo.py`, settings under `ppo`): the policy is the net's score plus `optBias`. `src` 1: the usual term with
  the **signed** advantage times `forced_weight` (0.5), so a forced move that loses becomes less likely; GAE carries
  nothing back from it to the seat's earlier decisions. `src` 2: no PPO term, `search_weight` (0.1) times cross-entropy
  towards the move chosen. Entropy, the anchor term and the value targets cover every decision; advantages are scaled by
  the `src` 0 rows, and `approx_kl`, `clip_frac` and `ratio_max` read those alone. With only `src` 0 rows the numbers
  are the earlier ones to the bit.
- A forced move is recorded with the net's odds of it at temperature 1, so `check_logp` still covers every row. A
  decision with one option is never asked, forced or recorded.
- **Styles** (`utils/dc/ml/styles.ts`): `mill`, `rush`, `colour:<colour>` or named cards add `beta` (1.5) to the
  fitting buy options; `engine:<name>` adds `beta` to the engine's own cards and half of it to the cards that feed it
  (#525, below). `style` in a plan (the learner's), or `net:<weights>,style=...` in the sim (`@file.json` too).
  Nothing in the app uses one, and no reward changes.
- Checks: `test_league.py` (toy net), `test_ppo.py` (real games, plain and styled).

## Practice games (2026-11-30, decision 514)

Games that put the learner where it rarely goes by itself (`sim/dc/ml/practice.ts`, `ml/wolml/practice.py`). In each, one
seat (`lineup[0]`, a learner) is the practice seat; some of its turn moves are made for it and recorded as `src` 1, so
they are weighed by how they turned out. Nothing is rewarded.

- **Which games**: `practice.share` (0.10; `ppo5` 0.2, passive forced 9 times in 10, #523) of the plan's tasks, cut into tasks of `games_per_task` (5) games, each with a
  kind drawn from `kinds`; commanders, Super-Villains and lessons rotate by iteration. `share` 0 turns it off.
- **hero** (base set, #583): the seat is dealt a chosen hero (rotating through `practice.hero_list`: Batman 4 times, Superman, Flash and Aquaman twice, the rest once) and, with chance `p` (0.4), its buys once the net is done playing are the net's best buy among cards that hero rewards (`baseHeroFit`, `baseOps.ts`), recorded as `src` 1. The base set allows only `search` and `hero` (`BASE_KINDS`); on a set with no commanders any other kind leaves a plain game.
- **commander**: the seat is dealt a chosen commander (one whose text names cards; swapped, never duplicated) and, with
  chance `p` (0.4), buys the net's best card that suits it.
- **passive**: Butcher, Atrocitus, Krona, Parallax or Anti-Monitor follows Nekron (Nekron is every game's first, so he
  is not a choice). The seat plays the plain rules of "Passive blind spots" (feed, dodge, plague) with chance 0.5; Krona
  and Anti-Monitor have no rule, so those games are exposure only.
- **opening**: in its first `opening_turns` (2) turns it buys a random affordable card with chance 0.7.
- **user**: each card of a lesson (`{"hero","cards"}`, from the user's games, below) bought once, with chance 0.6.
  While there is no lesson, commander practice is played instead.
- **engine** (#525; off until `kinds.engine` is set): in its first `engine_turns` (6) turns, with chance `p` (0.5), the
  seat buys for one engine (below), the one it rates highest with the engine's nudge on top; the seat keeps the commander
  it was dealt and the engines come in turn. Forced (`src` 1), never a recorded nudge: the net has no input saying a game
  is practice, so a bias in the learner's own games would teach it to want those cards less without one. A bundle older
  than it plays commander practice instead.
- **search** (look-ahead as teacher, 2026-11-30, decision 521): on each turn, with chance `turn_p` (0.3), the practice
  seat's choices are thought out as the app's play-order search does it ("Thinking about play order"; the same net, 6
  guessed worlds, its move and 3 next plays), the first `per_turn` (8) of them. Each is recorded as `src` 2, found the
  net's own move or not; answers, and turns with no play left to order, stay `src` 0. These tasks are one game each and
  lead the plan (`practice.search`). A bundle older than it plays commander practice instead.
- **Its cost**, one iteration of 630 games on 18 workers: 40 s acting without, 44 s with 6 look-ahead games, 49 s with
  10 (about 5 a 520-game iteration are expected: some +10%, not the planned 3%). In tasks of 3 games with no cap the
  same 6 games took 75 s. `kinds.search` or `turn_p` lowers it. It teaches little so far: 0.1 to 0.2% of decisions, at
  `search_weight` 0.1.
- A buy is forced only once the net is done playing (its top move is a buy or ending the turn).
- **Logs**: `games.jsonl` lines carry `p` (and `e`, the engine); `metrics.jsonl` rows `practice` {kind: games, share,
  win, fair}, engine practice under `engine:<name>`; `fair` is the practice seat's win in fair shares (a fair seat takes
  1), which pools the player counts. The practice seat is counted apart from `learner`.
- Forced moves are few (about 0.2% of decisions even with half the tasks practice; commander practice most, about 7 a
  game).
- A run whose bundle is older than this plays none and says so in its log; `--rebundle` turns them on.

## The field test, the yardstick and habits (2026-11-30, decision 516)

- **The field test** (`eval.field`; `cli.ts eval --field "<bot>|<bot>" --per`, `gates.py`): the candidate and the
  champion each take one seat on the same 1,200 deals (120, 200, 520, 360 at 2-5 players) against the same opponents, drawn
  per 10-game chunk from the champion, the one before, `c000` (each weights once), `others` (the old hand-written
  league's `vp6` and `attack5`) and the live rivals, copied into the test's folder as they are then. The difference is paired game by game, in fair shares (a fair seat takes 1).
  - Passes when the mean is above `mean_floor` (−0.005) and the 95% interval's lower end above `lo_floor` (−0.12). A game's
    difference spreads about 2.1, so 1,200 games read about ±0.12 and the lower end bites: a candidate must read about
    level or better. One no better than the champion passes about half the time, one 0.10 fair shares worse
    about 1 time in 20 (decision 522; at 600 games and −0.2 it was 1 in 7, and the lower end never decided anything).
  - The field is written to `eval/<k>/field.json`, so a test taken up again meets the same one. An `x:m=<file>` bot whose
    file isn't under the root is left out with a log line (it would play without its model, unsaid). A field test that
    can't be run refuses the candidate, with an alarm.
- **Yardstick** (`yardstick`, `reports.py`): one field and one set of deals (seed 777001; 100, 150, 300, 250 games) for
  the run's whole life, made once into `yardstick.json` from `field_init` with its weights and models copied into
  `yardstick/`. A missing file or a version 3 net stops it being made (patch old nets first). Every champion (`c000` at
  the start) and the learner every `every` (200) iterations: `yardstick.jsonl`, `yardstick.md` (an Elo a row, and the
  champion's best and worst cards by `discover.ts cardLifts`: an early warning, not a verdict). The games are deleted once
  counted. Falling back moves later learner rows to `yardstick.lost.jsonl`.
- **Habits** (`habits`; `cli.ts habits`, `habits.ts`): 400 games of the champion against itself (200 at 4 and at 5
  players, best moves, no look-ahead): the Butcher fed, Atrocitus's Weaknesses played on, Krona struck and held back,
  Parallax's safe leads, Anti-Monitor strikes, Nekron's Crypt buys, buying for the commander (lift per commander),
  commander calls, Power unspent on the last turn, trophies, Weaknesses. `champions/cNNN/habits.{json,md}`, a table in
  `report.md`, `habits.jsonl` and `habits-trend.md`.
- The reports run between iterations. One that fails is an alarm and is tried again after a restart; none stops the run.
  A pause ends them like a test.
- The report's title carries the run's letter: `# F1 (c001): iteration 200`.

## Rivals (2026-11-30, decision 517)

Smaller learners beside the main one (`ml/wolml/rivals.py`; settings `rivals` in `league.json`), so it keeps meeting
play it wouldn't find by playing itself. `agent.py` is the part both share: a net, its anchor, optimisers, checkpoints.

- **Base set (#583):** style rivals may be named card lists (`{"name","kind":"cards","cards":[...]}`): villains, equipment, powers, rush, cheap, big, heroes, locations; three style slots `ra`, `rb`, `rc`. No exploiter on base (the user: "there's no exploiting in this game"; it is mostly solitaire-style).
- **Who**: `rx`, the exploiter, born from the champion and playing only the champion's best moves; `ra` and `rb` (and
  any further slot in `slots`), style rivals born from the main learner, their buys nudged (`beta` 1.5) towards the next
  style in turn (`styles`; by default mill, a colour, rush; `engine:<name>` for an engine), never one another rival
  holds. Born once the main run is past its warm-up.
- **Their own things**: `rivals/<slot>/` holds `rival.json`, `anchor.bin` (the birth weights), `style.json`, `ckpt/`
  (2 kept), `learner/` (3 weights) and `iter/` (one step's games). A step reads and writes nothing of the main
  learner's, and rival games never enter its training.
- **Steps**: after every `every` (3) main iterations one rival (by weight: rx half the time, ra and rb a quarter each)
  plays about 150,000 decisions of its own, its seat the only one learned from, and trains (`lr` 1e-4, anchor pull
  0.02; its first step the value head only). A style rival's table: the main learner 60%, snapshots 30%, the champion
  10%.
- **In the main games** they take the `rival` seats (rx 8, ra 5, rb 5 of 18), sampling. Each iteration's metrics row
  has a rival's Elo against the learner at the tables both sat at (`rivals`; practice games left out).
- **The exploiter's test** (`rivals.probe`, decision 522): every 5th of its steps, 160 games against the champion with
  best moves on both sides (`probe_hist` in its record). Its own games can't judge it: it samples there against best
  moves and reads far below.
- **Retired and born again** (`rivals/retired/`, 30 kept): the exploiter averaging under +10 Elo over its last 3 tests
  (of whichever champion: an older one was no stronger) after 40 steps; a style rival averaging under −200 against the
  learner over 50 iterations once 100 old, or at 1,500; any rival whose step failed 3 times running.
- **Turns** (#525): a style rival whose style `styles` no longer lists is retired at once, and every
  `stale.style_rotate` iterations (0, the default: never) the oldest style rival that is `style_min_age` old makes way
  for the next style. A rival made of the user's cards is outside both.
- **No `rival` seat** in `seats` (a `league.json` from before them): rivals are off, with one alarm saying so.
- **Discovery reports** (`discoveries/i<k>-<slot>.md`, also `status.json` and a `DISCOVERY` log line): when a style
  rival averages over +25 Elo against the learner for 50 iterations, or the exploiter reads over +50 in a test against
  the champion as it is now, and again each further 50 (an exploiter's level starts afresh with a new champion). 300 games with best moves at 4 and 5 players, then how it plays beside the other
  side, the keywords, colours and engines it buys, its commanders, cards and pairs by lift (`cli.ts discover --md`). An early
  warning, not a verdict.
- A failed step, test, report, birth or retirement is an alarm; the run carries on. A resume rebuilds each rival's Elo
  history from `metrics.jsonl`; a rival's record follows its own checkpoint.

## The caretaker and the shake-up (2026-11-30, decision 519)

**Shake-up** (`shake` in `league.json`, `league.py`): after `after_evals` (12) tests in a row have refused the learner,
every rival is born again and the practice share is doubled for 100 iterations. From the second shake-up without a
champion (and every second one after) `lr` and `value_lr` are halved, `lr` never under 1.25e-5 (`lr_scale` in the
metrics row). The streak is counted from `eval/*/verdict.json`; a champion ends it all.

**Caretaker** (`ml/wolml/caretaker.py --root <dir> --once|--loop`, from the training worktree's `ml/`). Plain Python:
left running it is on the base interpreter's `pythonw.exe` (the environment's own one opens a console).

- `PAUSE`: it writes `NOW.md` and does nothing else. A `STOP` it didn't write, or a run that finished its hours: left
  alone.
- Run down otherwise: `start-run.ps1 -Resume`, at most 3 times in 6 hours, then "needs you" until the run is seen alive
  again. Running but nothing written for 30 minutes, at two looks with the PC awake between: killed and started. A speed
  alarm: one restart per run. Another league on the machine: nothing.
- **New code** (every 6 hours, `git fetch`): only in a detached, clean, linked worktree whose `node_modules` is its own,
  moving forward. Nothing in `ml/`, `tools/ml/`, the lockfile or the actors' bundle changed: nothing. Rules the same
  (`sim/dc/ml/rulesEntry.ts`, run at both commits, prints a fingerprint of 80 seeded War of Light games, so other DC sets
  and card wording don't count; a rule those games never reach passes unseen): `STOP`, check out, resume with
  `--rebundle`. War of Light rules or cards changed, the net's shape and inputs not: a new run (`ppo5` to `ppo6`, the next letter) from the champion, with a
  copy of `league.json` and a yardstick field of the new `c000` plus the old field. Shape or feature version changed:
  nothing, "needs you". The new Python must import first, and the run is backed up (`before-switch`). New code that
  doesn't finish an iteration in 3 tries: the old commit again, the old run resumed. Main is then left alone until something that could mend it changes after that
  commit (#523).
- **Daily**: a backup to `A:\claude-work\ml-backup\<run>\<date>\` (3 days): champions, settings, state, checkpoint,
  rivals, yardstick and habits, the newest 5 snapshots. Restoring one: copy it back as the run's folder and resume with
  `--rebundle`.
- Writes `sim-out/ml/NOW.md`, `caretaker.log`, `caretaker-state.json`; settings `caretaker.json` (made with the
  defaults; `follow_main`, `fetch_tapes` switch those off).
- `--dry-run` says what it would do; with `--fake tools|rules|version`, as if main had changed so.
- **Starting it**: a hidden loop (lost at a reboot), or the scheduled task `tools\ml\caretaker-task.ps1 -Register -Root
  <dir>` (logon and every 10 minutes, normal priority; `-Show` prints it, `-Unregister` removes it). Registering is the
  user's call. Not yet seen: whether a league the task starts outlives the task's 30-minute limit (it asks to leave the
  task's process group): check after its first restart.

## Learning from the user's games (2026-11-30, decision 520)

- **The tape** (`utils/dc/ml/tape.ts`, `components/dc/WolTape.tsx`): in a War of Light room with a Champion and a human,
  the host's phone reads the log as the game goes and, at the end, adds `{v, at, t}` to `wolTapes`: per seat in turn
  order, human or bot, hero, buys by own turn, the turn the commander was called, cards fed to the Butcher, cards owned,
  score, won, voted out. No names, uids, seat ids or room code; `build` and which weights played. Never in solo test
  mode, a lab or a tutorial. A reload or a host change mid-game marks it `partial`. Nothing on screen; a refused write
  (the rule not deployed: one Firebase console warning a game) is dropped.
- **Fetching**: `node tools/ml/fetch-tapes.mjs --root <dir>` reads `/wolTapes` with the signed-in Firebase CLI and merges
  it into `<dir>/sim-out/ml/tapes/tapes.json`; the caretaker runs it once a day (`caretaker.json` `fetch_tapes`).
- **Reading** (`ml/wolml/tapes.py`): whole games only, newest 200; anybody can write one, so each is checked. A game a
  human won (more points than every Champion) is a **lesson**: hero and buys of the first 8 turns, for `user` practice.
  Cards such winners buy at least 3 times and at twice the champion's share of buys (`habits.json` `buy.<card>`, counted
  from this version on), two or more of them: the next style rival born is `cards` with those, once per such set, one at a
  time. `NOW.md` says "You against the bot: N games, you won X" (any human at the table counts as you).
- `league.json` `tapes`: `{"enabled": true, "path": "sim-out/ml/tapes/tapes.json", "user_rival": true}`.

## The fifth run `ppo5` (2026-11-30, decision 524)

- Started 05:09 from F0 (`ppo4`'s `c000` with the new inputs blanked; byte for byte the app's champion), letter F,
  settings `ml/wolml/configs/ppo5.json`, from the training worktree `A:\claude-work\wol-train`; output in
  `sim-out/ml/ppo5` of the main checkout. No time limit. Pause and resume: `tools/ml/pause.cmd`, `resume.cmd`.
- **Paused** since 2026-11-30 19:43, at iteration 570 (champion F1). New training is `docs/az.md` (#531).
- The caretaker runs as a hidden loop, which a reboot ends. Its scheduled task and the `wolTapes` rules deploy wait
  for the user's yes.
- F0: +543 Elo against Master; yardstick +138 [+112, +165] over 800 games. Habit checklist (400 games, the net with
  no rules): Butcher fed on 0% of the turns it could, Atrocitus's Weaknesses played 48%, Krona struck 98%, buying
  for its commander 0.99×.

## Engines, more rivals and engine practice (2026-11-30, decision 525)

So the run keeps meeting, and trying, the decks built around a keyword. The code changes nothing by itself: every setting
a run already has stays, and the new ones are off until `ml/wolml/configs/engines.json` is put on the run.

- **Engines** (`ENGINES` in `styles.ts`, built on `cardKeywords`; `features.ts` and the net's inputs are untouched). A
  card with a core keyword counts 1, one with only a partner keyword 0.5; the larger counts, never the sum. They share
  many partners, so the core is what tells them apart.

| Engine | Core | Partners |
| --- | --- | --- |
| madness | Madness, Discard | Mill, Delirium |
| mill | Mill | Discard, Madness |
| delirium | Delirium, Destroy | Devour, Dredge, Mill |
| undying | Undying, PilePlay | Mill |
| devour | Devour, Destroy | Dredge, Tithe, Delirium |
| dredge | Dredge, Tithe | Destroy, Devour, Delirium |
| resurrect | Resurrect | Destroy, Devour, Dredge |

- **The patch** (`configs/engines.json`, with `wolml.patch`): five rival slots (`rx` and `ra` to `rd`, each a fifth of
  the steps; of the 18% rival seats rx gets 4 in 18 and each style rival 3.5), a step every 2nd iteration (about 8% fewer
  main iterations an hour), the styles dredge, rush, madness, devour, undying, resurrect, mill and delirium in turn (no
  colour), `style_rotate` 125 (each lasts about 500 iterations, a full round of the eight about 1,000), and engine
  practice: `kinds.engine` 0.2, which makes it a sixth of practice (commander and passive 25% each, opening 17%, user and
  search 8% each).
- **On a run that had mill and a colour**, those two are retired at the next iteration and born again as engines; the
  exploiter carries on. The field test then has up to five rivals beside the champions, `vp6` and `attack5`, four of
  them style rivals: a candidate is judged more on how it does against these decks.
- **What to expect**: 500 iterations are about 50 steps for a style rival, so it stays much like the learner it was born
  from, with a lean: mostly it shows the learner engine decks. Nothing carries over to its next turn. Engine practice is
  about 3% of tasks, a small and slow lesson.
- **Reading it**: `python -m wolml.engines --run-dir <dir>` (read-only) gives per engine the rival turns, steps, Elo
  against the learner and the champion, reports, and practice games with their `fair` win beside commander and opening
  practice.
- **Taking it back**: pause, copy the `league.json.before-engines-…` file back and resume; the engine rivals in `ra` and
  `rb` are then no longer listed and are born again as before, and `rc` and `rd` are ignored. Before ever going back to
  code without engines, which can't read an engine style, put the settings back and let an iteration retire them.
- **Smoke** (`configs/smoke-engines.json`, on top of `engines.json`, on a short smoke run): a rival step every
  iteration, rotation every 2nd, and engine practice as heavy as all the other kinds together.
- Checks: `ml.test.ts`, `practice.test.ts`, `discover.test.ts`, `test_league.py`, `test_ppo.py`.

## Speed: one pool and faster maths (2026-11-30, decision 526)

The user: "please do 1 2 and 3 to improve our speed". These are the first and third (the second is "Playing ahead"
below). Neither changes what is played or learned: the same shard names and bytes.

- **One pool** (`runActors` in `cli.ts`). A plan used to be played in rounds of 3 tasks a worker, each round with new
  workers and each waiting for its slowest task. Now one pool takes the tasks in the plan's order, a worker taking the
  next as soon as it is free. A `STOP` file in the games folder stops new tasks going out. Failed tasks are still
  counted one by one (the league's 2% limit goes by that).
- **What it records**: `status.json` is written at most every 5 s (and each quarter and at the end), now with `busySec`,
  `utilisation` (time the workers spent playing, of the time they had; reads low until the run is done) and `costs`
  (milliseconds a game, by practice kind and player count). `metrics.jsonl` rows carry `utilisation`.
- **Order** (`ml/wolml/order.py`): look-ahead games first, then the longest first by what games took in the step before
  (the last iteration's, or the rival's own last step); with no record of that, round the counts as before.
- **Faster maths** (`fastNet.ts`, `kernel.ts`): `FastNet` does `net.ts`'s heavy sums in WebAssembly SIMD (f64x2, the
  module's bytes written in `kernel.ts`), or in TypeScript in blocks where that won't run. The numbers are the same to
  the bit: every output is summed in `net.ts`'s order, the numbers worked side by side are different outputs, and
  nothing is fused or rounded to fewer bits.
- **Who uses it**: every command of `cli.ts` (`setNetMaker` in `bots.ts`). `WOL_NET_ENGINE=plain` turns it off, `ts`
  takes the TypeScript blocks, unset or `auto` the best there is, anything else is refused. `dump.ts` (parity) and the
  app stay on `net.ts`; the app doesn't bundle the kernel.
- **Rule**: a change to the forward pass in `net.ts` is made in `fastNet.ts` and `kernel.ts` too. Never reorder a sum or
  use f32x4 or a fused multiply-add there. `net.test.ts` compares all three with `Object.is`.
- **Measured** with `ppo5` training on the same machine, so the game timings are noisy. One decision (`ppo5`'s `c001`,
  caches warm): 227 µs plain, 132 µs TypeScript blocks, 46 µs WebAssembly (4.9×; 5.2× on a second go). One worker,
  same seeded games: all-net self-play 3.1× (12 games, median of 3 rounds); the live line-ups, hand-written seats played
  by Master, 2.2× and 1.4× (42 games, 2 rounds); single games in a new process only about 1.2×. The old code's shards and
  game lines matched the new byte for byte (15 games). On `ppo5` (iterations 161 to 193, with checks running beside
  some of them): acting 49 to about 42 seconds against iterations 0 to 99, an iteration 67 to 60, workers busy 94%.
- **A running league** takes the pool and the maths with a new bundle (pause, bring its code up to date, `start-run.ps1
  -Resume -Rebundle`); the order needs the new Python and a bundle that writes `costs`.
- Checks: `net.test.ts`, `test_league.py`, `test_ppo.py`.

## Playing ahead (2026-11-30, decision 527)

The second speed-up (the first and third are above): while iteration k's games are learned from, iteration k+1's are
already being played. A steady iteration should then take about the longer of acting and learning, not both.

- **Switch**: `"overlap": {"enabled": true}` in `league.json`. On by default, so a run whose file has no such key has it.
  Read every iteration: `{"overlap": {"enabled": false}}` (by hand or with `wolml.patch`) switches it off from the next
  one, with no restart. Off, the calls, the maths, the rows and the log line are as before.
- **One iteration** (`iterate` in `league.py`): take k's games if they are there, else play them now; read them; write
  plan k+1, whose weights are `learner/i<k>.bin`, and start its actors; learn, export, snapshot; wait for the actors;
  then the row, checkpoint and clean-up as before. So tests, reports, rival steps and `--rebundle` never run beside
  main-learner games.
- **One update behind.** k+1's games are played by weights one update older than those that learn from them. These also
  arrive an iteration later than before: the newest snapshot among the opponents, a rival step's new weights, a
  shake-up's practice boost (and a champion's end of it) and any change to `league.json`. The test schedule, report
  sizes, seeds and draws are as before, and tests, rival steps and reports use fresh weights.
- **Learning** (`ppo.py`, decoupled PPO, Hilton et al.): the clip, `kl_stop` and the values stay the learner's own. The
  actors' recorded odds are checked against the weights that played (still the guard against wrong weights), and each
  sampled decision's PPO term is multiplied by the learner's odds of the move over the player's, at most
  `ppo.is_clip` (2). Forced and look-ahead moves weigh 1; entropy, the anchor term and the value loss are unchanged.
  With no weights behind (switched off, or games played now) nothing differs.
- **Order**: plan k+1 is written after k's games are in, so it goes by k's finished `costs`: as fresh as before.
- **Pause and STOP**: seen when learning starts, no games are played ahead. Seen while they are waited for, a `STOP`
  goes into `iter/<k+1>`: the actors finish the tasks in hand, and a stopped run of games is played again. A pause that
  comes during learning lets the actors play until learning ends; games complete by then are kept.
- **Failures**: actors that fail, don't end `done`, have too many failed tasks (the same 2%) or can't start raise an
  alarm, and that iteration plays its own games. An error in learning ends the actors with the run.
- **Resume**: complete games played ahead are used (after a kill, both iterations'); incomplete ones are played again.
  `--rebundle` deletes the plans, a fall back removes the later folders, and switching off plays them again.
- **A settings change in a pause** (`wolml.patch`) doesn't touch games already complete: the first iteration after the
  resume may still learn from games planned with the old settings. A rebundle replays them.
- **Space and memory**: one more games folder at the peak (`keep_iters` counts finished iterations only), at least 2
  weights kept, and the actors and the learner are in memory together.
- **Recorded**: a row from an iteration with games played beside it has `overlap: true` and `wait_s`; one that learned
  from games played ahead has `behaviour_kl` (the player's log odds less the learner's, over sampled moves) and
  `is_clipped` (the share held at the limit). While on, `act_s` is the actors' own seconds and `seconds` the wall time,
  so they no longer add up with the learning time. Log: `(acting A s, learning L s beside it, waited W s)`.
- The last iteration of `--max-iters` or `--hours` plays ahead too; the next resume uses those games.
- **Measured on `ppo5`** (medians; iterations 195 to 206 against 161 to 193): 60 to 44.5 seconds an iteration, acting
  42 to 43, waiting 19; `behaviour_kl` 0.0054, `is_clipped` 0.0006, `epochs` 3, KL, clip and entropy as before, no
  failed tasks. Iterations 0 to 99, before any speed work, took 67. By the clock, with tests and rival steps (not
  overlapped, and more frequent since the engines), about 48 iterations an hour against 41: a short window.
- **To watch**: `behaviour_kl` near 0.005 and `is_clipped` near 0; `first_batch` KL and clip stay near 0 as before
  (they are against the learner's own weights); `epochs` stays 3; entropy, KL and value-explained trend as before.
  Acting speed shares the machine with the learner: if it drops more than about 5%, give the actors fewer workers (not
  built) or switch off.
- Checks: `test_league.py`, `test_ppo.py`.

## Thinking about play order (2026-11-28, decision 482)

The user: "for your own turn sure, that would be helpful because you know what's in your deck and when you would trigger
shuffles". Measured first, then built ("sure sounds good"). Built for the dev server; in the app since #483.

**What it does** (`src/utils/dc/ml/search.ts`, tests in `search.test.ts`):

- The net still makes every decision. Before a turn move that isn't forced, it tries its own move, its next 4 best plays
  and its likeliest buy in 12 guessed worlds, lets the net finish the turn in each, and switches only when clearly better
  (paired mean gain above 0.004 and above 1.5 standard errors). It aims at win chance, not Power. The net still judges
  buying.
- A guessed world reshuffles what the seat can't know: its own deck under any known top, the main deck, which
  Super-Villains are under the face-up one, each foe's hand and deck together, and the dice. It starts from the redacted
  room the hints use (`redactFor`, `moment.ts`), so nothing it works out can depend on the real hidden cards (#488; until
  then each shuffle started from the real order and kept the real Super-Villains in the stack). A test changes the hidden
  cards and checks the guesses don't move.
- One simplification: the whole main deck is shuffled, though the cards swept off the Line-Up are known to be at its
  bottom, so a guessed refill can bring one back early. It matters little, and only late in a game.
- While a human has not yet answered one of a bot's attacks, the bot's moves are the plain net's. So are its answers.

**In the app:** `search.worker.ts` runs it off the main thread with a 1.5 s budget and at least 6 worlds.
`readyChampion` (`champion.ts`) thinks the move before `botStep` takes it; `DcGameScreen.tsx` starts the thinking during
the bot's pause. Any failure, or 10 s without an answer, plays the plain net's move.

**Measured first** (on `ppo1`'s `c010`, one thinking bot against plain champions; tool in `sim-out/ml/tools/order/`,
gitignored):

| | 4 players (even 25%) | 5 players (even 20%) |
| --- | --- | --- |
| Win share, aiming at win chance (what was built) | 37.8% ± 10.1, 90 games | 37.2% ± 9.1, 109 games |
| Extra Power a turn, aiming at win chance | +0.2 | +0.6 |
| Extra Power a turn, if it aimed at Power | +1.3 ± 0.4 | +1.8 ± 0.8 |

- The champion alone makes about 9 Power a turn there. The search changes about 10 to 12 moves a game. The runs were
  stopped early, being clearly above even.
- **Again after #488** (the search no longer sees hidden cards), `c004` thinking against `c004`: 5 players 28.5% ± 7.8
  over 130 games (even 20%), so still above even and perhaps weaker than before. Partial: 18 chunks timed out on a busy
  machine (only 10 games of 4 players finished), so treat it as rough.

**Speed:**

| Per thought-about move | Median | 90% | Worst |
| --- | --- | --- | --- |
| This computer, with training also running | 0.23 s | 1.2 s | 2.8 s |
| The same search on a 4x slower processor | 1.5 s | 3.8 s | 7 s |

- A headless browser game with 3 Champion bots: no errors, the worker's moves used, no bot stuck over 5 s. Per bot move,
  with the 0.45 s pause: median 0.62 s, worst 1.8 s.
- On a slow processor the 6-world minimum is why it runs past the budget. Not tried on a real phone.

## Playing the champion (2026-11-28, decisions 480 and 483)

- A "Champion" bot level above Master, for War of Light only (`levelsFor(wol)`, `bots/levels.ts`), in the live app too.
  Master stays. The host adds a bot and taps its level chip to Champion; the host's phone runs it. Not tried on a real
  phone.
- Whichever net plays (shipped, or the dev server's newest), it follows the plain rules first (`HABITS`, see "Passive
  blind spots and rules"; #504). Master, standing in while the weights download, doesn't.
- The app plays `ppo4`'s `c000` (E0), for War of Light's Champion bot, hints and grades alike: one weights file serves them (the base set has its own,
  "The base set's net"). The user's
  yes (2026-11-29: "update our live like bot recommendations to our best bot", #508) covered it. An earlier yes
  (2026-11-28, #483) covered `ppo2`'s `c004`. A later champion needs a new yes.
- **In the app:** the shipped weights are `src/data/ml/wolChampion.bin` (3.1 MB, float32; `.gitattributes` marks `*.bin`
  binary) and `wolChampion.json` (which champion it is). `src/utils/dc/ml/weights.ts` fetches the file (a
  content-hashed asset), once a page load, only when a room has a champion bot or has the hints on (#484). The service
  worker keeps it after the first fetch (`pg-ml-v1`, CacheFirst) and doesn't precache it.
- **The download never holds the table** (`readyChampion`): other bots don't wait for it, and a champion's turn waits
  for it once, up to 4 s. Until the weights are in, `botFor` (`drive.ts`) plays Master for that seat; once they are, the
  champion takes over. A download is given up on after 180 s, and after a failure it isn't asked for again for 30 s.
  Then `DcGameScreen.tsx` waits only for the thought-out move (see "Thinking about play order").
- A room with War of Light turned off since a champion (or Master) was seated shows that seat as Expert and plays it so
  (`levelIn`, `bots/levels.ts`); the seat keeps its level for when the set is back on.
- **On the dev server** (port 5173; the host must be on it): the `pg-champion` plugin in `vite.config.ts` serves
  `/__ml/champion`, the champion of the `sim-out/ml/ppo<n>` run whose `best.json` was written last (#511), passing
  over any of another feature version than the shipped one (#512). With none, the shipped one plays. A newer champion is
  picked up when the page is reloaded.
- The dev server does not watch `sim-out` (`server.watch.ignored` in `vite.config.ts`, #531): watched, the training
  files once grew it to 36 GB and starved the run of memory.
- **Shipping a newer one** (with the user's yes): `node tools/ml/ship-champion.mjs <run> <champion>`, re-measure the
  draft hints' table with `node tools/ml/draft-table.mjs` (`wolDraft.json`, #501), then commit all three files. The base
  set's draft table is `node tools/ml/draft-table.mjs 4000 18 base --keep` (`baseDraft.json`, #581; `baseChampion.json`
  carries `weightsSha` for its test); `npx tsx tools/ml/hero-report.ts` then turns the kept games into `baseHeroes.json`,
  the War of Light artifact's Base Champion tab (scores by table size, each hero's wins and how it is played).
  `champion.test.ts` fails if the weights no longer fit the code (feature version, parameter count).
- A card patch changes the card features the net reads. The shipped champion keeps playing, but it was trained on the
  old cards.

## Champion hints (2026-11-28, decision 484)

The user: "can we add a feature in the like lobby that we can turn on or off which shows champion bot recommended
actions or something like as an overlay while you play your turn? kind of like how a chess bot does it". Their rulings:
the host's switch for everyone, the top 3 and a win chance (since #540 the Power it predicts and the current VP) with the first glowing, on turns and choices, straight to
live. What a player sees is in `docs/games/dc-war-of-light.md`, "Champion hints".

- **Win chance per move (decision 657):** `turnOutlook` (`search.ts`) gives each turn row the seat's share where the net would end the turn (`AdviceRow.win`, `worthAt`, same worlds as its Power). The first row shows WIN and that chance; rows two and three their change against it (`winChange`, ▲/▼/±), never against the mid-turn value, which reads unspent Power low.
- **Advice** (`src/utils/dc/ml/advice.ts`, tests in `advice.test.ts`): `adviseTurn` ranks the turn's moves by the net's
  odds. `Advice` carries `vp`, `made` (Power made so far this turn, spent + left, on your own turn only) and `power`
  (the first row's); each `AdviceRow` has `power`. `win`/`even` (the value head's win share) are still computed but not
  shown (#540). `adviseAnswer` does the same for a question, given the cards
  picked so far, through the walker's own steps (`answerStep`, `netBot.ts`).
- **Redaction** (`redactFor`, `moment.ts`): before the net or the search sees the room, everything this phone's player
  can't know is replaced. Its own deck under any known top and the main deck are sorted; each foe's hand and deck are
  pooled, sorted and dealt again; the random seed is replaced; the face-down Super-Villains are dealt by public dice from
  every War of Light Super-Villain not seen anywhere, because which ones are in the game is hidden (in a base room, from
  the base set's twelve, since it deals 8 of them; #553). The page redacts
  before it posts to the worker. Tests check that two rooms differing only in hidden cards give the same advice.
- **One worker per set** (#553): `hintsClient.ts` keeps a slot a net set (`NetSet`), each worker started with
  `championWeights(set)` named; a room goes to the worker of `netSetOf(st)` (`moment.ts`), and a worker refuses a room
  whose set doesn't match its net (`fitsNet`). So a base room is only ever advised and graded by the base Champion
  (B11), War of Light by its own (`hintsClient.test.ts`). The base worker does no play-order search (the base Champion
  plays the net's own move), so no ··· and no BEST, and no habit rules (`habitsFor(st)` in `rules.ts`: War of Light's
  `HABITS`, none elsewhere).
- **Its own worker** (`hints.worker.ts`, `hintsClient.ts`), so a hint never delays a champion bot's move. It answers
  only the newest question. A turn move is answered twice: the net's first look at once, then again after the
  play-order search (the bot's, 1.5 s budget), skipped for an only move, a rule's move, or while someone is still to
  answer. A move the search switches to goes first, keeping the first look's odds (the screen says BEST). Question
  answers get no search. After that a final message adds each row's Power (`withPower`, also for forced and ruled
  turns; questions get none): `powerOutlook` in `search.ts` plays each move first in 8 guessed worlds (`guessWorld`,
  700 ms budget, at least 4 worlds), the net playing on under `HABITS` (`playOut`, split from `finishTurn`), and
  averages spent + Power left at the end of the turn (`powerMade`). It arrives about a second after the first look.
- **The plain rules** (`HABITS`, #504): a Weakness or Vulnerability the rules hold is never advised. A rule's move or
  card goes first, keeping the net's odds (`ruled`; the screen says BEST). In a question the only rule is which card to
  feed the Butcher. When only held cards could be played and the turn can't end yet, there is no advice. The odds and the
  win guess for a turn move are read with held cards shown as played (#506).
- **Lazy:** the worker, the net and the weights load only in a room with the hints on. The weights are the champion's
  (`weights.ts`), so the dev server's hints use the newest champion.
- **On the screen** (`useChampionHints.ts`): asks 150 ms after a moment settles, keeps the last 16 answers (an Undo shows
  its advice at once), and tries again 30 s after a failure.
- Not verified: speed and warmth on a real phone, a real multiplayer room.

## Move grades (2026-12-02, decision 543)

After you move, a mark for it, like a chess bot's. What a player sees is in `docs/games/dc-war-of-light.md`, "Move grades".

- **Code:** `src/utils/dc/ml/grades.ts` (pure; tests in `grades.test.ts`). `whichMove` (`src/components/dc/gradeMove.ts`) finds the legal move that reproduces the write (the engine is deterministic) and gives null for Play All's writes and answers. The hints worker takes `{ grade }` questions, keeps the newest 3, and does a hint's first look, then one grade, then the hint's Power.
- **What is graded:** the room before the move, redacted for the seat. Null when there is nothing to grade (not your turn, a question waiting, one choice only).
- **Shortcuts:** the net's first look gives the move's rank and probability. The habits' rule move is Best. The net's own first choice at p of 0.9 or more is Book on your first 2 own turns, else Best.
- **Otherwise:** up to 7 moves are tried (the move made, the net's first, its next 3 plays, its likeliest buy, End, the rule's move) in 8 guessed worlds (at least 4, 900 ms in the app), same dice each, the net playing out the turn (`playOut`, `worthAt` in `search.ts`). A move's worth is the net's win share at the turn's end, in points: 100 x share x players / 4. Loss is the mean paired difference from the best move; `lossEff` is the loss less one standard error, floored at 0. Only differences between moves are used, never the absolute win share (#540).
- **Thresholds** (`lossEff`): under 0.4 Best or Excellent (the play-order search's own switch margin, 0.004), under 1.5 Good (about one search switch's gain), under 4 Inaccuracy, under 8 Mistake, else Blunder. Power made this turn breaks ties inside the noise (a tied move 0.5 or more Power short of another is Excellent, not Best).
- **Miss** replaces Inaccuracy or Mistake when the best move was a gain (buy, defeat, Kick, Crypt buy, commander call, feed, strike) that the move made took off the table this turn.
- **Great:** the best move, 3 or more choices, every other choice tried at least 4 worse, the net's first look under 60%. **Brilliant:** the best move, the net ranked it 3rd or lower or under 10%, and following the first look would have been a Mistake (4 or more) or worse (tightened from 1.5 after the check: 2% of random taps came out Brilliant). **Book:** first 2 own turns, the net's own first choice, Excellent or better.
- **The check** (`tools/ml/grade-check.ts`, the shipped Champion, 6 games at 4 players, 433 positions of seat 0, about 400 s):
  - (a) The Champion's own moves: Best 61.2%, Excellent 26.8%, Good 3.2%, Inaccuracy 3.5%, Mistake 2.3%, Miss 0.5%, Blunder 2.5%.
  - (b) A random legal move: Brilliant 2.1% (before the tightening), Best 33.3%, Excellent 35.1%, Good 9.2%, Inaccuracy 6.7%, Mistake 6.7%, Miss 1.4%, Blunder 5.5%. Loss quartiles 0 / 0 / 1.32 / 5.94 points (many random moves are play-order choices that end in the same turn).
  - (c) The same move graded in other worlds lands two or more grades apart 9.0% of the time; mean standard error 0.21 points.
  - The plan's bars were (a) at most 3% Mistake, Miss or Blunder (got 5.3%), (b) at least 25% Inaccuracy or worse (got 20.3%), (c) under 5% (got 9%): not all met. The thresholds stand on the search's own margins, so they were kept. Tune from the user's real games once there are some (`sim-out/ml/tapes` is empty), not more sims.
- **The base set (#553):** grades in a base room come from the base Champion (B11), with `habitsFor(st)` (none off War of Light) and `seatView`. The check with `--set base` (6 games at 4 players, 157 positions): the Champion's own moves Mistake or worse 7.6%; random moves Brilliant 3.2%, Blunder 10.2%; 0 of 157 two grades apart (suspiciously low: likely few hidden mid-turn draws in the base set). The thresholds stay shared; a per-set override only if real games need it.
- **Kept on the phone (#555):** grades carry `power` and `bestPower` too. `moveGrades.ts` keeps them in localStorage (same key, the last 3 rooms, sessionStorage if localStorage fails; `roomStore.ts`). Grades the worker drops (it keeps the newest 3) go to a backlog, graded at the game's end for the review, never popped live.
- **Graded with the switch off (#574):** in War of Light and the plain base set (`reviewOn`) every move of yours goes to that backlog (memory only, up to 600) even with MOVE GRADES off, and nothing is graded during play; the end screen grades the backlog one move at a time (`useGradeProgress`). A move's accuracy in the review is 103.1668·e^(−0.12·max(0, loss − se)) − 3.1669, held to 0–100, then averaged (`accuracyOf`, `review.ts`).

## Win chances, Why and the review (2026-12-03, decision 555)

The user picked three of the suggestions: a win-chance bar, "Why?" on a hint and a post-game review. War of Light and the plain base set (not Blackest Night or JLD); each set uses only its own net, as the hints do. What a player sees is in `docs/games/dc-war-of-light.md` and `docs/games/dc.md`. War of Light's play is unchanged (the net trace hashes and golden hashes match).

- **Win chances** (`src/utils/dc/ml/odds.ts`, `winShares`): the net's value head (softmax win share per seat) read on `publicRoom(st)` (`moment.ts`): each seat's hand and deck pooled, known tops dropped, the main deck sorted, face-down Super-Villains dealt by public dice, the seed replaced. Read from the turn player's view, averaged over 4 public-dice worlds, then turned to seat order. Only public information, so every phone shows the same.
- **The store** (`src/components/dc/winOdds.ts`): each phone reads it itself, once a `turnCount`, into localStorage `pg-dc-odds:<room>:<createdAt>`; nothing goes to Firebase. Read while the hints or the grades are on (`oddsOn`); the bar shows only with the hints. The bar is the mean over the last round, which cancels the net's lean towards whoever is on turn and the jitter #540 complained about. Undo forgets later readings (`forgetOddsAfter`). The bar waits until a whole round is read (one reading alone leans hard to whoever is on turn: a fresh 4-player deal reads 18 to 47% for the turn seat). Play again keeps the room's `createdAt`, so the key is the same: a store holding readings (or grade marks) well past the room's turn (log) count is an earlier game and is cleared. In the lab, a hand no real game opens with (Super Strength and Kid Flash on turn one) reads as a game already won (99.7%); the base lab situation uses the dealt hand.
- **Why?** (`src/utils/dc/ml/why.ts` `whyLines`, `src/components/dc/hintWhy.ts` `whyOf`): row 0 against row 1, any other row against row 0 ("vs first choice"), by Power on a turn and percents on a question; then the net's next up to 3 moves in guessed world 0, cut at the first card the seat hasn't seen. A separate worker message, so the hint replies are byte for byte as before. No win chance in Why (keeps #540).
- **The review** (`src/utils/dc/review.ts`, pure; `GameReview.tsx`): THE TURN is where your smoothed share moved most over one round (reading i to reading i + players, so the net's lean to whoever is on turn cancels; a band over that round, no one turn named); your top 3 mistakes (Inaccuracy, Mistake, Miss, Blunder by loss less one standard error), each with the move made against the Champion's, the win-chance cost (loss × 4 / players points) and the Power cost when it is 0.5 or more; then the grade counts, the accuracy and every graded move by turn (`movesByTurn`). Since #574 the moves are graded at the end when the switch is off, so every review has them. Not in Justice League Dark.
- **The log-only review (decision 557):** every War of Light and base-set game has a review, even with hints and grades off, and then no net is loaded for it. `buildReview` (`review.ts`) is shown whenever there is a log; GAME IN NUMBERS comes from the log alone (`powerSeries`: each seat's cleanup Power by round; `logStats`: your best turn, villains beaten a seat, cards bought), so it costs nothing at the end. The finished game is kept on the phone as a `DcArchiveV1` (`src/utils/dc/archive.ts`: names and heroes, winners, marks, odds, the whole log without undone entries or the `sig`/`atk`/`moved` fields; measured on sim games: War of Light 5 players 2531 entries 163.6 KB, base 4 players 989 entries 59.8 KB). `archiveState` rebuilds a stand-in state that `logTurns` reads exactly as the real end state (a test).

## Passive blind spots and rules (2026-11-28, decision 488; in the app since 2026-11-29, #504)

How the champions handle the Super-Villains' passives, measured on `c004` against itself, 1,440 games at 4 and 5
players (`c006` the same; tools in `sim-out/ml/tools/`, gitignored). "Thinking" is 160 of the same turns replayed with
the play-order search.

| Passive | What it did |
| --- | --- |
| The Butcher, Feed the Beast | Never used by the plain net (0 of 2,933 turns it could); thinking 33% |
| Atrocitus, Blood Plague (then a button) | Never used (0 of 1,167); thinking 25% |
| Parallax, possessed with a Weakness or Vulnerability | Led with it 1 time in 79 |
| Krona's clock | Never ended a turn holding a card; no better first card at 11 |
| The Anti-Monitor, strike | Used 47% of the time it was offered |
| Nekron, Crypt buys | 27% of the turns it could afford one, nearly all from foes' Crypts |

The cause: the net plays its Weaknesses and starters before it looks at the passive, so the choice is gone.

Left to itself it hadn't learned this by 2026-11-29: the plain champions `c000` to `c002` fed the Butcher 0% of the turns
they could (33% to 46% with look-ahead, which training doesn't use).

**Rules** (`src/utils/dc/ml/rules.ts`, tests in `rules.test.ts`): asked for by the user on 2026-11-28 ("do 1 and 2
please"), and put in the app on 2026-11-29 ("i want to add the like playing junk last and the butcher thinking and
stuff", "okay so on live can the like habits go in?"). The app's set is `HABITS`, all four:

- `hold`: a Weakness or Vulnerability stays in hand. Played or not it goes to the discard pile at the end of the turn,
  and in hand it can still be fed, destroyed or discarded. Under Krona it doesn't move the clock either.
- `plague`: with Atrocitus on top, a Weakness is played.
- `dodge`: possessed by Parallax, play a Weakness or Vulnerability first.
- `punch`: feed the Butcher as soon as possible: a Weakness, else a Vulnerability, else a Punch. `feed` is the same
  without the Punch.
- A rule's move comes first; otherwise the net chooses from the moves the rules leave it. There is still no rule for
  when to stop on Krona's clock.

**What `hold` needs besides** (#506; without both, holding cost wins, see "Win rate"):

- The net judges a room with junk left in hand badly (over whole games: fewer purchases and less Power a turn). So on
  its turn it is shown the held cards as played (`asPlayed`; `sightFor` gives netBot its `see`): for turn moves, the
  play-order search's ranking and end-of-turn value, and the hints' odds and win guess (not when a rule is about to
  play one of those cards). The real room is unchanged, and question answers see the real hand.
- The bots' move list offers the Anti-Monitor strike only with an empty hand (`passiveWorth`, `bots/moves.ts`), so held
  junk blocked it. `heldBack` offers it again when only held cards are left.
- Anything else that makes a bot keep a card needs both: the net shown a state it knows, and a check for moves that wait
  for an empty hand.
- Left as is: Rise's pay step can still offer a held card that the net's view shows as played, so the net may
  undervalue paying with it.

**Where they apply:**

- The app's Champion bot (`champion.ts`, `search.worker.ts`; the dev server's too) and the Champion hints (`advice.ts`,
  `hints.worker.ts`). The play-order search follows them in the turns it tries out as well.
- Not in training: `netBot` and `thinkingBot` follow none unless asked, and a run's bundle is fixed at its start.
- Not in Play All, which in War of Light still plays Weaknesses and Vulnerabilities.
- In the simulator: `net:<weights>,rules=<feed|punch>+dodge+plague+hold` (with `think=1` the playouts follow them too).

**Win rate:**

- 2026-11-28 (one `c004` seat with the rules against `c004`, the same deals, 4,000 games each at 4 and 5 players, under
  the rules before #489): pooled Elo against plain: plain -4 [-13, 5], `plague+feed+dodge` +2 [-7, 11],
  `plague+punch+dodge` +3 [-6, 13]. No measurable difference. The single-rule runs were not finished.
- 2026-11-29, feeding the Butcher (`ppo3` `c001`, plain net, one seat with the rule, 5,000 games a rule at 2 to 5
  players, each game paired with the same deal without it; `sim-out/ml/tools/champ/feed.sh`). Weaknesses and
  Vulnerabilities: 16% of games played out differently, +0.7 ± 1.0% of a fair share (about +2 Elo, within chance). With
  Punches too: 29% of games, +1.7 ± 1.5 (about +5 Elo), +2.4 VP in the changed games.
- 2026-11-29, the full set as it first went live, without the two fixes above (#504; one `c004` seat with all four
  against plain `c004`, no look-ahead, the same deals; `sim-out/ml/tools/champ/habits.sh`, gitignored). It lost wins,
  with no broken games; 5 players were not run:

| Players | Games | With the habits | Plain |
| --- | --- | --- | --- |
| 2 | 1,000 | 41.3% | 49.6% |
| 3 | 1,000 | 28.8% | 35.0% |
| 4 | 1,460 | 22.8% | 25.1% |

- 2026-11-29, with the fixes (#506; 500 games each at 2 and 3 players, against the plain champion on the same deals; win
  score as a % of a fair share). The old habits scored 83 (−19.5 ± 9.6 against plain), the fixed ones 100 (−2.1 ± 8.9,
  no clear difference). Power a turn: 15.44 fixed, 15.45 plain, 14.37 old. The committed code matched the tested version
  result for result in all 1,000 games.
- The Butcher feed, the Parallax dodge and the Atrocitus play, one at a time, 500 games each: no harm seen.
- Not shown to make the bot stronger. Not measured with look-ahead, which the live bot uses.

Since #489 Krona strikes at 24: the net is told the clock on the scale of 12 it learned on (`netBot.ts` `publicOf`).
`ppo2`'s champions (up to `c006`) were trained before #489.

## The base set's net (2026-12-03, decision 544)

The user wants the base set's Champion to be a self-play net ("champion and it should be neural net"), with "a couple
days of training max". It is trained and in the app as the base Champion (B11 since 2026-12-04, decisions 550, 554, 556, 565, 569 and 573).

- **Its own card space.** `CardSpace` and `cardSpaceFor(set)` in `src/utils/dc/ml/encode.ts`; `BASE_SPACE` holds the base
  main deck, the Super-Villains, Kick and the heroes as `hero:<id>`. `netBot`, `seatView` and `publicOf` take the set.
  War of Light's encoding is unchanged (the `cards.bin` hash and a net trace hash match before and after).
- **Training tools take `--set`** (`src/sim/dc/ml`: actors, cli, dump, teacher). `ml/wolml/league.py` has a `set` key;
  `ml/wolml/configs/base.json` starts a base run.
- **Behaviour cloning (`bbc1`).** 8,000 base Master games at 2 to 5 players, 3.96M decisions; 79.7% agreement on
  held-out moves. The cloned net plays level with Master (+11 Elo, -13 to +35).
- **Self-play (`bppo1`).** The PPO league from `ml/wolml/configs/base.json`, run with `--letter B` so its champions are
  B0, B1…; capped at 24 hours. Against base Master: B1 +233, B2 +293, B3 +314, B4 +336, B5 +333, B6 +326, B7 +344, B8 +335, B9 +339, B10 +375, B11 +366 Elo (B11, iteration 4600, `c011`: +367 on the 420-game yardstick and +32 head to head over B10; B10, iteration 3600: +387 on it; B9, iteration 2450: +375 on it; B8: +348 on the 420-game yardstick and +34 head to head over B7; B8 is `c008`, iteration
  1450; B7 was `c007` at 1150; B4, `c004` at iteration 275, was the first shipped). The first gates all failed on an engine loop (a borrowed X-Ray Vision played itself for ever, decision 549);
  the league was restarted on the fixed code with `--rebundle`.
- **War of Light stays stopped.** The global `sim-out/ml/PAUSE` (2026-11-30) was removed so the base run could go; each
  War of Light `ppo` run folder has a `STOP` file instead.
- **In the app.** `src/data/ml/baseChampion.bin` holds B8's weights; `baseChampion.json` its run, name, label, iteration,
  feature version, card hash and `masterElo`. `championWeights(set)` in `weights.ts` takes `'wol'` or `'base'`; the base
  set has only its shipped file (the dev server's `/__ml/champion` route serves War of Light runs only, `^ppo\d+$`).
  `drive.ts` keeps a champion a set (`setChampion(bot, set)`); `loadBaseChampion` and `readyBase` in `champion.ts`.
  `'base'` is in `CHAMPION_SETS` (`levels.ts`), and `DcGameScreen` readies the champion in any of those rooms. The base
  net plays its own best move and answers, exactly as measured: no worker search, no War of Light habit rules. Until its
  weights load a base Champion seat plays as base Master (it waits up to 4 s once).
- **Hints and grades (#553; the user: "these new recommendations should be based off the new champion not off the war
  of light one"):** the base set's Champion hints and Move grades use the shipped base Champion alone, in its own worker (see "Champion hints"
  and "Move grades"), in a plain base room with or without the hero draft; not Blackest Night or Justice League Dark.
  The draft's advice stays War of Light only.
- **Shipping a newer B champion:** copy `sim-out/ml/bppo1/champions/<cNNN>/weights.bin` over `baseChampion.bin` and
  update the json.
- **Tests** (`ml.test.ts`): the card space, features, no hidden cards in a seat's view, whole games with a random net;
  the levels offer Champion on the base set; the shipped base weights play whole base games at 2 to 5 players with no
  issues or stalls.

### The second base run `bppo2` (2026-12-05, decision 583)

The user asked whether B11 plays optimally. No: the yardstick is weak (B11 beats Master by +366, but the user beats Master about 80%), it is mostly self-play, it has no look-ahead, hero results are mixed up with play (Batman -38% against an even share) and the draft was never learned.

- **Look-ahead measured first:** B11 with play-order look-ahead (think 1) against plain B11, 600 games at 2 to 5 players: -30 Elo [-64, +5] (2p -23, 3p +5, 4p -26, 5p -54). No help on base, so it stays out of practice and the app Champion plays without it (`meta.json`: `lookAhead` true, `heroPractice` true).
- **New:** the `hero` practice kind and named card-list style rivals (see "Practice games" and "Rivals"); `label_from` in `league.json` (this run's `c000` is called B11, `c001` B12...); champion reports (`style.ts`) gain a "By hero" table (seats, fair share = win share x players with 1 even, average score, up to 10 heroes) and a "Hero styles" table (#584): for each hero, how much of its buying matches the heroes' average mix ("shared"; 100% every hero alike) and its mix of Equipment, Villains, Heroes, Super Powers and Locations, with the mean shared over the heroes. B11 (from its draft-table games): six heroes 91-95% shared, Wonder Woman 79% (48% Villains).
- **Config `ml/wolml/configs/base2.json`:** seats learner .40, snapshot .28, rival .12, past champions B4, B8, B10 (`bppo1` c004, c008, c010; best moves, not sampling) .03/.03/.04, Master .05, Expert .05; lr 5e-5; practice share 0.10. Field test others: B4, B8, B10, Master, Expert. Yardstick `field_init`: c000 (B11), B4, B8, B10, Master, Expert.
- **Launch** (from `bppo1`'s `c011`, letter B, about 20 hours): `cd ml && . ./env.sh && A:/claude-work/ml-venv/Scripts/python.exe -m wolml.league --run bppo2 --init ../sim-out/ml/bppo1/champions/c011/weights.bin --config wolml/configs/base2.json --letter B --hours 20 >> ../sim-out/base/bppo2.log 2>&1`. It reads `bppo1`'s champion files: don't move `sim-out/ml/bppo1/champions`.
- **Success:** a new champion must beat B11 head to head (sequential test). To ship: at least +25 Elo over 2000 games with the lower bound above 0; then rerun draft-table and hero-report; Batman's vsEven above 0.70. Stop rule: two shake-ups with no champion, then stop and keep B11.

## Emerald Dawn's champion run `ppo7b` (2026-12-15, decision 654)

- The user (2026-12-15): "train some bots to get good at emerald dawn please, make a champion bot for it, you can skip hard expert and master for it". So one PPO Champion for Emerald Dawn (`wlPool: 'balanced'`); no tuned Hard, Expert or Master for it.
- Before it, two blind spots closed (feature version unchanged, shapes unchanged): Emerald Dawn's eighteen Super-Villains are appended to `CARD_IDS` (`encode.ts`; they used to read as card 0, so the net couldn't tell which one reigns), and in an Emerald Dawn room owned villains (`wlTrophies`, a `View`'s `trophies`) go into the locations zone, mine and each foe's (War of Light's trophies stay unread, as the shipped nets and the az search expect). Heuristic bots don't read `trophies`. The card hash changes, so the run starts warm from a champion. The Reign and its wear-down are still not inputs.
- Started from the repo with `tools/ml/start-run.ps1 -Root A:\BloodOnTheClocktower -Run ppo7b -Letter G -Init sim-out/ml/surgery/f1-v5.bin -Config wolml/configs/ppo7b.json` (F1 padded to version 5). Its champions are **G0, G1, …**. The sim's `master` seats are the Expert search with War of Light's buy values playing Balanced cards: weaker than on War of Light, still a yardstick; the champion rule is unchanged.
- It trains on the 3080 with ComfyUI stopped (they shouldn't share the card).
- **In the app (decision 655):** `src/data/ml/wolbChampion.{bin,json}` holds G13 (`c013`, +1028 Elo against Master, +701 on the yardstick; G11, `c011`, iteration 425, +955, was the first shipped). `championWeights('wolb')` fetches the shipped file (no dev-server route); `loadWolbChampion` in `champion.ts` seats it plainly (its own moves, no worker search or habits, as measured) in `drive.ts`' own slot (`setWolbChampion`), since Emerald Dawn rooms are the `wol` set. `levelsFor('wol', _, true)` is Easy, Medium, Champion; any other level plays Medium, and so does Champion until the weights load. Hints, the win-chance bar, grades and "Why?" in Emerald Dawn rooms come from this same shipped file (decision 656; `netSetOf` is `'wolb'`), so each new G champion updates them.
- **Colour check (decision 659):** `npx tsx tools/ml/wolb-colour-test.ts <net|planner> <colours|not:colours|free> <games> <players> <out.json>` holds one seat to some colours (or away from them) while the rest play freely; `OVERLAY=<old wolBalanced.json>` tests an older version. The net's locked seat is made to buy the costliest card it may, or it buys nearly nothing.
- **Decks across colours (decision 660):** `npx tsx tools/ml/wolb-decks.ts 150 <n> A:/claude-work/wolb-decks/<label>-p<n>.json` for n = 2 to 5 profiles every seat's deck (colour shares, Ember, Black Lanterns, keywords, each Delve's fodder, Ember fires and Black Lantern flips from the log); compare groups by lift against decks of the same size.
- **Tier list and report (decision 658):** `npx tsx tools/ml/wolb-study.ts 150 <n> A:/claude-work/wolb-study/<label>-p<n>.json` for n = 2 to 5 (in parallel, about 5 minutes), then `node tools/ml/wolb-study-merge.mjs <label>` (writes `src/data/wolbTiers.json`), rewrite `tools/wol/wolb-report-notes.html` if the picture changed, and rebuild and publish the War of Light artifact (`node tools/wol/build.mjs`). Overnight, `A:/claude-work/autoship-wolb.sh` ships a new champion and runs the study, then stops for Claude to do the rest.
- **Shipping a newer G champion** (standing yes, 2026-12-15: "push new champs when they come in"): `node tools/ml/ship-champion.mjs ppo7b <cNNN> --slot wolb --label G<n>`, run `champion.test.ts`, commit, log, push.

## Next steps

New training work follows `docs/az.md`'s build order. What came before:

1. A new training setup, then training again (the user, 2026-11-29: "make all the additions", "begin training again").
   Built: safe saves and a pause switch (#511), new network inputs (#512), forced moves and styles (#513), practice
   games (#514), a field test, a fixed yardstick and a habit checklist (#516), rival learners and discovery reports
   (#517), a caretaker and shake-up (#519), learning from the user's games (#520; its database rule needs a deploy) and
   look-ahead as teacher (#521, which ends the "leave thinking ahead for now" of 2026-11-28 that far; a bigger network
   was not asked for). All built and run as `ppo5`, now paused: "The fifth run `ppo5`" above.
2. The user plays the champion on their phone, in the app (E0), thinking included (its speed on a real phone is
   untried), and tries the hints in a real room (#484).
3. Done: play order within a turn (#482, "Thinking about play order").
4. Later: what's left of stage f (the speed check on a phone) and stage g (patch workflow). A newer champion goes into
   the app only with a new yes.
