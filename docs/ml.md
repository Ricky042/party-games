# War of Light: the machine-learning bot

Decision #474 (2026-11-27). The user wants "the most optimal machine learning bot possible" for War of Light. The big rules
changes are in, but card numbers will still be patched, so the bot is built to survive patches. Not the old league
(`climb`/`lineages` in `docs/sim.md`, which tune heuristic weights); this reuses the sim (`runGame`, `pool.ts`, Master as
teacher and yardstick). Plan by an Opus Plan agent, 2026-11-27.

**Status:** step 0 done (engine 2× faster). Stage (a) half built (below): features, encoder, TS net, the net as a bot, the PyTorch twin and the parity check. Next in (a): actors and shards, then the eval harness (d).

## Design

- **The net is just another `Bot`** (`move`, `answer`), so `runGame`, the pool, the eval and `drive.ts` work unchanged.
  The engine's `legalMoves` and `applyMove` stay the only judge of what is legal.
- **One decision shape:** a context plus a list of option tokens, softmax over the legal ones only. A `choose` prompt is a
  sequence of "pick one more card, or STOP" (STOP legal only when the count fits); `option` prompts have one token per
  option; `defend` is a pick from the Defenses or STOP.
- **Cards by features, never by id** (`features.ts`): type, cost, VP, colour, keyword flags, and a walk of each card's
  `WlOp` trees (op kinds, foe ops, conditions, triggers). A patched card means something at once. Engine-coded rules that
  are not in the data (Super-Villain passives, commanders) get small vocabularies with an "other" bucket.
- **Hidden information:** the encoder reads only the seat's `View` plus public prices; a test checks that two deals the
  seat cannot tell apart encode the same.
- **Network** (~0.5M parameters): a card MLP whose table is computed once per weight load, per-zone sums plus globals into a
  256-wide context, an option scorer, and a value head with one win share per seat (works for 2 to 5 players). ReLU and
  LayerNorm only, ties to the lowest index, search budgets in nodes, so every phone agrees.
- **Inference is pure TypeScript, in-process,** in the same file the phone would run. The Python trainer (PyTorch on the
  RTX 3080) only trains and publishes weights; nothing crosses TS↔Python per decision. Actors write columnar shards.
- **Installs stay on A:** venv `A:\claude-work\ml-venv`, uv cache `A:\claude-work\uv-cache`, CPython 3.12 from
  `A:\claude-work\python`. Runs live in `sim-out/ml/<run>/` (`STOP`, `status.json`, `progress.md`, weights, snapshots).
  Training bundles are built from committed code only (`git archive HEAD src`).

## Stages and their gates

| Stage | What | Gate | Time |
| --- | --- | --- | --- |
| 0 | Engine speed | same games, faster | done |
| a | Env, features, encoder, TS net, actors, shards, Python env | hidden-info test; 10k random-net games with no refusals; TS vs PyTorch within 1e-4; ≥ 50 games/s with the net | 2–3 days to build |
| d | Eval harness (before b) | Master vs Master reads 0 ± CI | 1 day |
| b | Behaviour cloning from Master, then DAgger | ≥ 85% move agreement; ≥ 30% 3p win share vs two Masters | ½–1 day running |
| c | PPO self-play league (snapshots, Hard/Expert/Master seats, KL to the cloned net early) | each champion passes the promotion rule; target +100 Elo vs Master | 2–5 days running |
| e | Search at play time (determinised PUCT, value-head leaves) | ≥ +30 Elo over the net alone, ≤ 100 ms a decision | 2–3 days |
| f | Weights export, `nn:` sim bot, lab | 2p–5p eval passes; ≤ 5 ms a forward pass at phone speed | 1 day |
| g | Patch workflow: card and rules hashes in each model's manifest, warm-start retrain script | a stale model is flagged | ½ day; 4–12 h per patch |

**Promotion rule:** at least 600 3-player games plus 300 each at 2 and 4 players against the live Master, Elo lower bound
above 0 against the current champion, no issues.

**Into the app only with the user's yes** (decision 362): then an opt-in level, weights fetched from `public/`, no new npm
dependency.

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
  (Super-Villains, commanders, cards with no `wl`). `FEATURE_VERSION` 1.
- `encode.ts`: 96 globals, 33 zones (mine 8, each foe 5, shared 5), options of 32 kinds (13 fixed, 10 hashed ability
  prefixes, 9 hashed option ids) with 8 numbers (price, Power after, STOP). `CARD_IDS` is the fixed card order the shards
  store; a hero maps to its commander's card. Cards are sorted in each decision, so a hidden order can't change a sum.
- `net.ts`: 750,406 weights (`SHAPES` is the contract with `ml/wolml/model.py`); per-card work cached.
- `netBot.ts`: the net as a `Bot`; `sample` for training, else the best option. Run with `answerFirst: 0`, so a
  move `plan` returns is always the one made.
- Tests (`ml.test.ts`): every card's features; the hidden-information check (a redeal the seat can't tell from the real one
  encodes the same, over 30 rooms × every seat); fresh-net games at 2 to 5 players with nothing refused; the best-move bot
  repeats a game exactly.
- Parity: `npx tsx src/sim/dc/ml/dump.ts --out sim-out/ml/parity`, then from `ml/` (after `. ./env.sh`)
  `A:/claude-work/ml-venv/Scripts/python.exe -m wolml.parity ../sim-out/ml/parity`. Exact: 2,327 decisions, 15,082 options,
  0 logit error in double precision.
- Python: `ml/pyproject.toml` + `uv.lock` (torch 2.6 cu124); `. ml/env.sh` then `uv sync` from `ml/` builds the venv on A:.
- Speed, one core: a fresh net makes ~2,200 decisions/s with the engine included. Fresh-net games run ~5,000 decisions
  (700 turns), so games/s waits for a trained net; at the ~500 decisions of a real game that is ~0.23 s, about 70 games/s
  on 16 workers.
