# Simulations (DC sets)

Decision: #113 (plan by Fable, 2026-11-12). Status: steps 1 to 6 are built (harness, random, greedy and heuristic policies, metrics, the outlier report); `npm run sim -- --set base --players 2-4 --games 1000 --report` runs greedy and heuristic and prints only what both flag (whole 95% Wilson interval beyond the thresholds). No engine bug found. Step 7 done 2026-11-13: the 1,000-game runs (2 to 5 players) are in `docs/games/dc.md` and `docs/games/dc-war-of-light.md`, outliers only, no card changed. Next: other bot kinds (below).

**Ruled (2026-11-13):** conclusions only for the base set and War of Light, and not yet. Random play can stall War of Light (`--set wol`, 2 players, seed 113, game 3); the greedy policy (play everything, buy the Super-Villain whenever affordable, else the dearest Line-Up card) never does, so it is the policy to read rates from. Stalls still stop at the move cap and are counted.

`src/utils/dc/` is already pure and seedable. The harness goes in `src/sim/dc/`: `setups`, `rng`, `moves`, `policies/{random,greedy,heuristic}`, `runGame` (with invariants and stall detection), `metrics`, `cli`, `report`.

Run: `npm run sim -- --set dc --players 3 --games 500 --seed 1 --policy heuristic`.

- **It reports outliers only,** with Wilson intervals, and never edits cards (the no-overbuff rule: the user rules on what to change).
- **Default thresholds:** owner win rate more than 8 points off even over at least 150 games; hero or seat more than 7 points from even; flagged only when both the greedy and the heuristic policy agree. 1,000 games per set and player count.
- **DC Origins:** its doc said "no bots and no simulator"; the user's #113 overrides that for the simulator only. Bots in the app stay out.

## Build order

1. setups, rng, moves. 2. `runGame` + invariants + the random policy. 3. metrics, cli, `npm run sim`. 4. greedy. 5. heuristic. 6. report (done). 7. per-set runs written into each set's doc (done). 8. Optional: in-app DC bots, as a separate issue.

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
