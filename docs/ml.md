# War of Light: the machine-learning bot

Decision #474 (2026-11-27). The user wants "the most optimal machine learning bot possible" for War of Light. The big rules
changes are in, but card numbers will still be patched, so the bot is built to survive patches. Not the old league
(`climb`/`lineages` in `docs/sim.md`, which tune heuristic weights); this reuses the sim (`runGame`, `pool.ts`, Master as
teacher and rough check). Plan by an Opus Plan agent, 2026-11-27.

**Status (2026-11-27):** step 0 and stages (a), (d) and (b) done, gates passed (stage a's speed gate missed and
accepted); DAgger skipped. The cloned net is run `bc3`. Stage (c), the PPO league, is built; a sign test of self-play
(run `sign1`) is running, no result yet. Next: below, "Next steps".

**Master is not the target** (the user, 2026-11-27): "we might be putting too much weight on how good master was, like
it was okay, it was just good compared to a poor bot in expert. I would win 80% of games against master quite easily i
think". Master is a head start and a rough check. The real test is the user playing the net.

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
  LayerNorm only, ties to the lowest index, search budgets in nodes, so every phone agrees.
- **Inference is pure TypeScript, in-process,** in the same file the phone would run. The Python trainer (PyTorch on the
  RTX 3080) only trains and publishes weights; nothing crosses TS↔Python per decision. Actors write columnar shards.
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
| c | PPO self-play league (mostly itself and its snapshots, KL to the cloned net early) | each champion passes the champion rule; then clearly past Master, and the user plays it | built; 2–5 days running |
| e | Search at play time (determinised PUCT, value-head leaves) | ≥ +30 Elo over the net alone, ≤ 100 ms a decision | 2–3 days |
| f | Weights export, `nn:` sim bot, lab | 2p–5p eval passes; ≤ 5 ms a forward pass at phone speed | 1 day |
| g | Patch workflow: card and rules hashes in each model's manifest, warm-start retrain script | a stale model is flagged | ½ day; 4–12 h per patch |

**Playing it:** once it is clearly past Master, a LAN-only way for the user to play it on their phone. **Into the app only
with the user's yes** (decision 362): then an opt-in level, weights fetched from `public/`, no new npm dependency.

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
- `net.ts`: 779,590 weights (`SHAPES` is the contract with `ml/wolml/model.py`); per-card work cached.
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
  `sim-out/ml/<run>/` (`meta.json`, `cards.bin`, `traj/*.wls`, `status.json`, `progress.md`); a `STOP` file there ends it
  between rounds. Runs don't resume: rerun with a new `--seed` and `--run` and train on both folders. All games use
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
- **Sim bot names** (`src/sim/dc/bots.ts`): `master[:as=X]` and `net:<weights.bin>[,sample=1,t=1,as=X]`.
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
  weights. Settings in `sim-out/ml/<run>/league.json`, read again every iteration. The same command resumes a killed run;
  a `STOP` file ends it between iterations. Child processes die with the league (`procs.py`).
- Defaults: 300,000 decisions an iteration, 2 to 5 players; the first seat is the learner, the others learner 45%,
  snapshots 45%, Master 5%, Hard 5%; 3 warm-up iterations train only the value head; the pull towards the anchor (the
  starting net) eases from 0.05 to 0.005 by iteration 150; a snapshot every 10 iterations, a test every 25.
- Learning (`ppo.py`): the only reward is the seat's win share at the end; advantages (GAE) run unbroken through a turn
  and decay from one of the seat's turns to the next. The recorded odds are checked against the weights'.
- **Champion rule** (`c000` is the starting net):
  - Beats the champion head to head: sequential test at Elo 30 not rejected, pooled lower bound above 0.
  - More than 0.5% of games with a problem, head to head or against an old champion, refuses it.
  - Master (2 to 5 players) only catches a collapse: no issues, no more than 100 Elo under the champion, 120 under the
    best any champion read, or 150 at one player count.
  - Not clearly behind `c000` and the champion before (Elo lower bound above −20).
  - The deals change with the iteration, and a restart can't crown twice.
- Each champion gets `champions/cNNN/` with weights, `report.md` (with how it plays) and `style.json`.
- The run stops if more than 0.5% of games break, or more than 2% stall three iterations running; falling entropy,
  longer games or a weak value head are logged as alarms.
- Check: bundle, then `python -m wolml.test_ppo` from `ml/`.

## Next steps

1. Sign test: run `sign1` (the learner against Hard only, 23 iterations) was running at handover. Read
   `sim-out/ml/sign1/progress.md` and `metrics.jsonl`: does the learner improve?
2. First real iterations: the ratio starts at 1, clip fraction 0, stalls under 1%.
3. The long league run `ppo1` from `bc3`.
4. Once clearly past Master: the LAN-only way for the user to play it on their phone.
5. Stages e (search), f (export and the app, only with the user's yes) and g (patch workflow).
