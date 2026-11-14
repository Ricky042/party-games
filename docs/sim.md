# Simulations (DC sets)

Decision: #113 (plan by Fable, 2026-11-12). Status: steps 1 to 6 are built (harness, random, greedy and heuristic policies, metrics, the outlier report); `npm run sim -- --set base --players 2-4 --games 1000 --report` runs greedy and heuristic and prints only what both flag (whole 95% Wilson interval beyond the thresholds). No engine bug found. Step 7 done 2026-11-13: the 1,000-game runs (2 to 5 players) are in `docs/games/dc.md` and `docs/games/dc-war-of-light.md`, outliers only, no card changed. Next: other bot kinds (below).

**Ruled (2026-11-13):** conclusions only for the base set and War of Light, and not yet. Random play can stall War of Light (`--set wol`, 2 players, seed 113, game 3); the greedy policy (play everything, buy the Super-Villain whenever affordable, else the dearest Line-Up card) never does, so it is the policy to read rates from. Stalls still stop at the move cap and are counted.

`src/utils/dc/` is already pure and seedable. The harness goes in `src/sim/dc/`: `setups`, `rng`, `moves`, `policies/{random,greedy,heuristic}`, `runGame` (with invariants and stall detection), `metrics`, `cli`, `report`.

Run: `npm run sim -- --set dc --players 3 --games 500 --seed 1 --policy heuristic`.

- **It reports outliers only,** with Wilson intervals, and never edits cards (the no-overbuff rule: the user rules on what to change).
- **Default thresholds:** owner win rate more than 8 points off even over at least 150 games; hero or seat more than 7 points from even; flagged only when both the greedy and the heuristic policy agree. 1,000 games per set and player count.
- **DC Origins:** its doc said "no bots and no simulator"; the user's #113 overrides that for the simulator only. Since #339 the bots also play in the app, for DC only.

## Build order

1. setups, rng, moves. 2. `runGame` + invariants + the random policy. 3. metrics, cli, `npm run sim`. 4. greedy. 5. heuristic. 6. report (done). 7. per-set runs written into each set's doc (done). 8. Optional: in-app DC bots, as a separate issue.

## Where the bots live (#339)

The bots (types, moves, view, rng, planner, answers, greedy, random, weights, drive, levels, `tuned/*.json`) moved from `src/sim/dc` to `src/utils/dc/bots/` so the app can use them; `src/sim/dc` keeps re-export shims. The app's levels are in `levels.ts` (easy greedy, medium planner, hard tuned planner). `npm run tune` (`src/sim/dc/tune.ts`) evolves the planner's typed weights with common random numbers against a pool of opponents and checks them on a hold-out of unseen bots; it writes `tuned/*.json` only when that passes. `--behaviour` shows what each bot was offered and did.

## Bot kinds (the user's idea, 2026-11-13)

Every kind buys the Super-Villain whenever it can. Built: **planner** (`src/sim/dc/policies/planner.ts`). For its first
four buys it takes the strongest effect it can afford (`rawValue`: Power, draws, attacks, Madness at half). Then the deck
has a plan: War of Light's main colour (the hero's counted double) and the keywords already in it (Madness, Tide, Devour,
Undying, Resurrect, Delirium; `tagsOf`), the base set's main card type. A card scores its raw value, plus for fitting
the plan, less for being off it, so an off-plan card is taken only when strong; with nothing good it ends up buying the
plain Power card. Feeders (draw, discard, surveil) are played before payoffs. It answers prompts at random. The View now
has `owned` (every card I own, unordered) for this.

