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

## The full read and the thin-deck bot (2026-11-17)

- **Detail 3** (`pool.ts`, `runGame` option `trace`): detail 2 plus, per seat and own turn, the cycle's size, the junk (starters and Weaknesses) left, the hand's opening cards, the Power made, what the line-up offered and what was declined at the end of a turn, keyword counts (Madness, Replay, Surveil, Cycle, Dredge takes and what the blade hit, Resurrects, aimed destroys), the behaviour rows by seat (`bh`) and the seat as it ended (`en`: Crypt, its cost, commander knock-outs, Evolve, the end deck). Nothing in it draws from the generator: the same seed gives the same game at every detail.
- **`full` stage** (`analysis.ts`, `lab.ts`): `node sim-out/bundle/lab.mjs full --out sim-out/<run> --games 3000` plays a reference table (every seat the expert) and a mixed table (expert, Hard, planner, heuristic, greedy) at detail 3 and writes `full/summary.md` (cards, buy timing, archetypes, keywords with DEAD/DECLINED/WHIFF flags, deck size, the Power curve, pairs, commanders), `proposals.md` and `result.json` (its strong and weak lists feed the `trials` stage). It resumes from `partial.json`. Small run: `npm run sim -- --set wol --full --games 20` (`--json file`).
- **The thin-deck bot** (`policies/thin.ts`, `thin[:dredge=2,target=8,vp=1,res=1,def=1,aim=1,n=12,vponly=1,as=T]` in `bots.ts`): the expert's turn with the buys and the answers replaced. Thinning (junk of 3 or more left): buys only a thinner (a Dredge card up to the cap of 2, a Devour or destroy of its own up to `aim`=3) and otherwise nothing, turning the Line-Up over (1 Power, once a turn) when no thinner is on show within its Power; engine (junk down to 2): Resurrect and Defense as insurance, Locations and cards that beat the weakest in the deck; score (the cycle at its target with 9+ Power, three Super-Villains left or fewer, or its fourteenth turn): the Super-Villain, then Victory Points. **No colour lean**: a card is worth what it does at this deck size plus its synergy with the shell the deck holds (enablers for the payoffs it owns, payoffs for the enablers it owns), read afresh at every buy. A pile-dependent card (Undying, Delirium, Tide) is worth most when the cycle is short, since it will nearly always be seen. It never goes under six cards; it answers Dredge, Devour, destroy, Resurrect, Surveil and Weakness prompts itself (`answer` hook in `expert.ts`; the buy `value` hook is the other). Its record of the game (first Dredge, junk reaching 0, score phase, Victory Points and Super-Villains by turn, the shell at own turn 5) is `t` on the row's seat.
- **`thin` stage**: `node sim-out/bundle/lab.mjs thin --out sim-out/<run> --games 400 [--only focal,crowd,ablate,heroes,levers,ceiling] [--ceil 60]`: thin alone against greedy, heuristic, hard-v0 and the expert (the expert in the same seat on the same games beside it), crowds, ablations at 4p and 5p, each hero, the rule levers (`rule-vp4`, `rule-vp5`, `rule-vp-supply30`, `rule-sweep1`, `rule-sweep3`, `rule-cycle2`) and an oracle looking ahead round thin's top three options. `thin/summary.md` opens with the verdict (degenerate over 1.15, fair 0.85-1.15, healthy if the trap shows only at 5p, trap, and whether a Victory Point lever mends it), then the clean-turn, Size, Junk, Power and Victory Point curves beside the expert's, and the win rate by the shell the deck settled on. It resumes from `partial.json`.
- **Found while building (not fixed).** Dredge is rare for the expert because `sensibleAnswer` in `bots/answers.ts` takes at most one Dredge card and only when the deck holds 8 or more cards. The thin bot answers Dredge prompts itself.
- **Why thinning is weak under the rules (found 2026-11-17, traces of single games).** A Dredge card is only offered when a draw happens (the end-of-turn draw or a card's draw) and the deck then holds its N cards, and the deck is never reshuffled for it. In a cycle of 10 to 13 the deck is under N at the end of about every second turn, and the card just bought is then shuffled into the deck instead of taken. So a Dredge card gives about one take every two to three turns (0.3 a turn; 4 to 5 a game, 7 junk destroyed) however many are bought (4 Dredge cards took no more than 2), and its blade also destroys the thinners and good cards on top. Availability is not the limit: in a thin seat's first four own turns a Dredge card is on show 83% of the time (74% within its Power), a Devour or destroy 90% (73%), any thinner within its Power 92%; the first Dredge card is bought at about turn 3. Over 40 games a count (`--only focal --fields x`) thin's cycle falls only to 7 by turn 12 with junk at 3.6, its Power stays near 5.8 a turn (the expert's 8.3 with a cycle of 20) and its lift against the expert is about 0.26 (wide interval, but far below fair). `THIN_TRACE` (thin.ts) writes what the bot saw and chose in one game.