Compare bots in one game: `--policy planner,greedy,heuristic` deals them to the seats in turn, and **the bots take turns
at the seats game by game** so the first seat's edge doesn't favour one. The "by policy" line is the result. First read
(300 games, 2 to 4 players): War of Light planner 40.3%, greedy 30.3%, heuristic 29.3%; base set planner 35.5%, greedy
38.3%, heuristic 26.2% (so the base set's plan, a card type, adds nothing yet).

To try next: kinds that commit to one plan from the first buy (a colour, Madness, Devour, Resurrect, attack, Power) to
see which plans the set rewards; answering prompts sensibly (what to discard, destroy or take).

## What the bots do (behaviour tracking, 2026-11-13)

`--behaviour` prints, per bot, how often each thing happened per game and, where the chances are known, the share taken
(`src/sim/dc/behaviour.ts`, no engine change: the moves offered against the one taken, prompts by verb, the log by who did
it, Evolve counters from the state). `--json` carries it too, and the NEVER (offered 50+ times, never taken) and RARE
lists flag gaps. First read, War of Light, 2 to 4 players, 150 games, all plan kinds:

- **Undying from the discard pile:** played about 20% of the times it was offered, 5 to 11 plays a game. Works.
- **Madness:** goes off about 1 to 2 times a game, but **discarding a Madness card on purpose is 0 to 6%**: the bots don't know to.
- **Evolve:** about **never** (0.04 a game, one bot). Black Lantern sides are not being played or evolved.
- **Commander:** called in 34 to 50% of the games it could be, about twice a game (it is knocked out and recalled).
- **Star Sapphire's ability** is used 17 to 19% of the times offered; Zamaron's and the Champion's about the same.
- **Defences** are always used when asked (100%).
- **Never taken, though offered hundreds of times:** the Locations' and Ongoing cards' paid abilities (Blood Altar, Book of
  Parallax, Precognition, White Central Battery), **Dredge** (always declined), **Cycle** (0%) and Victory Points (0 to 1%).
  The ability ones are probably the planner skipping every ability whose key carries a pay step (`|`).
- Prompt answers are one rule by the prompt's text, not by what the card is for; the next step replaces that.

## The War of Light lab (2026-11-15, #362)

`npm run sim:lab -- <stage> …` bundles `src/sim/dc/lab.ts` into `sim-out/bundle/lab.mjs` and runs it; the games are dealt in chunks to worker processes (`pool.ts`, `--workers 12`), and a game is the same whichever worker plays it. Everything is written under `sim-out/` (gitignored); nothing writes to `src/`.

- **Numbers.** Lift = win share × players (1.00 is an even share), so player counts compare. Headlines weigh 4 and 5 players 40% each, 3 players 15%, 2 players 5% (the user plays mostly four and five). Heroes are dealt at random (the draft off) unless a stage holds one hero on one seat (`heroFor`).
- **Bots by name** (`bots.ts`): `hard-v0` is Hard with its weights frozen on 2026-11-14 (`frozen/hard-v0.json`), the fixed yardstick; `x:m=<model|none>,n=<nodes>,eps=…,force=<card>,never=<card>,both=<a+b>,call=never|always,as=<label>` is the expert with a model file, a node cap, random exploring buys, forced or forbidden buys and the commander ablation; `oracle` is the search oracle (`policies/search.ts`, sim only: it plays its best three buys out for two rounds on reshuffled hidden cards).
- **Stages.** `play` (a table of bots), `league` (candidates against hard-v0, alone and as the crowd), `exploit` (one specialist against a table of the expert: above 1.15 is a hole; Power alone should be 0.80 or under), `fit` (self-play with a quarter of the buys picked at random, a ridge regression of the result on the buy (`fit.ts`), the new bot kept only if it beats the old at the same table), `score` (the balance scorecard, `balance.ts`: heroes, seats, commanders, cards, colour and keyword archetypes, conditional lines met, length, bought-VP share, degenerate turns, pairs), `ablate` (each hero held by one seat: commander never called, as played, called on sight), `trials` (a seat that buys a card whenever it can against the same seat never buying it, on the same games), `pairs`, `patches`, `oracle`, and `overnight` (every stage in turn).
- **Patches** (`patch.ts`): a JSON file in `sim-out/patches/` changes card numbers, a card's `wl` effect or the global rules (`WL_RULES` in `wol.ts`: knock-out tax, sweep, colour cap, cycle cost, Super-Villains a game; and the Victory Point's cost and supply) in the worker that loads it only. The card data is never written: a patch is a proposal until the user approves it.
- **The long run.** `node sim-out/bundle/lab.mjs overnight --out sim-out/overnight --nodes 12 --model none` writes `status.json` (stage, games done, games a second, minutes left), `overnight.log`, `errors.log`, and a `summary.md` and `result.json` in each stage's folder; a stage with a `done.json` is skipped, and the long stages pick up from their `partial.json`, so the same command resumes it. Delete a stage's folder to play it again. A chunk that takes over 15 minutes is given up on and logged.
- **CI's smoke run**: `npm run sim -- --set wol --balance --games 20` plays a few games in one process and prints the scorecard; `lab.test.ts` checks a patch reaches the engine's price, the pool's rows, the fit and the lift arithmetic.
- **Found while building (not fixed: for the user).** Book of Parallax (discard a card: +1 Power, any number of times) with a Madness card that draws (Fear Incarnate) and an empty deck never ends: the card discarded is drawn straight back. The expert stops using an any-number ability after sixty discards in a turn; the game itself has no limit.
